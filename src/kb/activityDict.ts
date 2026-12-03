// قاموس الأنشطة (Activity Dictionary) + قوالب تسلسل التنفيذ (Sequence Templates).
// القاموس بيربط بند المقايسة بقالب نشاط قياسي له تخصص وعنصر ومرحلة ووحدة ومفتاح بند موجود في التطبيق (tradeKey).
// قوالب التسلسل بتوصف ترتيب المراحل وعلاقة كل مرحلة باللي بعدها — هي أساس الترشيح لما مفيش قاعدة زوجية مطابقة.
import { type KBMeta } from './types';
import { SRC_USER, SRC_CMU9, SRC_CMU10 } from './sources';
import type { LinkType } from '../boq';

export type Discipline = 'civil' | 'arch' | 'electrical' | 'plumbing' | 'mechanical';

export interface ActivityTemplate {
    /** معرف ثابت للقالب (STR-COL-REBAR) */
    id: string;
    nameAr: string;
    nameEn: string;
    discipline: Discipline;
    element: string;
    /** مرحلة التنفيذ (نفس مفاتيح قالب التسلسل) */
    phase: string;
    unit: string;
    /** مفتاح البند المستخدم في قواعد التطبيق الحالية (mason/rough/plaster/floor/fixture/paint/efinal/test أو فراغ) */
    tradeKey?: string;
    /** نمط مطابقة اسم/وصف البند في المقايسة */
    match: RegExp;
    /** استبعاد */
    not?: RegExp;
    /** مدخلات مطلوبة لحساب المدة */
    requiredInputs: string[];
}

