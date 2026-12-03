// مكتبة المراجع المعتمدة + تقسيم قاعدة المعرفة إلى أقسام (طلب المستخدم 2026-12-03).
// قاعدة المعرفة مش جدول علاقات واحد: تصنيف أنشطة، قواعد علاقات، شروط فنية، قواعد فحص، بيانات مدد،
// وعلاقات الموارد منفصلة تمامًا عن العلاقات الفنية لأنها متغيرة حسب المعدات والأطقم.

export interface KBCategory {
    id: string;
    name: string;
    purpose: string;
    holds: string;
    /** true = مش قواعد ثابتة، تتغير حسب موارد المشروع */
    variable?: boolean;
}

export const KB_CATEGORIES: KBCategory[] = [
    {
        id: 'activity-classification',
        name: 'تصنيف الأنشطة',
        purpose: 'توحيد أسماء وتصنيف البنود عشان الذكاء الاصطناعي يفهم النشاط من غير ما يتلخبط في الأسماء.',
        holds: 'UniFormat، MasterFormat، OmniClass، تصنيف WBS، مرادفات الأسماء العربية/الإنجليزية.',
    },
    {
        id: 'relationship-rules',
        name: 'قواعد العلاقات',
        purpose: 'العلاقة بين نشاطين: النوع (FS/SS/FF/SF) والـ Lag والسبب.',
        holds: 'قواعد التسلسل الفني، الـ Leads/Lags، منع الأنشطة المفتوحة، تمثيل IfcRelSequence.',
    },
    {
        id: 'technical-conditions',
        name: 'الشروط الفنية',
        purpose: 'إمتى النشاط اللي بعده يبقى مسموح فنيًا (شرط اعتماد/فحص/مقاومة/جفاف)، مش مجرد ترتيب.',
        holds: 'ACI 301/318، ASTM، AASHTO، مواصفات المشروع، Method Statements، ITP، اعتماد المواد، التصاريح، الشدات المؤقتة.',
    },
    {
        id: 'validation-rules',
        name: 'قواعد فحص الجدول',
        purpose: 'فحص جودة الجدول قبل ما المستخدم يثق فيه: حصر الأنشطة، منطق السابق واللاحق، الأنشطة المفتوحة، المسار الحرج.',
        holds: 'GAO Schedule Assessment Guide (10 best practices)، PMI Practice Standard، فحوصاتنا الداخلية.',
    },
    {
        id: 'duration-data',
        name: 'بيانات المدد والإنتاجية',
        purpose: 'مدد ومعدلات إنتاجية وعمالة ومعدات وتكلفة — تقديرية وبتتحسب على ظروف السوق.',
        holds: 'RSMeans، BCIS/RICS NRM، معدلات السوق المصري الموثقة، REF_DURATIONS، PROD_RULES.',
    },
    {
        id: 'resource-dependencies',
        name: 'علاقات الموارد (منفصلة)',
        purpose: 'ترتيب سببه محدودية مورد (طقم/معدة/شدات) مش تسلسل فني — بيتغير أول ما المورد يتغير.',
        holds: 'RES-01… نماذج علاقات موارد؛ ماتتطبقش تلقائي كقاعدة فنية صارمة.',
        variable: true,
    },
];

export interface KBReference {
    id: string;
    title: string;
    publisher: string;
    url?: string;
    /** قسم/أقسام قاعدة المعرفة اللي بيخدمها */
    categories: string[];
    priority: 'high' | 'medium';
    /** إيه اللي بناخده منه بالظبط */
    use: string;
    /** تحذير أو حدود الاستخدام */
    caveat?: string;
}

