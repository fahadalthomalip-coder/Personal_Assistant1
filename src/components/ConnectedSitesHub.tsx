import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Link2,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AppDatabase,
  ConnectedSiteCategory,
  ConnectedSiteLink,
  Language,
  Opportunity,
  SystemSettings,
} from '../types/system.ts';
import { sanitizeSafeHttpUrl } from '../utils/calculations.ts';

interface ConnectedSitesHubProps {
  db: AppDatabase;
  lang: Language;
  onSaveSettings: (patch: Partial<SystemSettings>) => Promise<void>;
  onCreateOpportunity?: (payload: Partial<Opportunity>) => Promise<void>;
}

const CATEGORY_META: Record<
  ConnectedSiteCategory,
  { ar: string; en: string }
> = {
  ai_studio: { ar: 'مواقع AI Studio', en: 'AI Studio Apps' },
  booking: { ar: 'منصات الحجز (OTA)', en: 'Booking Portals' },
  pms: { ar: 'أنظمة الفندق (OPERA / PMS)', en: 'PMS & OPERA' },
  workspace: { ar: 'Google Workspace والملفات', en: 'Workspace & Docs' },
  messaging: { ar: 'التواصل والرسائل', en: 'Messaging' },
  other: { ar: 'مواقع أخرى', en: 'Other Sites' },
};

const QUICK_PRESETS: Array<{
  nameAr: string;
  nameEn: string;
  url: string;
  category: ConnectedSiteCategory;
  notesAr: string;
  notesEn: string;
}> = [
  {
    nameAr: 'رابط المشاركة الحالي (بدون فوترة)',
    nameEn: 'Current Shared App URL (Free)',
    url: 'https://ais-pre-bsrphplkgokruhryqsegbd-711858605385.europe-west3.run.app',
    category: 'ai_studio',
    notesAr: 'الرابط المباشر لمشاركة هذا التطبيق مجاناً.',
    notesEn: 'Direct free sharing link for this application.',
  },
  {
    nameAr: 'مشاريع AI Studio',
    nameEn: 'Google AI Studio',
    url: 'https://aistudio.google.com',
    category: 'ai_studio',
    notesAr: 'للوصول إلى مشاريعك الأخرى ونسخ روابطها.',
    notesEn: 'Access your other AI Studio projects.',
  },
  {
    nameAr: 'Booking.com Extranet',
    nameEn: 'Booking.com Extranet',
    url: 'https://admin.booking.com',
    category: 'booking',
    notesAr: 'إدارة التوافر والأسعار والحجوزات الواردة.',
    notesEn: 'Manage availability, rates, and reservations.',
  },
  {
    nameAr: 'Google Drive & Sheets',
    nameEn: 'Google Drive & Sheets',
    url: 'https://drive.google.com',
    category: 'workspace',
    notesAr: 'جداول العمل وتقارير الفريق المشتركة.',
    notesEn: 'Shared spreadsheets and team documents.',
  },
  {
    nameAr: 'WhatsApp Web',
    nameEn: 'WhatsApp Web',
    url: 'https://web.whatsapp.com',
    category: 'messaging',
    notesAr: 'متابعة عروض الأسعار وتأكيدات الضيوف مباشرة.',
    notesEn: 'Follow up with guests and share quotes.',
  },
];

function getHostnameLabel(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return rawUrl;
  }
}