export const ACTIVITY_TEMPLATES: ActivityTemplate[] = [
    { id: 'PRL-MOB', nameAr: 'تجهيز الموقع', nameEn: 'Site Mobilization', discipline: 'civil', element: 'Site', phase: 'preliminary', unit: 'LS', match: /تجهيز (ال)?موقع|مobiliz|mobiliz|سور مؤقت|مكتب (ال)?موقع/i, requiredInputs: ['duration'] },
    { id: 'PRL-SURVEY', nameAr: 'رفع مساحي وتحديد المحاور', nameEn: 'Site Survey & Setting Out', discipline: 'civil', element: 'Site', phase: 'preliminary', unit: 'LS', match: /رفع مساحي|مساح|محاور|روبير|survey/i, requiredInputs: ['duration'] },
    { id: 'EAR-EXC', nameAr: 'حفر', nameEn: 'Excavation', discipline: 'civil', element: 'Substructure', phase: 'excavation', unit: 'م3', match: /حفر|excavat/i, not: /ردم|إحلال|احلال/, requiredInputs: ['quantity', 'productivity', 'soilType'] },
    { id: 'EAR-DEW', nameAr: 'نزح مياه جوفية', nameEn: 'Dewatering', discipline: 'civil', element: 'Substructure', phase: 'excavation', unit: 'LS', match: /نزح|dewater/i, requiredInputs: ['duration', 'groundwater'] },
    { id: 'EAR-SOIL', nameAr: 'تربة إحلال / تحسين تربة', nameEn: 'Soil Improvement / Replacement', discipline: 'civil', element: 'Substructure', phase: 'soil', unit: 'م3', match: /إحلال|احلال|تحسين (ال)?تربة|soil improv/i, requiredInputs: ['quantity', 'layers', 'compaction'] },
    { id: 'STR-PCC', nameAr: 'خرسانة عادية (نظافة)', nameEn: 'Blinding Concrete', discipline: 'civil', element: 'Foundation', phase: 'blinding', unit: 'م3', match: /خرسانة عادية|نظافة|blinding|pcc/i, requiredInputs: ['quantity', 'productivity'] },
    { id: 'STR-FDN-REB', nameAr: 'تسليح أساسات', nameEn: 'Foundation Reinforcement', discipline: 'civil', element: 'Foundation', phase: 'foundation', unit: 'طن', match: /(حديد|تسليح)[^]{0,30}(قواعد|لبشة|لبشه|ميد|أساس|اساس)/i, requiredInputs: ['quantity', 'productivity'] },
    { id: 'STR-FDN-FRM', nameAr: 'شدات أساسات', nameEn: 'Foundation Formwork', discipline: 'civil', element: 'Foundation', phase: 'foundation', unit: 'م2', match: /شدة|شدات|formwork/i, requiredInputs: ['quantity', 'productivity'] },
    { id: 'STR-FDN-CON', nameAr: 'خرسانة أساسات', nameEn: 'Foundation Concrete', discipline: 'civil', element: 'Foundation', phase: 'foundation', unit: 'م3', match: /(خرسانة|صب|مسلحة)[^]{0,30}(قواعد|لبشة|لبشه|ميد|أساس|اساس)/i, requiredInputs: ['quantity', 'productivity', 'pump'] },
    { id: 'WPR-FDN', nameAr: 'عزل أساسات', nameEn: 'Foundation Waterproofing', discipline: 'civil', element: 'Foundation', phase: 'waterproofing', unit: 'م2', match: /عزل|بيتومين|ميمبرين|waterproof|membrane/i, requiredInputs: ['quantity', 'productivity'] },
    { id: 'EAR-BACK', nameAr: 'ردم ودمك', nameEn: 'Backfilling & Compaction', discipline: 'civil', element: 'Substructure', phase: 'backfill', unit: 'م3', match: /ردم|دفان|backfill/i, requiredInputs: ['quantity', 'layers', 'compaction'] },
    { id: 'STR-COL-REB', nameAr: 'تسليح أعمدة', nameEn: 'Column Reinforcement', discipline: 'civil', element: 'Column', phase: 'columns', unit: 'طن', match: /(حديد|تسليح)[^]{0,30}(أعمدة|اعمدة|عمود)/i, requiredInputs: ['quantity', 'productivity', 'floor', 'zone'] },
    { id: 'STR-COL-FRM', nameAr: 'شدات أعمدة', nameEn: 'Column Formwork', discipline: 'civil', element: 'Column', phase: 'columns', unit: 'م2', match: /شدة|شدات/i, requiredInputs: ['quantity', 'productivity', 'floor'] },
    { id: 'STR-COL-CON', nameAr: 'صب أعمدة', nameEn: 'Column Concrete', discipline: 'civil', element: 'Column', phase: 'columns', unit: 'م3', match: /(خرسانة|صب)[^]{0,30}(أعمدة|اعمدة|عمود)/i, requiredInputs: ['quantity', 'productivity', 'floor'] },
    { id: 'STR-SLB-REB', nameAr: 'تسليح أسقف وبلاطات', nameEn: 'Slab Reinforcement', discipline: 'civil', element: 'Slab', phase: 'slabs', unit: 'طن', match: /(حديد|تسليح)[^]{0,30}(أسقف|اسقف|سقف|بلاطات|كمرات|سلالم)|أسقف|اسقف|بلاطات/i, requiredInputs: ['quantity', 'productivity', 'floor', 'zone'] },
    { id: 'STR-SLB-FRM', nameAr: 'شدات أسقف', nameEn: 'Slab Formwork', discipline: 'civil', element: 'Slab', phase: 'slabs', unit: 'م2', match: /شدة|شدات/i, requiredInputs: ['quantity', 'productivity', 'floor'] },
    { id: 'STR-SLB-CON', nameAr: 'صب أسقف', nameEn: 'Slab Concrete', discipline: 'civil', element: 'Slab', phase: 'slabs', unit: 'م3', match: /(خرسانة|صب)[^]{0,30}(أسقف|اسقف|سقف|بلاطات|كمرات)|سقف|بلاطة/i, requiredInputs: ['quantity', 'productivity', 'floor', 'zone'] },
    { id: 'STR-CUR', nameAr: 'معالجة خرسانة', nameEn: 'Concrete Curing', discipline: 'civil', element: 'All', phase: 'curing', unit: 'LS', match: /معالجة|curing/i, requiredInputs: ['curingDays', 'element'] },
    { id: 'ARC-MAS', nameAr: 'مباني طوب', nameEn: 'Blockwork / Masonry', discipline: 'arch', element: 'Wall', phase: 'masonry', unit: 'م2', tradeKey: 'mason', match: /مباني|مبانى|طوب|بلوك|حوائط|blockwork|masonry/i, requiredInputs: ['quantity', 'productivity', 'floor'] },
    { id: 'MEP-RGH', nameAr: 'تأسيسات كهروميكانيكية', nameEn: 'MEP Rough-in', discipline: 'mechanical', element: 'Wall/Ceiling', phase: 'mep_rough', unit: 'م.ط', tradeKey: 'rough', match: /تأسيس|تمديد|مواسير|كابلات|conduit|duct/i, requiredInputs: ['quantity', 'productivity', 'floor'] },
    { id: 'ARC-PLS', nameAr: 'محارة', nameEn: 'Plastering', discipline: 'arch', element: 'Wall', phase: 'plaster', unit: 'م2', tradeKey: 'plaster', match: /محارة|بياض|plaster/i, requiredInputs: ['quantity', 'productivity'] },
    { id: 'ARC-INS', nameAr: 'عزل مائي', nameEn: 'Waterproofing (wet areas)', discipline: 'arch', element: 'Floor/Roof', phase: 'insulation', unit: 'م2', match: /عزل|بيتومين|ميمبرين|waterproof/i, requiredInputs: ['quantity', 'productivity'] },
    { id: 'ARC-FLR', nameAr: 'أرضيات وتكسيات', nameEn: 'Flooring & Tiling', discipline: 'arch', element: 'Floor', phase: 'flooring', unit: 'م2', tradeKey: 'floor', match: /بلاط|سيراميك|رخام|جرانيت|بورسلين|أرضيات|ارضيات|باركيه|تكسيات/i, requiredInputs: ['quantity', 'productivity'] },
    { id: 'ARC-PNT', nameAr: 'دهانات', nameEn: 'Painting', discipline: 'arch', element: 'Wall/Ceiling', phase: 'painting', unit: 'م2', tradeKey: 'paint', match: /دهان|معجون|بويه|بوية|paint/i, requiredInputs: ['quantity', 'productivity'] },
    { id: 'MEP-FIN', nameAr: 'تركيبات كهرباء نهائية', nameEn: 'Electrical Final Fix', discipline: 'electrical', element: 'Fixtures', phase: 'mep_final', unit: 'عدد', tradeKey: 'efinal', match: /أطقم|خلاط|نقاط|مفاتيح|بريزات|إنارة|اضاءة|إضاءة|لوحات/i, requiredInputs: ['quantity', 'productivity'] },
    { id: 'TST-COM', nameAr: 'اختبارات وتشغيل تجريبي', nameEn: 'Testing & Commissioning', discipline: 'mechanical', element: 'Systems', phase: 'testing', unit: 'LS', tradeKey: 'test', match: /اختبار|تجربة|commission|تشغيل تجريبي/i, requiredInputs: ['duration'] },
];

