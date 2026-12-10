import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Printer,
  Save,
  Square,
} from 'lucide-react';
import type {
  DepartmentPortal,
  Language,
  PortalView,
  SystemSettings,
  WorksheetState,
} from '../types/system.ts';

interface ProjectWorksheetSectionProps {
  settings: SystemSettings;
  portal: DepartmentPortal;
  lang: Language;
  mode: 'home_card' | 'full_page';
  onSaveSettings: (patch: Partial<SystemSettings>) => Promise<void>;
  onNavigateView?: (view: PortalView) => void;
}

interface WorksheetExercise {
  id: string;
  dept: { ar: string; en: string };
  task: { ar: string; en: string };
  criteria: { ar: string; en: string };
  targetView: PortalView;
}

const EXERCISES: WorksheetExercise[] = [
  {
    id: 'ex-1',
    dept: { ar: 'الحجوزات', en: 'Reservations' },
    task: {
      ar: 'افتح «إدخال فرصة / تسعيرة»، جرّب تسعيرة في وضع «الحاسبة السريعة» لـ 3 ليالٍ، ثم حوّلها إلى فرصة مسجلة.',
      en: 'Open New Opportunity, test a 3-night quote in Quick Quote mode, then convert it to a registered opportunity.',
    },
    criteria: {
      ar: 'ظهور الإجمالي شامل 15% VAT و2.5% بلدية وظهور الفرصة برقم ICT-XXXX في سجل الفرص.',
      en: 'Grand total includes 15% VAT & 2.5% municipality fee and ICT-XXXX appears in Opportunities Log.',
    },
    targetView: 'new_opportunity',
  },
  {
    id: 'ex-2',
    dept: { ar: 'الحجوزات', en: 'Reservations' },
    task: {
      ar: 'من «سجل الفرص»، حوّل إحدى الفرص إلى حالة Confirmed دون إدخال رقم OPERA مسبقاً.',
      en: 'In Opportunities Log, change a record to Confirmed without an existing OPERA number.',
    },
    criteria: {
      ar: 'ظهور نافذة تطلب إدخال رقم تأكيد OPERA قبل السماح بالحفظ.',
      en: 'OPERA confirmation modal prompts for a valid confirmation number before saving.',
    },
    targetView: 'opportunities',
  },
  {
    id: 'ex-3',
    dept: { ar: 'الحجوزات ← المبيعات', en: 'Reservations → Sales' },
    task: {
      ar: 'حوّل فرصة إلى Sent to Sales مع كتابة ملاحظة، ثم انتقل لبوابة «قسم المبيعات» وأكّد استلامها.',
      en: 'Transfer an opportunity to Sent to Sales with notes, then switch to Sales portal and accept it.',
    },
    criteria: {
      ar: 'اختفاء الطلب من قائمة الانتظار في المبيعات وتحديث القسم المسؤول إلى Sales.',
      en: 'Transfer leaves pending queue and updates department to Sales.',
    },
    targetView: 'opportunities',
  },
  {
    id: 'ex-4',
    dept: { ar: 'المبيعات', en: 'Sales' },
    task: {
      ar: 'افتح صفحة «أسعار فنادق الطائف» واختر تواريخ دخول ومغادرة جديدة ثم اضغط «عرض الأسعار».',
      en: 'Open Taif Hotel Rates, pick new check-in/check-out dates, and click Fetch Rates.',
    },
    criteria: {
      ar: 'ظهور جدول مقارنة الفنادق بالريال السعودي مع تمييز صف فندقنا المرجعي.',
      en: 'Comparison table loads in SAR with Our Property row highlighted.',
    },
    targetView: 'taif_rates',
  },
  {
    id: 'ex-5',
    dept: { ar: 'الحجوزات / الإدارة', en: 'Reservations / Executive' },
    task: {
      ar: 'في «لوحة المعلومات»، اختر تاريخاً على التقويم وأضف «تنبيه مشرف لموظف» بأولوية عاجلة.',
      en: 'On Dashboard, pick a calendar date and add an urgent Supervisor Alert for a team member.',
    },
    criteria: {
      ar: 'ظهور نقطة برتقالية على التاريخ وظهور التنبيه في أجندة التاريخ المحدد والتنبيهات الذكية.',
      en: 'Amber dot appears on calendar day and directive shows in Selected Date Agenda & Smart Alerts.',
    },
    targetView: 'dashboard',
  },
  {
    id: 'ex-6',
    dept: { ar: 'التقارير / الإدارة', en: 'Reports / Executive' },
    task: {
      ar: 'افتح «التقرير الشامل الموحّد» واضغط «مزامنة فورية» ثم فعّل «وضع التعديل المباشر» واحفظ تعديلاً.',
      en: 'Open Comprehensive Report, click Sync Reports, enable Direct Edit Mode, and save a change.',
    },
    criteria: {
      ar: 'تحديث وقت آخر مزامنة وحفظ التعديلات في السحابة بنجاح.',
      en: 'Last synced timestamp updates and edits persist to Firestore.',
    },
    targetView: 'comprehensive',
  },
  {
    id: 'ex-7',
    dept: { ar: 'الجميع', en: 'All Teams' },
    task: {
      ar: 'اضغط Ctrl+K واطلب من المساعد: «صياغة رسالة واتساب لمتابعة ICT-1003».',
      en: 'Press Ctrl+K and ask Assistant to draft a WhatsApp follow-up for ICT-1003.',
    },
    criteria: {
      ar: 'ظهور مسودة رسالة جاهزة مع زر Copy لنسخها مباشرة.',
      en: 'Draft reply appears with a working Copy button.',
    },
    targetView: 'assistant',
  },
];

