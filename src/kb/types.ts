// قاعدة المعرفة الهندسية كبيانات منظمة (CCKB) — المرحلة م1 من معمارية محرك التخطيط المعتمدة.
// كل قاعدة سجل بيانات له: معرف، نسخة، اسم، سبب هندسي، نوع (صارمة/مرنة)، مصدر وحالته، وحالة القاعدة.
// الكود التنفيذي (logic/sanity/boq) يقرأ من هذه السجلات بدل الثوابت المبعثرة.

/** نسخة قاعدة المعرفة الكلية. تتغير مع أي إضافة/تعديل/إلغاء قاعدة، وتُسجل في CHANGELOG. */
export const KB_VERSION = 'kb-2026-12-02.v1';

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
];

// مصادر جاهزة مشتركة
export const SRC_NOOR: KBSource = { kind: 'expert', ref: 'مراجعة Noor (خبير تخطيط) لمفاهيم التسلسل والمعدلات، خبرة سوق مصر', status: 'expert-reviewed', date: '2026-12-01' };
export const SRC_ECP: KBSource = { kind: 'ecp', ref: 'ECP 202/203 كمرجع عام (أرقام الأيام لم تُتحقق نصًا من الكود بعد)', status: 'general' };
export const SRC_MARKET: KBSource = { kind: 'market', ref: 'خبرة سوق مصر 2024-2026 (عبر Noor) — ليست من كود', status: 'expert-reviewed', date: '2026-12-02' };
export const SRC_INTERNAL: KBSource = { kind: 'internal', ref: 'قاعدة اشتقاق داخلية مبنية على مراجعة بنود مقاييس حقيقية', status: 'general' };
export const SRC_ENGMAH: KBSource = { kind: 'literature', ref: 'الزمن المستغرق لفك الفرم والشدات (ملخص عربي)', url: 'https://engmah.com/', status: 'general' };
export const SRC_PE: KBSource = { kind: 'literature', ref: 'Planning Engineer — معدلات إنتاجية الأعمال الإنشائية', url: 'https://planningengineer.net/construction-civil-works-productivity-rates/', status: 'general' };