/** مرحلة في قالب تسلسل: مفتاح المرحلة + العلاقة بالمرحلة اللي بعدها */
export interface SeqStep {
    phase: string;
    nameAr: string;
    /** القوالب المتوقعة في المرحلة */
    templates: string[];
    /** العلاقة الافتراضية بالمرحلة التالية */
    relToNext: LinkType;
    lagToNext?: number;
    /** شرط التنفيذ للمرحلة */
    gate?: string;
}

export interface SequenceTemplate extends KBMeta {
    /** نظام إنشائي/طريقة تنفيذ */
    method: string;
    steps: SeqStep[];
}

/** قالب تسلسل المبنى الخرساني التقليدي (صب في الموقع) — من الحفر للتسليم */
export const SEQ_RC_CAST_IN_PLACE: SequenceTemplate = {
    id: 'SEQ-01', v: 1, name: 'تسلسل مبنى خرساني (صب في الموقع)', type: 'hard', src: SRC_USER, status: 'active',
    method: 'Cast In Place RC Building',
    reason: 'التسلسل المعياري لمبنى خرساني: تجهيز ← حفر ← تربة ← نظافة ← أساسات ← عزل ← ردم ← هيكل (أعمدة ثم أسقف) ← مباني وتأسيسات ← محارة ← عزل وأرضيات ← دهانات ← تركيبات ← اختبارات',
    steps: [
        { phase: 'preliminary', nameAr: 'أعمال تمهيدية', templates: ['PRL-MOB', 'PRL-SURVEY'], relToNext: 'FS' },
        { phase: 'excavation', nameAr: 'حفر ونزح', templates: ['EAR-EXC', 'EAR-DEW'], relToNext: 'FS', gate: 'استلام قاع الحفر' },
        { phase: 'soil', nameAr: 'تربة إحلال', templates: ['EAR-SOIL'], relToNext: 'FS', gate: 'اختبار كثافة الحقلية' },
        { phase: 'blinding', nameAr: 'خرسانة نظافة', templates: ['STR-PCC'], relToNext: 'FS' },
        { phase: 'foundation', nameAr: 'أساسات (تسليح/شدات/صب)', templates: ['STR-FDN-REB', 'STR-FDN-FRM', 'STR-FDN-CON'], relToNext: 'FS', lagToNext: 3, gate: 'استلام التسليح + مقاومة الخرسانة' },
        { phase: 'waterproofing', nameAr: 'عزل أساسات', templates: ['WPR-FDN'], relToNext: 'FS', gate: 'اعتماد العزل' },
        { phase: 'backfill', nameAr: 'ردم ودمك', templates: ['EAR-BACK'], relToNext: 'FS' },
        { phase: 'columns', nameAr: 'أعمدة', templates: ['STR-COL-REB', 'STR-COL-FRM', 'STR-COL-CON'], relToNext: 'FS', lagToNext: 3 },
        { phase: 'slabs', nameAr: 'أسقف وبلاطات', templates: ['STR-SLB-REB', 'STR-SLB-FRM', 'STR-SLB-CON'], relToNext: 'SS', lagToNext: 0, gate: 'استلام التسليح والتمديدات' },
        { phase: 'curing', nameAr: 'معالجة', templates: ['STR-CUR'], relToNext: 'FS', lagToNext: 7 },
        { phase: 'masonry', nameAr: 'مباني', templates: ['ARC-MAS'], relToNext: 'SS', lagToNext: 5, gate: 'هيكل الدورين اللي فوقه' },
        { phase: 'mep_rough', nameAr: 'تأسيسات', templates: ['MEP-RGH'], relToNext: 'FS', gate: 'اعتماد الأعمال المخفية' },
        { phase: 'plaster', nameAr: 'محارة', templates: ['ARC-PLS'], relToNext: 'FS' },
        { phase: 'insulation', nameAr: 'عزل مائي', templates: ['ARC-INS'], relToNext: 'FS', gate: 'اختبار الغمر' },
        { phase: 'flooring', nameAr: 'أرضيات', templates: ['ARC-FLR'], relToNext: 'FS' },
        { phase: 'painting', nameAr: 'دهانات', templates: ['ARC-PNT'], relToNext: 'FS' },
        { phase: 'mep_final', nameAr: 'تركيبات نهائية', templates: ['MEP-FIN'], relToNext: 'FS' },
        { phase: 'testing', nameAr: 'اختبارات وتسليم', templates: ['TST-COM'], relToNext: 'FS', gate: 'اختبارات الشبكات + قائمة ملاحظات' },
    ],
};

