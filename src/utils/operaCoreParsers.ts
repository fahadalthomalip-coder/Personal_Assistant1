import type {
  CancelledReportData,
  CancelledReservationRow,
  ComprehensiveReportData,
  JournalEntry,
  JournalReportData,
  MatrixDetailRow,
  MatrixReportData,
  MatrixSegmentRow,
} from '../types/system.ts';

export interface TextCell {
  str: string;
  x: number;
  y: number;
  w?: number;
}

export interface TextLine {
  page: number;
  y: number;
  cells: TextCell[];
  fullText: string;
}

export function parseNumberSafe(raw: string): number {
  if (!raw) return 0;
  let cleaned = raw.trim().replace(/,/g, '').replace(/\bSAR\b|\bSR\b/gi, '').trim();
  let negative = false;
  if (cleaned.startsWith('(') && cleaned.endsWith(')')) {
    negative = true;
    cleaned = cleaned.slice(1, -1).trim();
  }
  if (cleaned.endsWith('-') && cleaned.length > 1) {
    negative = true;
    cleaned = cleaned.slice(0, -1).trim();
  }
  if (cleaned.startsWith('-')) {
    negative = true;
    cleaned = cleaned.slice(1).trim();
  }
  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    const match = cleaned.match(/^(\d+(?:\.\d+)?)$/);
    if (!match) return 0;
  }
  const num = Number.parseFloat(cleaned);
  if (Number.isNaN(num) || !Number.isFinite(num)) return 0;
  return negative ? -Math.abs(num) : num;
}

export const DATE_TOKEN_REGEX =
  /\b(?:\d{4}[-/.]\d{2}[-/.]\d{2}|\d{2}[-/.]\d{2}[-/.]\d{2,4}|\d{1,2}[-/.][A-Za-z]{3}[-/.]\d{2,4})\b/;
export const DATE_GLOBAL_REGEX =
  /\b(?:\d{4}[-/.]\d{2}[-/.]\d{2}|\d{2}[-/.]\d{2}[-/.]\d{2,4}|\d{1,2}[-/.][A-Za-z]{3}[-/.]\d{2,4})\b/g;

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function parseFlexibleDate(raw: string): Date | null {
  if (!raw) return null;
  const s = raw.trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  }
  m = s.match(/^(\d{1,2})[-/.]([A-Za-z]{3})[-/.](\d{2,4})$/);
  if (m) {
    const mon = MONTH_MAP[m[2].toLowerCase()];
    if (mon !== undefined) {
      let yr = Number(m[3]);
      if (yr < 100) yr += 2000;
      return new Date(Date.UTC(yr, mon, Number(m[1])));
    }
  }
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    let yr = Number(m[3]);
    if (yr < 100) yr += 2000;
    return new Date(Date.UTC(yr, Number(m[2]) - 1, Number(m[1])));
  }
  return null;
}

function diffDaysSafe(startStr: string, endStr: string): number {
  const s = parseFlexibleDate(startStr);
  const e = parseFlexibleDate(endStr);
  if (!s || !e) return 0;
  const diff = Math.round((e.getTime() - s.getTime()) / 86400000);
  return diff > 0 ? diff : 0;
}

function isSummaryLine(text: string): boolean {
  return /\b(sub\s*total|grand\s*total|page\s+total|total\s+\d{3,4}|report\s+total)\b/i.test(
    text
  );
}

export function isPdfBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

export function isZipBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

export function isLegacyBinaryXlsBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  );
}

export function parseDelimitedTextRows(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const firstNonEmpty = clean.split(/\r?\n/).find((l) => l.trim().length > 0) || '';
  const tabCount = (firstNonEmpty.match(/\t/g) || []).length;
  const semiCount = (firstNonEmpty.match(/;/g) || []).length;
  const commaCount = (firstNonEmpty.match(/,/g) || []).length;
  const delimiter =
    tabCount >= semiCount && tabCount >= commaCount && tabCount > 0
      ? '\t'
      : semiCount > commaCount
        ? ';'
        : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }
  return rows;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

export function parseHtmlOrXmlTableRows(text: string): string[][] {
  const rows: string[][] = [];
  if (/<tr[\s>]/i.test(text)) {
    const trMatches = text.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || [];
    for (const tr of trMatches) {
      const cells: string[] = [];
      const tdMatches = tr.match(/<t[dh]\b[^>]*>[\s\S]*?<\/t[dh]>/gi) || [];
      for (const td of tdMatches) {
        const plain = decodeHtmlEntities(td.replace(/<[^>]+>/g, ' '))
          .replace(/\s+/g, ' ')
          .trim();
        cells.push(plain);
      }
      if (cells.some((c) => c.length > 0)) rows.push(cells);
    }
    return rows;
  }
  const xmlRowMatches = text.match(/<Row\b[^>]*>[\s\S]*?<\/Row>/gi) || [];
  for (const xr of xmlRowMatches) {
    const cells: string[] = [];
    const cellMatches = xr.match(/<Cell\b[^>]*>[\s\S]*?<\/Cell>/gi) || [];
    for (const xc of cellMatches) {
      const plain = decodeHtmlEntities(xc.replace(/<[^>]+>/g, ' '))
        .replace(/\s+/g, ' ')
        .trim();
      cells.push(plain);
    }
    if (cells.some((c) => c.length > 0)) rows.push(cells);
  }
  return rows;
}

export function splitCellTokens(cell: TextCell): TextCell[] {
  const tokens = cell.str.split(/\s+/).filter(Boolean);
  if (tokens.length <= 1) return [cell];
  const totalLen = Math.max(1, cell.str.length);
  const totalWidth =
    cell.w && cell.w > 0 ? cell.w : Math.max(10, totalLen * 5.2);
  const out: TextCell[] = [];
  let cursor = 0;
  for (const tok of tokens) {
    const idx = cell.str.indexOf(tok, cursor);
    const start = idx >= 0 ? idx : cursor;
    cursor = start + tok.length;
    const xOffset = (start / totalLen) * totalWidth;
    const wPart = (tok.length / totalLen) * totalWidth;
    out.push({
      str: tok,
      x: cell.x + xOffset,
      y: cell.y,
      w: wPart,
    });
  }
  return out;
}

export async function extractPdfLinesFromDoc(pdfDoc: {
  numPages: number;
  getPage: (p: number) => Promise<{
    getTextContent: () => Promise<{ items: Array<unknown> }>;
  }>;
}): Promise<TextLine[]> {
  const lines: TextLine[] = [];
  let totalChars = 0;

  for (let p = 1; p <= pdfDoc.numPages; p++) {
    const page = await pdfDoc.getPage(p);
    const content = await page.getTextContent();
    const rawItems: TextCell[] = [];

    for (const rawItem of content.items) {
      const item = rawItem as {
        str?: unknown;
        transform?: unknown;
        width?: unknown;
      };
      if (typeof item?.str === 'string') {
        const trimmed = item.str.trim();
        if (!trimmed) continue;
        totalChars += trimmed.length;
        const tr = Array.isArray(item.transform) ? item.transform : [];
        const x = Number(tr[4]) || 0;
        const y = Number(tr[5]) || 0;
        const w = typeof item.width === 'number' ? item.width : 0;
        rawItems.push({ str: trimmed, x, y, w });
      }
    }

    rawItems.sort((a, b) => {
      if (Math.abs(b.y - a.y) > 3.5) return b.y - a.y;
      return a.x - b.x;
    });

    const pageRows: TextLine[] = [];
    for (const cell of rawItems) {
      const last = pageRows[pageRows.length - 1];
      if (last && Math.abs(last.y - cell.y) <= 3.5) {
        last.cells.push(cell);
      } else {
        pageRows.push({ page: p, y: cell.y, cells: [cell], fullText: '' });
      }
    }

    for (const row of pageRows) {
      row.cells.sort((a, b) => a.x - b.x);
      row.fullText = row.cells.map((c) => c.str).join(' ');
      lines.push(row);
    }
  }

  if (totalChars < 25) {
    throw new Error(
      'هذا الملف ممسوح ضوئياً كصورة ولا يحتوي على نص قابل للاستخراج من نظام OPERA. يرجى تصدير تقرير نصي (Text PDF). / Scanned image PDFs without selectable text are not supported.'
    );
  }

  return lines;
}

function findColumnByX(
  x: number,
  anchors: Array<{ key: string; x: number }>
): string | null {
  if (anchors.length === 0) return null;
  let best = anchors[0];
  let minDist = Math.abs(x - best.x);
  for (let i = 1; i < anchors.length; i++) {
    const dist = Math.abs(x - anchors[i].x);
    if (dist < minDist) {
      minDist = dist;
      best = anchors[i];
    }
  }
  return minDist <= 85 ? best.key : null;
}

