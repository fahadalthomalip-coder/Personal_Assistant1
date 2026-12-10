import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import type {
  AppDatabase,
  CancelledReportData,
  ComprehensiveReportData,
  JournalReportData,
  MatrixReportData,
} from '../types/system.ts';
import {
  extractPdfLinesFromDoc,
  isLegacyBinaryXlsBytes,
  isPdfBytes,
  isZipBytes,
  parseCancelledFromLines,
  parseCancelledFromTableRows,
  parseDelimitedTextRows,
  parseHtmlOrXmlTableRows,
  parseJournalFromLines,
  parseJournalFromTableRows,
  parseMatrixFromLines,
  parseMatrixFromTableRows,
  syncComprehensiveFromReportsCore,
  type TextLine,
} from './operaCoreParsers.ts';

let workerConfigured = false;
function ensurePdfWorker() {
  if (!workerConfigured) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    workerConfigured = true;
  }
}

async function extractPdfLinesBrowser(bytes: Uint8Array): Promise<TextLine[]> {
  ensurePdfWorker();
  const loadingTask = pdfjsLib.getDocument({
    data: bytes,
    useSystemFonts: true,
  });
  const pdfDoc = await loadingTask.promise;
  return extractPdfLinesFromDoc(pdfDoc);
}

async function extractSpreadsheetRowsBrowser(
  bytes: Uint8Array,
  fileName: string
): Promise<string[][]> {
  if (isZipBytes(bytes)) {
    const ExcelJSModule = await import('exceljs');
    const WorkbookCtor =
      ExcelJSModule.default?.Workbook || ExcelJSModule.Workbook;
    const wb = new WorkbookCtor();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    await wb.xlsx.load(
      copy.buffer as unknown as Parameters<typeof wb.xlsx.load>[0]
    );
    const allRows: string[][] = [];
    wb.eachSheet((ws) => {
      ws.eachRow({ includeEmpty: false }, (row) => {
        const values = Array.isArray(row.values) ? row.values.slice(1) : [];
        const cells = values.map((v) => {
          if (v === null || v === undefined) return '';
          if (typeof v === 'object' && 'result' in v) {
            return String((v as { result?: unknown }).result ?? '').trim();
          }
          if (typeof v === 'object' && 'text' in v) {
            return String((v as { text?: unknown }).text ?? '').trim();
          }
          if (v instanceof Date) {
            return v.toISOString().slice(0, 10);
          }
          return String(v).trim();
        });
        if (cells.some((c) => c.length > 0)) {
          allRows.push(cells);
        }
      });
    });
    return allRows;
  }

  if (isLegacyBinaryXlsBytes(bytes)) {
    throw new Error(
      `الملف "${fileName}" بصيغة Excel ثنائية قديمة (.xls). يرجى حفظه بصيغة PDF أو .xlsx أو CSV من نظام OPERA ثم إعادة الرفع.`
    );
  }

  const text = new TextDecoder('utf-8').decode(bytes);
  if (/<tr[\s>]|<Row[\s>]|<table[\s>]/i.test(text)) {
    const htmlRows = parseHtmlOrXmlTableRows(text);
    if (htmlRows.length > 0) return htmlRows;
  }
  return parseDelimitedTextRows(text);
}

