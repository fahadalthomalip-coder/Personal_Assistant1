import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  Layers,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { fetchSourceCodeBundle, type SourceCodeBundle } from '../api/client.ts';
import type { Language } from '../types/system.ts';

interface SourceCodeModalProps {
  lang: Language;
  isAuthenticated: boolean;
  onClose: () => void;
}

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to textarea selection copy inside restricted iframes
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function formatKb(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function SourceCodeModal({
  lang,
  isAuthenticated,
  onClose,
}: SourceCodeModalProps) {
  const [bundle, setBundle] = useState<SourceCodeBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [viewMode, setViewMode] = useState<'single' | 'combined'>('single');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedState, setCopiedState] = useState<'none' | 'all' | 'file'>('none');

  const loadCode = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      if (!isAuthenticated) {
        throw new Error(
          lang === 'ar'
            ? 'يرجى تسجيل الدخول لعرض كود الموقع.'
            : 'Please sign in to access the site source code.'
        );
      }
      const data = await fetchSourceCodeBundle();
      setBundle(data);
      setSelectedPath((prev) =>
        prev && data.files.some((f) => f.path === prev)
          ? prev
          : data.files[0]?.path || ''
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'ar'
          ? 'تعذر تحميل ملفات كود الموقع.'
          : 'Unable to load source code bundle.'
      );
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, lang]);

  useEffect(() => {
    loadCode();
  }, [loadCode]);

  const filteredFiles = useMemo(() => {
    if (!bundle) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return bundle.files;
    return bundle.files.filter((f) => f.path.toLowerCase().includes(q));
  }, [bundle, searchQuery]);

  const activeFile = useMemo(() => {
    if (!bundle) return null;
    return (
      bundle.files.find((f) => f.path === selectedPath) ||
      filteredFiles[0] ||
      bundle.files[0] ||
      null
    );
  }, [bundle, filteredFiles, selectedPath]);

  const combinedText = useMemo(() => {
    if (!bundle) return '';
    return bundle.files
      .map(
        (file) =>
          `// ============================================================\n// FILE: ${file.path} (${formatKb(file.bytes)})\n// ============================================================\n${file.content}`
      )
      .join('\n\n');
  }, [bundle]);

  const handleCopyAll = async () => {
    if (!combinedText) return;
    const ok = await copyTextSafely(combinedText);
    if (ok) {
      setCopiedState('all');
      setTimeout(() => setCopiedState('none'), 2200);
    } else {
      setErrorMsg(
        lang === 'ar'
          ? 'تعذر النسخ التلقائي من المتصفح، يمكنك استخدام زر التنزيل أو التحديد المباشر من الوضع المجمّع.'
          : 'Clipboard blocked; please use Download or copy from Combined View.'
      );
    }
  };

  const handleCopyFile = async () => {
    if (!activeFile) return;
    const ok = await copyTextSafely(activeFile.content);
    if (ok) {
      setCopiedState('file');
      setTimeout(() => setCopiedState('none'), 2200);
    } else {
      setErrorMsg(
        lang === 'ar'
          ? 'تعذر النسخ التلقائي لهذا الملف.'
          : 'Unable to copy file.'
      );
    }
  };

  const handleDownloadTxt = () => {
    if (!combinedText) return;
    const blob = new Blob([combinedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Full_Site_Source_Code.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="source-code-modal-title"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
    >
      <div className="w-full max-w-6xl h-[88vh] rounded-[28px] bg-[#16191D] text-slate-100 border border-white/15 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 bg-[#1E2228] border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#13D185]/20 text-[#13D185] flex items-center justify-center shrink-0">
              <Code2 className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="source-code-modal-title"
                className="font-display text-lg sm:text-xl font-bold text-white"
              >
                {lang === 'ar'
                  ? 'كود الموقع بالكامل'
                  : 'Complete Site Source Code'}
              </h2>
              {bundle && (
                <div className="text-xs text-slate-400 tabular-nums mt-0.5">
                  {lang === 'ar'
                    ? `${bundle.fileCount} ملفاً برمجياً · الحجم الإجمالي ${formatKb(bundle.totalBytes)}`
                    : `${bundle.fileCount} source files · ${formatKb(bundle.totalBytes)} total`}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!combinedText || loading}
              onClick={handleCopyAll}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#13D185] hover:brightness-95 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {copiedState === 'all' ? (
                <Check className="w-4 h-4" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>
                {copiedState === 'all'
                  ? lang === 'ar'
                    ? 'تم نسخ الكود بالكامل ✓'
                    : 'All Code Copied ✓'
                  : lang === 'ar'
                  ? 'نسخ الكود بالكامل'
                  : 'Copy All Code'}
              </span>
            </button>

            <button
              type="button"
              disabled={!activeFile || loading}
              onClick={handleCopyFile}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              {copiedState === 'file' ? (
                <Check className="w-3.5 h-3.5 text-[#13D185]" />
              ) : (
                <FileCode2 className="w-3.5 h-3.5" />
              )}
              <span>
                {copiedState === 'file'
                  ? lang === 'ar'
                    ? 'تم نسخ الملف ✓'
                    : 'File Copied ✓'
                  : lang === 'ar'
                  ? 'نسخ الملف الحالي'
                  : 'Copy Current File'}
              </span>
            </button>

            <button
              type="button"
              disabled={!combinedText || loading}
              onClick={handleDownloadTxt}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {lang === 'ar' ? 'تنزيل (.txt)' : 'Download (.txt)'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Source Code Modal"
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* View Mode & Search Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 bg-[#191C21] border-b border-white/10">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode('single')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                viewMode === 'single'
                  ? 'bg-white text-slate-900'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'ملف محدد' : 'Single File'}</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('combined')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                viewMode === 'combined'
                  ? 'bg-white text-slate-900'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                {lang === 'ar' ? 'عرض كل الملفات مجمّعة' : 'Combined Bundle View'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative w-56 sm:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="text"
                dir="ltr"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'ar' ? 'ابحث باسم الملف...' : 'Filter files...'
                }
                className="w-full ps-8 pe-3 py-1.5 rounded-lg bg-black/30 border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 text-left"
              />
            </div>
            <button
              type="button"
              onClick={loadCode}
              title={lang === 'ar' ? 'تحديث' : 'Refresh'}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Body */}
        {errorMsg && (
          <div className="mx-5 mt-3 p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs flex items-center justify-between gap-3">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={loadCode}
              className="px-3 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 text-white font-semibold cursor-pointer whitespace-nowrap"
            >
              {lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
            {lang === 'ar'
              ? 'جاري تجهيز وتجميع كافة ملفات الكود...'
              : 'Loading all project source files...'}
          </div>
        ) : (
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12">
            {/* File Sidebar */}
            <aside className="md:col-span-4 lg:col-span-3 border-b md:border-b-0 md:border-e border-white/10 overflow-y-auto bg-[#13161A] p-2.5 space-y-1 max-h-48 md:max-h-none">
              {filteredFiles.map((file) => {
                const isActive = viewMode === 'single' && activeFile?.path === file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => {
                      setSelectedPath(file.path);
                      setViewMode('single');
                    }}
                    dir="ltr"
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#13D185]/20 text-[#13D185] font-semibold'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <span className="truncate font-mono">{file.path}</span>
                    <span className="text-[10px] text-slate-500 tabular-nums shrink-0">
                      {formatKb(file.bytes)}
                    </span>
                  </button>
                );
              })}
            </aside>

            {/* Code Display Pane */}
            <div className="md:col-span-8 lg:col-span-9 min-h-0 flex flex-col bg-[#0F1114]">
              <div className="px-4 py-2 bg-[#16191D] border-b border-white/10 flex items-center justify-between text-xs text-slate-400">
                <span dir="ltr" className="font-mono text-slate-200 truncate">
                  {viewMode === 'combined'
                    ? lang === 'ar'
                      ? `الكود المجمّع (${bundle?.fileCount || 0} ملف)`
                      : `Combined Bundle (${bundle?.fileCount || 0} files)`
                    : activeFile?.path || ''}
                </span>
                {viewMode === 'single' && activeFile && (
                  <span className="tabular-nums text-[11px] text-slate-500 shrink-0">
                    {activeFile.content.split('\n').length}{' '}
                    {lang === 'ar' ? 'سطر' : 'lines'}
                  </span>
                )}
              </div>

              <textarea
                readOnly
                dir="ltr"
                value={viewMode === 'combined' ? combinedText : activeFile?.content || ''}
                onFocus={(e) => e.currentTarget.select()}
                aria-label="Source code content"
                className="flex-1 w-full p-4 bg-[#0F1114] text-slate-200 font-mono text-xs leading-relaxed resize-none focus:outline-none text-left selection:bg-[#13D185]/30"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
