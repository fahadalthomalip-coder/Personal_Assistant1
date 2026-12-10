import type {
  AppDatabase,
  DepartmentPortal,
  Opportunity,
} from '../types/system.ts';
import { parseReportInBrowser } from '../utils/operaClientParsers.ts';
import { syncComprehensiveFromReportsCore } from '../utils/operaCoreParsers.ts';

let apiAuthToken: string | null = null;

export function setApiAuthToken(token: string | null): void {
  apiAuthToken = token;
}

export function getApiAuthToken(): string | null {
  return apiAuthToken;
}

function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  if (apiAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${apiAuthToken}`);
  }
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'XMLHttpRequest');
  }
  return fetch(input, {
    ...init,
    credentials: 'include',
    headers,
  });
}

async function handleJson<T>(res: Response): Promise<T> {
  const rawText = await res.text();
  let data: Record<string, unknown> | null = null;
  if (rawText) {
    try {
      data = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    const errMsg =
      (data && typeof data.error === 'string' && data.error) ||
      `تعذر تنفيذ الطلب (${res.status}).`;
    throw new Error(errMsg);
  }
  if (!data) {
    throw new Error('استجابة الخادم غير صالحة.');
  }
  return data as T;
}

export interface StaffDirectoryResponse {
  reservationsStaff: string[];
  salesStaff: string[];
  executiveStaff: string[];
}

export interface StaffSessionInfo {
  employeeName: string;
  department: DepartmentPortal;
  token: string;
}

export async function fetchStaffDirectory(): Promise<StaffDirectoryResponse> {
  const res = await apiFetch('/api/auth/staff-directory');
  return handleJson<StaffDirectoryResponse>(res);
}

export async function fetchStaffSession(): Promise<{
  authenticated: boolean;
  employeeName?: string;
  department?: DepartmentPortal;
  token?: string;
}> {
  const res = await apiFetch('/api/auth/session');
  return handleJson(res);
}

export async function staffLoginApi(
  employeeName: string,
  department: DepartmentPortal
): Promise<StaffSessionInfo> {
  const res = await apiFetch('/api/auth/staff-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employeeName, department }),
  });
  const data = await handleJson<{
    authenticated: boolean;
    employeeName: string;
    department: DepartmentPortal;
    token: string;
  }>(res);
  setApiAuthToken(data.token);
  return {
    employeeName: data.employeeName,
    department: data.department,
    token: data.token,
  };
}

export async function staffLogoutApi(): Promise<void> {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } finally {
    setApiAuthToken(null);
  }
}

export async function fetchState(): Promise<AppDatabase> {
  const res = await apiFetch('/api/state');
  return handleJson<AppDatabase>(res);
}

export async function resetServerState(): Promise<AppDatabase> {
  const res = await apiFetch('/api/reset', { method: 'POST' });
  return handleJson<AppDatabase>(res);
}

export async function saveSettings(
  settings: Partial<AppDatabase['settings']>
): Promise<AppDatabase> {
  const res = await apiFetch('/api/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
  return handleJson<AppDatabase>(res);
}

export async function createOpportunityApi(
  payload: Partial<Opportunity>
): Promise<{ opportunity: Opportunity; state: AppDatabase }> {
  const res = await apiFetch('/api/opportunities', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function updateOpportunityApi(
  id: string,
  patch: Partial<Opportunity>
): Promise<{ opportunity: Opportunity; state: AppDatabase }> {
  const res = await apiFetch(`/api/opportunities/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  return handleJson(res);
}