export function ConnectedSitesHub({
  db,
  lang,
  onSaveSettings,
  onCreateOpportunity,
}: ConnectedSitesHubProps) {
  const sites = useMemo(() => db.settings.connectedSites || [], [db.settings.connectedSites]);

  const [filterCategory, setFilterCategory] = useState<'all' | ConnectedSiteCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<ConnectedSiteCategory>('ai_studio');
  const [notesInput, setNotesInput] = useState('');
  const [pinnedInput, setPinnedInput] = useState(true);

  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredSites = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sites.filter((s) => {
      if (filterCategory !== 'all' && s.category !== filterCategory) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.url.toLowerCase().includes(q) ||
        s.notes.toLowerCase().includes(q)
      );
    });
  }, [sites, filterCategory, searchQuery]);

  const resetForm = () => {
    setEditingId(null);
    setNameInput('');
    setUrlInput('');
    setCategoryInput('ai_studio');
    setNotesInput('');
    setPinnedInput(true);
  };

  const startEdit = (site: ConnectedSiteLink) => {
    setEditingId(site.id);
    setNameInput(site.name);
    setUrlInput(site.url);
    setCategoryInput(site.category);
    setNotesInput(site.notes);
    setPinnedInput(site.pinned);
    setErrorMsg('');
    setStatusMsg('');
  };

  const persistSites = async (nextSites: ConnectedSiteLink[], successText: string) => {
    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await onSaveSettings({ connectedSites: nextSites });
      setStatusMsg(successText);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'ar'
          ? 'تعذر حفظ الروابط في السحابة.'
          : 'Failed to save connected sites.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');

    const cleanName = nameInput.trim().slice(0, 100);
    const safeUrl = sanitizeSafeHttpUrl(urlInput);

    if (!cleanName) {
      setErrorMsg(lang === 'ar' ? 'يرجى إدخال اسم الموقع.' : 'Please enter a site name.');
      return;
    }
    if (!safeUrl) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى إدخال رابط صحيح يبدأ بـ https:// أو http://.'
          : 'Please enter a valid http:// or https:// URL.'
      );
      return;
    }
    if (!editingId && sites.length >= 40) {
      setErrorMsg(
        lang === 'ar'
          ? 'تم الوصول إلى الحد الأقصى (40 موقعاً محفوظاً).'
          : 'Maximum limit of 40 saved sites reached.'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    let nextSites: ConnectedSiteLink[];

    if (editingId) {
      nextSites = sites.map((item) =>
        item.id === editingId
          ? {
              ...item,
              name: cleanName,
              url: safeUrl,
              category: categoryInput,
              notes: notesInput.trim().slice(0, 300),
              pinned: pinnedInput,
              updatedAt: nowIso,
            }
          : item
      );
    } else {
      const created: ConnectedSiteLink = {
        id: `site-${Date.now()}`,
        name: cleanName,
        url: safeUrl,
        category: categoryInput,
        notes: notesInput.trim().slice(0, 300),
        pinned: pinnedInput,
        updatedAt: nowIso,
      };
      nextSites = [created, ...sites];
    }

    await persistSites(
      nextSites,
      lang === 'ar'
        ? 'تم حفظ ربط الموقع ومزامنته مجاناً مع حسابك.'
        : 'Site link saved and synced.'
    );
    resetForm();
  };

  const handleAddPreset = async (preset: (typeof QUICK_PRESETS)[number]) => {
    const safeUrl = sanitizeSafeHttpUrl(preset.url);
    if (!safeUrl) return;
    const alreadyExists = sites.some((s) => s.url === safeUrl);
    if (alreadyExists) {
      setStatusMsg(
        lang === 'ar' ? 'هذا الموقع مضاف بالفعل في قائمتك.' : 'This site is already in your list.'
      );
      return;
    }
    if (sites.length >= 40) {
      setErrorMsg(
        lang === 'ar' ? 'تم الوصول إلى الحد الأقصى (40 موقعاً).' : 'Maximum 40 sites reached.'
      );
      return;
    }
    const created: ConnectedSiteLink = {
      id: `site-${Date.now()}`,
      name: lang === 'ar' ? preset.nameAr : preset.nameEn,
      url: safeUrl,
      category: preset.category,
      notes: lang === 'ar' ? preset.notesAr : preset.notesEn,
      pinned: true,
      updatedAt: new Date().toISOString(),
    };
    await persistSites(
      [created, ...sites],
      lang === 'ar' ? `تمت إضافة "${created.name}" وربطه بنجاح.` : `Added "${created.name}".`
    );
  };

  const handleTogglePin = async (siteId: string) => {
    const nextSites = sites.map((s) =>
      s.id === siteId ? { ...s, pinned: !s.pinned, updatedAt: new Date().toISOString() } : s
    );
    await persistSites(
      nextSites,
      lang === 'ar' ? 'تم تحديث التثبيت في الأدوات السريعة.' : 'Updated quick tools pin.'
    );
  };

  const handleDeleteSite = async (siteId: string) => {
    const nextSites = sites.filter((s) => s.id !== siteId);
    if (editingId === siteId) resetForm();
    await persistSites(
      nextSites,
      lang === 'ar' ? 'تمت إزالة الموقع من القائمة.' : 'Site removed.'
    );
  };

  const handleCopyUrl = async (siteId: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(siteId);
      setTimeout(() => setCopiedId((curr) => (curr === siteId ? null : curr)), 1800);
    } catch {
      setErrorMsg(lang === 'ar' ? 'تعذر نسخ الرابط تلقائياً.' : 'Unable to copy link.');
    }
  };

  const handleExportBridgeJson = () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      sourceReferenceDate: db.settings.referenceDate,
      connectedSites: sites,
      opportunitiesCount: db.opportunities.length,
      opportunities: db.opportunities.slice(0, 100),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Sites_And_Ops_Bridge_${db.settings.referenceDate}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMsg(
      lang === 'ar'
        ? 'تم تنزيل ملف الربط JSON لنقله أو مزامنته مع أي موقع آخر مجاناً.'
        : 'Exported JSON bridge file.'
    );
  };

  const handleImportBridgeJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setStatusMsg('');

    try {
      const text = await file.text();
      if (text.length > 2_000_000) {
        throw new Error(lang === 'ar' ? 'حجم الملف كبير جداً.' : 'File is too large.');
      }
      const parsed = JSON.parse(text) as {
        connectedSites?: unknown[];
        opportunities?: Partial<Opportunity>[];
      };

      let importedSitesCount = 0;
      let importedOppsCount = 0;

      if (Array.isArray(parsed.connectedSites)) {
        const existingUrls = new Set(sites.map((s) => s.url));
        const additions: ConnectedSiteLink[] = [];
        for (const raw of parsed.connectedSites.slice(0, 40)) {
          if (!raw || typeof raw !== 'object') continue;
          const rec = raw as Record<string, unknown>;
          const safeUrl = sanitizeSafeHttpUrl(rec.url);
          const safeName = String(rec.name ?? '').trim().slice(0, 100);
          if (!safeUrl || !safeName || existingUrls.has(safeUrl)) continue;
          existingUrls.add(safeUrl);
          additions.push({
            id: `site-${Date.now()}-${additions.length}`,
            name: safeName,
            url: safeUrl,
            category:
              typeof rec.category === 'string' && rec.category in CATEGORY_META
                ? (rec.category as ConnectedSiteCategory)
                : 'other',
            notes: String(rec.notes ?? '').trim().slice(0, 300),
            pinned: Boolean(rec.pinned),
            updatedAt: new Date().toISOString(),
          });
        }
        if (additions.length > 0) {
          const merged = [...additions, ...sites].slice(0, 40);
          await onSaveSettings({ connectedSites: merged });
          importedSitesCount = additions.length;
        }
      }

      if (Array.isArray(parsed.opportunities) && onCreateOpportunity) {
        const existingKeys = new Set(
          db.opportunities.map(
            (o) => `${o.clientName.trim().toLowerCase()}|${o.arrivalDate}|${o.departureDate}`
          )
        );
        for (const opp of parsed.opportunities.slice(0, 25)) {
          if (!opp?.clientName || !opp?.arrivalDate || !opp?.departureDate) continue;
          const key = `${opp.clientName.trim().toLowerCase()}|${opp.arrivalDate}|${opp.departureDate}`;
          if (existingKeys.has(key)) continue;
          existingKeys.add(key);
          await onCreateOpportunity(opp);
          importedOppsCount++;
        }
      }

      setStatusMsg(
        lang === 'ar'
          ? `تمت المزامنة بنجاح: ${importedSitesCount} موقعاً جديداً و${importedOppsCount} فرصة غير مكررة.`
          : `Synced ${importedSitesCount} new sites and ${importedOppsCount} opportunities.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'ar'
          ? 'تعذر قراءة ملف المزامنة JSON.'
          : 'Invalid JSON bridge file.'
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Main Header & Free Zero-Billing Overview */}
      <section className="rounded-[28px] bg-white/95 backdrop-blur-md border border-white/70 p-6 sm:p-8 shadow-xl text-slate-900 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#13D185]/20 text-emerald-800 flex items-center justify-center shrink-0">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                {lang === 'ar'
                  ? 'مركز ربط المواقع والمنصات (بدون فوترة)'
                  : 'Connected Sites & Free Sync Hub'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed max-w-2xl">
                {lang === 'ar'
                  ? 'اربط كافة مواقعك في AI Studio، أنظمة الحجز (OPERA / Booking)، Google Workspace، وقنوات التواصل في مكان واحد. جميع الروابط والمزامنة السحابية تعمل مجاناً بالكامل ضمن الباقة المجانية بدون الحاجة إلى حساب فوترة.'
                  : 'Connect all your AI Studio apps, booking portals, OPERA, Google Workspace, and messaging tools in one place on the free tier with zero billing required.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportBridgeJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {lang === 'ar' ? 'تصدير ربط JSON' : 'Export Bridge JSON'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>
                {lang === 'ar' ? 'استيراد من موقع آخر' : 'Import from Another Site'}
              </span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportBridgeJson}
              className="hidden"
            />
          </div>
        </div>

        {/* One-Click Free Presets */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>
              {lang === 'ar'
                ? 'إضافة سريعة لأهم المواقع والروابط:'
                : 'Quick-add common sites & links:'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.url}
                type="button"
                disabled={saving}
                onClick={() => handleAddPreset(preset)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-700 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? preset.nameAr : preset.nameEn}</span>
              </button>
            ))}
          </div>
        </div>

        {statusMsg && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm">
            {errorMsg}
          </div>
        )}

        {/* Add / Edit Connected Site Form */}
        <form
          onSubmit={handleSaveSite}
          className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-800">
              {editingId
                ? lang === 'ar'
                  ? 'تعديل رابط الموقع'
                  : 'Edit Connected Site'
                : lang === 'ar'
                ? 'إضافة موقع أو رابط جديد'
                : 'Add New Website / App Link'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'إلغاء التعديل' : 'Cancel Edit'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {lang === 'ar' ? 'اسم الموقع / المنصة' : 'Site Name'}
              </label>
              <input
                type="text"
                maxLength={100}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder={
                  lang === 'ar' ? 'مثال: موقعي في AI Studio' : 'e.g. My Other AI Studio Site'
                }
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {lang === 'ar' ? 'الرابط الكامل (URL)' : 'Full URL'}
              </label>
              <input
                type="text"
                dir="ltr"
                maxLength={500}
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm text-left"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {lang === 'ar' ? 'التصنيف' : 'Category'}
              </label>
              <select
                value={categoryInput}
                onChange={(e) => setCategoryInput(e.target.value as ConnectedSiteCategory)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              >
                {(Object.keys(CATEGORY_META) as ConnectedSiteCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_META[cat][lang]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {lang === 'ar' ? 'ملاحظات الاستخدام (اختياري)' : 'Notes (optional)'}
              </label>
              <input
                type="text"
                maxLength={300}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder={
                  lang === 'ar'
                    ? 'مثال: بوابة الحجوزات أو رابط التقرير المشترك'
                    : 'e.g. Reservations portal or shared dashboard'
                }
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pinnedInput}
                  onChange={(e) => setPinnedInput(e.target.checked)}
                  className="w-4 h-4 accent-slate-900"
                />
                <span>
                  {lang === 'ar' ? 'تثبيت في الأدوات السريعة' : 'Pin to Quick Tools'}
                </span>
              </label>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#13D185] hover:brightness-95 disabled:opacity-60 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {saving
                    ? lang === 'ar'
                      ? 'جاري الحفظ...'
                      : 'Saving...'
                    : editingId
                    ? lang === 'ar'
                      ? 'تحديث وحفظ'
                      : 'Update & Save'
                    : lang === 'ar'
                    ? 'حفظ وربط الموقع'
                    : 'Save & Connect'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Saved Connected Sites List */}
      <section className="rounded-[28px] bg-white/95 backdrop-blur-md border border-white/70 p-6 sm:p-8 shadow-xl text-slate-900 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-slate-700" />
            <h3 className="font-display text-lg font-bold">
              {lang === 'ar' ? 'المواقع المربوطة حالياً' : 'Connected Sites'}
            </h3>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              ({filteredSites.length} / 40)
            </span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'ar' ? 'بحث في المواقع...' : 'Search connected sites...'}
              className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
            />
          </div>
        </div>

        {/* Category Filter Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFilterCategory('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
              filterCategory === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {lang === 'ar' ? 'الكل' : 'All'}
          </button>
          {(Object.keys(CATEGORY_META) as ConnectedSiteCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                filterCategory === cat
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {CATEGORY_META[cat][lang]}
            </button>
          ))}
        </div>

        {filteredSites.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 space-y-2">
            <p>
              {lang === 'ar'
                ? 'لا توجد مواقع مضافة بعد ضمن هذا التصنيف. يمكنك إضافة أي رابط بالأعلى أو استخدام الإضافة السريعة.'
                : 'No connected sites yet. Add a URL above or use a quick preset.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSites.map((site) => {
              const safeHref = sanitizeSafeHttpUrl(site.url);
              return (
                <div
                  key={site.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-3 shadow-xs hover:shadow-md transition-shadow"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-emerald-700">
                          {CATEGORY_META[site.category][lang]}
                        </div>
                        <h4 className="font-display font-bold text-base text-slate-900 truncate">
                          {site.name}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTogglePin(site.id)}
                        title={
                          site.pinned
                            ? lang === 'ar'
                              ? 'إزالة التثبيت'
                              : 'Unpin'
                            : lang === 'ar'
                            ? 'تثبيت في الأدوات السريعة'
                            : 'Pin to Quick Tools'
                        }
                        className={`p-1.5 rounded-lg cursor-pointer shrink-0 ${
                          site.pinned
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                        }`}
                      >
                        {site.pinned ? (
                          <Pin className="w-4 h-4" />
                        ) : (
                          <PinOff className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    <div
                      dir="ltr"
                      className="text-xs text-slate-500 font-mono truncate text-left"
                      title={site.url}
                    >
                      {getHostnameLabel(site.url)}
                    </div>

                    {site.notes && (
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                        {site.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    {safeHref ? (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'فتح الموقع' : 'Open Site'}</span>
                      </a>
                    ) : (
                      <span className="text-xs text-rose-600">
                        {lang === 'ar' ? 'رابط غير صالح' : 'Invalid URL'}
                      </span>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(site.id, site.url)}
                        title={lang === 'ar' ? 'نسخ الرابط' : 'Copy URL'}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                      >
                        {copiedId === site.id ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(site)}
                        title={lang === 'ar' ? 'تعديل' : 'Edit'}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSite(site.id)}
                        title={lang === 'ar' ? 'حذف' : 'Delete'}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
