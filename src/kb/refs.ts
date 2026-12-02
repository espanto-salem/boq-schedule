// مدد مرجعية منشورة لمحطات CNG ومحطات الوقود — المرحلة م5 (قرار المستخدم رقم 2: البرامج المرجعية من بحث الإنترنت).
// كل سجل بمصدره ورابطه وحالة تحققه. المصادر منشورة لشركات مقاولات/موردين (ليست كوداً) فحالتها «معرفة عامة».
// الاستخدام: معايرة النموذج والإنتاجيات (مقارنة مدد المراحل المحسوبة بالمدى المنشور) — لا تغيّر العلاقات.
import { SRC_FASTECH, SRC_WPI, SRC_COMMTANK, SRC_STEALTH, SRC_MINNUO, type KBMeta } from './types';

export interface RefDuration extends KBMeta {
    /** المدى المنشور كما ورد في المصدر */
    band: string;
    /** حد أدنى وحد أقصى بأيام العمل التقريبية (للمعايرة الآلية)، لو قابلة للتحويل */
    minWorkDays?: number;
    maxWorkDays?: number;
}

export const REF_DURATIONS: RefDuration[] = [
    { id: 'REF-01', v: 1, name: 'مدة إنشاء محطة CNG — حالة Shell Carson', type: 'soft', src: SRC_FASTECH, status: 'active', band: '4 شهور إنشاء (يونيو-سبتمبر 2021) + شهر تشغيل تجريبي وأول تموين (أكتوبر)', minWorkDays: 80, maxWorkDays: 105, reason: 'حالة تنفيذ حقيقية منشورة لمقاول EPC متخصص في محطات CNG: الإنشاء 4 شهور والتشغيل التجريبي وأول تموين بعدها بشهر' },
    { id: 'REF-02', v: 1, name: 'مدة إنشاء محطة CNG — حالة Chevron Visalia', type: 'soft', src: SRC_WPI, status: 'active', band: 'الإنشاء 4 شهور ضمن برنامج 18 شهر (دراسة جدوى شهر + تصميم وتراخيص وتوريد 14 شهر)', minWorkDays: 80, maxWorkDays: 105, reason: 'حالة ثانية مستقلة تؤكد أن إنشاء محطة CNG يقاس بحوالي 4 شهور، وأن التراخيص والتوريد هي الجزء الأطول خارج موقع التنفيذ' },
    { id: 'REF-03', v: 1, name: 'مدى مرحلة الإنشاء لمحطات الوقود عموماً', type: 'soft', src: SRC_COMMTANK, status: 'active', band: '2-6 شهور (والمعقد أو المتأخر 6-12+)', minWorkDays: 44, maxWorkDays: 135, reason: 'مدى منشور لمرحلة الإنشاء من أول الموقع للتشغيل — النموذج الكامل للمحطة لازم يقع جواه' },
    { id: 'REF-04', v: 1, name: 'مدة مظلة المحطة', type: 'soft', src: SRC_COMMTANK, status: 'active', band: '2-4 أسابيع', minWorkDays: 10, maxWorkDays: 24, reason: 'مظلات محطات الوقود (هيكل وتغطية) تستغرق 2-4 أسابيع' },
    { id: 'REF-05', v: 1, name: 'مدة تركيب الخزانات', type: 'soft', src: SRC_COMMTANK, status: 'active', band: '2-4 أسابيع', minWorkDays: 10, maxWorkDays: 24, reason: 'تركيب خزانات التخزين (حفر وإنزال وتوصيل وردم) 2-4 أسابيع حسب العدد' },
    { id: 'REF-06', v: 1, name: 'مدة الرصف والأرصفة وقواعد الخزانات', type: 'soft', src: SRC_COMMTANK, status: 'active', band: '1-3 أسابيع', minWorkDays: 5, maxWorkDays: 18, reason: 'الأسفلت والأرصفة وقواعد الخزانات (Tank pads) 1-3 أسابيع' },
    { id: 'REF-07', v: 1, name: 'مدة تركيب المعدات والأنظمة', type: 'soft', src: SRC_COMMTANK, status: 'active', band: '2-4 أسابيع', minWorkDays: 10, maxWorkDays: 24, reason: 'الديسبنسر وأنظمة المراقبة والحريق 2-4 أسابيع حسب حجم المحطة' },
    { id: 'REF-08', v: 1, name: 'تسلسل حتمي موثق: خزانة ← مواسير ← ردم ← رصف', type: 'soft', src: SRC_STEALTH, status: 'active', band: 'Tank set → Piping → Backfill → Paving؛ والتشغيل ← اختبار الإحكام ← أول تسليم وقود', reason: 'مصدر منشور يوثق نفس التسلسل المحتم في قواعدنا PREC-01 وPREC-02: لا ردم قبل المواسير واختبارها، ولا رصف قبل الردم — تأكيد خارجي مستقل' },
    { id: 'REF-09', v: 1, name: 'أعمال الموقع والتمديدات الأولية', type: 'soft', src: SRC_STEALTH, status: 'active', band: '2-3 أسابيع (أسابيع 8-10 من البرنامج)', minWorkDays: 10, maxWorkDays: 18, reason: 'التسوية والتخشين وتمديدات المرافق الأولية تسبق الخزانات والأساسات' },
    { id: 'REF-10', v: 1, name: 'مدى إنشاء CNG من دليل مورد معدات', type: 'soft', src: SRC_MINNUO, status: 'active', band: '6-12 شهر من الحفر للافتتاح (يشمل انتظار المعدات)', note: 'مصدر تسويقي أضعف — يُستخدم كسقف متحفظ فقط', minWorkDays: 120, maxWorkDays: 260, reason: 'تقدير أوسع يشمل زمن توريد المعدات الطويل — يفسر الفرق بين 4 شهور إنشاء صافي ومدة المشروع الكلية' },
];