/** ملاحظات فروق الطرق التنفيذية — تظهر كتحذير لما المشروع يكون بنظام مختلف */
export const METHOD_NOTES: KBMeta[] = [
    { id: 'MTH-01', v: 1, name: 'فلات سلاب', type: 'soft', src: SRC_CMU9, status: 'active', reason: 'الفلات سلاب بيشيل الكمرات: أنشطة الكمرات تختفي، وشدات السقف تزيد، وفك الشدات بيعتمد على الكوابيل والشيك' },
    { id: 'MTH-02', v: 1, name: 'ما بعد الشد (Post-Tension)', type: 'soft', src: SRC_CMU9, status: 'active', reason: 'يضيف أنشطة توريد وتركيب الكابلات والشد والحقن، وفك الشدات بيستنى الشد مش مقاومة الخرسانة بس' },
    { id: 'MTH-03', v: 1, name: 'سابق الصب (Precast)', type: 'soft', src: SRC_CMU9, status: 'active', reason: 'العلاقات بتتحول لتركيب عناصر: التصنيع في المصنع خارج الموقع، والتركيب FS مع تقدم الهيكل، والأعمدة بتتركب مش بتصب' },
    { id: 'MTH-04', v: 1, name: 'مباني تقليدية (طوب)', type: 'soft', src: SRC_USER, status: 'active', reason: 'المباني بتبدأ بعد سقفين/تلاتة فوق الدور، والتأسيسات بتتم معاها بـ SS مش بعدها' },
    { id: 'MTH-05', v: 1, name: 'قواطيع جبس بورد', type: 'soft', src: SRC_USER, status: 'active', reason: 'بدل المباني والمحارة: هيكل معدني + ألواح + معالجة وصلات، والتأسيسات بتتم قبل إغلاق الألواح' },
];

/** قالب النشاط المطابق لاسم بند؛ null لو مفيش مطابقة */
export function templateFor(name: string, desc?: string): ActivityTemplate | null {
    const text = `${name || ''} ${desc || ''}`;
    for (const t of ACTIVITY_TEMPLATES) {
        if (t.not && t.not.test(text)) continue;
        if (t.match.test(text)) return t;
    }
    return null;
}

/** مرحلة القالب في قالب التسلسل (لو موجودة) */
export function seqStepFor(phase: string): SeqStep | null {
    return SEQ_RC_CAST_IN_PLACE.steps.find((s) => s.phase === phase) || null;
}
