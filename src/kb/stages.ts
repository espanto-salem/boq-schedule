// قواعد تصنيف البنود لمراحل التنفيذ (1..14) — بيانات (كانت RULES ثابتة في logic.ts).
// ترتيب السجلات هو أولوية المطابقة: الأخص الأول. act=true يعني المطابقة على نشاط البند (أول 60 حرف) مش وصفه كله.
import { SRC_INTERNAL, type KBMeta } from './types';

export interface StageRule extends KBMeta {
    re: RegExp;
    stage: number;
    act?: boolean;
}

export const STAGE_RULES: StageRule[] = [
    { id: 'STAGE-01', v: 1, name: 'اختبار وتسليم', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /اختبار|تسليم|تشغيل|استلام/, stage: 14, reason: 'الاختبار والتشغيل والتسليم آخر مراحل المشروع' },
    { id: 'STAGE-02', v: 1, name: 'تمديدات وتأسيسات', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /تمديد|مواسير|ماسورة|علب|تأريض|تاريض|تأسيس|صرف|تغذية|مجاري/, stage: 7, reason: 'التأسيسات بعد المباني وقبل المحارة' },
    { id: 'STAGE-03', v: 1, name: 'فرش وتركيبات نهائية', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /أطقم|خلاط|نقاط|إنارة|اضاءة|إضاءة|مفاتيح|مآخذ|بريزات|تركيب.*(صحي|كهرب)|تنسيق|رصف|لاند/, stage: 13, reason: 'الفرش والتركيبات النهائية بعد الدهانات' },
    { id: 'STAGE-04', v: 1, name: 'مصاعد', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /مصاعد|أسانسير|أسانصر|سلالم كهربائية/, stage: 12, reason: 'المصاعد تركيبات متأخرة' },
    { id: 'STAGE-05', v: 1, name: 'خزانات وسخانات ومضخات', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /خزان|سخان|مضخ|طلمب/, stage: 12, reason: 'الخزانات والسخانات بعد المباني والمحارة' },
    { id: 'STAGE-06', v: 1, name: 'دهانات وفرش معماري', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /دهان|معجون|بويه|بوية|أبواب|ابواب|نجارة|ألومنيوم|الومنيوم|شبابيك|زجاج|لوحات|درابزين|حداد/, stage: 11, reason: 'الدهانات والفرش المعماري بعد المحارة والأرضيات' },
    { id: 'STAGE-07', v: 1, name: 'أرضيات وأسقف معلقة وكابلات', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /جبس|معلق|بلاط(?!ات)|سيراميك|رخام|جرانيت|بورسلين|أرضيات|ارضيات|باركيه|أسلاك|اسلاك|كابلات|سحب/, stage: 10, reason: 'الأرضيات والأسقف المعلقة بعد المحارة' },
    { id: 'STAGE-08', v: 1, name: 'محارة', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /محارة|بياض|لياسة|طرطشة/, stage: 9, reason: 'المحارة بعد المباني والتأسيسات' },
    { id: 'STAGE-09', v: 1, name: 'عزل', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /عزل|رطوبة|بيتومين|ميمبرين/, stage: 8, reason: 'العزل بعد المباني وقبل البلاط' },
    { id: 'STAGE-10', v: 1, name: 'مباني', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /مباني|مبانى|طوب|بلوك|حوائط|حوايط/, stage: 7, reason: 'المباني بعد الهيكل الخرساني' },
    { id: 'STAGE-11', v: 1, name: 'تغطية معدنية', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /تغطية|كلادينج|صاج|ساندوتش|سندويش/, stage: 8, reason: 'التغطية بعد الهيكل المعدني' },
    { id: 'STAGE-12', v: 1, name: 'هيكل معدني', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /هيكل معدني|الهيكل المعدني|ستيل|جمالون|جملون|هنجر|هنغار|معدنية/, stage: 7, reason: 'الهيكل المعدني بعد الأساسات' },
    { id: 'STAGE-13', v: 1, name: 'خرسانة أسقف وبلاطات', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /(حديد|تسليح|خرسانة|صب|شدة|شدات).*(أسقف|اسقف|سقف|بلاطات|بلاطة|كمرات|كمره|سلالم|سلم)|أسقف|اسقف|بلاطات|سلالم/, stage: 6, reason: 'الأسقف بعد الأعمدة' },
    { id: 'STAGE-14', v: 1, name: 'خرسانة أعمدة', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /(حديد|تسليح|خرسانة|صب|شدة|شدات).*(أعمدة|اعمدة|عمود|أعمده)|أعمدة|اعمدة/, stage: 5, reason: 'الأعمدة بعد الأساسات' },
    { id: 'STAGE-15', v: 1, name: 'خرسانة قواعد', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /(خرسانة|صب).*(قواعد|لبشة|لبشه|ميد|أساس|اساس|رقاب|سملة|أرضية)|قواعد|لبشة|لبشه/, stage: 4, reason: 'خرسانة القواعد بعد حديد التسليح' },
    { id: 'STAGE-16', v: 1, name: 'حديد أساسات', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /(حديد|تسليح|شدة|شدات).*(قواعد|لبشة|لبشه|ميد|أساس|اساس|رقاب|سملة)/, stage: 3, reason: 'حديد الأساسات بعد خرسانة النظافة' },
    { id: 'STAGE-17', v: 1, name: 'خرسانة عادية', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /خرسانة عادية|خرسانة نظافة|خرسانه عاديه/, stage: 2, reason: 'خرسانة النظافة بعد الحفر والإحلال' },
    { id: 'STAGE-18', v: 1, name: 'حفر وردم وتسوية', type: 'hard', src: SRC_INTERNAL, status: 'active', re: /حفر|ردم|تسوية|إزالة|ازالة|تمهيد|دك/, stage: 1, act: true, reason: 'أعمال الموقع الأولى' },
];
