// قاعدة المعرفة الهندسية كبيانات منظمة (CCKB) — المرحلة م1 من معمارية محرك التخطيط المعتمدة.
// كل قاعدة سجل بيانات له: معرف، نسخة، اسم، سبب هندسي، نوع (صارمة/مرنة)، مصدر وحالته، وحالة القاعدة.
// الكود التنفيذي (logic/sanity/boq) يقرأ من هذه السجلات بدل الثوابت المبعثرة.

/** نسخة قاعدة المعرفة الكلية. تتغير مع أي إضافة/تعديل/إلغاء قاعدة، وتُسجل في CHANGELOG. */
export const KB_VERSION = 'kb-2026-12-06.v5';

/** مصدر القاعدة الهندسية: مين قالها وهل اتأكدت ولا لسه. */
export interface KBSource {
    /** ecp: كود مصري | literature: مرجع منشور | expert: خبرة مهندس/خبير مسماة | market: خبرة سوق | internal: قاعدة اشتقاق داخلية للتطبيق */
    kind: 'ecp' | 'literature' | 'expert' | 'market' | 'internal';
    /** وصف المصدر (مثال: مراجعة Noor لمفاهيم التسلسل، ECP 203 كمرجع عام) */
    ref: string;
    url?: string;
    /** verified: متحقق منها نصًا | expert-reviewed: راجعها خبير ولم تُوثق من كود | general: معرفة عامة غير موثقة | unverified: لا تُستخدم تلقائيًا */
    status: 'verified' | 'expert-reviewed' | 'general' | 'unverified';
    date?: string;
}

/** الحقول المشتركة لأي قاعدة معرفة. */
export interface KBMeta {
    /** معرف ثابت لا يتغير (PREC-01، STAGE-03، X-07، CUR-02، PROD-kb3...) */
    id: string;
    /** نسخة السجل نفسه؛ تزيد عند تعديل المعنى */
    v: number;
    /** اسم عربي قصير */
    name: string;
    /** السبب الهندسي (يظهر للمستخدم في شاشة المراجعة) */
    reason: string;
    /** hard: قاعدة تنفيذية لا تُكسر | soft: اقتراح يقبل التعديل حسب ظروف المشروع */
    type: 'hard' | 'soft';
    src: KBSource;
    /** active: تُطبق | deprecated: محفوظة للتاريخ ولا تُطبق */
    status: 'active' | 'deprecated';
    note?: string;
}

/** سجل نسخة في سجل تغييرات قاعدة المعرفة. */
export interface KBChange {
    version: string;
    date: string;
    by: string;
    summary: string;
}

export const CHANGELOG: KBChange[] = [
    {
        version: 'kb-2026-12-02.v1',
        date: '2026-12-02',
        by: 'مطور التطبيق (تحويل م1)',
        summary: 'أول تحويل لقاعدة المعرفة لبيانات منظمة: قواعد الأسبقية والمراحل والقواعد العابرة والمعالجة ومعدلات الإنتاجية الموثقة، مع مصادر وحالات تحقق. قواعد خبرة السوق/Noor مسجلة «راجعها خبير» (expert-reviewed) بقرار المستخدم.',
    },
    {
        version: 'kb-2026-12-02.v2',
        date: '2026-12-02',
        by: 'مطور التطبيق (م5)',
        summary: 'مدد مرجعية منشورة لمحطات CNG/وقود من بحث الإنترنت (قرار المستخدم رقم 2): مدة الإنشاء الكلية (4 شهور لحالتي Shell Carson وChevron Visalia، ومدى 2-6 شهور)، ومدد المظلة والخزانات والرصف والمعدات، وتسلسل موثق خزانة←مواسير←ردم←رصف يؤكد PREC-01/02. كل سجل بمصدره ورابطه وحالة تحققه.',
    },
    {
        version: 'kb-2026-12-03.v3',
        date: '2026-12-03',
        by: 'مطور التطبيق (قواعد الربط والبلاننج — وثيقة المستخدم)',
        summary: 'الطبقات الأربع لقواعد الربط: قاموس أنشطة (Activity Dictionary) + قواعد علاقات مدنية (CIV-001..017) بأنواع FS/SS/FF/SF والـ Lag وشرط المنطقة + قالب تسلسل مبنى خرساني (SEQ-01) + قواعد منع الأخطاء (VAL-01..12) وفحص شبكة فعلي. المصادر المعيارية: AACE 24R-03، PMI Practice Standard for Scheduling، Oracle P6، CMU ch.9/10، IFC IfcRelSequence، RICS. كل علاقة مرشحة بقت معاها سبب ومصدر ودرجة ثقة.',
    },
    {
        version: 'kb-2026-12-03.v4',
        date: '2026-12-03',
        by: 'ملف المستخدم (civil_planning_knowledge_base_v0_1 + civil_relationship_rules_v0_1)',
        summary: 'دمج ملف قاعدة البيانات اللي بعته Eng. Mostafa Salem كمرجع حاكم: قاموس 22 نوع نشاط (SITE/EARTH/FOUND/WATER/STRUCT/ARCH/MEP/TEST/HAND) بأنماط مطابقة عربي+إنجليزي، و25 قاعدة علاقة (UR-001..UR-025) بأنواعها ومدى الـ Lag وشرط كل علاقة وسببها، و10 قواعد تحقق (UV-001..UV-010). القواعد المدنية CIV اتظبطت على مدى الـ Lag في ملفه (CIV-001 صفر، CIV-008 حد أقصى 14 بدل 21، CIV-010 3..14، CIV-012 حد أدنى 3، CIV-017 7..21)، وCIV-007 اتوقفت لأن ملفه R-009 بيقول تسليح←شدات بالعكس.',
    },
    {
        version: 'kb-2026-12-06.v5',
        date: '2026-12-06',
        by: 'مطور التطبيق (مقدمات من مشاريع منفذة)',
        summary: 'إضافة 13 مقدمة إحصائية (CORP-01..CORP-13) محسوبة آليًا من 57 مشروع منفذ (111,292 نشاط، 283,998 علاقة): مزيج أنواع العلاقات (FS 70%، SS 15.4%، FF 14.5%، SF 0.04%)، وفارق كل نوع (الوسيط والشريحة 90)، ومدد 13 تخصص بالأيام، وتوزيع تقاويم المشاريع (63% ستة أيام)، ومعدلات شواذ الفارق. كلها مسجلة «مقدمة» (soft، معرفة عامة) مش قاعدة صارمة: بتعرض في متصفح قاعدة المعرفة بالرقم وحجم العينة والمصدر، وملف المستخدم وأي تعديل يدوي يكسبوا عليها.',
    },
];