const HEADER_ITEMS = [
  {
    name: { ar: 'الملف الشخصي والقلم (⋮)', en: 'Profile Avatar, Pencil & Menu (⋮)' },
    location: { ar: 'يمين الشريط العلوي', en: 'Top Header Start' },
    desc: {
      ar: 'تعديل اسم القسم، العبارة الترحيبية التلقائية (AUTO_DAILY)، والهدف اليومي، إضافة إلى النسخ الاحتياطي Excel واستعادة الافتراضي.',
      en: 'Edit profile name, daily greeting (AUTO_DAILY), daily target, Excel backup export, and reset defaults.',
    },
  },
  {
    name: { ar: 'مبدّل البوابات الثلاث', en: '3-Portal Switcher' },
    location: { ar: 'منتصف الشريط العلوي', en: 'Top Header Center' },
    desc: {
      ar: 'التنقل المستقل بين بوابة قسم الحجوزات، قسم المبيعات، والإدارة التنفيذية مع تصفية التبويبات تلقائياً.',
      en: 'Switch independently between Reservations, Sales, and Executive portals with scoped navigation.',
    },
  },
  {
    name: { ar: 'اللغة + المساعد (Ctrl+K) + فرصة جديدة', en: 'Language + Assistant (Ctrl+K) + Quick Add' },
    location: { ar: 'يسار الشريط العلوي', en: 'Top Header End' },
    desc: {
      ar: 'تبديل اللغة والاتجاه (عربي/EN)، فتح المساعد التنفيذي بالاختصار أو النقر، وفتح نموذج إدخال فرصة أو قاعة مباشرة.',
      en: 'Toggle Arabic/English RTL-LTR, launch Executive Assistant via Ctrl+K, and open New Opportunity/Hall form.',
    },
  },
];

