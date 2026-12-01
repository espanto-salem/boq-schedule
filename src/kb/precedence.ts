// قواعد الأسبقية الهندسية «لازم يجي قبل» — بيانات (كانت PRECEDENCE_RULES ثابتة في sanity.ts).
// كل قاعدة: before لازم يسبق after. linkOnly = تُستخدم للحكم على الروابط فقط (مش ترتيب المراحل).
import { SRC_NOOR, SRC_ECP, SRC_INTERNAL, type KBMeta } from './types';

export interface PrecedenceRule extends KBMeta {
    before: RegExp;
    after: RegExp;
    beforeNot?: RegExp;
    afterNot?: RegExp;
    onlyIf?: RegExp;
    linkOnly?: boolean;
}

const INFRA = /مواسير|أنابيب|محابس|رصف|أسفلت|اسفلت|خندق/;

export const PRECEDENCE_RULES: PrecedenceRule[] = [
    { id: 'PREC-01', v: 1, name: 'المواسير قبل الردم', type: 'hard', src: SRC_NOOR, status: 'active', onlyIf: INFRA, before: /مواسير|أنابيب|محابس/, after: /^\s*(ردم|دفان)/, reason: 'تمديد المواسير قبل الردم عليها' },
    { id: 'PREC-02', v: 1, name: 'اختبار الضغط قبل الردم', type: 'hard', src: SRC_NOOR, status: 'active', onlyIf: INFRA, before: /اختبار.*ضغط|ضغط|فحص|تجربة/, after: /^\s*(ردم|دفان)/, reason: 'اختبار الضغط قبل الردم فوق المواسير' },
    { id: 'PREC-03', v: 1, name: 'المرافق قبل الرصف', type: 'hard', src: SRC_NOOR, status: 'active', before: /كابلات|مواسير|أنابيب/, after: /طبق[ةات]\s*(ال)?أساس|رصف|أسفلت|اسفلت|بردور|أرصفة|ارصفة/, reason: 'المرافق (مواسير وكابلات) قبل طبقات الرصف' },
    { id: 'PREC-04', v: 1, name: 'الهيكل المعدني قبل التغطية', type: 'hard', src: SRC_INTERNAL, status: 'active', before: /هيكل معدني|الهيكل المعدني|ستيل|جمالون|جملون/, after: /تغطية|كلادينج|صاج|ساندوتش/, reason: 'الهيكل المعدني قبل تغطية السقف والحوائط' },
    { id: 'PREC-05', v: 1, name: 'الهيكل المعدني على الخرسانة', type: 'hard', src: SRC_INTERNAL, status: 'active', linkOnly: true, before: /هيكل معدني|الهيكل المعدني|ستيل|جمالون|جملون/, after: /حديد|تسليح/, afterNot: /هيكل/, reason: 'الهيكل المعدني بيتثبت على الخرسانة مش على حديد التسليح' },
    { id: 'PREC-06', v: 1, name: 'لا اعتمادية بين المعدات وفرش التشطيب', type: 'soft', src: SRC_INTERNAL, status: 'active', linkOnly: true, before: /أطقم|خلاط|نقاط|مفاتيح|بريزات|إنارة|اضاءة|إضاءة/, after: /خزان|سخان|مضخ|طلمب|مصاعد|أسانسير/, reason: 'مفيش اعتمادية فنية بين الخزانات/المصاعد وفرش التشطيب والنقاط' },
    { id: 'PREC-07', v: 1, name: 'الحفر قبل الخرسانة', type: 'hard', src: SRC_NOOR, status: 'active', before: /حفر|تسوية|تمهيد|دك/, beforeNot: /ردم|دفان/, after: /خرسانة|صب|حديد|تسليح/, reason: 'الحفر والتجهيز قبل أي أعمال خرسانة' },
    { id: 'PREC-08', v: 1, name: 'الردم بعد صب الأساسات', type: 'hard', src: SRC_NOOR, status: 'active', before: /قواعد|لبشة|لبشه|ميد|أساس|اساس/, beforeNot: /حفر|ردم|دفان|إحلال|احلال|عزل/, after: /ردم|دفان/, afterNot: /إحلال|احلال|تحت (ال)?(قواعد|أساس|اساس)|مواسير|خنادق|صرف|مياه|كابلات/, reason: 'الردم حول الأساسات بعد صب القواعد ومعالجتها' },
    { id: 'PREC-09', v: 1, name: 'خرسانة النظافة أولًا', type: 'hard', src: SRC_NOOR, status: 'active', before: /عادية|نظافة/, after: /حديد|تسليح|مسلحة/, reason: 'خرسانة النظافة قبل الحديد والخرسانة المسلحة' },
    { id: 'PREC-10', v: 1, name: 'الحديد قبل الصب', type: 'hard', src: SRC_NOOR, status: 'active', before: /حديد|تسليح/, beforeNot: /أسوار|اسوار|مظل|قطاعات حديد|باب حديد|ألومنيوم|الومنيوم|هاوسينج/, after: /خرسانة|صب/, afterNot: /عادية|نظافة|حديد|تسليح/, reason: 'حديد التسليح قبل الصب' },
    { id: 'PREC-11', v: 1, name: 'الأساسات قبل الأعمدة', type: 'hard', src: SRC_ECP, status: 'active', before: /قواعد|لبشة|لبشه|ميد|سملة|أساس/, beforeNot: /عزل|حفر|ردم/, after: /أعمدة|اعمدة/, reason: 'الأساسات قبل الأعمدة' },
    { id: 'PREC-12', v: 1, name: 'الأعمدة قبل الأسقف', type: 'hard', src: SRC_ECP, status: 'active', before: /أعمدة|اعمدة/, after: /أسقف|اسقف|بلاطات|كمرات|كمره|سلالم/, reason: 'الأعمدة قبل الأسقف' },
    { id: 'PREC-13', v: 1, name: 'السقف قبل مباني الدور', type: 'hard', src: SRC_NOOR, status: 'active', before: /بلاطات|(خرسانة|صب|مسلحة).*(أسقف|اسقف)|هوردي|فلات/, after: /مباني|مبانى|طوب|بلوك/, reason: 'سقف الدور قبل مبانيه' },
    { id: 'PREC-14', v: 1, name: 'المباني قبل المحارة', type: 'hard', src: SRC_NOOR, status: 'active', before: /مباني|مبانى|طوب|بلوك|حوائط|حوايط/, beforeNot: /سيراميك|بلاط|رخام|جرانيت|بورسلين|دهان|جبس|محارة|عزل|تغطية|صاج/, after: /محارة|بياض|لياسة|طرطشة/, reason: 'المباني قبل المحارة' },
    { id: 'PREC-15', v: 1, name: 'التأسيسات قبل المحارة', type: 'hard', src: SRC_NOOR, status: 'active', before: /تمديد|مواسير|ماسورة|علب|تأسيس|تأريض|تاريض/, after: /محارة|بياض|لياسة/, reason: 'تأسيسات الصحي والكهرباء قبل المحارة' },
    { id: 'PREC-16', v: 1, name: 'المباني قبل العزل', type: 'hard', src: SRC_NOOR, status: 'active', before: /مباني|مبانى|طوب/, after: /^(?!.*(?:أساس|قواعد|لبشة|لبشه|بدروم|أرضي))(?=.*(?:حمام|مطبخ|مطابخ|سطح|أسطح|سقف|حوائط|خزان|مبلول)).*(?:عزل|ميمبرين|بيتومين)/, reason: 'المباني قبل العزل' },
    { id: 'PREC-17', v: 1, name: 'العزل قبل البلاط', type: 'hard', src: SRC_NOOR, status: 'active', before: /عزل|ميمبرين|بيتومين/, after: /بلاط(?!ات)|سيراميك|رخام|بورسلين|أرضيات|ارضيات/, reason: 'العزل قبل البلاط (الأماكن المبلولة)' },
    { id: 'PREC-18', v: 1, name: 'المحارة قبل الأرضيات', type: 'hard', src: SRC_NOOR, status: 'active', before: /محارة|بياض|لياسة/, after: /بلاط(?!ات)|سيراميك|رخام|بورسلين|أرضيات|ارضيات|باركيه/, reason: 'المحارة قبل الأرضيات' },
    { id: 'PREC-19', v: 1, name: 'المحارة قبل الدهانات', type: 'hard', src: SRC_NOOR, status: 'active', before: /محارة|بياض|لياسة/, after: /دهان|معجون|بويه|بوية/, reason: 'المحارة قبل الدهانات — ممنوع دهان قبل محارة' },
    { id: 'PREC-20', v: 1, name: 'المحارة قبل الأسقف المعلقة', type: 'hard', src: SRC_NOOR, status: 'active', before: /محارة|بياض|لياسة/, after: /جبس|أسقف معلقة|اسقف معلقة|معلق/, reason: 'المحارة قبل الأسقف المعلقة' },
    { id: 'PREC-21', v: 1, name: 'سحب الأسلاك قبل الدهانات', type: 'hard', src: SRC_NOOR, status: 'active', before: /أسلاك|اسلاك|كابلات|سحب/, after: /دهان|معجون|بويه|بوية/, reason: 'سحب الأسلاك بعد المحارة وقبل الدهانات' },
    { id: 'PREC-22', v: 1, name: 'الأرضيات قبل النجارة والألومنيوم', type: 'hard', src: SRC_NOOR, status: 'active', before: /بلاط(?!ات)|سيراميك|أرضيات|ارضيات|رخام/, after: /نجارة|أبواب|ابواب|ألومنيوم|الومنيوم/, reason: 'الأرضيات قبل النجارة والألومنيوم (الشغل المبلول قبل الفرش)' },
    { id: 'PREC-23', v: 1, name: 'الدهان قبل فرش الكهرباء', type: 'hard', src: SRC_NOOR, status: 'active', before: /دهان|معجون/, after: /مفاتيح|بريزات|نقاط|إنارة|اضاءة|إضاءة/, afterNot: /تمديد|مواسير|علب|أسلاك|اسلاك|كابلات|تأسيس|لوحات/, reason: 'الدهان قبل فرش الكهرباء (مفاتيح ونقاط)' },
    { id: 'PREC-24', v: 1, name: 'الخزانات بعد المباني والمحارة', type: 'hard', src: SRC_NOOR, status: 'active', before: /مباني|مبانى|طوب|محارة/, after: /خزان|سخان|مضخة|طلمبة/, reason: 'الخزانات والسخانات بعد المباني والمحارة' },
    { id: 'PREC-25', v: 1, name: 'التشطيبات قبل الاختبار والتسليم', type: 'hard', src: SRC_NOOR, status: 'active', before: /دهان|معجون|بلاط/, beforeNot: /خرسانة|مسلحة|صب |حفر|ردم|دفان/, after: /اختبار|تسليم|تشغيل|استلام/, afterNot: /غمر|عزل|ضغط|فحص|تجربة|الاختبارات|مكعبات|خرسانة/, reason: 'التشطيبات قبل الاختبار والتسليم' },
];