export const KB_REFERENCES: KBReference[] = [
    {
        id: 'REF-GAO-16-89G',
        title: 'GAO Schedule Assessment Guide — GAO-16-89G',
        publisher: 'U.S. Government Accountability Office',
        url: 'https://www.gao.gov/products/gao-16-89g',
        categories: ['validation-rules', 'relationship-rules'],
        priority: 'high',
        use: 'المرجع الأساسي لمحرك الفحص: حصر كل الأنشطة، منطق السابق واللاحق، الأنشطة المفتوحة (Open Ends/Dangling)، الـ Lags والـ Leads، الموارد والمدد، الـ WBS، المسار الحرج، وتقييم جودة الجدول (10 best practices).',
    },
    {
        id: 'REF-GAO-12-120G',
        title: 'GAO Schedule Assessment Guide — GAO-12-120G (الإصدار الأقدم)',
        publisher: 'U.S. Government Accountability Office',
        url: 'https://www.gao.gov/assets/gao-12-120g.pdf',
        categories: ['validation-rules'],
        priority: 'medium',
        use: 'نسخة مرجعية قديمة لنفس المنهج — تُستخدم للمقارنة لو فيه اختلاف في تعريف الفحص.',
    },
    {
        id: 'REF-AACE-91R-16',
        title: 'AACE RP 91R-16 — Schedule Development',
        publisher: 'AACE International',
        url: 'https://web.aacei.org/docs/default-source/toc/toc_91r-16.pdf',
        categories: ['relationship-rules', 'duration-data'],
        priority: 'high',
        use: 'ربط الأنشطة بالنطاق والمدد والموارد والقيود والمراحل ومستوى التفصيل وطريقة التنفيذ — مكمل لـ AACE 24R-03 الموجود عندنا.',
    },
    {
        id: 'REF-ISO-21502',
        title: 'ISO 21502:2020 — Project, programme and portfolio management',
        publisher: 'ISO',
        url: 'https://www.iso.org/standard/74947.html',
        categories: ['validation-rules'],
        priority: 'high',
        use: 'مرجع تنظيمي عام: مراحل المشروع، الحوكمة، النطاق، التخطيط والتنفيذ والمتابعة، وربط الجدول بباقي عناصر إدارة المشروع.',
        caveat: 'مش مصدر مباشر لعلاقات أنشطة الخرسانة والحفر — تنظيري فقط.',
    },
    {
        id: 'REF-IFC43',
        title: 'IFC 4.3 / ISO 16739-1:2024 — IfcRelSequence',
        publisher: 'buildingSMART International',
        url: 'https://standards.buildingsmart.org/IFC/RELEASE/IFC4_3/HTML/lexical/IfcRelSequence.htm',
        categories: ['relationship-rules'],
        priority: 'high',
        use: 'تمثيل العلاقة رسميًا لو البرنامج قرأ Revit/IFC: النشاط السابق واللاحق ونوع العلاقة والـ Lag والأنشطة المتوازية.',
    },
    {
        id: 'REF-CLASSIFICATION',
        title: 'UniFormat / MasterFormat / OmniClass',
        publisher: 'CSI / OmniClass',
        categories: ['activity-classification'],
        priority: 'high',
        use: 'توحيد أسماء وتصنيف الأنشطة (Earthwork, Concrete, Masonry, Finishes, Mechanical, Electrical, Site Work) ومنع اختلاف الأسماء بين المشاريع.',
        caveat: 'تصنيف مش علاقة زمنية — يساعد الفهم والتصنيف فقط.',
    },
    {
        id: 'REF-RSMEANS',
        title: 'RSMeans Construction Cost Data',
        publisher: 'Gordian',
        categories: ['duration-data'],
        priority: 'high',
        use: 'معدلات إنتاجية ومدد أنشطة وعمالة ومعدات وتكلفة.',
        caveat: 'سوق أمريكي — يُستخدم كمرجع نسبي فقط ومش لتحديد العلاقات بين الأنشطة.',
    },
    {
        id: 'REF-BCIS-NRM',
        title: 'BCIS / RICS NRM',
        publisher: 'RICS / BCIS',
        categories: ['duration-data', 'activity-classification'],
        priority: 'medium',
        use: 'تصنيف بنود الأعمال والـ WBS وقياس الكميات والتكاليف — مفيد لو البرنامج ولّد الجدول من الـ BOQ.',
    },
    {
        id: 'REF-TECH-SPECS',
        title: 'المواصفات الفنية و Method Statements و ITP',
        publisher: 'ACI 301/318، ASTM، AASHTO، مواصفات المشروع',
        categories: ['technical-conditions'],
        priority: 'high',
        use: 'تحديد إمتى النشاط اللي بعده مسموح فنيًا: فك الشدة بعد مقاومة معينة، الردم بعد اعتماد العزل، إغلاق السقف بعد فحص MEP، الدهانات بعد جفاف المحارة، التسليم بعد إغلاق الـ Snag List — مع اعتماد المواد والتصاريح والشدات المؤقتة.',
        caveat: 'المرجع الفني مش بيقول FS ولا SS بنفسه؛ بيقول شرط السماح.',
    },
];

/** علاقات موارد: نماذج مش قواعد فنية ثابتة — تتغير لو اتضافت معدة أو طقم جديد. */
export interface ResourceDepRule {
    id: string;
    name: string;
    relation: 'FS' | 'SS';
    constraint: string;
    reason: string;
    kind: 'resource';
}

export const RESOURCE_DEP_RULES: ResourceDepRule[] = [
    {
        id: 'RES-01',
        name: 'صبّات متتالية بنفس مضخة الخرسانة',
        relation: 'FS',
        constraint: 'نفس مضخة الخرسانة',
        reason: 'منطقة A قبل منطقة B لأنهم بيستخدموا نفس المضخة — مش تسلسل فني.',
        kind: 'resource',
    },
    {
        id: 'RES-02',
        name: 'أعمال متوازية بنفس ونش البرج',
        relation: 'SS',
        constraint: 'نفس ونش البرج',
        reason: 'الترتيب سببه سعة الونش؛ يتغير لو دخل ونش تاني.',
        kind: 'resource',
    },
    {
        id: 'RES-03',
        name: 'نفس طقم النجارة بين أدوار متتالية',
        relation: 'FS',
        constraint: 'نفس الطقم',
        reason: 'الطقم بينتقل من دور لدور؛ زيادة طقم بتخلي العلاقة مرنة.',
        kind: 'resource',
    },
];

export const LIB_VERSION = 'refs-2026-12-03.v1';

export function refsByCategory(catId: string): KBReference[] {
    return KB_REFERENCES.filter((r) => r.categories.includes(catId));
}