const DASHBOARD_TILES = [
  {
    name: { ar: 'بطاقة الساعة الداكنة (توقيت الرياض)', en: 'Dark Clock Tile (Riyadh Time)' },
    desc: {
      ar: 'تعرض التوقيت الحي Asia/Riyadh، والنقر عليها يفتح مؤقت التركيز للمكالمات (15 / 25 / 45 دقيقة) مع وقت نهاية الوردية.',
      en: 'Displays live Asia/Riyadh clock and opens the Focus & Shift Timer modal (15 / 25 / 45 min).',
    },
  },
  {
    name: { ar: 'البطاقة السماوية (حجوزات اليوم / المحوّلات)', en: 'Sky Blue Tile (Bookings / Transfers)' },
    desc: {
      ar: 'تلخص المؤكد ووصول اليوم في الحجوزات، أو الطلبات المحوّلة والقاعات في المبيعات، وتنقل مباشرة للصفحة المعنية.',
      en: 'Summarizes confirmed bookings & arrivals (Reservations) or pending transfers & halls (Sales).',
    },
  },
  {
    name: { ar: 'البطاقة البنفسجية (المتابعة والتنبيهات)', en: 'Lavender Tile (Follow-Ups & Alerts)' },
    desc: {
      ar: 'تعرض عداد المتابعات المتأخرة والمستحقة اليوم مقارنة بالتاريخ المرجعي وتنقل لصفحة المتابعة.',
      en: 'Shows overdue and due-today counts against reference date and opens Follow-Up & Alerts.',
    },
  },
  {
    name: { ar: 'بطاقة التقويم التفاعلية البيضاء', en: 'Interactive Calendar Card' },
    desc: {
      ar: 'تُظهر نقاط نشاط خضراء (وصول/متابعة/PM) وبرتقالية (تنبيه مشرف/مهمة)، وتحدّث أجندة التاريخ المحدد عند النقر.',
      en: 'Shows green (arrivals/PM) and amber (supervisor alerts/tasks) activity dots and filters the agenda below.',
    },
  },
  {
    name: { ar: 'بطاقة الأدوات السريعة الداكنة', en: 'Quick Tools Dark Tile' },
    desc: {
      ar: 'تفتح نافذة وصول سريع إلى: الحاسبة السريعة، ورقة Upselling، المساعد التنفيذي، والنسخة الاحتياطية Excel.',
      en: 'Launches Quick Quote, Upselling Sheet, Executive Assistant, and Full Excel Backup.',
    },
  },
  {
    name: { ar: 'البطاقة الخضراء الطولية (الإيراد والهدف)', en: 'Emerald Anchor Tile (Revenue & Target)' },
    desc: {
      ar: 'تعرض إيراد Matrix وADR وشريط التقدم نحو الهدف اليومي وإجمالي Upselling، وتنقل للتقرير الشامل أو أسعار الطائف.',
      en: 'Displays Matrix revenue, ADR, daily target progress bar, and Upselling total.',
    },
  },
];