async function parseUploadedReportBytes(
  endpoint: 'matrix' | 'journal' | 'cancelled',
  file: File
): Promise<MatrixReportData | JournalReportData | CancelledReportData> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const lowerName = file.name.toLowerCase();

  if (isPdfBytes(bytes) || lowerName.endsWith('.pdf')) {
    if (!isPdfBytes(bytes)) {
      const textSample = new TextDecoder('utf-8').decode(bytes.slice(0, 512));
      if (/<table|<tr|<html/i.test(textSample) || textSample.includes(',')) {
        const tableRows = await extractSpreadsheetRowsBrowser(bytes, file.name);
        if (endpoint === 'matrix') return parseMatrixFromTableRows(tableRows, file.name);
        if (endpoint === 'journal') return parseJournalFromTableRows(tableRows, file.name);
        return parseCancelledFromTableRows(tableRows, file.name);
      }
      throw new Error('تعذر قراءة الملف كـ PDF صالح.');
    }

    const lines = await extractPdfLinesBrowser(bytes);
    if (endpoint === 'matrix') return parseMatrixFromLines(lines, file.name);
    if (endpoint === 'journal') return parseJournalFromLines(lines, file.name);
    return parseCancelledFromLines(lines, file.name);
  }

  const tableRows = await extractSpreadsheetRowsBrowser(bytes, file.name);
  if (endpoint === 'matrix') return parseMatrixFromTableRows(tableRows, file.name);
  if (endpoint === 'journal') return parseJournalFromTableRows(tableRows, file.name);
  return parseCancelledFromTableRows(tableRows, file.name);
}

export async function parseReportInBrowser(
  endpoint: 'matrix' | 'journal' | 'cancelled',
  file: File,
  target: 'main' | 'honeymoon' = 'main',
  context?: {
    matrixReport?: AppDatabase['matrixReport'];
    journalReport?: AppDatabase['journalReport'];
    cancelledReport?: AppDatabase['cancelledReport'];
    honeymoonKeywords?: string[];
  }
): Promise<{
  report: MatrixReportData | JournalReportData | CancelledReportData;
  comprehensiveReport?: ComprehensiveReportData;
}> {
  const parsed = await parseUploadedReportBytes(endpoint, file);

  const emptyMatrix: MatrixReportData = {
    fileName: '-',
    uploadedAt: new Date().toISOString(),
    totalNights: 0,
    totalRevenue: 0,
    adr: 0,
    rows: [],
    marketSegments: [],
  };
  const emptyJournal: JournalReportData = {
    fileName: '-',
    uploadedAt: new Date().toISOString(),
    roomPackageTotal: 0,
    upsellingTotal: 0,
    grandNetTotal: 0,
    entries: [],
  };
  const emptyCancelled: CancelledReportData = {
    fileName: '-',
    uploadedAt: new Date().toISOString(),
    grandTotalNights: 0,
    grandTotalLoss: 0,
    rows: [],
  };

  const matrixRep = context?.matrixReport || emptyMatrix;
  const journalRep = context?.journalReport || emptyJournal;
  const cancelledRep = context?.cancelledReport || emptyCancelled;
  const keywords = Array.isArray(context?.honeymoonKeywords)
    ? context.honeymoonKeywords
    : ['IDOTHHNM', 'IDOTHHN1', 'Honeymoon Package'];

  let comprehensiveReport: ComprehensiveReportData | undefined;
  if (endpoint === 'matrix') {
    const parsedMatrix = parsed as MatrixReportData;
    if (target === 'honeymoon') {
      const syncedMain = syncComprehensiveFromReportsCore(
        matrixRep,
        journalRep,
        cancelledRep,
        keywords
      );
      const syncedHoneymoon = syncComprehensiveFromReportsCore(
        parsedMatrix,
        journalRep,
        cancelledRep,
        keywords
      );
      comprehensiveReport = {
        ...syncedMain,
        honeymoonersOffer: syncedHoneymoon.honeymoonersOffer,
      };
    } else {
      comprehensiveReport = syncComprehensiveFromReportsCore(
        parsedMatrix,
        journalRep,
        cancelledRep,
        keywords
      );
    }
  } else if (endpoint === 'journal') {
    comprehensiveReport = syncComprehensiveFromReportsCore(
      matrixRep,
      parsed as JournalReportData,
      cancelledRep,
      keywords
    );
  } else {
    comprehensiveReport = syncComprehensiveFromReportsCore(
      matrixRep,
      journalRep,
      parsed as CancelledReportData,
      keywords
    );
  }

  return { report: parsed, comprehensiveReport };
}