// مصادر جاهزة مشتركة
export const SRC_NOOR: KBSource = { kind: 'expert', ref: 'مراجعة Noor (خبير تخطيط) لمفاهيم التسلسل والمعدلات، خبرة سوق مصر', status: 'expert-reviewed', date: '2026-12-01' };
export const SRC_ECP: KBSource = { kind: 'ecp', ref: 'ECP 202/203 كمرجع عام (أرقام الأيام لم تُتحقق نصًا من الكود بعد)', status: 'general' };
export const SRC_MARKET: KBSource = { kind: 'market', ref: 'خبرة سوق مصر 2024-2026 (عبر Noor) — ليست من كود', status: 'expert-reviewed', date: '2026-12-02' };
export const SRC_INTERNAL: KBSource = { kind: 'internal', ref: 'قاعدة اشتقاق داخلية مبنية على مراجعة بنود مقاييس حقيقية', status: 'general' };
export const SRC_ENGMAH: KBSource = { kind: 'literature', ref: 'الزمن المستغرق لفك الفرم والشدات (ملخص عربي)', url: 'https://engmah.com/', status: 'general' };
export const SRC_PE: KBSource = { kind: 'literature', ref: 'Planning Engineer — معدلات إنتاجية الأعمال الإنشائية', url: 'https://planningengineer.net/construction-civil-works-productivity-rates/', status: 'general' };
export const SRC_FASTECH: KBSource = { kind: 'literature', ref: 'FASTECH — حالة تنفيذ محطة CNG لـ Shell في Carson (مقاول EPC متخصص)', url: 'https://www.fastechus.com/case-studies/shell-renewables-first-cng-station/', status: 'general', date: '2026-12-02' };
export const SRC_WPI: KBSource = { kind: 'literature', ref: 'Wayne Perry Inc — توسعة شبكة CNG لـ Chevron في كاليفورنيا (محطة Visalia)', url: 'https://wpinc.com/wpi-expands-chevrons-network-of-cng-fueling-stations-in-california/', status: 'general', date: '2026-12-02' };
export const SRC_COMMTANK: KBSource = { kind: 'literature', ref: 'CommTank — How Long Does It Take to Build a Gas Station? (مقاول خزانات ومحطات وقود)', url: 'https://www.commtank.com/tank-articles/how-long-does-it-take-to-build-a-gas-station/', status: 'general', date: '2026-12-02' };
export const SRC_STEALTH: KBSource = { kind: 'literature', ref: 'Stealth Tanks — Gas Station Build Timeline, أسبوع بأسبوع (تكساس)', url: 'https://stealthtanks.com/blog/gas-station-build-timeline', status: 'general', date: '2026-12-02' };
export const SRC_MINNUO: KBSource = { kind: 'literature', ref: 'Minnuo Compressor — دليل تكلفة بناء محطة CNG 2026 (مورد معدات؛ مصدر تقديري أضعف)', url: 'https://mncompressor.com/how-much-does-it-cost-to-build-a-cng-filling-station-2026-investment-guide/', status: 'general', date: '2026-12-02' };