const PAGES_GUIDE: Array<{
  view: PortalView;
  title: { ar: string; en: string };
  portals: { ar: string; en: string };
  summary: { ar: string; en: string };
}> = [
  {
    view: 'new_opportunity',
    title: { ar: 'إدخال فرصة / تسعيرة + تسجيل قاعة', en: 'New Opportunity & Quote / Direct Meeting' },
    portals: { ar: 'الحجوزات · المبيعات', en: 'Reservations · Sales' },
    summary: {
      ar: 'تبديل بين تسجيل فرصة كاملة (ICT-XXXX) والحاسبة السريعة، مع حساب تلقائي لليالي الغرف و15% VAT و2.5% رسوم بلدية وADR.',
      en: 'Switch between Full Opportunity and Quick Quote with automatic Room Nights, 15% VAT, 2.5% municipality fee, and ADR.',
    },
  },
  {
    view: 'opportunities',
    title: { ar: 'سجل الفرص', en: 'Opportunities Log' },
    portals: { ar: 'جميع البوابات', en: 'All Portals' },
    summary: {
      ar: 'بحث وفلاتر متقدمة، تحويل إلى المبيعات مع ملاحظات، فرض رقم OPERA عند التأكيد، استعادة المحذوفات، وتصدير Excel.',
      en: 'Search & multi-filter table, Transfer to Sales workflow, mandatory OPERA # validation, soft-delete restore, and Excel export.',
    },
  },
  {
    view: 'followups',
    title: { ar: 'المتابعة والتنبيهات', en: 'Follow-Ups & Alerts' },
    portals: { ar: 'جميع البوابات', en: 'All Portals' },
    summary: {
      ar: 'لوحة تنبيهات موحدة، إدارة مهام التقويم وتنبيهات المشرفين للموظفين، وتوثيق قنوات التواصل (هاتف/واتساب/بريد/اجتماع).',
      en: 'Unified smart alerts, calendar tasks & supervisor employee alerts, and multi-channel follow-up logging.',
    },
  },
  {
    view: 'matrix',
    title: { ar: 'تفاصيل الإيراد (Matrix) و Honeymoon', en: 'Revenue Matrix & Honeymoon Package' },
    portals: { ar: 'الحجوزات · الإدارة التنفيذية', en: 'Reservations · Executive' },
    summary: {
      ar: 'استيراد ملفات OPERA Matrix PDF وتحليل قطاعات السوق وعزل باقات شهر العسل عبر كلمات البحث المخصصة وتصدير Excel.',
      en: 'Import OPERA Matrix PDFs, inspect market segments, isolate Honeymoon rate codes, and export Excel.',
    },
  },
  {
    view: 'packages',
    title: { ar: 'Room Packages & Upselling و Revenue Loss', en: 'Packages/Upselling & Revenue Loss' },
    portals: { ar: 'الحجوزات · الإدارة التنفيذية', en: 'Reservations · Executive' },
    summary: {
      ar: 'فحص Journal By Trn. Code PDF (أكواد 2008/2038/2068 و1055/1013/1014) وتحليل الحجوزات الملغاة وخسائر الإيراد.',
      en: 'Parse Journal By Trn. Code PDFs and Cancelled Reservations PDFs to track upselling vs. revenue loss.',
    },
  },
  {
    view: 'comprehensive',
    title: { ar: 'التقرير الشامل الموحّد (ورقة Upselling)', en: 'Comprehensive Report (Upselling Sheet)' },
    portals: { ar: 'الحجوزات · الإدارة التنفيذية', en: 'Reservations · Executive' },
    summary: {
      ar: 'تجميع 5 أقسام رسمية في صفحة واحدة مع مزامنة فورية، وضع تعديل مباشر، طباعة أفقية (صفحة واحدة)، وتصدير Excel مطابق للنموذج.',
      en: '5-section Upselling sheet with instant sync, direct edit mode, 1-page landscape print, and formal Excel export.',
    },
  },
  {
    view: 'pm_folios',
    title: { ar: 'المحافظ الإلكترونية (PM)', en: 'Opera PM Folios' },
    portals: { ar: 'جميع البوابات', en: 'All Portals' },
    summary: {
      ar: 'متابعة حسابات Posting Master حسب القسم وتاريخ الاستحقاق مع تمييز المتأخرات وإغلاق سريع.',
      en: 'Track department Posting Master balances, highlight due/overdue folios, and quick-close settlements.',
    },
  },
  {
    view: 'taif_rates',
    title: { ar: 'أسعار فنادق الطائف', en: 'Taif Hotel Competitor Rates' },
    portals: { ar: 'المبيعات · الإدارة التنفيذية', en: 'Sales · Executive' },
    summary: {
      ar: 'مقارنة لحظية لأسعار المنافسين في الطائف بالريال السعودي حسب تاريخ الدخول والمغادرة وعدد البالغين.',
      en: 'Live SAR competitor benchmark in Taif by check-in/out dates and guest count.',
    },
  },
  {
    view: 'assistant',
    title: { ar: 'المساعد التنفيذي + الإعدادات', en: 'Executive Assistant & Settings' },
    portals: { ar: 'الإدارة / الحجوزات', en: 'Executive / Reservations' },
    summary: {
      ar: 'المساعد يقدم موجزاً حياً وصياغة رسائل للفرص (Ctrl+K)، والإعدادات تضبط التاريخ المرجعي والضرائب والقوائم والنسخ الاحتياطي.',
      en: 'Live briefing & WhatsApp/email drafting (Ctrl+K), plus Settings for reference date, taxes, rosters, and backups.',
    },
  },
];