export function parseMatrixFromTableRows(
  tableRows: string[][],
  fileName: string
): MatrixReportData {
  const cleanedRows = tableRows
    .map((r) => r.map((c) => c.trim()))
    .filter((r) => r.some((c) => c.length > 0));
  if (cleanedRows.length === 0) {
    throw new Error(
      'لم يتم العثور على بيانات صالحة داخل الملف المرفوع. / No valid Matrix data found in uploaded file.'
    );
  }

  const rows: MatrixDetailRow[] = [];
  const marketMap = new Map<string, { nights: number; revenue: number }>();

  let headerIdx = -1;
  let colRate = -1;
  let colArr = -1;
  let colDep = -1;
  let colName = -1;
  let colCat = -1;
  let colNights = -1;
  let colRev = -1;

  for (let i = 0; i < Math.min(20, cleanedRows.length); i++) {
    const row = cleanedRows[i];
    const upperCells = row.map((c) => c.toUpperCase());
    const idxRate = upperCells.findIndex((c) =>
      /\b(RATE_CODE|RATE CODE|RATE|MARKET_CODE|MARKET CODE)\b/.test(c)
    );
    const idxRev = upperCells.findIndex((c) =>
      /\b(REVENUE|NET ROOM REVENUE|ROOM REVENUE|AMOUNT|TOTAL REVENUE)\b/.test(c)
    );
    const idxNts = upperCells.findIndex((c) =>
      /\b(NIGHTS|ROOM NIGHTS|NTS\.?|ROOMS)\b/.test(c)
    );
    if (idxRate >= 0 && (idxRev >= 0 || idxNts >= 0)) {
      headerIdx = i;
      colRate = idxRate;
      colRev = idxRev;
      colNights = idxNts;
      colArr = upperCells.findIndex((c) => /\b(ARRIVAL|ARR\.?\s*DATE|FROM)\b/.test(c));
      colDep = upperCells.findIndex((c) => /\b(DEPART|DEP\.?\s*DATE|TO)\b/.test(c));
      colName = upperCells.findIndex((c) => /\b(FULL_NAME|GUEST|NAME|DESCRIPTION)\b/.test(c));
      colCat = upperCells.findIndex((c) => /\b(ROOM_CATEGORY|CATEGORY|ROOM TYPE)\b/.test(c));
      break;
    }
  }

  if (headerIdx >= 0) {
    for (let i = headerIdx + 1; i < cleanedRows.length; i++) {
      const r = cleanedRows[i];
      const joined = r.join(' ');
      if (/^(grand\s*total|report\s*total|total|sub\s*total)\b/i.test(joined)) continue;
      const rateCode = (r[colRate] || '').trim();
      if (!rateCode) continue;
      const arrival = colArr >= 0 ? r[colArr] || '-' : '-';
      const departure = colDep >= 0 ? r[colDep] || '-' : '-';
      let nights = colNights >= 0 ? Math.round(parseNumberSafe(r[colNights] || '')) : 0;
      if (!nights && arrival !== '-' && departure !== '-') {
        nights = diffDaysSafe(arrival, departure);
      }
      const revenue = colRev >= 0 ? Number(parseNumberSafe(r[colRev] || '').toFixed(2)) : 0;
      if (nights === 0 && revenue === 0) continue;
      const adr = nights > 0 ? Number((revenue / nights).toFixed(2)) : 0;

      rows.push({
        id: `mx-${rows.length + 1}`,
        rateCode,
        arrival,
        departure,
        fullName: (colName >= 0 ? r[colName] : '') || rateCode,
        roomCategoryLabel: (colCat >= 0 ? r[colCat] : '') || 'Spreadsheet Matrix',
        nights,
        revenue,
        adr,
      });
      const prev = marketMap.get(rateCode) || { nights: 0, revenue: 0 };
      marketMap.set(rateCode, {
        nights: prev.nights + nights,
        revenue: Number((prev.revenue + revenue).toFixed(2)),
      });
    }
  } else {
    for (const r of cleanedRows) {
      const joined = r.join(' ');
      if (/^(grand\s*total|report\s*total|filter|from date)/i.test(joined)) continue;
      const codeCell = r.find((c) => /^(IDOT[A-Z0-9]+|[A-Z][A-Z0-9_-]{1,15})$/.test(c));
      const nums = r
        .filter((c) => /^-?[\d,]+(?:\.\d+)?-?$/.test(c))
        .map((c) => parseNumberSafe(c));
      if (codeCell && nums.length >= 1) {
        const nights =
          nums.length >= 2 && Number.isInteger(nums[0]) ? Math.round(nums[0]) : 0;
        const revenue = Number((nums[nums.length - 1] ?? 0).toFixed(2));
        if (nights === 0 && revenue === 0) continue;
        rows.push({
          id: `mx-${rows.length + 1}`,
          rateCode: codeCell,
          arrival: '-',
          departure: '-',
          fullName: codeCell,
          roomCategoryLabel: 'Spreadsheet Matrix',
          nights,
          revenue,
          adr: nights > 0 ? Number((revenue / nights).toFixed(2)) : 0,
        });
        const prev = marketMap.get(codeCell) || { nights: 0, revenue: 0 };
        marketMap.set(codeCell, {
          nights: prev.nights + nights,
          revenue: Number((prev.revenue + revenue).toFixed(2)),
        });
      }
    }
  }

  if (rows.length === 0) {
    throw new Error(
      'لم يتم العثور على بيانات تقرير Matrix صالحة داخل الملف المرفوع. / No valid Matrix data found.'
    );
  }

  const marketSegments: MatrixSegmentRow[] = Array.from(marketMap.entries()).map(
    ([segment, stats]) => ({
      segment,
      nights: stats.nights,
      revenue: stats.revenue,
      adr: stats.nights > 0 ? Number((stats.revenue / stats.nights).toFixed(2)) : 0,
    })
  );
  const totalNights = rows.reduce((s, r) => s + r.nights, 0);
  const totalRevenue = Number(rows.reduce((s, r) => s + r.revenue, 0).toFixed(2));
  const adr = totalNights > 0 ? Number((totalRevenue / totalNights).toFixed(2)) : 0;

  return {
    fileName,
    uploadedAt: new Date().toISOString(),
    totalNights,
    totalRevenue,
    adr,
    marketSegments,
    rows,
  };
}

