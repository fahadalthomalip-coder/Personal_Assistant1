import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AppDatabase, Language } from '../types/system.ts';
import { formatSar } from '../utils/calculations.ts';

interface SwotMotionReelModalProps {
  db: AppDatabase;
  lang: Language;
  onClose: () => void;
}

type VoiceMode = 'both' | 'ar' | 'en' | 'mute';

interface ScenePoint {
  code: string;
  arTitle: string;
  arDesc: string;
  enTitle: string;
}

interface ReelScene {
  id: string;
  chapterNo: string;
  chapterLabelAr: string;
  chapterLabelEn: string;
  accentHex: string;
  backdropImg: string;
  backdropAlt: string;
  presenterImg?: string;
  presenterAlt?: string;
  presenterGender: 'male' | 'female';
  speakerNameAr: string;
  speakerNameEn: string;
  speakerRoleAr: string;
  speakerRoleEn: string;
  titleAr: string;
  titleEn: string;
  leadAr: string;
  leadEn: string;
  durationMs: number;
  voiceAr: string;
  voiceEn: string;
  points?: ScenePoint[];
  secondaryPoints?: ScenePoint[];
}

function playEditorialChime(muted: boolean) {
  if (muted) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(554.37, now + 0.18);
    gain.gain.setValueAtTime(0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
    window.setTimeout(() => {
      ctx.close().catch(() => undefined);
    }, 450);
  } catch {
    // Ignore browser audio autoplay policies
  }
}

interface CinemaImageProps {
  src: string;
  alt: string;
  className?: string;
}