function buildMarkdownExport(
  lang: Language,
  completedIds: string[],
  notes: string,
  savedAt: string
): string {
  const lines: string[] = [];
  if (lang === 'ar') {
    lines.push('# ورقة عمل: شرح واجهة المشروع والصفحات');
    lines.push(`تاريخ الحفظ: ${savedAt || new Date().toISOString()}`);
    lines.push('');
    lines.push('## أولاً: الشريط العلوي والبوابات الثلاث');
    HEADER_ITEMS.forEach((item) => {
      lines.push(`- **${item.name.ar}** (${item.location.ar}): ${item.desc.ar}`);
    });
    lines.push('');
    lines.push('## ثانياً: بطاقات لوحة المعلومات الرئيسية');
    DASHBOARD_TILES.forEach((tile) => {
      lines.push(`- **${tile.name.ar}**: ${tile.desc.ar}`);
    });
    lines.push('');
    lines.push('## ثالثاً: الصفحات التشغيلية وتقارير OPERA');
    PAGES_GUIDE.forEach((p) => {
      lines.push(`- **${p.title.ar}** (${p.portals.ar}): ${p.summary.ar}`);
    });
    lines.push('');
    lines.push('## رابعاً: التمارين التطبيقية');
    EXERCISES.forEach((ex, idx) => {
      const done = completedIds.includes(ex.id) ? 'x' : ' ';
      lines.push(`- [${done}] ${idx + 1}. (${ex.dept.ar}) ${ex.task.ar} — المعيار: ${ex.criteria.ar}`);
    });
    lines.push('');
    lines.push('## خامساً: ملاحظات الفريق');
    lines.push(notes.trim() || 'لا توجد ملاحظات مسجلة.');
  } else {
    lines.push('# Project Interface & Pages Worksheet');
    lines.push(`Saved At: ${savedAt || new Date().toISOString()}`);
    lines.push('');
    lines.push('## 1. Top Bar & 3 Department Portals');
    HEADER_ITEMS.forEach((item) => {
      lines.push(`- **${item.name.en}** (${item.location.en}): ${item.desc.en}`);
    });
    lines.push('');
    lines.push('## 2. Main Dashboard Bento Tiles');
    DASHBOARD_TILES.forEach((tile) => {
      lines.push(`- **${tile.name.en}**: ${tile.desc.en}`);
    });
    lines.push('');
    lines.push('## 3. Operational Pages & OPERA Suite');
    PAGES_GUIDE.forEach((p) => {
      lines.push(`- **${p.title.en}** (${p.portals.en}): ${p.summary.en}`);
    });
    lines.push('');
    lines.push('## 4. Practical Exercises');
    EXERCISES.forEach((ex, idx) => {
      const done = completedIds.includes(ex.id) ? 'x' : ' ';
      lines.push(`- [${done}] ${idx + 1}. (${ex.dept.en}) ${ex.task.en} — Criteria: ${ex.criteria.en}`);
    });
    lines.push('');
    lines.push('## 5. Team Notes');
    lines.push(notes.trim() || 'No notes recorded.');
  }
  return lines.join('\n');
}

