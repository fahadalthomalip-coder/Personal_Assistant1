import ExcelJS from 'exceljs';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import type {
  CancelledReportData,
  ComprehensiveReportData,
  JournalReportData,
  MatrixReportData,
} from '../src/types/system.ts';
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
} from '../src/utils/operaCoreParsers.ts';

function cellValueToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  if (typeof val === 'object') {
    if ('result' in val && val.result !== undefined) {
      return cellValueToString(val.result as ExcelJS.CellValue);
    }
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text).join('').trim();
    }
    if ('text' in val && typeof val.text === 'string') {
      return val.text.trim();
    }
    return String(val).trim();
  }
  return String(val).trim();
}

async function extractSpreadsheetRows(
  buffer: Buffer,
  fileName: string
): Promise<string[][] | null> {
  if (isPdfBytes(buffer)) return null;
  if (isLegacyBinaryXlsBytes(buffer)) {
    throw new Error(
      'ملف Excel بالصيغة القديمة (.xls الثنائية) غير مدعوم مباشرة. يرجى حفظه من Excel بصيغة PDF أو XLSX أو CSV ثم إعادة رفعه.'
    );
  }

  const lowerName = fileName.toLowerCase();
  if (isZipBytes(buffer) || lowerName.endsWith('.xlsx')) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    const sheet = wb.worksheets[0];
    if (!sheet) return [];
    const out: string[][] = [];
    sheet.eachRow({ includeEmpty: false }, (row) => {
      const vals: string[] = [];
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        vals[colNumber - 1] = cellValueToString(cell.value);
      });
      const trimmed = vals.map((v) => (v ?? '').trim());
      if (trimmed.some((c) => c.length > 0)) out.push(trimmed);
    });
    return out;
  }

  const asText = buffer.toString('utf8');
  if (/<tr[\s>]|<Row[\s>]|<table[\s>]/i.test(asText)) {
    const htmlRows = parseHtmlOrXmlTableRows(asText);
    if (htmlRows.length > 0) return htmlRows;
  }
  if (
    lowerName.endsWith('.csv') ||
    lowerName.endsWith('.tsv') ||
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.xls') ||
    asText.includes(',') ||
    asText.includes('\t')
  ) {
    return parseDelimitedTextRows(asText);
  }
  return null;
}

async function extractPdfLines(buffer: Buffer): Promise<TextLine[]> {
  if (!isPdfBytes(buffer)) {
    throw new Error(
      'الملف المرفوع ليس ملف PDF صالحاً صادراً من نظام OPERA. / Uploaded file is not a valid PDF document.'
    );
  }

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  return extractPdfLinesFromDoc(pdfDoc);
}

export async function parseMatrixPdf(
  buffer: Buffer,
  fileName: string
): Promise<MatrixReportData> {
  const tableRows = await extractSpreadsheetRows(buffer, fileName);
  if (tableRows) {
    return parseMatrixFromTableRows(tableRows, fileName);
  }
  const lines = await extractPdfLines(buffer);
  return parseMatrixFromLines(lines, fileName);
}

export async function parseJournalPdf(
  buffer: Buffer,
  fileName: string
): Promise<JournalReportData> {
  const tableRows = await extractSpreadsheetRows(buffer, fileName);
  if (tableRows) {
    return parseJournalFromTableRows(tableRows, fileName);
  }
  const lines = await extractPdfLines(buffer);
  return parseJournalFromLines(lines, fileName);
}

export async function parseCancelledPdf(
  buffer: Buffer,
  fileName: string
): Promise<CancelledReportData> {
  const tableRows = await extractSpreadsheetRows(buffer, fileName);
  if (tableRows) {
    return parseCancelledFromTableRows(tableRows, fileName);
  }
  const lines = await extractPdfLines(buffer);
  return parseCancelledFromLines(lines, fileName);
}

export function syncComprehensiveFromReports(
  matrix: MatrixReportData,
  journal: JournalReportData,
  cancelled: CancelledReportData,
  honeymoonKeywords: string[]
): ComprehensiveReportData {
  return syncComprehensiveFromReportsCore(
    matrix,
    journal,
    cancelled,
    honeymoonKeywords
  );
}

/**
 * Generates a lightweight valid PDF sample OPERA Matrix report buffer
 * so users can download and test the PDF Matrix upload flow immediately.
 */
export function buildSampleMatrixPdfBuffer(): Buffer {
  const lines = [
    'Commercial Operations - OPERA Revenue Details (Matrix)',
    'RATE_CODE   ARRIVAL      DEPARTURE    FULL_NAME          ROOM_CATEGORY_LABEL    REVENUE',
    'IDOTHHNM    2026-12-03   2026-12-05   Alharbi, Tariq     King Junior Suite      2680.00',
    'Tow nights  2026-12-05   2026-12-07   Alzahrani, Saad    Executive Suite        2950.00',
    'Stay & Dine 2026-12-04   2026-12-07   Alqurashi, Maha    Twin Deluxe Mountain   2820.00',
    'Stay & Dine 2026-12-06   2026-12-08   Almaliki, Omar     King Classic Room      1780.00',
    'CORP01      2026-12-02   2026-12-06   Alghamdi, Nasser   King Classic Room      3480.00',
    'Grand Total 13 nights                                                            13710.00',
  ];

  const streamContent = [
    'BT',
    '/F1 10 Tf',
    ...lines.map(
      (txt, i) => `1 0 0 1 40 ${750 - i * 22} Tm (${txt.replace(/[()\\]/g, '')}) Tj`
    ),
    'ET',
  ].join('\n');

  const objects: string[] = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(streamContent, 'ascii')} >> stream\n${streamContent}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Courier >> endobj',
  ];

  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, 'ascii'));
    body += obj + '\n';
  }
  const xrefOffset = Buffer.byteLength(body, 'ascii');
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(body, 'ascii');
}