function CinemaImage({ src, alt, className = '' }: CinemaImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <div
        aria-label={alt}
        className={`bg-gradient-to-br from-[#141923] via-[#0B0F17] to-[#1A1610] ${className}`}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

const IMG_HERO_EXTERIOR = '/src/assets/images/taif_hotel_hero_exterior_1796934050062.jpg';
const IMG_DIRECTOR_LOBBY = '/src/assets/images/saudi_director_lobby_1796934050083.jpg';
const IMG_EXEC_WOMAN = '/src/assets/images/saudi_exec_woman_boardroom_1796934050173.jpg';
const IMG_ANALYST_OFFICE = '/src/assets/images/saudi_analyst_office_1796934051137.jpg';
const IMG_BANQUET_COURTYARD = '/src/assets/images/taif_resort_suite_banquet_1796934051713.jpg';
const IMG_TEAM_MEETING = '/src/assets/images/saudi_team_meeting_live_1796934052015.jpg';

export function SwotMotionReelModal({
  db,
  lang,
  onClose,
}: SwotMotionReelModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<0.9 | 1 | 1.2>(1);
  const [voiceMode, setVoiceMode] = useState<VoiceMode>('both');
  const [activeVoiceLang, setActiveVoiceLang] = useState<'ar' | 'en' | null>(null);
  const [progressPct, setProgressPct] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const activeOppsCount = useMemo(
    () => db.opportunities.filter((o) => !o.deleted).length,
    [db.opportunities]
  );
  const eventsCount = useMemo(
    () =>
      db.opportunities.filter(
        (o) => !o.deleted && o.category === 'Meetings & Events'
      ).length,
    [db.opportunities]
  );
  const matrixRev = db.matrixReport.totalRevenue || 0;
  const matrixNights = db.matrixReport.totalNights || 0;
  const matrixAdr = db.matrixReport.adr || 0;
  const cancelledLoss = db.cancelledReport.grandTotalLoss || 0;
  const upsellingTotal = db.journalReport.upsellingTotal || 0;

  const scenes: ReelScene[] = useMemo(
    () => [
      {
        id: 'intro',
        chapterNo: '01',
        chapterLabelAr: 'المقدمة التنفيذية · مشروع #02',
        chapterLabelEn: 'Executive Opening · Project #02',
        accentHex: '#C9A45C',
        backdropImg: IMG_HERO_EXTERIOR,
        backdropAlt: 'InterContinental Taif palace exterior surrounded by Sarawat mountains at twilight',
        presenterImg: IMG_DIRECTOR_LOBBY,
        presenterAlt: 'Saudi General Manager speaking in marble luxury lobby',
        presenterGender: 'male',
        speakerNameAr: 'فهد العصيمي',
        speakerNameEn: 'Fahad Al-Osaimi',
        speakerRoleAr: 'مدير عام المشروع · فندق إنتركونتيننتال الطائف',
        speakerRoleEn: 'Project Executive · InterContinental Taif',
        titleAr: 'فندق إنتركونتيننتال الطائف: قراءة استراتيجية لنقاط القوة والضعف وتوازن السوق',
        titleEn: 'InterContinental Taif: Strategic SWOT & Market Equilibrium Presentation',
        leadAr:
          'تحليل ميداني شامل يغطي كافة أقسام الفندق من الغرف والأجنحة إلى القاعات والمبيعات، لقراءة معادلة العرض والطلب في سوق الطائف.',
        leadEn:
          'A unified hotel-wide assessment across Rooms, MICE Halls, Reservations, Sales, and F&B to align with Taif market demand and supply.',
        durationMs: 12000,
        voiceAr:
          'أهلاً بكم في العرض التنفيذي لتحليل فندق إنتركونتيننتال الطائف. في هذا المشروع نستعرض بوضوح نقاط القوة التنافسية ومكامن الضعف الداخلية على مستوى الفندق بالكامل، وكيفية مواءمتها مع حركة العرض والطلب في سوق الطائف.',
        voiceEn:
          'Welcome to our executive SWOT presentation for InterContinental Taif. Together, we examine the property’s true strengths, internal weaknesses, and how to balance Taif market demand and supply across every hotel department.',
      },
      {
        id: 'strengths',
        chapterNo: '02',
        chapterLabelAr: 'نقاط القوة التنافسية',
        chapterLabelEn: 'Property Strengths',
        accentHex: '#10B981',
        backdropImg: IMG_BANQUET_COURTYARD,
        backdropAlt: 'Grand luxury Arabian ballroom opening onto manicured palm courtyard garden',
        presenterImg: IMG_DIRECTOR_LOBBY,
        presenterAlt: 'Saudi hotel director in traditional thobe and shemagh',
        presenterGender: 'male',
        speakerNameAr: 'فهد العصيمي',
        speakerNameEn: 'Fahad Al-Osaimi',
        speakerRoleAr: 'إدارة الفندق والأصول العقارية',
        speakerRoleEn: 'Property Leadership & Brand Equity',
        titleAr: 'نقاط القوة في فندق إنتركونتيننتال الطائف',
        titleEn: 'Core Strengths of InterContinental Taif',
        leadAr:
          'أربع ركائز راسخة تمنح الفندق أفضلية تاريخية وضيافية يصعب تكرارها لدى المنافسين في المنطقة.',
        leadEn:
          'Four enduring pillars giving the hotel unmatched heritage, spatial advantage, and institutional trust in Taif.',
        durationMs: 14500,
        voiceAr:
          'ترتكز قوة إنتركونتيننتال الطائف على أربع دعائم رئيسية: أعرق علامة فاخرة ومقصد الوفود الملكية والرسمية، طابع المنتجع ذو الحدائق والمساحات العائلية الرحبة، الريادة في قاعات المؤتمرات والأفراح الكبرى، والقرب الاستراتيجي من مطار الطائف الدولي.',
        voiceEn:
          'InterContinental Taif stands on four key strengths: iconic IHG prestige trusted by royal and official delegations, expansive resort gardens and villas, unmatched conference and wedding halls, and direct proximity to Taif International Airport.',
        points: [
          {
            code: 'S1',
            arTitle: 'الأعرق والأكثر موثوقية للوفود',
            arDesc:
              'إرث علامة IHG العالمية في الطائف والوجهة الأولى للقمم، الوفود الحكومية، وكبار الشخصيات.',
            enTitle: 'Iconic Heritage & VIP Trust',
          },
          {
            code: 'S2',
            arTitle: 'طابع المنتجع والمساحات الخضراء',
            arDesc:
              'فلل وأجنحة رحبة وحدائق خارجية تمنح العائلات خصوصية تتفوق على الفنادق العمودية الضيقة.',
            enTitle: 'Expansive Resort Footprint & Gardens',
          },
          {
            code: 'S3',
            arTitle: 'الريادة في قاعات المؤتمرات والأفراح',
            arDesc:
              'بنية قاعات كبرى مجهزة لاستيعاب الفعاليات الحكومية، المؤتمرات، وحفلات الزفاف الكبيرة.',
            enTitle: 'Premier MICE & Banquet Capacity',
          },
          {
            code: 'S4',
            arTitle: 'القرب الاستراتيجي من المطار',
            arDesc:
              'موقع محوري في الحوية يبعد دقائق عن مطار الطائف الدولي، ما يخدم ضيوف الأعمال والرحلات السريعة.',
            enTitle: 'Strategic Airport Gateway Location',
          },
        ],
      },
      {
        id: 'weaknesses',
        chapterNo: '03',
        chapterLabelAr: 'نقاط الضعف والتحديات الداخلية',
        chapterLabelEn: 'Internal Weaknesses',
        accentHex: '#E5A93C',
        backdropImg: IMG_HERO_EXTERIOR,
        backdropAlt: 'InterContinental Taif architectural grounds at dusk',
        presenterImg: IMG_EXEC_WOMAN,
        presenterAlt: 'Saudi female hospitality executive presenting operational review',
        presenterGender: 'female',
        speakerNameAr: 'نورة القحطاني',
        speakerNameEn: 'Noura Al-Qahtani',
        speakerRoleAr: 'مديرة التطوير والجودة التشغيلية',
        speakerRoleEn: 'Director of Operations & Quality',
        titleAr: 'نقاط الضعف والفجوات الداخلية في الفندق',
        titleEn: 'Internal Weaknesses & Operational Gaps',
        leadAr:
          'تشخيص واقعي وشفاف للتحديات الداخلية التي تستنزف الإيراد أو تبطئ تنافسية الفندق أمام الطفرة الفندقية الجديدة.',
        leadEn:
          'A candid audit of internal friction points—from aging room inventory and off-peak valleys to revenue attrition.',
        durationMs: 14500,
        voiceAr:
          'في المقابل، تتطلب المكاشفة أربع نقاط ضعف واضحة: تقادم بعض الغرف والمرافق أمام التصاميم الحديثة، التراجع الحاد للإشغال خارج موسم الصيف ومنتصف الأسبوع، تسرب الإيرادات من الإلغاءات وضعف البيع التكميلي، إضافةً لبعد المسافة نسبياً عن مرتفعات الهدا والشفا.',
        voiceEn:
          'Candidly, four internal weaknesses need action: aging rooms and renovation overhead, sharp off-peak occupancy drops outside summer, revenue leakage from cancellations and low cross-selling, and distance from Al Hada and Al Shafa mountain attractions.',
        points: [
          {
            code: 'W1',
            arTitle: 'تقادم بعض الغرف وكلفة التحديث',
            arDesc:
              'حاجة بعض الأجنحة والمرافق لتحديثات عصرية تواكب توقعات الجيل الجديد وتقنيات الضيافة الذكية.',
            enTitle: 'Aging Inventory & Renovation Needs',
          },
          {
            code: 'W2',
            arTitle: 'موسمية حادة وفجوة منتصف الأسبوع',
            arDesc:
              'تركز الذروة في الصيف والأعياد مقابل تباطؤ واضح في إشغال الغرف والقاعات خلال الشتاء.',
            enTitle: 'Shoulder-Season & Mid-Week Softness',
          },
          {
            code: 'W3',
            arTitle: 'تسرب الإلغاءات وضعف البيع التكميلي',
            arDesc: `حجوزات غير مضمونة بقيمة (${formatSar(cancelledLoss, lang)}) وفرص غير مستغلة للترقية والمطاعم والسبا.`,
            enTitle: 'Cancellation Leakage & Upsell Gap',
          },
          {
            code: 'W4',
            arTitle: 'البُعد النسبي عن قمم الهدا والشفا',
            arDesc:
              'تفضيل بعض السياح السكن قرب المرتفعات، ما يتطلب تعويضه بخدمات نقل وتجارب داخل المنتجع.',
            enTitle: 'Distance from Al Hada & Al Shafa Peaks',
          },
        ],
      },
      {
        id: 'demand-supply',
        chapterNo: '04',
        chapterLabelAr: 'العرض والطلب في سوق الطائف',
        chapterLabelEn: 'Market Demand & Supply',
        accentHex: '#38BDF8',
        backdropImg: IMG_TEAM_MEETING,
        backdropAlt: 'Hotel leadership analyzing demand and supply charts in boardroom',
        presenterImg: IMG_ANALYST_OFFICE,
        presenterAlt: 'Saudi revenue strategist reviewing live hotel metrics on tablet',
        presenterGender: 'male',
        speakerNameAr: 'طارق الحربي',
        speakerNameEn: 'Tariq Al-Harbi',
        speakerRoleAr: 'محلل الإيرادات والسوق · الطائف',
        speakerRoleEn: 'Revenue & Market Strategist',
        titleAr: 'ديناميكية العرض والطلب: مواسم الطائف مقابل الطاقة الفندقية',
        titleEn: 'Demand & Supply Pulse: Taif Seasonality vs. Fixed Capacity',
        leadAr:
          'قراءة رقمية لموجات الطلب الموسمي والمؤسسي مقابل الطاقة الثابتة للغرف والقاعات، مدعومة بمؤشرات الفندق الفعلية.',
        leadEn:
          'Mapping seasonal leisure and government demand waves against fixed property room and ballroom capacity using live hotel metrics.',
        durationMs: 13500,
        voiceAr:
          `عند مقارنة الطلب بالمعروض، نلاحظ قفزات طلب تتجاوز الطاقة الاستيعابية في الصيف والمهرجانات، مقابل فائض غرف في مواسم الكتف. مؤشراتنا الحية تعكس ${matrixNights} ليلة محققة وإيرادات ماتريكس بقيمة ${Math.round(matrixRev)} ريال عبر ${activeOppsCount} فرصة نشطة.`,
        voiceEn:
          `Comparing demand with supply shows summer and festival surges outstripping city inventory while winter leaves unused rooms. Current live data reflects ${matrixNights} nights, ${Math.round(matrixRev)} SAR Matrix revenue, and ${activeOppsCount} active pipeline opportunities.`,
      },
      {
        id: 'opportunities-threats',
        chapterNo: '05',
        chapterLabelAr: 'الفرص والتهديدات الخارجية',
        chapterLabelEn: 'External Opportunities & Threats',
        accentHex: '#C9A45C',
        backdropImg: IMG_BANQUET_COURTYARD,
        backdropAlt: 'Luxury courtyard and banquet terrace prepared for evening reception',
        presenterImg: IMG_EXEC_WOMAN,
        presenterAlt: 'Saudi female executive outlining market opportunities and competitive threats',
        presenterGender: 'female',
        speakerNameAr: 'نورة القحطاني',
        speakerNameEn: 'Noura Al-Qahtani',
        speakerRoleAr: 'مديرة التطوير والجودة التشغيلية',
        speakerRoleEn: 'Director of Operations & Quality',
        titleAr: 'الفرص المتاحة في السوق مقابل التهديدات التنافسية',
        titleEn: 'Market Opportunities vs. Competitive Threats',
        leadAr:
          'كيف نستثمر مشاريع رؤية 2030 ومواسم الطائف في مواجهة توسع المنتجعات الجديدة وضغوط الأسعار.',
        leadEn:
          'Capturing Vision 2030 tourism and curated packages while defending rate integrity against new luxury supply.',
        durationMs: 14000,
        voiceAr:
          'خارجياً، تفتح مواسم الطائف ومشاريع رؤية عشرين ثلاثين ومؤتمرات الوفود وباقات شهر العسل فرص نمو متواصلة طوال العام. وفي المقابل، تتطلب المنافسة من المنتجعات الجديدة والشاليهات الخاصة وحروب أسعار المنصات حماية القيمة المضافة للعلامة.',
        voiceEn:
          'Externally, Vision 2030 festivals, corporate MICE retreats, and tailored honeymoon or family packages unlock year-round growth—countered by new resort entrants, private chalets, and aggressive off-peak OTA discounting.',
        points: [
          {
            code: 'O1',
            arTitle: 'مواسم الطائف ومشاريع رؤية 2030',
            arDesc: 'موسم الورد، سباقات الهجن، والفعاليات الثقافية تنشّط الطلب خارج الصيف.',
            enTitle: 'Vision 2030 & Year-Round Festivals',
          },
          {
            code: 'O2',
            arTitle: 'استقطاب خلوات الأعمال والوفود',
            arDesc: 'دمج الأجنحة مع القاعات في باقات مؤتمرات حكومية وشركات متكاملة.',
            enTitle: 'Corporate & Government MICE Packages',
          },
          {
            code: 'O3',
            arTitle: 'باقات شهر العسل والعائلات',
            arDesc: 'توسيع باقات IDOTHHNM وIDOTHHN1 ورفع مبيعات الإقامة + الضيافة.',
            enTitle: 'Lifestyle, Honeymoon & Stay-Dine Bundles',
          },
        ],
        secondaryPoints: [
          {
            code: 'T1',
            arTitle: 'دخول منتجعات وشقق فاخرة جديدة',
            arDesc: 'زيادة المعروض الفندقي الحديث في الهدا والشفا يضغط على الحصة السوقية.',
            enTitle: 'New Luxury Resort Entrants',
          },
          {
            code: 'T2',
            arTitle: 'حروب الأسعار عبر المنصات الرقمية',
            arDesc: 'تخفيضات الـ OTAs في المواسم الهادئة تهدد استقرار السعر المرجعي.',
            enTitle: 'Off-Peak OTA Rate Wars',
          },
          {
            code: 'T3',
            arTitle: 'الفلل والشاليهات الخاصة وارتفاع الكلفة',
            arDesc: 'تحول شريحة من العائلات للإيجار الخاص بالتوازي مع زيادة كلفة التشغيل.',
            enTitle: 'Private Chalet Substitution & Cost Rise',
          },
        ],
      },
      {
        id: 'action-plan',
        chapterNo: '06',
        chapterLabelAr: 'خارطة التحرك الشاملة للفندق',
        chapterLabelEn: 'Whole-Hotel Action Plan',
        accentHex: '#10B981',
        backdropImg: IMG_TEAM_MEETING,
        backdropAlt: 'Saudi hotel executives collaborating around walnut boardroom table on strategy charts',
        presenterGender: 'male',
        speakerNameAr: 'القيادة التنفيذية للفندق',
        speakerNameEn: 'InterContinental Taif Leadership',
        speakerRoleAr: 'الغرف · المبيعات · الحجوزات · الأغذية والمشروبات',
        speakerRoleEn: 'Rooms · Sales · Reservations · F&B',
        titleAr: 'خارطة التحول: تحويل نقاط الضعف إلى عوائد مستدامة',
        titleEn: 'Strategic Roadmap: Converting Gaps into Sustainable Yield',
        leadAr:
          'أربعة مسارات تنفيذية مترابطة توحد كافة إدارات الفندق لتعظيم العائد على الغرفة المتاحة وحماية مكانة إنتركونتيننتال الطائف.',
        leadEn:
          'Four coordinated execution tracks uniting every hotel department to protect ADR, close off-peak gaps, and elevate guest value.',
        durationMs: 14000,
        voiceAr:
          'ختاماً، ترتكز خطتنا التنفيذية للفندق بالكامل على أربعة مسارات: تحديث تدريجي للأجنحة وتجربة المنتجع، إطلاق باقات مواسم الكتف والمؤتمرات لرفع الإشغال الشتوي، تفعيل البيع التكميلي وتشديد سياسات الإلغاء، ومواءمة التسعير الديناميكي مع مواسم الطائف.',
        voiceEn:
          'In conclusion, our whole-hotel execution roadmap rests on four tracks: phased suite modernization, winter MICE and lifestyle bundles to smooth seasonality, disciplined cancellation controls with active upselling, and dynamic Taif event pricing.',
        points: [
          {
            code: '01',
            arTitle: 'تحديث تدريجي لتجربة الغرف والحدائق',
            arDesc: 'تحسين اللمسات العصرية مع إبراز ميزة المنتجع والفلل والضيافة السعودية.',
            enTitle: 'Phased Room Modernization & Resort Experience',
          },
          {
            code: '02',
            arTitle: 'ملء فجوات الشتاء بباقات MICE والعائلات',
            arDesc: 'تحويل القاعات والمساحات الخضراء إلى عقود مؤتمرات وباقات نهاية أسبوع.',
            enTitle: 'Shoulder-Season MICE & Family Escapes',
          },
          {
            code: '03',
            arTitle: 'حماية الإيراد من الإلغاء وتعميق الترقية',
            arDesc: 'ربط الحجوزات بضمان الدفع وتفعيل باقات الترقية والمطاعم في كل نقطة تواصل.',
            enTitle: 'Cancellation Protection & Cross-Dept Upselling',
          },
          {
            code: '04',
            arTitle: 'جسر تنقّل وباقات سياحية نحو الهدا والشفا',
            arDesc: 'توفير رحلات منسقة للمرتفعات تحوّل القرب من المطار وهدوء الحوية لميزة مزدوجة.',
            enTitle: 'Curated Al Hada & Al Shafa Concierge Excursions',
          },
        ],
      },
    ],
    [activeOppsCount, cancelledLoss, lang, matrixNights, matrixRev]
  );

  const currentScene = scenes[sceneIndex] || scenes[0];

  const stopSpeech = useCallback(() => {
    setActiveVoiceLang(null);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }, []);

  const speechDoneRef = useRef<boolean>(false);
  const timerDoneRef = useRef<boolean>(false);

  const goToScene = useCallback(
    (nextIdx: number) => {
      stopSpeech();
      const bounded = ((nextIdx % scenes.length) + scenes.length) % scenes.length;
      setSceneIndex(bounded);
      setProgressPct(0);
      speechDoneRef.current = false;
      timerDoneRef.current = false;
      playEditorialChime(voiceMode === 'mute');
    },
    [scenes.length, stopSpeech, voiceMode]
  );

  const advanceIfReady = useCallback(() => {
    if (!isPlaying) return;
    const speechReady = voiceMode === 'mute' || speechDoneRef.current;
    if (timerDoneRef.current && speechReady) {
      if (sceneIndex < scenes.length - 1) {
        goToScene(sceneIndex + 1);
      } else {
        setIsPlaying(false);
        setProgressPct(100);
      }
    }
  }, [goToScene, isPlaying, sceneIndex, scenes.length, voiceMode]);

  useEffect(() => {
    stopSpeech();
    speechDoneRef.current = voiceMode === 'mute';
    if (!isPlaying || voiceMode === 'mute') return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      speechDoneRef.current = true;
      return;
    }

    let cancelled = false;
    const synth = window.speechSynthesis;

    const pickVoice = (targetLang: 'ar' | 'en') => {
      const voices = synth.getVoices();
      if (targetLang === 'ar') {
        return (
          voices.find((v) => v.lang.toLowerCase().startsWith('ar-sa')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('ar')) ||
          null
        );
      }
      return (
        voices.find((v) => v.lang.toLowerCase().startsWith('en-us')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en-gb')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
        null
      );
    };

    const speakUtterance = (text: string, targetLang: 'ar' | 'en') =>
      new Promise<void>((resolve) => {
        if (cancelled) {
          resolve();
          return;
        }
        try {
          const utter = new SpeechSynthesisUtterance(text);
          utter.lang = targetLang === 'ar' ? 'ar-SA' : 'en-US';
          const chosen = pickVoice(targetLang);
          if (chosen) utter.voice = chosen;
          utter.rate = speed;
          utter.pitch = currentScene.presenterGender === 'female' ? 1.07 : 0.96;

          let settled = false;
          const finish = () => {
            if (!settled) {
              settled = true;
              resolve();
            }
          };

          setActiveVoiceLang(targetLang);
          const maxWait = window.setTimeout(finish, 20000);
          const wrapFinish = () => {
            window.clearTimeout(maxWait);
            finish();
          };
          utter.onend = wrapFinish;
          utter.onerror = wrapFinish;

          synth.speak(utter);
        } catch {
          resolve();
        }
      });

    (async () => {
      if (voiceMode === 'both') {
        await speakUtterance(currentScene.voiceAr, 'ar');
        if (!cancelled) {
          await speakUtterance(currentScene.voiceEn, 'en');
        }
      } else if (voiceMode === 'ar') {
        await speakUtterance(currentScene.voiceAr, 'ar');
      } else if (voiceMode === 'en') {
        await speakUtterance(currentScene.voiceEn, 'en');
      }
      if (!cancelled) {
        setActiveVoiceLang(null);
        speechDoneRef.current = true;
        advanceIfReady();
      }
    })();

    return () => {
      cancelled = true;
      stopSpeech();
    };
  }, [
    advanceIfReady,
    currentScene.presenterGender,
    currentScene.voiceAr,
    currentScene.voiceEn,
    isPlaying,
    sceneIndex,
    speed,
    stopSpeech,
    voiceMode,
  ]);

  useEffect(() => {
    timerDoneRef.current = false;
    if (!isPlaying) return;

    const effectiveMs = Math.round(
      (voiceMode === 'both' ? currentScene.durationMs * 1.45 : currentScene.durationMs) /
        speed
    );
    const startTs = performance.now();

    const interval = window.setInterval(() => {
      const elapsed = performance.now() - startTs;
      const pct = Math.min(100, (elapsed / effectiveMs) * 100);
      setProgressPct(pct);
      if (elapsed >= effectiveMs) {
        window.clearInterval(interval);
        timerDoneRef.current = true;
        advanceIfReady();
      }
    }, 80);

    return () => window.clearInterval(interval);
  }, [advanceIfReady, currentScene.durationMs, isPlaying, sceneIndex, speed, voiceMode]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopSpeech();
        onClose();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'ArrowRight') {
        goToScene(sceneIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        goToScene(sceneIndex - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopSpeech();
    };
  }, [goToScene, onClose, sceneIndex, stopSpeech]);

  const handleClose = () => {
    stopSpeech();
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => undefined);
    }
    onClose();
  };

  const kenBurnsTarget =
    prefersReducedMotion
      ? { scale: 1, x: 0, y: 0 }
      : sceneIndex % 2 === 0
      ? { scale: 1.07, x: -16, y: -8 }
      : { scale: 1.06, x: 16, y: -6 };

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label="InterContinental Taif Live Action SWOT Presentation"
      className="fixed inset-0 z-50 bg-[#070A0F] text-[#F8F5EE] flex flex-col overflow-hidden"
    >
      {/* Top Broadcast Header */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-5 sm:px-8 py-3 border-b border-white/10 bg-[#070A0F]/90 backdrop-blur-md">
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className="w-2.5 h-7 shrink-0 rounded-sm"
            style={{ backgroundColor: currentScene.accentHex }}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-display font-semibold text-[#F8F5EE] truncate">
              {lang === 'ar'
                ? 'فندق إنتركونتيننتال الطائف — العرض التقديمي لتحليل SWOT'
                : 'InterContinental Taif — Executive SWOT Presentation'}
            </div>
            <div className="text-xs text-[#C9A45C] flex items-center gap-2 tabular-nums">
              <span>{currentScene.chapterNo} / 0{scenes.length}</span>
              <span aria-hidden="true" className="text-white/30">·</span>
              <span className="text-white/75 truncate">
                {lang === 'ar' ? currentScene.chapterLabelAr : currentScene.chapterLabelEn}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            dir="ltr"
            className="flex items-center gap-1 p-1 rounded-lg bg-white/[0.04] border border-white/10 text-xs"
          >
            {(
              [
                { id: 'both', label: 'AR + EN' },
                { id: 'ar', label: 'عربي' },
                { id: 'en', label: 'English' },
                { id: 'mute', label: 'صامت' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setVoiceMode(opt.id)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  voiceMode === opt.id
                    ? 'bg-[#C9A45C] text-[#070A0F] font-semibold'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleFullscreen}
            title={lang === 'ar' ? 'ملء الشاشة للعرض' : 'Presentation Fullscreen'}
            aria-label="Toggle Fullscreen"
            className="p-2 rounded-lg bg-white/[0.06] hover:bg-white/15 text-white/85 transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Presentation"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/15 text-[#F8F5EE] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <X className="w-4 h-4" />
            <span>{lang === 'ar' ? 'إغلاق' : 'Close'}</span>
          </button>
        </div>
      </header>

      {/* Main Live-Action Cinema Stage */}
      <main className="relative flex-1 overflow-y-auto flex flex-col justify-between">
        {/* Full-Bleed Live-Action Photography Layer with Slow Ken Burns Motion */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={`bg-${currentScene.id}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
              className="absolute inset-0"
            >
              <motion.div
                initial={{ scale: 1.0, x: 0, y: 0 }}
                animate={kenBurnsTarget}
                transition={{
                  duration: Math.max(8, currentScene.durationMs / 1000),
                  ease: 'linear',
                }}
                className="w-full h-full"
              >
                <CinemaImage
                  src={currentScene.backdropImg}
                  alt={currentScene.backdropAlt}
                  className="w-full h-full object-cover object-center opacity-50"
                />
              </motion.div>
              {/* Deep Editorial Scrim for Crisp Typography */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#070A0F] via-[#070A0F]/80 to-[#070A0F]/55" />
              <div className="absolute inset-0 bg-gradient-to-l from-[#070A0F]/95 via-[#070A0F]/65 to-transparent" />
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Foreground Keynote Stage */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-5 sm:px-10 py-6 sm:py-8 my-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentScene.id}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
            >
              {/* Content Column */}
              <div className={currentScene.presenterImg ? 'lg:col-span-8 space-y-6' : 'lg:col-span-12 space-y-6'}>
                {/* Editorial Chapter Title */}
                <div className="space-y-2.5 max-w-4xl">
                  <div className="flex flex-wrap items-center gap-3 text-xs tracking-wider uppercase font-semibold">
                    <span style={{ color: currentScene.accentHex }}>
                      {currentScene.chapterNo} · {currentScene.chapterLabelAr}
                    </span>
                    <span aria-hidden="true" className="text-white/30">|</span>
                    <span dir="ltr" className="text-white/60">
                      {currentScene.chapterLabelEn}
                    </span>
                  </div>

                  <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#F8F5EE] leading-snug text-balance">
                    {currentScene.titleAr}
                  </h2>

                  <p dir="ltr" className="text-sm sm:text-base font-medium text-[#C9A45C]/90 text-left">
                    {currentScene.titleEn}
                  </p>

                  <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-3xl">
                    {currentScene.leadAr}
                  </p>
                </div>

                {/* Scene 01: Opening Scope Band (Zero Clutter) */}
                {currentScene.id === 'intro' && (
                  <div className="pt-2 border-t border-white/15 grid grid-cols-2 sm:grid-cols-4 gap-5">
                    {[
                      { ar: 'الغرف والأجنحة والفلل', en: 'Rooms, Suites & Villas', metric: 'مخزون الفندق' },
                      { ar: 'القاعات والمؤتمرات', en: 'Grand MICE & Banquets', metric: `${eventsCount} فعالية` },
                      { ar: 'الحجوزات والإيرادات', en: 'Reservations & Yield', metric: `${matrixNights} ليلة` },
                      { ar: 'المبيعات والأغذية والسبا', en: 'Sales, F&B & Spa', metric: `${activeOppsCount} فرصة` },
                    ].map((dept, idx) => (
                      <motion.div
                        key={dept.en}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.15 + idx * 0.08 }}
                        className="space-y-1"
                      >
                        <div className="text-xs font-mono text-[#C9A45C] tabular-nums">
                          {dept.metric}
                        </div>
                        <div className="text-sm font-display font-semibold text-[#F8F5EE]">
                          {dept.ar}
                        </div>
                        <div dir="ltr" className="text-xs text-white/55 text-left">
                          {dept.en}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}

                {/* Scenes 02, 03, 06: Structured Editorial Points */}
                {(currentScene.id === 'strengths' ||
                  currentScene.id === 'weaknesses' ||
                  currentScene.id === 'action-plan') &&
                  currentScene.points && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {currentScene.points.map((pt, idx) => (
                        <motion.div
                          key={pt.code}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.12 + idx * 0.09 }}
                          className="p-4 sm:p-5 rounded-xl bg-[#0D121B]/80 backdrop-blur-md border border-white/10 space-y-2"
                        >
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="text-base font-display font-semibold text-[#F8F5EE]">
                              {pt.arTitle}
                            </span>
                            <span
                              dir="ltr"
                              className="text-xs font-mono font-bold shrink-0"
                              style={{ color: currentScene.accentHex }}
                            >
                              {pt.code}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                            {pt.arDesc}
                          </p>
                          <div dir="ltr" className="text-[11px] text-white/45 text-left pt-0.5">
                            {pt.enTitle}
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}

                {/* Scene 04: Taif Market Demand vs Fixed Hotel Supply */}
                {currentScene.id === 'demand-supply' && (
                  <div className="space-y-5">
                    <div className="rounded-xl bg-[#0D121B]/85 backdrop-blur-md border border-white/10 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/80 mb-3">
                        <span className="font-semibold text-[#F8F5EE]">
                          مقارنة الطلب الفصلي في الطائف بطاقة الغرف والقاعات الثابتة
                        </span>
                        <div dir="ltr" className="flex items-center gap-4 text-[11px]">
                          <span className="text-[#38BDF8]">— Market Demand</span>
                          <span className="text-[#C9A45C]">— Hotel Capacity</span>
                        </div>
                      </div>
                      <svg
                        viewBox="0 0 680 185"
                        className="w-full h-44 rounded-lg bg-[#070A0F]/90"
                      >
                        {[38, 78, 118, 155].map((y) => (
                          <line
                            key={y}
                            x1="36"
                            y1={y}
                            x2="646"
                            y2={y}
                            stroke="#1E2533"
                            strokeDasharray="3 4"
                          />
                        ))}
                        {/* Fixed Hotel Supply */}
                        <motion.path
                          d="M44 92 L636 92"
                          stroke="#C9A45C"
                          strokeWidth="2.5"
                          strokeDasharray="7 5"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 1.1, ease: 'easeOut' }}
                        />
                        {/* Taif Seasonal & Festival Demand */}
                        <motion.path
                          d="M44 138 C128 134, 185 108, 250 56 C312 14, 365 26, 428 74 C490 120, 558 76, 636 40"
                          fill="none"
                          stroke="#38BDF8"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 1.7, ease: [0.16, 1, 0.3, 1] }}
                        />
                        <motion.circle
                          cx="326"
                          cy="29"
                          r="5"
                          fill="#38BDF8"
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ delay: 1.0 }}
                        />
                        <text x="275" y="18" fill="#BAE6FD" fontSize="11">
                          Summer &amp; Eid Peak Demand
                        </text>
                        <text x="52" y="84" fill="#E5C88B" fontSize="11">
                          Fixed InterContinental Taif Capacity
                        </text>
                        <text x="430" y="150" fill="#FBBF24" fontSize="11">
                          Winter Gap · MICE &amp; Package Window
                        </text>
                      </svg>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                      {[
                        { label: 'إيراد الماتريكس', val: formatSar(matrixRev, lang) },
                        { label: 'الليالي المحققة', val: `${matrixNights}` },
                        { label: 'متوسط السعر ADR', val: formatSar(matrixAdr, lang) },
                        { label: 'تسرب الإلغاءات', val: formatSar(cancelledLoss, lang) },
                      ].map((kpi) => (
                        <div
                          key={kpi.label}
                          className="p-3.5 rounded-xl bg-[#0D121B]/80 border border-white/10"
                        >
                          <div className="text-xs text-white/60">{kpi.label}</div>
                          <div className="mt-1 text-base sm:text-lg font-display font-semibold text-[#F8F5EE] tabular-nums">
                            {kpi.val}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="text-xs text-white/60 tabular-nums">
                      {lang === 'ar'
                        ? `إجمالي البيع التكميلي الموثق: ${formatSar(upsellingTotal, lang)} · إجمالي الفرص النشطة: ${activeOppsCount}`
                        : `Documented Upselling: ${formatSar(upsellingTotal, lang)} · Active Pipeline Opportunities: ${activeOppsCount}`}
                    </div>
                  </div>
                )}

                {/* Scene 05: Split Opportunities vs Threats */}
                {currentScene.id === 'opportunities-threats' &&
                  currentScene.points &&
                  currentScene.secondaryPoints && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="p-4 sm:p-5 rounded-xl bg-[#0D121B]/85 backdrop-blur-md border border-emerald-500/25 space-y-3.5">
                        <div className="flex items-center justify-between text-xs font-semibold text-emerald-400">
                          <span>الفرص السوقية · OPPORTUNITIES</span>
                          <span dir="ltr">O1 – O3</span>
                        </div>
                        <div className="space-y-3">
                          {currentScene.points.map((pt) => (
                            <div key={pt.code} className="space-y-0.5 border-b border-white/5 pb-2.5 last:border-none last:pb-0">
                              <div className="text-sm font-display font-semibold text-[#F8F5EE]">
                                {pt.code}. {pt.arTitle}
                              </div>
                              <p className="text-xs text-white/75 leading-relaxed">{pt.arDesc}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="p-4 sm:p-5 rounded-xl bg-[#0D121B]/85 backdrop-blur-md border border-amber-500/25 space-y-3.5">
                        <div className="flex items-center justify-between text-xs font-semibold text-amber-400">
                          <span>التهديدات التنافسية · THREATS</span>
                          <span dir="ltr">T1 – T3</span>
                        </div>
                        <div className="space-y-3">
                          {currentScene.secondaryPoints.map((pt) => (
                            <div key={pt.code} className="space-y-0.5 border-b border-white/5 pb-2.5 last:border-none last:pb-0">
                              <div className="text-sm font-display font-semibold text-[#F8F5EE]">
                                {pt.code}. {pt.arTitle}
                              </div>
                              <p className="text-xs text-white/75 leading-relaxed">{pt.arDesc}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
              </div>

              {/* Right Column: Live-Action Executive Presenter Cut-In */}
              {currentScene.presenterImg && (
                <div className="lg:col-span-4 flex flex-col items-center">
                  <div className="relative w-full max-w-[300px] sm:max-w-[320px] aspect-[3/4] rounded-2xl overflow-hidden border border-[#C9A45C]/40 bg-[#0D121B] shadow-2xl">
                    <motion.div
                      initial={prefersReducedMotion ? undefined : { scale: 1.0, y: 0 }}
                      animate={prefersReducedMotion ? undefined : { scale: 1.045, y: -8 }}
                      transition={{
                        duration: Math.max(8, currentScene.durationMs / 1000),
                        ease: 'linear',
                      }}
                      className="w-full h-full"
                    >
                      <CinemaImage
                        src={currentScene.presenterImg}
                        alt={currentScene.presenterAlt || currentScene.speakerNameEn}
                        className="w-full h-full object-cover object-top"
                      />
                    </motion.div>

                    {/* Lower-Third Executive Nameplate */}
                    <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#070A0F] via-[#070A0F]/85 to-transparent">
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <div className="text-sm font-display font-semibold text-[#F8F5EE]">
                            {currentScene.speakerNameAr}
                          </div>
                          <div className="text-[11px] text-[#C9A45C]">
                            {currentScene.speakerRoleAr}
                          </div>
                          <div dir="ltr" className="text-[10px] text-white/55 text-left mt-0.5">
                            {currentScene.speakerNameEn}
                          </div>
                        </div>

                        {/* Live Audio Waveform When Narrating */}
                        <div className="flex items-end gap-0.5 h-4 shrink-0" aria-hidden="true">
                          {[0.4, 0.9, 0.6, 1.0, 0.5].map((h, i) => (
                            <motion.span
                              key={i}
                              className="w-1 rounded-full bg-[#C9A45C]"
                              animate={
                                activeVoiceLang && !prefersReducedMotion
                                  ? { height: ['4px', `${Math.round(h * 16)}px`, '4px'] }
                                  : { height: '4px' }
                              }
                              transition={{
                                duration: 0.45,
                                repeat: Infinity,
                                delay: i * 0.09,
                              }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Bilingual Broadcast Teleprompter Dock */}
        <section
          aria-label="Bilingual Commentary Script"
          className="relative z-20 border-t border-white/10 bg-[#0A0E16]/92 backdrop-blur-md px-5 sm:px-10 py-3"
        >
          <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-6 items-start">
            <div
              className={`text-xs sm:text-sm leading-relaxed transition-opacity ${
                activeVoiceLang === 'ar'
                  ? 'text-[#F8F5EE] font-medium'
                  : voiceMode === 'en'
                  ? 'text-white/40'
                  : 'text-white/80'
              }`}
            >
              <span className="text-[11px] font-semibold text-[#C9A45C] ml-2">
                التعليق العربي:
              </span>
              {currentScene.voiceAr}
            </div>

            <div
              dir="ltr"
              className={`text-xs leading-relaxed text-left transition-opacity ${
                activeVoiceLang === 'en'
                  ? 'text-[#F8F5EE] font-medium'
                  : voiceMode === 'ar'
                  ? 'text-white/40'
                  : 'text-white/70'
              }`}
            >
              <span className="text-[11px] font-semibold text-[#C9A45C] mr-2">
                EN Narration:
              </span>
              {currentScene.voiceEn}
            </div>
          </div>
        </section>
      </main>

      {/* Bottom Transport & Chapter Timeline */}
      <footer className="relative z-20 border-t border-white/10 bg-[#070A0F] px-5 sm:px-8 py-3">
        <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden mb-3">
          <div
            className="h-full transition-[width] duration-100"
            style={{
              width: `${progressPct}%`,
              backgroundColor: currentScene.accentHex,
            }}
          />
        </div>

        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Playback Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => goToScene(sceneIndex - 1)}
              aria-label="Previous Scene"
              className="p-2 rounded-lg bg-white/[0.06] hover:bg-white/15 text-white cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C9A45C] hover:bg-[#D4B370] text-[#070A0F] text-xs font-bold cursor-pointer transition-colors"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'إيقاف مؤقت' : 'Pause'}</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'تشغيل العرض' : 'Play'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => goToScene(sceneIndex + 1)}
              aria-label="Next Scene"
              className="p-2 rounded-lg bg-white/[0.06] hover:bg-white/15 text-white cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(true);
                goToScene(0);
              }}
              aria-label="Restart Presentation"
              className="p-2 rounded-lg bg-white/[0.06] hover:bg-white/15 text-white/80 hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* Chapter Navigation */}
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
            {scenes.map((sc, idx) => {
              const active = idx === sceneIndex;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => goToScene(idx)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    active
                      ? 'bg-white text-[#070A0F] font-semibold'
                      : 'bg-white/[0.05] text-white/65 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {sc.chapterNo}. {lang === 'ar' ? sc.chapterLabelAr.split(' · ')[0] : sc.chapterLabelEn}
                </button>
              );
            })}
          </div>

          {/* Speed & Audio Toggle */}
          <div dir="ltr" className="flex items-center gap-1.5 text-xs">
            {([0.9, 1, 1.2] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeed(sp)}
                className={`px-2 py-1 rounded-md font-mono transition-colors cursor-pointer ${
                  speed === sp
                    ? 'bg-white/20 text-white font-semibold'
                    : 'text-white/55 hover:text-white'
                }`}
              >
                {sp}x
              </button>
            ))}

            <button
              type="button"
              onClick={() => setVoiceMode((m) => (m === 'mute' ? 'both' : 'mute'))}
              aria-label="Toggle Voiceover"
              className="p-1.5 rounded-md bg-white/[0.06] hover:bg-white/15 text-white/85 cursor-pointer"
            >
              {voiceMode === 'mute' ? (
                <VolumeX className="w-4 h-4 text-amber-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#C9A45C]" />
              )}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