export function parseMatrixFromLines(
  lines: TextLine[],
  fileName: string
): MatrixReportData {
  const fullDocUpper = lines.map((l) => l.fullText.toUpperCase()).join('\n');

  if (
    fullDocUpper.includes('TRN. CODE') &&
    fullDocUpper.includes('DEBIT') &&
    fullDocUpper.includes('CREDIT') &&
    !fullDocUpper.includes('RATE_CODE') &&
    !fullDocUpper.includes('MATRIX_REPORT')
  ) {
    throw new Error(
      'تم فحص الملف وتبين أنه تقرير Journal By Transaction Code وليس تقرير Matrix. يرجى رفعه في صفحة Room Packages & Upselling.'
    );
  }

  const isMatrixFooterOrBanner = (text: string): boolean =>
    /^Filter\b/i.test(text) ||
    /^Horizontal:/i.test(text) ||
    /^Vertical:/i.test(text) ||
    /^Calendar\/Date Range/i.test(text) ||
    /^From Date:/i.test(text) ||
    /^Room Class:/i.test(text) ||
    /^Print All:/i.test(text) ||
    /^Page\s+\d+\s+of\s+\d+/i.test(text) ||
    /\bmatrix_report$/i.test(text) ||
    /^Intercontinental\b/i.test(text) ||
    /^Matrix$/i.test(text);

  let filterFromDate = '';
  let filterToDate = '';
  let horizontalDim = '';
  let verticalDim = '';
  for (const line of lines) {
    const t = line.fullText;
    const hMatch = t.match(/Horizontal:\s*(.+?)(?:\s+Page\s+\d+|$)/i);
    if (hMatch && !horizontalDim) {
      horizontalDim = hMatch[1].trim();
    }
    const vMatch = t.match(/Vertical:\s*(.+?)(?:\s+Page\s+\d+|$)/i);
    if (vMatch && !verticalDim) {
      verticalDim = vMatch[1].trim();
    }
    const dMatch = t.match(/From Date:\s*(\S+)\s+To Date:\s*(\S+)/i);
    if (dMatch && !filterFromDate) {
      filterFromDate = dMatch[1].trim();
      filterToDate = dMatch[2].trim();
    }
  }

  const rows: MatrixDetailRow[] = [];
  const marketMap = new Map<string, { nights: number; revenue: number }>();

  const isCrossTabMatrixReport =
    fullDocUpper.includes('MATRIX_REPORT') ||
    ((fullDocUpper.includes('ROOM NIGHTS') || fullDocUpper.includes('ROOMS NIGHTS')) &&
      (fullDocUpper.includes('NET ROOM REVENUE') ||
        fullDocUpper.includes('ROOM REVENUE') ||
        fullDocUpper.includes('TOTAL REVENUE'))) ||
    (fullDocUpper.includes('HORIZONTAL:') && fullDocUpper.includes('VERTICAL:'));

  if (isCrossTabMatrixReport) {
    interface CrossCol {
      code: string;
      x: number;
      rightX: number;
    }

    const pageBounds = new Map<number, { metricMinX: number; metricMaxX: number }>();
    const metricLabelRegex =
      /^(room\s*nights|rooms\s*nights\s*%|room\s*nights\s*overall\s*%|net\s*room\s*revenue(?:\s*(?:overall)?\s*%)?|room\s*revenue(?:\s*%)?|total\s*revenue(?:\s*%)?)$/i;

    for (const line of lines) {
      const nonNumericCells = line.cells.filter(
        (c) => !/^-?[\d,]+(?:\.\d+)?%?$/.test(c.str.trim())
      );
      for (let i = 0; i < nonNumericCells.length; i++) {
        let combined = '';
        let minX = Infinity;
        let maxX = 0;
        for (let span = 0; span < 3 && i + span < nonNumericCells.length; span++) {
          const cell = nonNumericCells[i + span];
          combined = combined ? `${combined} ${cell.str.trim()}` : cell.str.trim();
          const cw = cell.w && cell.w > 0 ? cell.w : cell.str.length * 5.2;
          minX = Math.min(minX, cell.x);
          maxX = Math.max(maxX, cell.x + cw);
          if (metricLabelRegex.test(combined)) {
            const prev = pageBounds.get(line.page) || {
              metricMinX: Infinity,
              metricMaxX: 0,
            };
            prev.metricMinX = Math.min(prev.metricMinX, minX);
            prev.metricMaxX = Math.max(prev.metricMaxX, maxX);
            pageBounds.set(line.page, prev);
            break;
          }
        }
      }
    }

    const orderedCodes: string[] = [];
    const totalNightsByCode = new Map<string, number>();
    const totalRevByCode = new Map<string, number>();
    const regionNightsByCode = new Map<string, number>();
    const regionRevByCode = new Map<string, number>();

    const orderedVerticalGroups: string[] = [];
    const verticalNightsByGroup = new Map<string, number>();
    const verticalRevByGroup = new Map<string, number>();

    const ensureCode = (code: string) => {
      if (!orderedCodes.includes(code)) {
        orderedCodes.push(code);
      }
    };
    const ensureGroup = (grp: string) => {
      if (grp && !orderedVerticalGroups.includes(grp)) {
        orderedVerticalGroups.push(grp);
      }
    };

    const matchColByCell = (cell: TextCell, cols: CrossCol[]): CrossCol | null => {
      if (cols.length === 0) return null;
      const cellWidth =
        cell.w && cell.w > 0 ? cell.w : Math.max(5, cell.str.length * 5.2);
      const cellRight = cell.x + cellWidth;
      const cellCenter = cell.x + cellWidth / 2;

      let best = cols[0];
      let bestDist = Infinity;
      for (const col of cols) {
        const colCenter = (col.x + col.rightX) / 2;
        const rightDist = Math.abs(cellRight - col.rightX);
        const centerDist = Math.abs(cellCenter - colCenter);
        const inside = cell.x >= col.x - 14 && cellRight <= col.rightX + 14;
        const score = inside
          ? Math.min(rightDist, centerDist) * 0.6
          : Math.min(rightDist, centerDist);
        if (score < bestDist) {
          bestDist = score;
          best = col;
        }
      }
      return bestDist <= 65 ? best : null;
    };

    const isPureUpperCodeList = (cols: Array<{ code: string }>): boolean =>
      cols.length > 0 &&
      cols.every(
        (c) => /^[A-Z0-9_-]{1,18}$/.test(c.code) && !/^\d+$/.test(c.code)
      );

    const isLikelyDescriptionHeader = (cells: TextCell[]): boolean => {
      const joined = cells.map((c) => c.str).join(' ');
      if (
        /\s-\s/.test(joined) ||
        /[a-z]{3,}/.test(joined) ||
        /\b(discount|program|package|stay|corporate|weekend|seasonal|negotiated|wholesale|honeymoon|offer|night|nights|breakfast|dinner|lunch|promo|member|government|diplomatic|group|leisure|transient|flexible|advance)\b/i.test(
          joined
        )
      ) {
        return true;
      }
      return false;
    };

    const hasIdotCode = (cols: Array<{ code: string }>): boolean =>
      cols.some((c) => /^IDOT[A-Z0-9]+$/i.test(c.code.trim()));

    const isDimTitle = (text: string): boolean =>
      /^(market\s*code|rate\s*code|source|region|room\s*class|room\s*type|calendar|month|year|country|nationality|company|travel\s*agent|block\s*code|segment|all)$/i.test(
        text.trim()
      );

    let currentPage = -1;
    let pageCols: CrossCol[] = [];
    let lastCodeCandidate: CrossCol[] = [];
    let currentGroup = '';

    for (const line of lines) {
      if (line.page !== currentPage) {
        currentPage = line.page;
        pageCols = [];
        lastCodeCandidate = [];
        currentGroup = '';
      }

      const text = line.fullText;
      if (isMatrixFooterOrBanner(text)) continue;

      if (
        line.cells.every((c) => c.x >= 500) &&
        line.cells.every(
          (c) =>
            DATE_TOKEN_REGEX.test(c.str) || /^\d{1,2}:\d{2}(?::\d{2})?$/.test(c.str)
        )
      ) {
        continue;
      }

      const bounds = pageBounds.get(line.page);
      const metricMinX =
        bounds && Number.isFinite(bounds.metricMinX)
          ? Math.max(25, bounds.metricMinX - 8)
          : 60;
      const metricMaxX =
        bounds && bounds.metricMaxX > 0 ? bounds.metricMaxX + 8 : 170;

      const leftCells = line.cells.filter((c) => c.x + 2 < metricMinX);
      const metricCells = line.cells.filter(
        (c) => c.x >= metricMinX - 4 && c.x < metricMaxX
      );
      let leftTextJoined = leftCells.map((c) => c.str).join(' ').trim();
      let metricText = metricCells.map((c) => c.str).join(' ').trim();
      const rightCells = line.cells.filter((c) => c.x >= metricMaxX - 4);

      if (!metricText && leftTextJoined) {
        const mergedMetricMatch = leftTextJoined.match(
          /^(.*?)(Rooms?\s*Nights(?:\s*Overall)?(?:\s*%)?|Net\s*Room\s*Revenue(?:\s*Overall)?(?:\s*%)?|Room\s*Revenue(?:\s*%)?|Total\s*Revenue(?:\s*%)?)$/i
        );
        if (mergedMetricMatch && mergedMetricMatch[2]) {
          leftTextJoined = mergedMetricMatch[1].trim();
          metricText = mergedMetricMatch[2].trim();
        }
      }

      const isMetricLine =
        /^(room\s*nights|rooms\s*nights|net\s*room\s*revenue|room\s*revenue|total\s*revenue|net\s*revenue)/i.test(
          metricText
        ) || /(?:^|\b)(room\s*nights|net\s*room\s*revenue)\b/i.test(text);

      if (leftTextJoined && (pageCols.length > 0 || isMetricLine)) {
        if (
          !isDimTitle(leftTextJoined) &&
          (/\btotal\b/i.test(leftTextJoined) || !/%/.test(metricText))
        ) {
          currentGroup = leftTextJoined;
        }
      }

      if (pageCols.length === 0) {
        if ((leftCells.length > 0 || isMetricLine) && lastCodeCandidate.length > 0) {
          pageCols = lastCodeCandidate;
        } else if (
          !isMetricLine &&
          leftCells.length === 0 &&
          rightCells.length > 0 &&
          !text.includes('%') &&
          !isDimTitle(text) &&
          !line.cells.some((c) => /-?\d[\d,]*\.\d{2}/.test(c.str))
        ) {
          const expanded = rightCells.flatMap((c) => splitCellTokens(c));
          const newCols: CrossCol[] = expanded.map((c) => {
            const w = c.w && c.w > 0 ? c.w : Math.max(6, c.str.length * 5.8);
            return { code: c.str, x: c.x, rightX: c.x + w };
          });
          if (
            lastCodeCandidate.length === 0 ||
            (!isLikelyDescriptionHeader(rightCells) &&
              !(hasIdotCode(lastCodeCandidate) && !hasIdotCode(newCols)) &&
              (!isPureUpperCodeList(lastCodeCandidate) || isPureUpperCodeList(newCols)))
          ) {
            lastCodeCandidate = newCols;
          }
          continue;
        }
      }

      if (pageCols.length === 0) continue;

      const isRoomNightsRow =
        !/%/.test(metricText) &&
        (/^(?:room\s*nights|rooms\s*nights|nights|rooms)$/i.test(metricText) ||
          (!metricText && /\broom\s*nights\b/i.test(text) && !/%/.test(text)));
      const isNetRevRow =
        !/%/.test(metricText) &&
        (/^(?:net\s*room\s*revenue|room\s*revenue|total\s*revenue|net\s*revenue|revenue)$/i.test(
          metricText
        ) ||
          (!metricText && /\bnet\s*room\s*revenue\b/i.test(text) && !/%/.test(text)));
      if (!isRoomNightsRow && !isNetRevRow) {
        continue;
      }

      const isTotalRow = /^(?:total(?:\s+total)?|grand\s*total)$/i.test(
        currentGroup.trim()
      );

      const expandedRight = rightCells.flatMap((c) => splitCellTokens(c));
      const valueCells = expandedRight.filter((c) =>
        /^-?[\d,]+(?:\.\d+)?-?$/.test(c.str)
      );

      let rowSum = 0;
      let totalColVal: number | null = null;

      for (const vc of valueCells) {
        const col = matchColByCell(vc, pageCols);
        if (!col) continue;
        const isTotalCol = /^(?:total|grand\s*total)$/i.test(col.code.trim());
        const val = parseNumberSafe(vc.str);
        if (isTotalCol) {
          totalColVal = val;
          continue;
        }
        rowSum += val;
        ensureCode(col.code);
        if (isRoomNightsRow) {
          if (isTotalRow) {
            totalNightsByCode.set(col.code, Math.round(val));
          } else {
            regionNightsByCode.set(
              col.code,
              (regionNightsByCode.get(col.code) ?? 0) + Math.round(val)
            );
          }
        } else if (isNetRevRow) {
          if (isTotalRow) {
            totalRevByCode.set(col.code, Number(val.toFixed(2)));
          } else {
            regionRevByCode.set(
              col.code,
              Number(((regionRevByCode.get(col.code) ?? 0) + val).toFixed(2))
            );
          }
        }
      }

      if (!isTotalRow && currentGroup) {
        ensureGroup(currentGroup);
        const groupRowVal = totalColVal !== null ? totalColVal : rowSum;
        if (isRoomNightsRow) {
          verticalNightsByGroup.set(
            currentGroup,
            (verticalNightsByGroup.get(currentGroup) ?? 0) + Math.round(groupRowVal)
          );
        } else if (isNetRevRow) {
          verticalRevByGroup.set(
            currentGroup,
            Number(
              ((verticalRevByGroup.get(currentGroup) ?? 0) + groupRowVal).toFixed(2)
            )
          );
        }
      }
    }

    const cleanVerticalRateCode = (label: string): string => {
      const trimmed = label.trim();
      const firstToken = trimmed.split(/\s+/)[0] || trimmed;
      if (/^(?:IDOT[A-Z0-9]+|[A-Z0-9_-]{3,16})$/i.test(firstToken)) {
        return firstToken;
      }
      return trimmed;
    };

    const horizHasRateIds = orderedCodes.some((c) =>
      /^(IDOT[A-Z0-9]+|CORP[A-Z0-9]+)$/i.test(c.trim())
    );
    const vertHasRateIds = orderedVerticalGroups.some((g) =>
      /\bIDOT[A-Z0-9]+\b/i.test(g)
    );
    const useVerticalAxis =
      orderedVerticalGroups.length > 0 &&
      ((/rate\s*code/i.test(verticalDim) && !/rate\s*code/i.test(horizontalDim)) ||
        (vertHasRateIds && !horizHasRateIds));

    if (useVerticalAxis) {
      const mergedVert = new Map<
        string,
        { label: string; nights: number; revenue: number }
      >();
      for (const grp of orderedVerticalGroups) {
        const nights = verticalNightsByGroup.get(grp) ?? 0;
        const revenue = Number((verticalRevByGroup.get(grp) ?? 0).toFixed(2));
        if (nights === 0 && revenue === 0) continue;
        const code = cleanVerticalRateCode(grp);
        const prev = mergedVert.get(code) || { label: grp, nights: 0, revenue: 0 };
        mergedVert.set(code, {
          label: prev.label,
          nights: prev.nights + nights,
          revenue: Number((prev.revenue + revenue).toFixed(2)),
        });
      }
      for (const [code, stats] of mergedVert.entries()) {
        const adr =
          stats.nights > 0 ? Number((stats.revenue / stats.nights).toFixed(2)) : 0;
        marketMap.set(code, { nights: stats.nights, revenue: stats.revenue });
        rows.push({
          id: `mx-${rows.length + 1}`,
          rateCode: code,
          arrival: filterFromDate || '-',
          departure: filterToDate || '-',
          fullName: stats.label,
          roomCategoryLabel: verticalDim || 'Rate Code',
          nights: stats.nights,
          revenue: stats.revenue,
          adr,
        });
      }
    } else {
      for (const code of orderedCodes) {
        const nights = totalNightsByCode.has(code)
          ? totalNightsByCode.get(code)!
          : (regionNightsByCode.get(code) ?? 0);
        const revenue = Number(
          (totalRevByCode.has(code)
            ? totalRevByCode.get(code)!
            : (regionRevByCode.get(code) ?? 0)
          ).toFixed(2)
        );
        if (nights === 0 && revenue === 0) continue;
        const adr = nights > 0 ? Number((revenue / nights).toFixed(2)) : 0;

        marketMap.set(code, { nights, revenue });
        rows.push({
          id: `mx-${rows.length + 1}`,
          rateCode: code,
          arrival: filterFromDate || '-',
          departure: filterToDate || '-',
          fullName: horizontalDim ? `${horizontalDim}: ${code}` : code,
          roomCategoryLabel: horizontalDim || 'Matrix Cross-Tab',
          nights,
          revenue,
          adr,
        });
      }
    }
  }

  let anchors: Array<{ key: string; x: number }> = [];
  let crossTabCols: Array<{ code: string; x: number }> = [];
  let grandNights = 0;
  let grandRevenue = 0;

  if (!isCrossTabMatrixReport || rows.length === 0) {
    for (const line of lines) {
      const upper = line.fullText.toUpperCase();
      if (isMatrixFooterOrBanner(line.fullText)) continue;

      if (
        upper.includes('RATE_CODE') ||
        upper.includes('RATE CODE') ||
        (upper.includes('RATE') &&
          (upper.includes('REVENUE') || upper.includes('NIGHT') || upper.includes('AMOUNT'))) ||
        (upper.includes('ARRIVAL') &&
          upper.includes('DEPARTURE') &&
          !upper.includes('CANCELL')) ||
        (upper.includes('FULL_NAME') && upper.includes('REVENUE'))
      ) {
        anchors = [];
        for (const c of line.cells) {
          const k = c.str.toUpperCase();
          if (k.includes('RATE')) anchors.push({ key: 'rateCode', x: c.x });
          else if (k.includes('ARRIVAL')) anchors.push({ key: 'arrival', x: c.x });
          else if (k.includes('DEPART')) anchors.push({ key: 'departure', x: c.x });
          else if (k.includes('FULL_NAME') || k.includes('GUEST') || k.includes('NAME'))
            anchors.push({ key: 'fullName', x: c.x });
          else if (k.includes('ROOM_CATEGORY') || k.includes('CATEGORY') || k.includes('ROOM'))
            anchors.push({ key: 'roomCategoryLabel', x: c.x });
          else if (k.includes('NIGHT')) anchors.push({ key: 'nights', x: c.x });
          else if (k.includes('REVENUE') || k.includes('AMOUNT') || k.includes('TOTAL'))
            anchors.push({ key: 'revenue', x: c.x });
          else if (k.includes('ADR')) anchors.push({ key: 'adr', x: c.x });
        }
        continue;
      }

      if (
        crossTabCols.length === 0 &&
        !DATE_TOKEN_REGEX.test(line.fullText) &&
        line.cells.length >= 2 &&
        line.cells.some((c) => /^(IDOT[A-Z0-9]+|CORP[A-Z0-9]+|RACK|BAR)$/i.test(c.str))
      ) {
        crossTabCols = line.cells
          .filter((c) => /^[A-Za-z0-9_-]{3,16}$/.test(c.str))
          .map((c) => ({ code: c.str, x: c.x }));
        continue;
      }

      if (/grand\s*total|report\s*total/i.test(line.fullText)) {
        const nums = line.cells
          .map((c) => parseNumberSafe(c.str))
          .filter((n) => n > 0);
        if (nums.length >= 2) {
          grandNights = Math.round(nums[0]);
          grandRevenue = Number(nums[nums.length - 1].toFixed(2));
        } else if (nums.length === 1) {
          grandRevenue = Number(nums[0].toFixed(2));
        }
        continue;
      }

      if (isSummaryLine(line.fullText) || /^page\s+\d+/i.test(line.fullText)) {
        continue;
      }

      if (anchors.length >= 2) {
        const record: Record<string, string[]> = {};
        for (const cell of line.cells) {
          const col = findColumnByX(cell.x, anchors);
          if (col) {
            record[col] = record[col] || [];
            record[col].push(cell.str);
          }
        }

        let arrival = (record.arrival || []).join(' ').trim();
        let departure = (record.departure || []).join(' ').trim();
        let rateCode = (record.rateCode || []).join(' ').trim();
        const fullName = (record.fullName || []).join(' ').trim();
        const roomCategoryLabel = (record.roomCategoryLabel || []).join(' ').trim();
        const revenue = parseNumberSafe((record.revenue || []).join(''));
        let nights = Math.round(parseNumberSafe((record.nights || []).join('')));

        if (!arrival && rateCode) {
          const embeddedArr = rateCode.match(DATE_TOKEN_REGEX);
          if (embeddedArr) {
            arrival = embeddedArr[0];
            rateCode = rateCode.replace(embeddedArr[0], '').trim();
          }
        }
        if (!departure && arrival) {
          const pair = arrival.match(DATE_GLOBAL_REGEX);
          if (pair && pair.length >= 2) {
            arrival = pair[0] || arrival;
            departure = pair[1] || '';
          }
        }

        if (!nights && arrival && departure) {
          nights = diffDaysSafe(arrival, departure);
        }

        if ((rateCode || fullName) && (revenue !== 0 || nights > 0)) {
          const safeNights = Math.max(0, nights);
          const adr = safeNights > 0 ? Number((revenue / safeNights).toFixed(2)) : 0;
          rows.push({
            id: `mx-${rows.length + 1}`,
            rateCode: rateCode || 'STANDARD',
            arrival: arrival || filterFromDate || '-',
            departure: departure || filterToDate || '-',
            fullName: fullName || rateCode || '-',
            roomCategoryLabel: roomCategoryLabel || '-',
            nights: safeNights,
            revenue,
            adr,
          });

          const segKey = rateCode || 'General';
          const prev = marketMap.get(segKey) || { nights: 0, revenue: 0 };
          marketMap.set(segKey, {
            nights: prev.nights + safeNights,
            revenue: Number((prev.revenue + revenue).toFixed(2)),
          });
        }
        continue;
      }

      const dates = line.fullText.match(DATE_GLOBAL_REGEX) || [];
      if (dates.length >= 2) {
        const nums = (line.fullText.match(/-?\d[\d,]*\.\d{2}-?/g) || []).map((m) =>
          parseNumberSafe(m)
        );
        const revenue = nums.length > 0 ? nums[nums.length - 1] : 0;
        const dArr = dates[0] || '';
        const dDep = dates[1] || '';
        const calcFromDates = diffDaysSafe(dArr, dDep);
        const nights =
          calcFromDates > 0
            ? calcFromDates
            : nums.length > 1 && nums[0] > 0 && nums[0] < 100
              ? Math.round(nums[0])
              : 1;

        const arrIdx = line.fullText.indexOf(dArr);
        const depIdx = line.fullText.indexOf(dDep, arrIdx + dArr.length);
        const rateToken =
          (arrIdx > 0 ? line.fullText.slice(0, arrIdx).trim() : '') ||
          line.cells[0]?.str ||
          'RATE';

        const tailRaw =
          depIdx >= 0
            ? line.fullText
                .slice(depIdx + dDep.length)
                .replace(/-?\d[\d,]*\.\d{2}-?/g, '')
                .trim()
            : '';
        const segments = tailRaw.split(/\s{2,}/).filter(Boolean);
        const guestToken = segments[0] || tailRaw || '-';
        const roomCategoryToken = segments.slice(1).join(' ') || 'Standard Room';

        rows.push({
          id: `mx-${rows.length + 1}`,
          rateCode: rateToken,
          arrival: dArr || '-',
          departure: dDep || '-',
          fullName: guestToken,
          roomCategoryLabel: roomCategoryToken,
          nights,
          revenue,
          adr: Number((revenue / Math.max(1, nights)).toFixed(2)),
        });

        const prev = marketMap.get(rateToken) || { nights: 0, revenue: 0 };
        marketMap.set(rateToken, {
          nights: prev.nights + nights,
          revenue: Number((prev.revenue + revenue).toFixed(2)),
        });
      } else {
        const rateCell = line.cells.find((c) =>
          /^(IDOT[A-Z0-9]+|CORP[A-Z0-9]+|[A-Z]{2,}[A-Z0-9_-]{1,14})$/.test(c.str)
        );
        const nums = line.cells
          .filter((c) => /^-?[\d,]+(?:\.\d+)?-?$/.test(c.str))
          .map((c) => parseNumberSafe(c.str));

        if (rateCell && nums.length >= 2) {
          const intNights =
            nums.find((n) => Number.isInteger(n) && n >= 0 && n < 10000) ?? 0;
          const moneyVals = nums.filter((n) => !Number.isInteger(n) || n >= 100);
          const rev =
            moneyVals.length > 0 ? moneyVals[moneyVals.length - 1] : nums[nums.length - 1];
          rows.push({
            id: `mx-${rows.length + 1}`,
            rateCode: rateCell.str,
            arrival: filterFromDate || '-',
            departure: filterToDate || '-',
            fullName: rateCell.str,
            roomCategoryLabel: 'Rate Code Summary',
            nights: Math.round(intNights),
            revenue: Number(rev.toFixed(2)),
            adr: intNights > 0 ? Number((rev / intNights).toFixed(2)) : 0,
          });
          const prev = marketMap.get(rateCell.str) || { nights: 0, revenue: 0 };
          marketMap.set(rateCell.str, {
            nights: prev.nights + Math.round(intNights),
            revenue: Number((prev.revenue + rev).toFixed(2)),
          });
        } else if (crossTabCols.length > 0 && line.cells.length >= 2) {
          const label = line.cells[0].str;
          let segNights = 0;
          let segRev = 0;
          for (let i = 1; i < line.cells.length; i++) {
            const val = parseNumberSafe(line.cells[i].str);
            if (val > 0 && val < 300 && Number.isInteger(val)) segNights += val;
            else if (val >= 300) segRev += val;
          }
          if (segRev > 0 || segNights > 0) {
            const prev = marketMap.get(label) || { nights: 0, revenue: 0 };
            marketMap.set(label, {
              nights: prev.nights + segNights,
              revenue: Number((prev.revenue + segRev).toFixed(2)),
            });
          }
        }
      }
    }
  }

  if (rows.length === 0 && marketMap.size === 0) {
    throw new Error(
      'لم يتم العثور على بيانات تقرير Matrix صالحة داخل ملف الـ PDF. تأكد من رفع تقرير Revenue Details / Matrix الصحيح. / No valid OPERA Matrix data found.'
    );
  }

  const marketSegments: MatrixSegmentRow[] = Array.from(marketMap.entries()).map(
    ([segment, stats]) => ({
      segment,
      nights: stats.nights,
      revenue: stats.revenue,
      adr: stats.nights > 0 ? Number((stats.revenue / stats.nights).toFixed(2)) : 0,
    })
  );

  const calcNights =
    rows.length > 0
      ? rows.reduce((s, r) => s + r.nights, 0)
      : marketSegments.reduce((s, m) => s + m.nights, 0);
  const calcRev = Number(
    (rows.length > 0
      ? rows.reduce((s, r) => s + r.revenue, 0)
      : marketSegments.reduce((s, m) => s + m.revenue, 0)
    ).toFixed(2)
  );
  const totalNights = grandNights || calcNights;
  const totalRevenue = grandRevenue || calcRev;
  const adr = totalNights > 0 ? Number((totalRevenue / totalNights).toFixed(2)) : 0;

  return {
    fileName,
    uploadedAt: new Date().toISOString(),
    totalNights,
    totalRevenue,
    adr,
    marketSegments,
    rows,
  };
}