export async function transferOpportunityApi(
  id: string,
  payload: { sentBy: string; fromDepartment: 'Reservations' | 'Sales'; notes: string }
): Promise<{ opportunity: Opportunity; state: AppDatabase }> {
  const res = await apiFetch(`/api/opportunities/${encodeURIComponent(id)}/transfer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function acceptTransferApi(
  id: string,
  acceptedBy: string
): Promise<{ opportunity: Opportunity; state: AppDatabase }> {
  const res = await apiFetch(
    `/api/opportunities/${encodeURIComponent(id)}/accept-transfer`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acceptedBy }),
    }
  );
  return handleJson(res);
}

export async function addFollowUpApi(
  id: string,
  payload: Record<string, unknown>
): Promise<{ opportunity: Opportunity; state: AppDatabase }> {
  const res = await apiFetch(`/api/opportunities/${encodeURIComponent(id)}/followups`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function dismissAlertApi(alertId: string): Promise<AppDatabase> {
  const res = await apiFetch('/api/alerts/dismiss', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ alertId }),
  });
  return handleJson<AppDatabase>(res);
}

export async function createPmFolioApi(
  payload: Record<string, unknown>
): Promise<{ state: AppDatabase }> {
  const res = await apiFetch('/api/pm-folios', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function updatePmFolioApi(
  id: string,
  patch: Record<string, unknown>
): Promise<{ state: AppDatabase }> {
  const res = await apiFetch(`/api/pm-folios/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  return handleJson(res);
}

export async function deletePmFolioApi(id: string): Promise<AppDatabase> {
  const res = await apiFetch(`/api/pm-folios/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return handleJson<AppDatabase>(res);
}

export async function createCalendarTaskApi(
  payload: Record<string, unknown>
): Promise<{ state: AppDatabase }> {
  const res = await apiFetch('/api/calendar-tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function updateCalendarTaskApi(
  id: string,
  patch: Record<string, unknown>
): Promise<{ state: AppDatabase }> {
  const res = await apiFetch(`/api/calendar-tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  return handleJson(res);
}

export async function deleteCalendarTaskApi(id: string): Promise<AppDatabase> {
  const res = await apiFetch(`/api/calendar-tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return handleJson<AppDatabase>(res);
}

export async function uploadReportPdfApi(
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
  report: unknown;
  comprehensiveReport?: AppDatabase['comprehensiveReport'];
  state?: AppDatabase;
}> {
  const fd = new FormData();
  fd.append('file', file);
  if (context) {
    try {
      const serialized = JSON.stringify(context);
      if (serialized.length <= 2 * 1024 * 1024) {
        fd.append('context', serialized);
      }
    } catch {
      // ignore non-serializable context
    }
  }
  const url =
    endpoint === 'matrix'
      ? `/api/reports/matrix/upload?target=${target}`
      : `/api/reports/${endpoint}/upload`;

  let res: Response | null = null;
  try {
    res = await apiFetch(url, {
      method: 'POST',
      body: fd,
      signal:
        typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
          ? AbortSignal.timeout(15000)
          : undefined,
    });
  } catch {
    res = null;
  }

  if (res) {
    const rawText = await res.text();
    let data: Record<string, unknown> | null = null;
    if (rawText) {
      try {
        data = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        data = null;
      }
    }

    if (res.ok && data && 'report' in data) {
      return data as {
        report: unknown;
        comprehensiveReport?: AppDatabase['comprehensiveReport'];
        state?: AppDatabase;
      };
    }

    if (res.status === 400 && data && typeof data.error === 'string') {
      throw new Error(data.error);
    }
  }

  // Automatic client-side fallback if network/proxy/server upload is unreachable
  const localParsed = await parseReportInBrowser(endpoint, file, target, context);
  return {
    report: localParsed.report,
    comprehensiveReport: localParsed.comprehensiveReport,
  };
}

export async function saveOperaReportApi(
  reportType: 'matrix' | 'honeymoonMatrix' | 'journal' | 'cancelled' | 'comprehensive',
  data: unknown
): Promise<AppDatabase> {
  const res = await apiFetch(`/api/reports/${encodeURIComponent(reportType)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleJson<AppDatabase>(res);
}

export async function syncComprehensiveApi(context?: {
  matrixReport: AppDatabase['matrixReport'];
  journalReport: AppDatabase['journalReport'];
  cancelledReport: AppDatabase['cancelledReport'];
  honeymoonKeywords: string[];
}): Promise<AppDatabase['comprehensiveReport']> {
  try {
    const res = await apiFetch('/api/reports/comprehensive/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: context ? JSON.stringify(context) : undefined,
      signal:
        typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
          ? AbortSignal.timeout(10000)
          : undefined,
    });
    const db = await handleJson<AppDatabase>(res);
    return db.comprehensiveReport;
  } catch (err) {
    if (context) {
      return syncComprehensiveFromReportsCore(
        context.matrixReport,
        context.journalReport,
        context.cancelledReport,
        context.honeymoonKeywords
      );
    }
    throw err;
  }
}

export async function saveComprehensiveApi(
  payload: AppDatabase['comprehensiveReport']
): Promise<AppDatabase> {
  const res = await apiFetch('/api/reports/comprehensive', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson<AppDatabase>(res);
}

export async function downloadExcelFile(
  url: string,
  filename: string,
  postBody?: unknown
): Promise<void> {
  const res = await apiFetch(
    url,
    postBody
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(postBody),
        }
      : undefined
  );
  if (!res.ok) throw new Error('تعذر تصدير ملف Excel.');
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(objectUrl);
}

export interface SourceCodeFile {
  path: string;
  content: string;
  bytes: number;
}

export interface SourceCodeBundle {
  generatedAt: string;
  fileCount: number;
  totalBytes: number;
  files: SourceCodeFile[];
}

export async function fetchSourceCodeBundle(): Promise<SourceCodeBundle> {
  const res = await apiFetch('/api/source-code');
  return handleJson<SourceCodeBundle>(res);
}