export function ProjectWorksheetSection({
  settings,
  portal,
  lang,
  mode,
  onSaveSettings,
  onNavigateView,
}: ProjectWorksheetSectionProps) {
  const persisted = settings.worksheetState;
  const [expanded, setExpanded] = useState<boolean>(
    mode === 'full_page' ? true : persisted?.pinnedOnHome ?? true
  );
  const [pinnedOnHome, setPinnedOnHome] = useState<boolean>(
    persisted?.pinnedOnHome ?? true
  );
  const [completedIds, setCompletedIds] = useState<string[]>(
    persisted?.completedExerciseIds ?? []
  );
  const [notes, setNotes] = useState<string>(persisted?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState('');
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (!persisted) return;
    setPinnedOnHome(persisted.pinnedOnHome);
    setCompletedIds(persisted.completedExerciseIds || []);
    setNotes(persisted.notes || '');
    if (mode === 'home_card') {
      setExpanded(persisted.pinnedOnHome);
    }
  }, [persisted, mode]);

  const completedCount = completedIds.length;
  const totalCount = EXERCISES.length;
  const progressPct = Math.round((completedCount / totalCount) * 100);

  const canNavigateTo = useMemo(() => {
    const portalAllowed: Record<DepartmentPortal, PortalView[]> = {
      reservations: [
        'dashboard',
        'new_opportunity',
        'opportunities',
        'followups',
        'matrix',
        'packages',
        'honeymoon',
        'revenue_loss',
        'comprehensive',
        'pm_folios',
        'worksheet',
        'settings',
      ],
      sales: [
        'dashboard',
        'direct_meeting',
        'opportunities',
        'followups',
        'taif_rates',
        'pm_folios',
        'worksheet',
      ],
      executive: [
        'dashboard',
        'opportunities',
        'followups',
        'comprehensive',
        'matrix',
        'packages',
        'honeymoon',
        'revenue_loss',
        'pm_folios',
        'taif_rates',
        'assistant',
        'worksheet',
        'settings',
      ],
    };
    return new Set(portalAllowed[portal]);
  }, [portal]);

  const persistState = async (next: Partial<WorksheetState>, feedbackLabel?: string) => {
    setSaving(true);
    setSaveError('');
    setSaveFeedback('');
    try {
      const payload: WorksheetState = {
        pinnedOnHome: next.pinnedOnHome ?? pinnedOnHome,
        completedExerciseIds: next.completedExerciseIds ?? completedIds,
        notes: next.notes ?? notes,
        savedAt: new Date().toISOString(),
      };
      await onSaveSettings({ worksheetState: payload });
      setSaveFeedback(
        feedbackLabel ||
          (lang === 'ar'
            ? 'تم حفظ ورقة العمل في الصفحة الرئيسية بنجاح.'
            : 'Worksheet saved to Home Page.')
      );
      window.setTimeout(() => setSaveFeedback(''), 3000);
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
          ? 'تعذر حفظ ورقة العمل.'
          : 'Failed to save worksheet.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleExercise = async (id: string) => {
    const next = completedIds.includes(id)
      ? completedIds.filter((x) => x !== id)
      : [...completedIds, id];
    setCompletedIds(next);
    await persistState(
      { completedExerciseIds: next },
      lang === 'ar' ? 'تم تحديث التمرين وحفظه.' : 'Exercise progress saved.'
    );
  };

  const handleTogglePin = async () => {
    const nextPinned = !pinnedOnHome;
    setPinnedOnHome(nextPinned);
    if (mode === 'home_card') {
      setExpanded(nextPinned);
    }
    await persistState(
      { pinnedOnHome: nextPinned },
      nextPinned
        ? lang === 'ar'
          ? 'تم تثبيت ورقة العمل مفتوحة في الصفحة الرئيسية.'
          : 'Worksheet pinned open on Home Page.'
        : lang === 'ar'
        ? 'تم طي ورقة العمل وحفظ تفضيل العرض.'
        : 'Worksheet collapsed & saved.'
    );
  };

  const handleDownloadMarkdown = () => {
    const md = buildMarkdownExport(
      lang,
      completedIds,
      notes,
      persisted?.savedAt || new Date().toISOString()
    );
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Project_Interface_Worksheet_${settings.referenceDate}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      className={
        mode === 'full_page'
          ? 'rounded-[28px] bg-white/95 backdrop-blur-md border border-white/70 p-6 sm:p-8 shadow-xl text-slate-900 space-y-6 print-comprehensive-sheet'
          : 'rounded-[24px] bg-white/93 backdrop-blur-md border border-white/60 p-6 shadow-md text-slate-900 space-y-5'
      }
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200/80 no-print">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-700 shrink-0" />
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
              {lang === 'ar'
                ? 'ورقة عمل: شرح واجهة المشروع والصفحات'
                : 'Project Interface & Pages Worksheet'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
            <span>
              {lang === 'ar'
                ? `إنجاز التمارين: ${completedCount} / ${totalCount} (${progressPct}%)`
                : `Exercises: ${completedCount} / ${totalCount} (${progressPct}%)`}
            </span>
            {persisted?.savedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {lang === 'ar' ? 'آخر حفظ:' : 'Last saved:'}{' '}
                  {persisted.savedAt.slice(0, 16).replace('T', ' ')}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => persistState({ pinnedOnHome: true })}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>
              {saving
                ? lang === 'ar'
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : lang === 'ar'
                ? 'حفظ في الصفحة الرئيسية'
                : 'Save to Home Page'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleTogglePin}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              pinnedOnHome
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {pinnedOnHome ? (
              <BookmarkCheck className="w-3.5 h-3.5" />
            ) : (
              <Bookmark className="w-3.5 h-3.5" />
            )}
            <span>
              {pinnedOnHome
                ? lang === 'ar'
                  ? 'مثبّتة في الرئيسية'
                  : 'Pinned on Home'
                : lang === 'ar'
                ? 'تثبيت في الرئيسية'
                : 'Pin to Home'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'تنزيل ملف' : 'Download'}</span>
          </button>

          {mode === 'full_page' && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'طباعة' : 'Print'}</span>
            </button>
          )}

          {mode === 'home_card' && onNavigateView && (
            <button
              type="button"
              onClick={() => onNavigateView('worksheet')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'صفحة كاملة' : 'Full View'}</span>
            </button>
          )}

          {mode === 'home_card' && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-label={expanded ? 'Collapse worksheet' : 'Expand worksheet'}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {expanded ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'طي' : 'Collapse'}</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'عرض الورقة' : 'Expand'}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {saveFeedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2 no-print">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{saveFeedback}</span>
        </div>
      )}

      {saveError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium no-print">
          {saveError}
        </div>
      )}

      {expanded && (
        <div className="space-y-8 pt-1">
          {/* 01. Top Bar & Portals */}
          <div className="space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900">
              {lang === 'ar'
                ? '01. الشريط العلوي والبوابات الثلاث'
                : '01. Top Header & Three Department Portals'}
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-start border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-3 text-start">
                      {lang === 'ar' ? 'العنصر' : 'Element'}
                    </th>
                    <th className="py-2.5 px-3 text-start">
                      {lang === 'ar' ? 'الموقع' : 'Location'}
                    </th>
                    <th className="py-2.5 px-3 text-start">
                      {lang === 'ar' ? 'الوظيفة' : 'Function'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {HEADER_ITEMS.map((item) => (
                    <tr key={item.name.en} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                        {item.name[lang]}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-500 whitespace-nowrap">
                        {item.location[lang]}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 leading-relaxed">
                        {item.desc[lang]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 02. Dashboard Bento Grid */}
          <div className="space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900">
              {lang === 'ar'
                ? '02. بطاقات لوحة المعلومات الرئيسية'
                : '02. Main Dashboard Interactive Tiles'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4 pt-1">
              {DASHBOARD_TILES.map((tile) => (
                <div
                  key={tile.name.en}
                  className="pb-3 border-b border-slate-100 space-y-1"
                >
                  <div className="font-display text-sm font-semibold text-slate-900">
                    {tile.name[lang]}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {tile.desc[lang]}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 03. Pages Guide */}
          <div className="space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900">
              {lang === 'ar'
                ? '03. دليل الصفحات التشغيلية وتقارير OPERA'
                : '03. Operational Pages & OPERA Reports Guide'}
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-start border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-3 text-start">
                      {lang === 'ar' ? 'الصفحة' : 'Page'}
                    </th>
                    <th className="py-2.5 px-3 text-start">
                      {lang === 'ar' ? 'البوابات' : 'Portals'}
                    </th>
                    <th className="py-2.5 px-3 text-start">
                      {lang === 'ar' ? 'الشرح والمهام' : 'Description'}
                    </th>
                    {onNavigateView && (
                      <th className="py-2.5 px-3 text-start no-print">
                        {lang === 'ar' ? 'انتقال' : 'Open'}
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {PAGES_GUIDE.map((page) => {
                    const targetView =
                      page.view === 'new_opportunity' && portal === 'sales'
                        ? 'direct_meeting'
                        : page.view;
                    const available = canNavigateTo.has(targetView);
                    return (
                      <tr key={page.view} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                          {page.title[lang]}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-500 whitespace-nowrap">
                          {page.portals[lang]}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-600 leading-relaxed">
                          {page.summary[lang]}
                        </td>
                        {onNavigateView && (
                          <td className="py-2.5 px-3 whitespace-nowrap no-print">
                            {available ? (
                              <button
                                type="button"
                                onClick={() => onNavigateView(targetView)}
                                className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
                              >
                                {lang === 'ar' ? 'فتح الصفحة' : 'Open'}
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                {lang === 'ar' ? 'من بوابة أخرى' : 'Other portal'}
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 04. Interactive Practical Exercises */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-slate-900">
                {lang === 'ar'
                  ? '04. التمارين التطبيقية (قائمة التحقق القابلة للحفظ)'
                  : '04. Practical Exercises (Saveable Checklist)'}
              </h3>
              <div className="flex items-center gap-3 text-xs text-slate-600 tabular-nums">
                <span>
                  {completedCount}/{totalCount}
                </span>
                <div className="w-28 h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {EXERCISES.map((ex, idx) => {
                const checked = completedIds.includes(ex.id);
                return (
                  <div
                    key={ex.id}
                    className={`p-3.5 flex items-start justify-between gap-3 ${
                      checked ? 'bg-emerald-50/40' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleExercise(ex.id)}
                        aria-label={`Toggle exercise ${idx + 1}`}
                        className="mt-0.5 text-slate-600 hover:text-emerald-700 cursor-pointer shrink-0"
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                      <div className="space-y-1 min-w-0">
                        <div
                          className={`text-xs sm:text-sm font-semibold ${
                            checked ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          <span className="tabular-nums">{idx + 1}.</span>{' '}
                          <span className="text-slate-500 font-medium">
                            {ex.dept[lang]} ·{' '}
                          </span>
                          {ex.task[lang]}
                        </div>
                        <div className="text-xs text-slate-500">
                          {lang === 'ar' ? 'معيار التحقق:' : 'Criteria:'} {ex.criteria[lang]}
                        </div>
                      </div>
                    </div>

                    {onNavigateView && canNavigateTo.has(ex.targetView) && (
                      <button
                        type="button"
                        onClick={() => onNavigateView(ex.targetView)}
                        className="shrink-0 text-xs font-semibold text-sky-700 hover:underline cursor-pointer whitespace-nowrap no-print"
                      >
                        {lang === 'ar' ? 'تطبيق الآن' : 'Try Now'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 05. Team Notes saved to Home Page */}
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor={`worksheet-notes-${mode}`}
                className="font-display text-sm font-bold text-slate-900"
              >
                {lang === 'ar'
                  ? '05. ملاحظات الفريق المحفوظة على ورقة العمل'
                  : '05. Saved Team Notes on Worksheet'}
              </label>
              <button
                type="button"
                disabled={saving}
                onClick={() => persistState({ notes, pinnedOnHome: true })}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap no-print"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {lang === 'ar' ? 'حفظ الملاحظات في الرئيسية' : 'Save Notes to Home'}
                </span>
              </button>
            </div>
            <textarea
              id={`worksheet-notes-${mode}`}
              rows={3}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'أضف ملاحظات التشغيل أو تعليمات الوردية الخاصة بورقة العمل ثم اضغط حفظ في الصفحة الرئيسية...'
                  : 'Add operational shift notes or team instructions, then click Save to Home Page...'
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        </div>
      )}
    </section>
  );
}