function classifyJournalEntry(
  trnCode: string,
  description: string,
  note: string
): 'Room Package' | 'Upselling' | 'Other' {
  const combined = `${trnCode} ${description} ${note}`.toLowerCase();
  if (
    /\b(1055|1013|1014)\b/.test(trnCode) ||
    combined.includes('upsell') ||
    combined.includes('extra bed') ||
    combined.includes('executive suite') ||
    combined.includes('upgrade')
  ) {
    return 'Upselling';
  }
  if (
    /\b(2008|2038|2068)\b/.test(trnCode) ||
    combined.includes('na pkgs') ||
    combined.includes('package') ||
    combined.includes('breakfast') ||
    combined.includes('b/fast') ||
    combined.includes('dinner') ||
    combined.includes('lunch')
  ) {
    return 'Room Package';
  }
  return 'Other';
}

export function parseJournalFromTableRows(
  tableRows: string[][],
  fileName: string
): JournalReportData {
  const cleaned = tableRows
    .map((r) => r.map((c) => c.trim()))
    .filter((r) => r.some((c) => c.length > 0));
  if (cleaned.length === 0) {
    throw new Error(
      'لم يتم العثور على قيود يومية صالحة داخل الملف المرفوع. / No valid Journal entries found.'
    );
  }

  let headerIdx = -1;
  let cDate = -1;
  let cTime = -1;
  let cRoom = -1;
  let cName = -1;
  let cTrn = -1;
  let cDesc = -1;
  let cDebit = -1;
  let cCredit = -1;
  let cUser = -1;

  for (let i = 0; i < Math.min(20, cleaned.length); i++) {
    const u = cleaned[i].map((x) => x.toUpperCase());
    const idxTrn = u.findIndex((x) => /\b(TRN|TRANS|TRX)/.test(x));
    const idxDeb = u.findIndex((x) => /\bDEBIT\b/.test(x));
    const idxCred = u.findIndex((x) => /\bCREDIT\b/.test(x));
    if (idxTrn >= 0 || idxDeb >= 0 || idxCred >= 0) {
      headerIdx = i;
      cTrn = idxTrn;
      cDebit = idxDeb;
      cCredit = idxCred;
      cDate = u.findIndex((x) => /\bDATE\b/.test(x));
      cTime = u.findIndex((x) => /\bTIME\b/.test(x));
      cRoom = u.findIndex((x) => /\bROOM/.test(x));
      cName = u.findIndex((x) => /\bNAME\b/.test(x));
      cDesc = u.findIndex((x) => /\bDESC/.test(x));
      cUser = u.findIndex((x) => /\bUSER/.test(x));
      break;
    }
  }

  const entries: JournalEntry[] = [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 0;
  for (let i = startRow; i < cleaned.length; i++) {
    const r = cleaned[i];
    const joined = r.join(' ');
    if (/^(grand\s*total|report\s*total|sub\s*total|filter)/i.test(joined)) continue;
    const date = (cDate >= 0 ? r[cDate] : r[0]) || '';
    if (headerIdx < 0 && !DATE_TOKEN_REGEX.test(date)) continue;
    const trnCode = (cTrn >= 0 ? r[cTrn] : '') || '';
    const description = (cDesc >= 0 ? r[cDesc] : '') || joined;
    const debit = cDebit >= 0 ? parseNumberSafe(r[cDebit] || '') : 0;
    const credit = cCredit >= 0 ? Math.abs(parseNumberSafe(r[cCredit] || '')) : 0;
    const netAmount = Number((debit - credit).toFixed(2));
    if (!trnCode && debit === 0 && credit === 0) continue;

    entries.push({
      id: `jr-${entries.length + 1}`,
      date: date || '-',
      time: cTime >= 0 ? r[cTime] || '' : '',
      roomNo: cRoom >= 0 ? r[cRoom] || '' : '',
      name: cName >= 0 ? r[cName] || '' : '',
      trnCode,
      description,
      curr: 'SAR',
      debit,
      credit,
      netAmount,
      cashId: '',
      userName: cUser >= 0 ? r[cUser] || '' : '',
      note: '',
      category: classifyJournalEntry(trnCode, description, ''),
    });
  }

  if (entries.length === 0) {
    throw new Error(
      'لم يتم العثور على قيود يومية صالحة داخل الملف المرفوع. / No valid OPERA Journal transactions found.'
    );
  }

  const roomPackageTotal = Number(
    entries
      .filter((e) => e.category === 'Room Package')
      .reduce((s, e) => s + e.netAmount, 0)
      .toFixed(2)
  );
  const upsellingTotal = Number(
    entries
      .filter((e) => e.category === 'Upselling')
      .reduce((s, e) => s + e.netAmount, 0)
      .toFixed(2)
  );
  const grandNetTotal = Number(
    entries.reduce((s, e) => s + e.netAmount, 0).toFixed(2)
  );

  return {
    fileName,
    uploadedAt: new Date().toISOString(),
    entries,
    roomPackageTotal,
    upsellingTotal,
    grandNetTotal,
  };
}

export function parseJournalFromLines(
  lines: TextLine[],
  fileName: string
): JournalReportData {
  const fullDocUpper = lines.map((l) => l.fullText.toUpperCase()).join('\n');

  if (
    (fullDocUpper.includes('RATE_CODE') ||
      fullDocUpper.includes('ROOM_CATEGORY_LABEL') ||
      fullDocUpper.includes('MATRIX_REPORT')) &&
    !fullDocUpper.includes('DEBIT') &&
    !fullDocUpper.includes('TRN')
  ) {
    throw new Error(
      'تم فحص الملف وتبين أنه تقرير Matrix وليس Journal By Transaction Code. يرجى رفعه في صفحة تفاصيل الإيراد (Matrix).'
    );
  }

  const entries: JournalEntry[] = [];
  let anchors: Array<{ key: string; x: number }> = [];

  for (const line of lines) {
    const upper = line.fullText.toUpperCase();

    if (
      (upper.includes('TRN') || upper.includes('TRANS')) &&
      (upper.includes('DEBIT') || upper.includes('CREDIT') || upper.includes('NET')) &&
      upper.includes('DATE')
    ) {
      anchors = [];
      for (const c of line.cells) {
        const t = c.str.toUpperCase();
        if (t === 'DATE') anchors.push({ key: 'date', x: c.x });
        else if (t === 'TIME') anchors.push({ key: 'time', x: c.x });
        else if (t.includes('ROOM')) anchors.push({ key: 'roomNo', x: c.x });
        else if (t === 'NAME') anchors.push({ key: 'name', x: c.x });
        else if (t.includes('TRN')) anchors.push({ key: 'trnCode', x: c.x });
        else if (t.includes('DESC')) anchors.push({ key: 'description', x: c.x });
        else if (t === 'CURR') anchors.push({ key: 'curr', x: c.x });
        else if (t === 'DEBIT') anchors.push({ key: 'debit', x: c.x });
        else if (t === 'CREDIT') anchors.push({ key: 'credit', x: c.x });
        else if (t.includes('CASH')) anchors.push({ key: 'cashId', x: c.x });
        else if (t.includes('USER')) anchors.push({ key: 'userName', x: c.x });
      }
      continue;
    }

    if (isSummaryLine(line.fullText) || /^page\s+\d+/i.test(line.fullText)) {
      continue;
    }

    const startsWithDate = DATE_TOKEN_REGEX.test(line.cells[0]?.str || '');

    if (
      entries.length > 0 &&
      !startsWithDate &&
      (line.fullText.startsWith('[') ||
        /\[NA\s+Pkgs/i.test(line.fullText) ||
        (line.cells.length <= 4 &&
          !line.cells.some((c) => /-?\d[\d,]*\.\d{2}-?/.test(c.str))))
    ) {
      const prev = entries[entries.length - 1];
      prev.note = prev.note ? `${prev.note} ${line.fullText}` : line.fullText;
      prev.category = classifyJournalEntry(prev.trnCode, prev.description, prev.note);
      continue;
    }

    if (startsWithDate) {
      if (anchors.length >= 5) {
        const cols: Record<string, string[]> = {};
        for (const c of line.cells) {
          const key = findColumnByX(c.x, anchors);
          if (key) {
            cols[key] = cols[key] || [];
            cols[key].push(c.str);
          }
        }
        const debit = parseNumberSafe((cols.debit || []).join(''));
        const credit = Math.abs(parseNumberSafe((cols.credit || []).join('')));
        const netAmount = Number((debit - credit).toFixed(2));
        const trnCode = (cols.trnCode || []).join(' ').trim();
        const description = (cols.description || []).join(' ').trim();
        entries.push({
          id: `jr-${entries.length + 1}`,
          date: (cols.date || []).join(' ').trim() || line.cells[0]?.str || '',
          time: (cols.time || []).join(' ').trim(),
          roomNo: (cols.roomNo || []).join(' ').trim(),
          name: (cols.name || []).join(' ').trim(),
          trnCode,
          description,
          curr: (cols.curr || []).join(' ').trim() || 'SAR',
          debit,
          credit,
          netAmount,
          cashId: (cols.cashId || []).join(' ').trim(),
          userName: (cols.userName || []).join(' ').trim(),
          note: '',
          category: classifyJournalEntry(trnCode, description, ''),
        });
      } else {
        const dateMatch = line.fullText.match(DATE_TOKEN_REGEX);
        const timeMatch = line.fullText.match(/\b(\d{2}:\d{2})\b/);
        const trnMatch = line.fullText.match(/\b(\d{4})\b/);
        const moneyMatches = line.fullText.match(/-?\d[\d,]*\.\d{2}-?/g) || [];
        const debit = moneyMatches.length >= 1 ? parseNumberSafe(moneyMatches[0] || '') : 0;
        const credit =
          moneyMatches.length >= 2 ? Math.abs(parseNumberSafe(moneyMatches[1] || '')) : 0;
        const netAmount = Number((debit - credit).toFixed(2));
        const trnCode = trnMatch ? trnMatch[1] : '';

        const trnIdx = trnMatch ? line.fullText.indexOf(trnMatch[0]) : -1;
        const firstMoneyIdx =
          moneyMatches.length > 0 ? line.fullText.indexOf(moneyMatches[0] || '') : -1;
        const descSlice =
          trnIdx >= 0 && firstMoneyIdx > trnIdx
            ? line.fullText.slice(trnIdx + trnCode.length, firstMoneyIdx).trim()
            : line.fullText;

        const roomMatch = line.fullText.match(
          /\b\d{2}:\d{2}\s+(\d{2,4})\s+(.+?)\s+\d{4}\b/
        );
        const roomNo = roomMatch ? roomMatch[1] : line.cells[2]?.str || '';
        const guestName = roomMatch ? roomMatch[2].trim() : line.cells[3]?.str || '';

        entries.push({
          id: `jr-${entries.length + 1}`,
          date: dateMatch ? dateMatch[0] : line.cells[0]?.str || '',
          time: timeMatch ? timeMatch[1] : '',
          roomNo,
          name: guestName,
          trnCode,
          description: descSlice || line.fullText,
          curr: 'SAR',
          debit,
          credit,
          netAmount,
          cashId: '',
          userName: '',
          note: '',
          category: classifyJournalEntry(trnCode, descSlice || line.fullText, ''),
        });
      }
    }
  }

  if (entries.length === 0) {
    throw new Error(
      'لم يتم العثور على قيود يومية صالحة داخل تقرير Journal By Transaction Code. / No valid OPERA Journal transactions found.'
    );
  }

  const roomPackageTotal = Number(
    entries
      .filter((e) => e.category === 'Room Package')
      .reduce((s, e) => s + e.netAmount, 0)
      .toFixed(2)
  );
  const upsellingTotal = Number(
    entries
      .filter((e) => e.category === 'Upselling')
      .reduce((s, e) => s + e.netAmount, 0)
      .toFixed(2)
  );
  const grandNetTotal = Number(
    entries.reduce((s, e) => s + e.netAmount, 0).toFixed(2)
  );

  return {
    fileName,
    uploadedAt: new Date().toISOString(),
    entries,
    roomPackageTotal,
    upsellingTotal,
    grandNetTotal,
  };
}

function joinWrappedText(existing: string, addition: string): string {
  const cleanAdd = addition.trim();
  if (!cleanAdd) return existing;
  if (!existing) return cleanAdd;
  if (/^[a-z]/.test(cleanAdd)) {
    return `${existing}${cleanAdd}`;
  }
  return `${existing} ${cleanAdd}`;
}

export function parseCancelledFromTableRows(
  tableRows: string[][],
  fileName: string
): CancelledReportData {
  const cleaned = tableRows
    .map((r) => r.map((c) => c.trim()))
    .filter((r) => r.some((c) => c.length > 0));
  if (cleaned.length === 0) {
    throw new Error(
      'لم يتم العثور على حجوزات ملغاة صالحة داخل الملف المرفوع. / No valid Cancelled Reservations found.'
    );
  }

  let headerIdx = -1;
  let cName = -1;
  let cCancelNo = -1;
  let cArr = -1;
  let cCancelDate = -1;
  let cRms = -1;
  let cNts = -1;
  let cRateCode = -1;
  let cRateAmt = -1;
  let cLoss = -1;
  let cDeposit = -1;
  let cReason = -1;

  for (let i = 0; i < Math.min(20, cleaned.length); i++) {
    const u = cleaned[i].map((x) => x.toUpperCase());
    const idxLoss = u.findIndex((x) => /\b(REVENUE LOSS|LOSS|AMOUNT)\b/.test(x));
    const idxName = u.findIndex((x) => /\b(NAME|GUEST)\b/.test(x));
    if (idxLoss >= 0 || idxName >= 0) {
      headerIdx = i;
      cName = idxName;
      cLoss = idxLoss;
      cCancelNo = u.findIndex((x) => /\b(CANCELLATION NO|CONFIRM|CONF)\b/.test(x));
      cArr = u.findIndex((x) => /\b(ARR\.?\s*DATE|ARRIVAL)\b/.test(x));
      cCancelDate = u.findIndex((x) => /\bCANCEL\s*DATE\b/.test(x));
      cRms = u.findIndex((x) => /\b(RMS\.?|ROOMS)\b/.test(x));
      cNts = u.findIndex((x) => /\b(NTS\.?|NIGHTS)\b/.test(x));
      cRateCode = u.findIndex((x) => /\b(RATE CODE|RATE_CODE|RATE)\b/.test(x));
      cRateAmt = u.findIndex((x) => /\bRATE AMT\b/.test(x));
      cDeposit = u.findIndex((x) => /\bDEPOSIT\b/.test(x));
      cReason = u.findIndex((x) => /\b(CANCEL DESC|REASON|DESCRIPTION)\b/.test(x));
      break;
    }
  }

  const rows: CancelledReservationRow[] = [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 0;
  for (let i = startRow; i < cleaned.length; i++) {
    const r = cleaned[i];
    const joined = r.join(' ');
    if (/^(grand\s*total|report\s*total|filter|sub\s*total)/i.test(joined)) continue;
    const guestName = (cName >= 0 ? r[cName] : r[0]) || '';
    if (!guestName) continue;
    const nights = Math.max(
      1,
      Math.round(parseNumberSafe(cNts >= 0 ? r[cNts] || '' : '1')) || 1
    );
    const rooms = Math.max(
      1,
      Math.round(parseNumberSafe(cRms >= 0 ? r[cRms] || '' : '1')) || 1
    );
    const revenueLoss = Math.abs(
      Number(parseNumberSafe(cLoss >= 0 ? r[cLoss] || '' : '0').toFixed(2))
    );
    const rateAmount =
      cRateAmt >= 0 ? Number(parseNumberSafe(r[cRateAmt] || '').toFixed(2)) : 0;
    const depositPaid =
      cDeposit >= 0 ? Number(parseNumberSafe(r[cDeposit] || '').toFixed(2)) : 0;

    rows.push({
      id: `cn-${rows.length + 1}`,
      confirmationNo: (cCancelNo >= 0 ? r[cCancelNo] : '') || String(rows.length + 1),
      guestName,
      rateCode: (cRateCode >= 0 ? r[cRateCode] : '') || 'STANDARD',
      arrival: (cArr >= 0 ? r[cArr] : '') || '-',
      departure: '-',
      rooms,
      nights,
      rateAmount,
      depositPaid,
      cancelDate: (cCancelDate >= 0 ? r[cCancelDate] : '') || '',
      cancellationReason: (cReason >= 0 ? r[cReason] : '') || 'Cancelled in OPERA',
      revenueLoss,
    });
  }

  if (rows.length === 0) {
    throw new Error(
      'لم يتم العثور على حجوزات ملغاة صالحة داخل الملف المرفوع. / No valid OPERA Cancelled Reservations found.'
    );
  }

  return {
    fileName,
    uploadedAt: new Date().toISOString(),
    grandTotalRooms: rows.reduce((s, r) => s + (r.rooms ?? 1), 0),
    grandTotalNights: rows.reduce((s, r) => s + r.nights, 0),
    grandTotalRateAmt: Number(
      rows.reduce((s, r) => s + (r.rateAmount ?? 0), 0).toFixed(2)
    ),
    grandTotalLoss: Number(rows.reduce((s, r) => s + r.revenueLoss, 0).toFixed(2)),
    grandTotalDepositPaid: Number(
      rows.reduce((s, r) => s + (r.depositPaid ?? 0), 0).toFixed(2)
    ),
    rows,
  };
}

export function parseCancelledFromLines(
  lines: TextLine[],
  fileName: string
): CancelledReportData {
  const fullDocUpper = lines.map((l) => l.fullText.toUpperCase()).join('\n');

  if (
    fullDocUpper.includes('TRN. CODE') &&
    fullDocUpper.includes('DEBIT') &&
    !fullDocUpper.includes('CANCELL')
  ) {
    throw new Error(
      'تم فحص الملف وتبين أنه تقرير Journal وليس تقرير الحجوزات الملغاة (Cancelled Reservations).'
    );
  }

  const isRescancelFormat =
    (fullDocUpper.includes('CANCELLATION NO') || fullDocUpper.includes('RESCANCEL')) &&
    fullDocUpper.includes('REVENUE LOSS') &&
    (fullDocUpper.includes('ARR. DATE') || fullDocUpper.includes('ARRIVAL DATE'));

  const rows: CancelledReservationRow[] = [];
  let grandTotalRooms = 0;
  let grandTotalNights = 0;
  let grandTotalRateAmt = 0;
  let grandTotalLoss = 0;
  let grandTotalDepositPaid = 0;
  let hasGrandTotal = false;

  if (isRescancelFormat) {
    const cols = {
      xName: 22,
      xCompany: 93.4,
      xBlock: 231.2,
      xRoom: 265.7,
      xArr: 295,
      xLead: 345.4,
      xRms: 373.5,
      xNts: 404.4,
      xMkt: 421.6,
      xRateCode: 451.6,
      xRateAmt: 524.6,
      xRevLoss: 576.2,
      xDeposit: 648.9,
      xReservedBy: 699.6,
      xCancelNo: 39.2,
      xCancelDate: 107.1,
      xCancelTime: 157.1,
      xCancelledBy: 207.7,
      xCancelReason: 266.6,
      xCancelDesc: 330.6,
    };

    let currentPage = -1;
    let inPageHeader = true;
    let currentRow: (CancelledReservationRow & { _hasSubRow?: boolean }) | null = null;

    const flushCurrentRow = () => {
      if (!currentRow) return;
      const { _hasSubRow: _ignored, ...cleanRow } = currentRow;
      rows.push({
        ...cleanRow,
        guestName: cleanRow.guestName.trim() || 'Guest',
        companyOrAgent: (cleanRow.companyOrAgent || '').trim(),
        blockCode: (cleanRow.blockCode || '').trim(),
        roomType: (cleanRow.roomType || '').trim(),
        rateCode: cleanRow.rateCode.trim() || 'STANDARD',
        marketCode: (cleanRow.marketCode || '').trim(),
        reservedBy: (cleanRow.reservedBy || '').trim(),
        cancelDate: (cleanRow.cancelDate || '').trim(),
        cancelTime: (cleanRow.cancelTime || '').trim(),
        cancelledBy: (cleanRow.cancelledBy || '').trim(),
        cancelReasonCode: (cleanRow.cancelReasonCode || '').trim(),
        cancellationReason: cleanRow.cancellationReason.trim() || 'Cancelled in OPERA',
      });
      currentRow = null;
    };

    const isFooterLine = (text: string): boolean =>
      /^Filter\b/i.test(text) ||
      /^Cancel Reason\s+All\b/i.test(text) ||
      /^Room Class\s+All\b/i.test(text) ||
      /^Block Code\s+All\b/i.test(text) ||
      /^Group by\s+All\b/i.test(text) ||
      /^Sort Order\b/i.test(text) ||
      /^ALL amounts in Local Currency/i.test(text) ||
      /^Page\s+\d+\s+of\s+\d+/i.test(text) ||
      /\brescancel$/i.test(text);

    for (const line of lines) {
      if (line.page !== currentPage) {
        currentPage = line.page;
        inPageHeader = true;
      }

      const text = line.fullText;
      const upper = text.toUpperCase();
      if (isFooterLine(text)) continue;

      if (upper.includes('NAME') && upper.includes('ARR') && upper.includes('REVENUE LOSS')) {
        for (const c of line.cells) {
          const u = c.str.toUpperCase();
          if (u === 'NAME') cols.xName = c.x;
          else if (u.includes('COMPANY')) cols.xCompany = c.x;
          else if (u === 'BLOCK') cols.xBlock = c.x;
          else if (u === 'ROOM') cols.xRoom = c.x;
          else if (u.startsWith('ARR')) cols.xArr = c.x;
          else if (u === 'LEAD') cols.xLead = c.x;
          else if (u.startsWith('RMS')) cols.xRms = c.x;
          else if (u.startsWith('NTS')) cols.xNts = c.x;
          else if (u.startsWith('MKT')) cols.xMkt = c.x;
          else if (u === 'RATE') cols.xRateCode = c.x;
          else if (u.includes('RATE AMT')) cols.xRateAmt = c.x;
          else if (u.includes('REVENUE LOSS')) cols.xRevLoss = c.x;
          else if (u.includes('DEPOSIT')) cols.xDeposit = c.x;
          else if (u.includes('RESERVED')) cols.xReservedBy = c.x;
        }
        continue;
      }

      if (upper.includes('CANCELLATION NO') && upper.includes('CANCEL DATE')) {
        for (const c of line.cells) {
          const u = c.str.toUpperCase();
          if (u.includes('CANCELLATION NO')) cols.xCancelNo = c.x;
          else if (u.includes('CANCEL DATE')) cols.xCancelDate = c.x;
          else if (u.includes('CANCEL TIME')) cols.xCancelTime = c.x;
          else if (u.includes('CANCELLED BY')) cols.xCancelledBy = c.x;
          else if (u.includes('CANCEL REASON')) cols.xCancelReason = c.x;
          else if (u.includes('CANCEL DESC')) cols.xCancelDesc = c.x;
        }
        inPageHeader = false;
        continue;
      }

      if (inPageHeader) continue;

      if (/grand\s*total|report\s*total/i.test(text)) {
        flushCurrentRow();
        hasGrandTotal = true;
        for (const c of line.cells) {
          if (c.x >= cols.xRms - 8 && c.x < cols.xNts - 3) {
            grandTotalRooms = Math.round(parseNumberSafe(c.str));
          } else if (c.x >= cols.xNts - 3 && c.x < cols.xMkt - 1) {
            grandTotalNights = Math.round(parseNumberSafe(c.str));
          } else if (c.x >= cols.xRateAmt - 18 && c.x < cols.xRevLoss - 12) {
            grandTotalRateAmt = Number(parseNumberSafe(c.str).toFixed(2));
          } else if (c.x >= cols.xRevLoss - 12 && c.x < cols.xDeposit - 5) {
            grandTotalLoss = Number(parseNumberSafe(c.str).toFixed(2));
          } else if (c.x >= cols.xDeposit - 5 && c.x < cols.xReservedBy - 5) {
            grandTotalDepositPaid = Number(parseNumberSafe(c.str).toFixed(2));
          }
        }
        continue;
      }

      const arrCell = line.cells.find(
        (c) =>
          c.x >= cols.xArr - 10 &&
          c.x < cols.xLead - 8 &&
          DATE_TOKEN_REGEX.test(c.str)
      );

      if (arrCell) {
        flushCurrentRow();

        const nameParts: string[] = [];
        const compParts: string[] = [];
        let blockCode = '';
        let roomType = '';
        let arrival = arrCell.str;
        let leadTime = 0;
        let rms = 1;
        let nights = 1;
        let marketCode = '';
        let rateCode = '';
        let rateAmount = 0;
        let revenueLoss = 0;
        let depositPaid = 0;
        let reservedBy = '';

        for (const c of line.cells) {
          if (c.x < cols.xCompany - 5) {
            nameParts.push(c.str);
          } else if (c.x < cols.xBlock - 10) {
            compParts.push(c.str);
          } else if (c.x < cols.xRoom - 5) {
            blockCode = blockCode ? `${blockCode} ${c.str}` : c.str;
          } else if (c.x < cols.xArr - 5) {
            roomType = roomType ? `${roomType} ${c.str}` : c.str;
          } else if (c.x < cols.xLead - 10) {
            arrival = c.str;
          } else if (c.x < cols.xRms - 5) {
            leadTime = Math.round(parseNumberSafe(c.str));
          } else if (c.x < cols.xNts - 5) {
            rms = Math.max(1, Math.round(parseNumberSafe(c.str)));
          } else if (c.x < cols.xMkt - 2) {
            nights = Math.max(1, Math.round(parseNumberSafe(c.str)));
          } else if (c.x < cols.xRateCode - 5) {
            marketCode = marketCode ? `${marketCode} ${c.str}` : c.str;
          } else if (c.x < cols.xRateAmt - 18) {
            rateCode = rateCode ? `${rateCode} ${c.str}` : c.str;
          } else if (c.x < cols.xRevLoss - 12) {
            rateAmount = Number(parseNumberSafe(c.str).toFixed(2));
          } else if (c.x < cols.xDeposit - 5) {
            revenueLoss = Number(Math.abs(parseNumberSafe(c.str)).toFixed(2));
          } else if (c.x < cols.xReservedBy - 5) {
            depositPaid = Number(parseNumberSafe(c.str).toFixed(2));
          } else {
            reservedBy = reservedBy ? `${reservedBy} ${c.str}` : c.str;
          }
        }

        currentRow = {
          id: `cn-${rows.length + 1}`,
          confirmationNo: '',
          guestName: nameParts.join(' '),
          companyOrAgent: compParts.join(' '),
          blockCode,
          roomType,
          rateCode: rateCode || 'STANDARD',
          marketCode,
          arrival,
          departure: '-',
          leadTime,
          rooms: rms,
          nights,
          rateAmount,
          depositPaid,
          reservedBy,
          cancelDate: '',
          cancelTime: '',
          cancelledBy: '',
          cancelReasonCode: '',
          cancellationReason: '',
          revenueLoss,
          _hasSubRow: false,
        };
        continue;
      }

      if (currentRow) {
        const cancelNoCell = line.cells.find(
          (c) =>
            c.x >= cols.xCancelNo - 12 &&
            c.x < cols.xCancelDate - 10 &&
            /^\d{5,12}$/.test(c.str)
        );
        const cancelDateCell = line.cells.find(
          (c) =>
            c.x >= cols.xCancelDate - 10 &&
            c.x < cols.xCancelTime - 8 &&
            DATE_TOKEN_REGEX.test(c.str)
        );

        if (!currentRow._hasSubRow && (cancelNoCell || cancelDateCell)) {
          const descParts: string[] = [];
          for (const c of line.cells) {
            if (c.x < cols.xCancelDate - 10) {
              currentRow.confirmationNo = c.str;
            } else if (c.x < cols.xCancelTime - 8) {
              currentRow.cancelDate = c.str;
            } else if (c.x < cols.xCancelledBy - 8) {
              currentRow.cancelTime = c.str;
            } else if (c.x < cols.xCancelReason - 8) {
              currentRow.cancelledBy = currentRow.cancelledBy
                ? `${currentRow.cancelledBy} ${c.str}`
                : c.str;
            } else if (c.x < cols.xCancelDesc - 8) {
              currentRow.cancelReasonCode = currentRow.cancelReasonCode
                ? `${currentRow.cancelReasonCode} ${c.str}`
                : c.str;
            } else {
              descParts.push(c.str);
            }
          }
          currentRow.cancellationReason = descParts.join(' ').trim();
          currentRow._hasSubRow = true;
          continue;
        }

        if (!currentRow._hasSubRow) {
          for (const c of line.cells) {
            if (c.x < cols.xCompany - 5) {
              currentRow.guestName = joinWrappedText(currentRow.guestName, c.str);
            } else if (c.x < cols.xBlock - 10) {
              currentRow.companyOrAgent = joinWrappedText(
                currentRow.companyOrAgent || '',
                c.str
              );
            }
          }
        } else {
          const extraDesc = line.cells
            .filter((c) => c.x >= cols.xCancelDesc - 12)
            .map((c) => c.str)
            .join(' ')
            .trim();
          if (extraDesc) {
            currentRow.cancellationReason = joinWrappedText(
              currentRow.cancellationReason,
              extraDesc
            );
          }
        }
      }
    }

    flushCurrentRow();
  }

  if (rows.length === 0) {
    for (const line of lines) {
      const text = line.fullText;

      if (/grand\s*total|report\s*total/i.test(text)) {
        const nums = line.cells
          .map((c) => parseNumberSafe(c.str))
          .filter((n) => n > 0);
        if (nums.length >= 2) {
          grandTotalNights = Math.round(nums[0]);
          grandTotalLoss = Number(nums[nums.length - 1].toFixed(2));
          hasGrandTotal = true;
        } else if (nums.length === 1) {
          grandTotalLoss = Number(nums[0].toFixed(2));
          hasGrandTotal = true;
        }
        continue;
      }

      if (
        isSummaryLine(text) ||
        /^(confirmation|guest|revenue|total\s*nights|loss)/i.test(text)
      ) {
        continue;
      }

      const confMatch = text.match(/\b(\d{6,10})\b/);
      if (confMatch) {
        const confirmationNo = confMatch[1];
        const dates = text.match(DATE_GLOBAL_REGEX) || [];
        const moneyMatches = text.match(/\d[\d,]*\.\d{2}-?/g) || [];
        const revenueLoss =
          moneyMatches.length > 0
            ? Math.abs(parseNumberSafe(moneyMatches[moneyMatches.length - 1]))
            : 0;
        const nightsCell = line.cells.find(
          (c) => /^\d{1,2}$/.test(c.str) && Number(c.str) > 0 && Number(c.str) < 60
        );
        const calcNights = dates.length >= 2 ? diffDaysSafe(dates[0] || '', dates[1] || '') : 0;
        const nights = nightsCell ? Number(nightsCell.str) : Math.max(1, calcNights || 1);

        const rateCell = line.cells.find((c) =>
          /^(IDOT[A-Z0-9]+|CORP[A-Z0-9]+|Stay.*|RACK|BAR|Tow\s*nights)$/i.test(c.str)
        );

        const nameTokens = line.cells
          .filter(
            (c) =>
              c.str !== confirmationNo &&
              !/^\d/.test(c.str) &&
              !DATE_TOKEN_REGEX.test(c.str) &&
              c.str !== rateCell?.str
          )
          .map((c) => c.str);

        rows.push({
          id: `cn-${rows.length + 1}`,
          confirmationNo,
          guestName: nameTokens.slice(0, 3).join(' ') || 'Guest',
          rateCode: rateCell?.str || 'STANDARD',
          arrival: dates[0] || '-',
          departure: dates[1] || '-',
          nights,
          cancellationReason: nameTokens.slice(3).join(' ') || 'Cancelled in OPERA',
          revenueLoss,
        });
      }
    }
  }

  if (rows.length === 0) {
    throw new Error(
      'لم يتم العثور على حجوزات ملغاة صالحة داخل ملف الـ PDF. / No valid OPERA Cancelled Reservations found.'
    );
  }

  const summedRooms = rows.reduce((s, r) => s + (r.rooms ?? 1), 0);
  const summedNights = rows.reduce((s, r) => s + r.nights, 0);
  const summedRateAmt = Number(
    rows.reduce((s, r) => s + (r.rateAmount ?? 0), 0).toFixed(2)
  );
  const summedLoss = Number(rows.reduce((s, r) => s + r.revenueLoss, 0).toFixed(2));
  const summedDeposit = Number(
    rows.reduce((s, r) => s + (r.depositPaid ?? 0), 0).toFixed(2)
  );

  return {
    fileName,
    uploadedAt: new Date().toISOString(),
    grandTotalRooms: hasGrandTotal && grandTotalRooms > 0 ? grandTotalRooms : summedRooms,
    grandTotalNights: hasGrandTotal && grandTotalNights > 0 ? grandTotalNights : summedNights,
    grandTotalRateAmt: hasGrandTotal && grandTotalRateAmt > 0 ? grandTotalRateAmt : summedRateAmt,
    grandTotalLoss: hasGrandTotal && grandTotalLoss > 0 ? grandTotalLoss : summedLoss,
    grandTotalDepositPaid: hasGrandTotal ? grandTotalDepositPaid : summedDeposit,
    rows,
  };
}

function inferUpsellingTag(description: string, trnCode: string): string {
  const lower = `${trnCode} ${description}`.toLowerCase();
  if (lower.includes('extra bed') || trnCode === '1055') return 'Extra Bed';
  if (lower.includes('breakfast') || lower.includes('b/fast') || trnCode === '2008')
    return 'US B/FAST';
  if (lower.includes('dinner') || trnCode === '2068') return 'US DINNER';
  if (lower.includes('lunch') || trnCode === '2038') return 'US LUNCH';
  return description || 'Package';
}

export function syncComprehensiveFromReportsCore(
  matrix: MatrixReportData,
  journal: JournalReportData,
  cancelled: CancelledReportData,
  honeymoonKeywords: string[]
): ComprehensiveReportData {
  const upsellingPackages = journal.entries
    .filter(
      (e) =>
        e.category === 'Room Package' ||
        (e.category === 'Upselling' &&
          !/1013|1014|executive/i.test(`${e.trnCode} ${e.description}`))
    )
    .filter((e) => e.netAmount !== 0)
    .map((e, idx) => ({
      id: `up-${idx + 1}`,
      productDesc: `${e.description} (${e.trnCode || 'PKG'})`,
      guestName: e.name || e.description || '-',
      adults: 2,
      arrival: e.date,
      nights: 1,
      amount: e.netAmount,
      packageTag: inferUpsellingTag(e.description, e.trnCode),
    }));

  const upsellExecutiveSuite = journal.entries
    .filter(
      (e) =>
        e.category === 'Upselling' &&
        /1013|1014|executive|suite/i.test(`${e.trnCode} ${e.description}`)
    )
    .filter((e) => e.netAmount !== 0)
    .map((e, idx) => ({
      id: `ues-${idx + 1}`,
      productDesc: `${e.description} (${e.trnCode || 'UPG'})`,
      arrival: e.date,
      departure: e.date,
      quantity: 1,
      amount: e.netAmount,
    }));

  const stayAndDine = matrix.rows
    .filter((r) => /stay\s*(?:&|and)?\s*dine/i.test(`${r.rateCode} ${r.roomCategoryLabel}`))
    .map((r, idx) => ({
      id: `sd-${idx + 1}`,
      rateCode: r.rateCode,
      arrival: r.arrival,
      departure: r.departure,
      fullName: r.fullName,
      roomCategoryLabel: r.roomCategoryLabel,
      nights: r.nights,
      amount: r.revenue,
    }));

  const normalizedKeywords = Array.from(
    new Set([
      'idothhnm',
      'idothhn1',
      ...honeymoonKeywords.map((k) => k.toLowerCase().trim()).filter(Boolean),
    ])
  );
  const honeymoonersOffer = matrix.rows
    .filter((r) =>
      normalizedKeywords.some((kw) =>
        `${r.rateCode} ${r.roomCategoryLabel}`.toLowerCase().includes(kw)
      )
    )
    .map((r, idx) => ({
      id: `hm-${idx + 1}`,
      rateCode: r.rateCode,
      arrival: r.arrival,
      departure: r.departure,
      fullName: r.fullName,
      nights: r.nights,
      amount: r.revenue,
    }));

  return {
    lastSyncedAt: new Date().toISOString(),
    upsellingPackages,
    upsellExecutiveSuite,
    stayAndDine,
    honeymoonersOffer,
    reservationCancellations: {
      totalNights: cancelled.grandTotalNights,
      revenueLoss: cancelled.grandTotalLoss,
      note: `Synced from ${cancelled.fileName}`,
    },
  };
}
