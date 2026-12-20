import type { FeedbackEntry, Item, Pred, Project, LinkType } from './boq';
import { kbPass } from './kb/wire';
import { enTerms, findCyclePath, reachesPred, arBand, arRel, isActiveLink, unlinkedItems } from './boq';
import { auditSequencing, illogicalLink } from './sanity';
import { STAGE_RULES, CROSS_RULES, CURING_RULES, DEFAULT_CURING_DAYS } from './kb';

// نفس القواعد لكن حديد التسليح بتاع القواعد بيتحط قبل الخرسانة: فنقدّم قاعدة الحديد على الخرسانة في المطابقة
export function stageWithRule(name: string): { st: number; rule: string } | null {
    const text = enTerms(name || '');
    // تربة وإحلال = أول مرحلة في الموقع؛ طبقات الأساس (دقشوم/سن/أسفلت) تيجي قبل البلاط والتشطيبات
    const raw = name || '';
    const both = `${text} ${raw}`;
    const head = both.slice(0, 130);
    const act = text.slice(0, 60);
    // دكة الأرضيات/فرشة البلاط (خرسانة عادية أسفل تشطيب الأرضيات أو عزل دورات المياه) بعد الردم الداخلي والمباني — مش خرسانة نظافة مع الأساسات
    if (/دك(ة|ه)\s+خرسان|فرشة\s+(من\s+)?خرسان/.test(head) && !/قواعد|أساس|اساس|لبشة|لبشه/.test(head)) return { st: 7, rule: 'STX-57' };
    // الخرسانة الإنشائية تتحدد من عنوان البند (أول 130 حرف) مش من كلمات الوصف الطويل زي «تكسير المكعبات» أو «الاختبارات»
    if (/خرساني?ة\s+(عادية|نظافة)|خرسانه عاديه/.test(head) && !/أرصفة|ارصفة|بردورات|بردورة|إنترلوك|إنترلوك|ميول|مسلحة|مسلحه/.test(head)) return { st: 2, rule: 'STX-01' };
    if (/خرسانة مسلحة|خرسانة مسلحه/.test(head) && /غرف(ة)? تفتيش|مانهول|بيارة/.test(head)) return { st: 5, rule: 'STX-02' };
    if (/خرسانة مسلحة|خرسانة مسلحه/.test(head) && /قواعد|لبشة|لبشه|ميد|سملات|أساسات|اساسات/.test(head)) return { st: 4, rule: 'STX-03' };
    if (/خرسانة مسلحة|خرسانة مسلحه/.test(head) && /أعمدة|اعمدة|عمود/.test(head)) return { st: 5, rule: 'STX-04' };
    if (/خرسانة مسلحة|خرسانة مسلحه/.test(head) && /أسقف|اسقف|بلاطات|بلاطة|كمرات|كمره/.test(head) && !/ميول/.test(head)) return { st: 6, rule: 'STX-05' };
    if (/حديد|تسليح/.test(head) && /بلاطة|بلاطات|أرضية خرسانية|ارضية خرسانية/.test(head) && !/تكسير/.test(act)) return { st: 6, rule: 'STX-06' };
    // لوحات التوزيع والمفاتيح الرئيسية وصناديق التوصيل ومقابس المعلومات تركيبات كهرباء نهائية
    if (/لوحة توزيع|مفتاح شنيدر|صندوق توصيل|مقبس معلومات|لوحة تحكم/.test(head.slice(0, 70)) && !/خرسانة|قواعد/.test(head.slice(0, 70))) return { st: 13, rule: 'STX-07' };
    // ترابيع الخرسانة (بلاطات الحوش والأرصفة) أعمال خارجية فوق طبقة الأساس مش خرسانة أساسات
    if (/ترابيع/.test(head.slice(0, 70)) && !/تكسير|هدم|إزالة|ازالة|طبقة أساس|دقشوم/.test(head.slice(0, 70))) return { st: 7, rule: 'STX-08' };
    // الأسوار والبوابات الحديد تشطيب خارجي حتى لو فيها ميدة خرسانة (مش أساسات المبنى)
    if (/أسوار|اسوار/.test(head.slice(0, 60)) && !/تكسير|هدم|فك|إزالة|ازالة/.test(act)) return { st: 11, rule: 'STX-09' };
    // شبكات تحت الأرض (مواسير صرف/حريق/غاز، غرف تفتيش، مجاري فخار، كابلات ومواسير كهرباء تحت الأرض، بئر أرضي): مع الأساسات وقبل طبقة الأساس والرصف
    if ((/(تحت (ال)?أرض|تحت (ال)?ارض)|غرف(ة)?\s*تفتيش|مجرى[^.]{0,30}(فخار|دائر)|خطوط مواسير\s*HDPE|HDPE|سيملس|كابل (نحاس )?ضغط|U\.?P\.?V\.?C[^.]{0,20}10\s*بار|بئر أرض|بير أرض/i.test(head.slice(0, 110)) || (/مواسير|كابل/.test(head.slice(0, 70)) && /تحت (ال)?أرض|تحت (ال)?ارض/.test(both))) && !/تكسير|هدم|فك|إزالة|ازالة|خرسانة مسلحة/.test(act)) return { st: 5, rule: 'STX-10' };
    // غرف الغاز المبنية بالطوب مباني (مرحلة 7) حتى لو وصفها الطويل فيه محارة أو دهان
    if (/غرف(ة)?\s*(ال)?(غاز|محابس)/.test(head) && /مباني|مبانى|طوب/.test(head)) return { st: 7, rule: 'STX-11' };
    // جريليا/حوامل كابلات = تأسيسات كهرباء مبكرة مش قواعد خرسانية
    if (/جريليا|حوامل كابلات|كابل تراي|cable tray/i.test(head.slice(0, 70))) return { st: 7, rule: 'STX-12' };
    // خرسانة أرضيات الموقع والأرصفة والبردورات: أعمال خارجية بعد طبقة الأساس (مرحلة 6) — مش آخر المشروع
    if (/أرضيات الموقع|ارضيات الموقع/.test(head.slice(0, 80)) && /خرسانة/.test(head)) return { st: 7, rule: 'STX-13' };
    // تربة الإحلال أول المشروع حتى لو وصف البند فيه اختبارات أو كلمات تانية
    if (/إحلال|احلال/.test(head.slice(0, 70)) && /ترب|رمل|رمال|دك|دمك|بديل/.test(head.slice(0, 70))) return { st: 1, rule: 'STX-14' };
    // الكشافات والإضاءة تركيب نهائي حتى لو «بالمظلة»؛ الشفاطات والأطقم الصحية والسخانات تركيبات نهائية
    if (/كشاف|كشافات/.test(head.slice(0, 60))) return { st: 13, rule: 'STX-15' };
    if (/مرحاض|حوض (غسيل|مطبخ)|بيديه|بانيو|خلاط|سخان|شفاط/.test(head.slice(0, 70)) && !/خرسانة|قواعد/.test(head.slice(0, 70))) return { st: 13, rule: 'STX-16' };
    // سيفون الأرضية وصرف الأرضيات تأسيسات بتتركب قبل التشطيب
    if (/سيفون أرضية|سيفون ارضية/.test(head.slice(0, 70))) return { st: 7, rule: 'STX-17' };
    // المحارة والبياض تشطيب بعد المباني — حتى لو الوصف فيه «حديد مجلفن» أو «سلك شبك»
    if (/محارة|بياض|لياسة|تخشين|طرطشة/.test(head) && !/تكسير/.test(act)) return { st: 9, rule: 'STX-18' };
    // الدهانات والبوية تشطيب آخر المشروع — حتى لو البند «لزوم الأسقف» (مش سقف خرساني)
    if (/دهان|دهانات|معجون|بويه|بوية|بلاستيك|طلاء/.test(head) && !/مواسير|ماسورة|أنابيب|U\.?P\.?V\.?C|عازل|عزل|ميمبرين|بيتومين|إيبوكسي|ايبوكسي|مظل(ة|ات)|هاوسينج|حديد/.test(head)) return { st: 11, rule: 'STX-19' };
    // المظلات والهياكل المعدنية (حديد 37/هاوسينج/قطاعات): عنوان البند هو الحكم — الوصف بيذكر قواعد ودهانات واختبارات ضمن نفس البند
    if (/مظل(ة|ات)|هاوسينج|هيكل معدني|هيكل حديد|قطاعات حديد/.test(act)) return { st: 6, rule: 'STX-20' };
    // المباني مرحلة 7 حتى لو الوصف فيه كلمات تشطيب أو اختبارات
    if (/مباني|مبانى|طوب|بلوك/.test(head) && !/تكسير|هدم|إزالة|ازالة|فك/.test(act) && !/غرف(ة)?\s*(ال)?(غاز|محابس)|جزر التموين|جزيرة/.test(head)) return { st: 7, rule: 'STX-21' };
    // بئر الأرضي والتأريض تأسيسات كهرباء مبكرة مش اختبار آخر المشروع
    if (/بئر أرض|بير أرض|قضبان (ال)?(أرض|ارض)|مانعة صواعق/.test(text)) return { st: 7, rule: 'STX-22' };
    // فك معدات/عناصر موجودة = إزالات في أول المشروع
    if (/فك\s+(و?(إزالة|ازالة)\s+)?(طلمبة|مضخة|مضخات|عداد|لوحة|سخان|خزان|أنبوبة|انبوبة)/.test(act)) return { st: 1, rule: 'STX-23' };
    // عزل الأساسات (رأسي/أفقي/قصة الردم/بدروم) = مرحلة 5، بعد صب القواعد وقبل الردم
    // الاستبعاد (حمامات/أسطح/خزان) بيشتغل بس لو عنوان البند نفسه مفيهوش سياق أساسات — وصف طويل زي «يغطى جميع الأسطح» ميلغيش عزل الأساسات
    if (/عازل|عزل|ميمبرين|بيتومين/.test(head) && !/حرارة|حراري/.test(head)
        && /أساس|اساس|قواعد|لبشة|لبشه|بدروم|قصة (ال)?ردم|رأسية وأفقية/.test(both)
        && !(/حمام|مطبخ|دورات المياه|[أاإ]سطح|سقف|خزان|مبلول|سباحة/.test(head) && !/أساس|اساس|قواعد|لبشة|لبشه|بدروم|قصة (ال)?ردم|رأسية وأفقية/.test(head))) return { st: 5, rule: 'STX-24' };
    // عزل (رأسي/أفقي/ممبرين/بيتومين) = مرحلة 8، حتى لو الاسم فيه «دهان»
    if (/عازل|عزل|ميمبرين|بيتومين/.test(head) && !/حرارة|حراري/.test(head)) return { st: 8, rule: 'STX-25' };
    // بند نشاطه ردم/دفان صريح مش «تربة عامة» حتى لو عنوانه ذكر التربة — الردم بيتصنف في STX-51
    if (/ترب|إحلال|احلال/.test(head) && !(/ردم|دفان/.test(act) && !/حفر/.test(act)) && !/خرسانة|قواعد|أعمدة|سقف|مبان|بلاط|دهان|عزل|أترب|اترب/.test(head)) return { st: 1, rule: 'STX-26' };
    if (/دقشوم|أسفلت|اسفلت|طبقة أساس/.test(head) && !/دهان|بلاط|سيراميك|رخام|دهانات/.test(head) && !/تكسير|هدم|إزالة|ازالة|فك/.test(act)) return { st: 6, rule: 'STX-27' };
    // محطات تموين الغاز (CNG): مظلات الحديد هيكل مش تسليح، والتشغيل والتجهيزات في الآخر
    // قواعد معدات الغاز (كمبروسور/ديسبنسر/خزانات/حاويات) خرسانة قواعد في أول المشروع
    if (/خرسانة|قواعد/.test(text) && /قواعد|أساس/.test(text) && /كمبروسور|كمبرسور|كمبروسر|كباس|ضاغط|ديسبنسر|دسبنسر|ديسبنسير|ماكين(ة|ات) (ال)?تموين|موزع(ات)? (ال)?(وقود|غاز)|معدات|ماكينات|خزانات|حاويات/.test(text) && !/تركيب (ال)?(كمبروسور|كمبرسور|كمبروسر|كباس|ضاغط|ديسبنسر|دسبنسر|ديسبنسير|ماكين(ة|ات) (ال)?تموين|موزع(ات)? (ال)?(وقود|غاز))/.test(text.slice(0, 40))) return { st: 4, rule: 'STX-28' };
    // تشغيل واختبار ضغط الغاز والتسليم: آخر حاجة بعد الخزانات والكمبروسور والديسبنسر والمواسير — لكن اختبار ضغط المواسير نفسها بدري (قبل ردم الخنادق) فيمسكه STX-43
    if (((/غاز/.test(text) && /(اختبار|فحص).*(ضغط|تشغيل)|تشغيل تجريبي|تسليم|commission/i.test(text)) || (/(اختبار|فحص)\s*(ال)?ضغط|تشغيل تجريبي|تسليم (ال)?محطة/.test(text) && !/مياه|صرف|حريق|ردم|خرسانة|مواسير مياه|شبكة/.test(text))) && !/تركيب (ال)?(كمبروسور|كمبرسور|كمبروسر|كباس|ضاغط|ديسبنسر|دسبنسر|ديسبنسير|ماكين(ة|ات) (ال)?تموين|موزع(ات)? (ال)?(وقود|غاز))/.test(text.slice(0, 40)) && !/مواسير|أنابيب|انابيب/.test(act)) return { st: 14, rule: 'STX-29' };
    if (/خزان(ات)?/.test(text) && /غاز|أسطوان|ضغط/.test(text) && !/خرسانة|قواعد/.test(text)) return { st: 8, rule: 'STX-30' };
    if (/علاوة/.test(text) && /دهان|إيبوكسي|ايبوكسي/.test(text)) return { st: 11, rule: 'STX-31' };
    // الكشافات ووحدات الإضاءة تركيبات نهائية حتى لو بتركب على المظلة
    if (/كشاف|كشافات|لمب(ة|ات)|سبوت/.test(text) && !/خرسانة|قواعد/.test(text)) return { st: 13, rule: 'STX-32' };
    if (/مظل(ة|ات)|قطاعات حديد/.test(text) && !/خرسانة|قواعد|دهان|طلاء/.test(text)) return { st: 6, rule: 'STX-33' };
    if (/أسوار|اسوار|سور\s|باب|أبواب|شباك|شبابيك|مانعة صواعق|درابزين/.test(text) && !/خرسانة|قواعد|ردم|حفر/.test(text) && !/تكسير|هدم|إزالة|ازالة|فك/.test(act)) return { st: 11, rule: 'STX-34' };
    // التكسير والإزالة: نشاط البند (أول 60 حرف) مش أي ذكر في الوصف (زي «تكسير المكعبات» في بنود الخرسانة)
    if (/تكسير|هدم|فك\s*و?\s*(إزالة|ازالة)|إزالة|ازالة/.test(act) && !/اختبار|مكعبات/.test(act)) return { st: 1, rule: 'STX-35' };
    if (/غرف(ة)?\s*(ال)?(غاز|محابس)|جزر التموين|جزيرة/.test(text) && !/اختبار/.test(text)) return { st: 5, rule: 'STX-36' };
    if (/كمبروسور|كمبرسور|كمبروسر|كباس|ضاغط|ديسبنسر|دسبنسر|ديسبنسير|ماكين(ة|ات) (ال)?تموين|موزع(ات)? (ال)?(وقود|غاز)/.test(text.slice(0, 80)) && !/خرسانة|قواعد|حاويات/.test(text.slice(0, 80))) return { st: 8, rule: 'STX-37' };
    if (/كاميرا|كاميرات|نذار|الكشف عن|كاشف|جرس|فلاشر|طفاي|صناديق حريق/.test(text.slice(0, 80)) && !/خرسانة|قواعد|حاويات/.test(text.slice(0, 80))) return { st: 13, rule: 'STX-38' };
    // بنية تحتية: ردم الخنادق بعد المواسير واختبار الضغط (اسم البند فيه قرينة السياق)
    if (/^\s*(ردم|دفان)/.test(text) && /مواسير|أنابيب|خنادق|قناة|قنوات|صرف|مياه/.test(text)) return { st: 9, rule: 'STX-39' };
    if (/كابلات|أسلاك|اسلاك/.test(text) && /أرضية|ارضية|تحت الأرض|طرق|خنادق/.test(text)) return { st: 7, rule: 'STX-40' };
    if (/طبق[ةات]\s*(ال)?أساس/.test(text)) return { st: 6, rule: 'STX-41' };
    if (/(دك|تمهيد).*(أساس|رصف|أسفلت|اسفلت)/.test(text)) return { st: 9, rule: 'STX-42' };
    if (/اختبار.*ضغط|ضغط.*اختبار|فحص|تجربة/.test(text)) return { st: 8, rule: 'STX-43' };
    if (/عزل|ميمبرين|بيتومين/.test(text) && /أساس|قواعد|لبشة|لبشه|بدروم|أرضي/.test(text)) return { st: 5, rule: 'STX-44' };
    // عزل مائي عام (من غير تحديد حمامات/سطح/مطبخ): بيتفهم إنه عزل اللبشة والأساسات أولاً
    if (/عزل/.test(text) && /مائي|مائى|رطوبة|ميمبرين|بيتومين/.test(text) && !/حمام|حمامات|مطبخ|مطابخ|سطح|أسطح|سقف|حوائط|مباني|خزان|مناطق مبلولة|سباحة/.test(text)) return { st: 5, rule: 'STX-45' };
    if (/اختبار|فحص|تجربة/.test(text) && /غمر.*(حمام|عزل|سطح|خزان)|عزل|تسريب.*حمام/.test(text)) return { st: 8, rule: 'STX-46' };
    // خرسانة ميول السطح (سكريد الميول) بتتعمل على سقف المبنى بعد الهيكل — مش خرسانة نظافة في أول المشروع
    if (/ميول (ال)?[أاإ]?سطح/.test(both)) return { st: 8, rule: 'STX-47' };
    // خرسانة الأرصفة والبردورات أعمال خارجية مع طبقات الرصف في آخر المشروع — مش خرسانة نظافة
    if (/أرصفة|ارصفة|بردورات|بردورة|إنترلوك|إنترلوك/.test(both) && !/خرسانة مسلحة|قواعد|أساس|اساس/.test(both)) return { st: 7, rule: 'STX-48' };
    // دكت أو قطاع من المباني/الطوب مباني حتى لو وصفه فيه «فرشة من الخرسانة العادية»
    if (/مباني|مبانى|طوب|بلوك/.test(head) && /دكت|غرف(ة)?|حوائط|حوايط|سور|أسوار|اسوار/.test(head)) return { st: 7, rule: 'STX-49' };
    if (/خرسانة عادية|خرسانة نظافة|خرسانه عاديه/.test(text)) return { st: 2, rule: 'STX-50' };
    // الردم الهندسي: ردم حول الأساسات/داخل المبنى/خلف الحوائط بييجي بعد صب القواعد والمعالجة (مرحلة 5)،
    // مش مع الحفر في مرحلة 1. الاستثناء: تربة الإحلال/الطبقة تحت القواعد دي فعلاً قبل الصب (مرحلة 1).
    // اسم مركّب بيبدأ بالحفر («حفر وردم») = أول نشاط في الموقع: الحفر هو اللي بيحكم الترتيب،
    // ومينفعش يتصنّف ردم (مرحلة 5) لأن ده بيحط الحفر بعد صب القواعد
    if (/^\s*(حفر|تكريك|تسوية|إزالة|ازالة)/.test(text) && /(ردم|دفان)/.test(text.slice(0, 50))) return { st: 1, rule: 'STX-52' };
    if (/^\s*(ردم|دفان)/.test(text) || /(ردم|دفان)/.test(text.slice(0, 50))) {
        // استثناء الإحلال بيتقرر من عنوان البند فقط: أي ذكر لـ«التربة» جوه الوصف الطويل (زي «غمر التربة الأصلية») ميحولش الردم لمرحلة 1
        if (/إحلال|احلال|تحت (ال)?(قواعد|لبشة|لبشه|أساس|اساس)|ترب[ةه]\s+(ال)?إحلال|طبقة (ال)?أساس|دقشوم/.test(head)) return { st: 1, rule: 'STX-51' };
        return { st: 5, rule: 'STX-51' };
    }
    if (/^\s*(حفر|تسوية|إزالة|ازالة)/.test(text)) return { st: 1, rule: 'STX-52' };
    if (/(حديد|تسليح)/.test(text) && /(قواعد|لبشة|لبشه|ميد|أساس|اساس|رقاب|سملة)/.test(text)) return { st: 3, rule: 'STX-53' };
    if (/حديد|تسليح/.test(text) && !/خرسانة|صب/.test(text)) return { st: 3, rule: 'STX-54' };
    for (const r of STAGE_RULES) { if (r.status === 'active' && r.re.test(r.act ? act : text)) return { st: r.stage, rule: r.id }; }
    if (/هوردي|فلات|سلاب|بلاطة|الأدوار|الادوار|كمرات|كمره/.test(text)) return { st: 6, rule: 'STX-55' };
    if (/خرسانة|صب|شدة|شدات/.test(text)) return { st: 6, rule: 'STX-56' };
    return null;
}

export function strictStage(name: string): number | null {
    const r = stageWithRule(name);
    return r ? r.st : null;
}

type Kind = 'rebar' | 'concrete' | null;
export function elementOf(name: string): string | null {
    // أسوار ومظلات مش عناصر إنشائية رئيسية حتى لو وصفها فيه «ميدة خرسانية» أو «حديد»: منعشلتش سلسلة قواعد ← أعمدة ← أسقف
    // الحكم من عنوان البند (أول 40 حرف) — ذكر «المظلة» في ذيل بند خرسانة أعمدة مامنعش تصنيفه
    if (/أسوار|اسوار|سور|مظلة|مظلات/.test((name || '').slice(0, 40))) return null;
    if (/قواعد|لبشة|لبشه|أساس|اساس|ميد|رقاب|سملة/.test(name)) return 'found';
    if (/أعمدة|اعمدة|عمود/.test(name)) return 'cols';
    if (/أسقف|اسقف|سقف|بلاطات|بلاطة|كمرات|كمره/.test(name)) return 'slab';
    if (/سلالم|سلم/.test(name)) return 'stairs';
    return null;
}
export function kindOf(name: string): Kind {
    // التصنيف من نشاط البند (أول 60 حرف) مش من كلمات الوصف الطويل زي «تكسير المكعبات» أو «حديد التسليح» في ذيل بند خرسانة
    const head = (name || '').slice(0, 60);
    // بنود التكسير والإزالة مش حديد تسليح ولا صبّة حتى لو اسمها فيه «خرسانة مسلحة» أو «حديد تسليح»
    if (/تكسير|إزالة|ازالة|هدم/.test(head)) return null;
    if (/خرسانة|صب/.test(head)) return 'concrete';
    if (/حديد|تسليح/.test(head)) return 'rebar';
    return null;
}

// يراجع علاقات المشروع (من النظام أو يدوية) على منطق التنفيذ ويصلّحها:
// 1) يشيل أي علاقة بتخلي بند لاحق في التسلسل الهندسي سابق لبند أبكر منه.
// 2) يضيف حديد التسليح قبل خرسانة نفس العنصر.
// 3) يضمن إن الأعمدة بعد القواعد والأسقف بعد الأعمدة لو الاتنين موجودين.
export function enforceLogic(project: Project, only?: Set<string>): { project: Project; removed: number; added: number; links: string[] } {
    // رابط المهندس (يدوي أو معتمد) ما يتمسحش ولا يتعدّل بقاعدة استدلالية — يتعلّم override ويتحفظ
    const prot = (p: Pred) => p.src === 'user' || p.status === 'accepted';
    const mark = (p: Pred): Pred => (p.override ? p : { ...p, override: true });
    const st = new Map<string, number | null>();
    project.items.forEach((it) => st.set(it.id, strictStage(it.name)));
    let removed = 0; let added = 0;
    const linked: string[] = [];
    const ctx = project.items.map((it) => it.name).join(' ');
    const items: Item[] = project.items.map((it) => {
        if (only && !only.has(it.id)) return it;
        const mine = st.get(it.id);
        if (mine == null) return it;
        const preds = it.preds.flatMap((p) => {
            if (p.ruleRef === 'GEO') return [p];
            const theirs = st.get(p.id);
            if (theirs != null && theirs > mine) { if (prot(p)) return [mark(p)]; removed += 1; return []; }
            return [p];
        });
        return preds.length === it.preds.length && preds.every((q, i) => q === it.preds[i]) ? it : { ...it, preds };
    });
    // خرايط بالمعرف بدل find/findIndex جوه الحلقات: ده كان O(n²) وبيعلّق المشاريع الكبيرة
    // (1000 بند = 24 ثانية، 2000 بند = أكتر من دقيقة). المصفوفة items طولها ثابت، فالمؤشر بيفضل صح
    // حتى بعد ما نستبدل عنصر بـ items[idx] = ...
    const idxOf = new Map<string, number>();
    items.forEach((x, i) => { if (!idxOf.has(x.id)) idxOf.set(x.id, i); });
    const byId = (id: string): Item | undefined => { const i = idxOf.get(id); return i === undefined ? undefined : items[i]; };
    // نفس reaches بالظبط بس من غير items.find لكل خطوة (كان O(n) جوه DFS)
    const reachesFast = (from: string, target: string): boolean => {
        const seen = new Set<string>(); const stack = [from];
        while (stack.length) {
            const id = stack.pop() as string;
            if (id === target) return true;
            if (seen.has(id)) continue;
            seen.add(id);
            const it2 = byId(id);
            if (it2) it2.preds.forEach((p) => stack.push(p.id));
        }
        return false;
    };
    // روابط معكوسة حسب قواعد التسلسل المعروفة (دهان قبل محارة، سقف قبل أعمدة...)
    const reversed = new Set(auditSequencing(items).filter((v) => v.kind === 'link').map((v) => `${v.bId}|${v.aId}`));
    if (reversed.size) {
        for (let i = 0; i < items.length; i += 1) {
            const keep = items[i].preds.flatMap((p) => (p.ruleRef === 'GEO' || !reversed.has(`${items[i].id}|${p.id}`) ? [p] : prot(p) ? [mark(p)] : []));
            if (keep.length !== items[i].preds.length) { removed += items[i].preds.length - keep.length; items[i] = { ...items[i], preds: keep }; }
        }
    }
    // الردم على المواسير على طبقات: يبدأ مع بداية المواسير + يومين (SS+2) مش بعد كل المواسير
    for (const it of items.slice()) {
        if (!/^\s*(ردم|دفان)/.test(it.name)) continue;
        const idx = (idxOf.get(it.id) ?? -1);
        if (idx < 0) continue;
        let touched = false;
        const preds = items[idx].preds.map((p) => {
            const s = byId(p.id);
            if (s && /مواسير|أنابيب|كابلات|أسلاك|اسلاك/.test(s.name) && !/اختبار|ضغط|فحص/.test(s.name) && p.type === 'FS' && !prot(p)) { touched = true; return { ...p, type: 'SS' as LinkType, lag: Math.max(p.lag, 2) }; }
            return p;
        });
        if (touched) items[idx] = { ...items[idx], preds };
    }
    // الردم بعد عزل الأساسات (أو خرسانة القواعد لو مفيش عزل) — مش قبلهم أبداً
    for (const it of items.slice()) {
        if (!/(ردم|دفان)/.test(it.name)) continue;
        // استبعاد ردم الشبكات فقط: قرينة مواسير/خنادق/كابلات، أو صرف/مياه في عنوان البند — مش «بالمياه» جوه وصف الغمر والدمك
        if (/مواسير|أنابيب|انابيب|خنادق|كابلات/.test(it.name) || /صرف|مياه/.test(it.name.slice(0, 40))) continue;
        // بند مركّب بيبدأ بحفر: الحفر أول الموقع، ما نربطوش كردم بعد القواعد
        if (/^\s*(حفر|تكريك|تسوية|إزالة|ازالة)/.test(it.name)) continue;
        const idx = (idxOf.get(it.id) ?? -1);
        if (idx < 0) continue;
        const ins = items.find((x) => x.id !== it.id && /عازل|عزل|ميمبرين|بيتومين/.test(x.name) && strictStage(x.name) === 5);
        const found = items.find((x) => x.id !== it.id && /قواعد|لبشة|لبشه|ميد|أساس|اساس/.test(x.name) && /خرسانة|صب/.test(x.name) && strictStage(x.name) === 4);
        const anchor = ins || found;
        if (!anchor) continue;
        if (items[idx].preds.some((q) => q.id === anchor.id)) continue;
        items[idx] = { ...items[idx], preds: items[idx].preds.concat([{ id: anchor.id, type: 'FS' as LinkType, lag: 1, src: 'rules' as const, reason: 'الردم بعد عزل الأساسات (أو بعد خرسانة القواعد لو مفيش عزل) + يوم جفاف', conf: 'high' as const, status: 'proposed' as const }]) };
    }
    // عزل الأساسات: بعد خرسانة القواعد + المعالجة (3 أيام)
    for (const it of items.slice()) {
        if (!(/عزل|ميمبرين|بيتومين/.test(it.name) && strictStage(it.name) === 5)) continue;
        const idx = (idxOf.get(it.id) ?? -1);
        if (idx < 0) continue;
        let touched = false;
        const preds = items[idx].preds.map((p) => {
            const s = byId(p.id);
            if (s && /قواعد|لبشة|لبشه|ميد|أساس|اساس/.test(s.name) && /خرسانة|صب/.test(s.name) && p.type === 'FS' && p.lag < 3 && !prot(p)) { touched = true; return { ...p, lag: 3 }; }
            return p;
        });
        if (touched) items[idx] = { ...items[idx], preds };
    }
    // أي رابط مخالف للمنطق (منها تأسيسات صحي/كهرباء قبل عزل مكان غير مبلول)
    for (let i = 0; i < items.length; i += 1) {
        const it = items[i];
        const keep = it.preds.flatMap((p) => {
            const src = byId(p.id);
            const bad = src && illogicalLink(src, it, ctx);
            if (bad && prot(p)) return [mark(p)];
            if (bad) removed += 1;
            return bad ? [] : [p];
        });
        if (keep.length !== it.preds.length) items[i] = { ...it, preds: keep };
    }
    // حديد قبل خرسانة لنفس العنصر
    const byElem = new Map<string, { rebar: Item[]; concrete: Item[] }>();
    items.forEach((it) => {
        const e = elementOf(it.name); const k = kindOf(it.name);
        if (!e || !k) return;
        const g = byElem.get(e) || { rebar: [], concrete: [] };
        g[k].push(it); byElem.set(e, g);
    });
    const addPred = (to: Item, from: Item, reason = 'استكمال شبكة العلاقات: البند كان مش مربوط بسابق/لاحق كافي') => {
        if (to.preds.some((p) => p.id === from.id) || from.id === to.id) return;
        const target = byId(to.id) as Item;
        if (reaches(items, from.id, to.id) || illogicalLink(from, to, ctx)) return; // دورة أو رابط مخالف للمنطق
        target.preds = target.preds.concat([{ id: from.id, type: 'FS', lag: 0, src: 'rules', reason, conf: 'low', status: 'proposed' } as Pred]);
        added += 1;
        linked.push(`«${to.name}» بعد «${from.name}»`);
    };
    // نسخ الكائنات قبل التعديل
    for (let i = 0; i < items.length; i++) items[i] = { ...items[i], preds: items[i].preds.slice() };
    byElem.forEach((g, e) => {
        const idOf = (arr: Item[]) => arr.map((a) => byId(a.id) as Item);
        idOf(g.concrete).forEach((c) => idOf(g.rebar).forEach((r) => addPred(c, r)));
        void e;
    });
    // تسلسل العناصر الإنشائية
    const first = (e: string, k: Kind) => (byElem.get(e) ? byElem.get(e)![k as 'rebar' | 'concrete'] : []);
    const chain = [['found', 'cols'], ['cols', 'slab']];
    chain.forEach(([a, b]) => {
        const as = first(a, 'concrete'); const bs = first(b, 'rebar').concat(first(b, 'concrete'));
        as.forEach((x) => bs.forEach((y) => addPred(byId(y.id) as Item, byId(x.id) as Item)));
    });
    // بند مش مربوط بسابق وهو مش أول التسلسل: اربطه بأقرب مرحلة أسبق
    const byStage = new Map<number, Item[]>();
    items.forEach((o) => {
        const s2 = st.get(o.id);
        if (s2 == null) return;
        const arr = byStage.get(s2);
        if (arr) arr.push(o); else byStage.set(s2, [o]);
    });
    const stagesDescAll = Array.from(byStage.keys()).sort((a, b) => b - a);
    items.forEach((it, i) => {
        if (only && !only.has(it.id)) return;
        const mine = st.get(it.id);
        if (mine == null || mine <= 1 || items[i].preds.length) return;
        const stagesDesc = stagesDescAll.filter((s2) => s2 < mine);
        if (!stagesDesc.length) return;
        // انزل مرحلة مرحلة لحد ما تلاقي سوابق منطقية (ممكن أقرب مرحلة كلها روابطها ممنوعة زي المصاعد قبل الفرش)
        for (const cand of stagesDesc) {
            // بنقف عند أول 3 بدل ما نفلتر المرحلة كلها — نفس النتيجة (نفس الشرط ونفس الترتيب) بس أسرع بكتير
            const ok: Item[] = [];
            for (const o of byStage.get(cand) || []) {
                if (o.id === it.id) continue;
                if (reachesFast(o.id, it.id)) continue;
                if (illogicalLink(o, it, ctx)) continue;
                ok.push(o);
                if (ok.length >= 3) break;
            }
            if (ok.length) {
                ok.forEach((o) => { items[i].preds = items[i].preds.concat([{ id: o.id, type: 'FS', lag: 0, src: 'rules', reason: 'البند كان مش مربوط بسابق صالح، اتربط بأقرب مرحلة سابقة منطقية', conf: 'low', status: 'proposed' } as Pred]); added += 1; linked.push(`«${it.name}» بعد «${o.name}»`); });
                break;
            }
        }
    });
    // تقوية الحديد: أي صبّة مفيهاش سابق حديد، اربطها بأحدث بند حديد قبلها أو في نفس مرحلتها
    const rebars = items.filter((it) => kindOf(it.name) === 'rebar');
    if (rebars.length) {
        for (const it of items.slice()) {
            if (kindOf(it.name) !== 'concrete') continue;
            const current = byId(it.id) as Item;
            if (current.preds.some((p) => { const s = byId(p.id); return s && kindOf(s.name) === 'rebar'; })) continue;
            const st = strictStage(it.name) ?? it.stage ?? 99;
            const el = elementOf(it.name);
            // لازم حديد لنفس العنصر الإنشائي: أي بند حديد عام (زي حديد مظلات) ما يأخرش صبّة مش تبعه
            const cands = el ? rebars.filter((rb) => rb.id !== it.id && elementOf(rb.name) === el && (strictStage(rb.name) ?? rb.stage ?? 99) <= st) : [];
            const pick = cands.sort((x, y) => (strictStage(y.name) ?? y.stage ?? 0) - (strictStage(x.name) ?? x.stage ?? 0))[0];
            if (pick) addPred(current, pick);
        }
    }
    // الخزانات والسخانات: مش بعد الدهانات ولا الشبابيك ولا الأبواب؛ السخانات بعد البلاط؛ خزان السطح بعد عزل السقف
    for (const it of items.slice()) {
        if (!/خزان|سخان/.test(it.name)) continue;
        const cur2 = byId(it.id) as Item;
        const keep = cur2.preds.flatMap((p) => {
            const src = byId(p.id);
            const bad = src && /دهان|معجون|ألومنيوم|الومنيوم|نجارة|أبواب|ابواب/.test(src.name);
            if (bad && prot(p)) return [mark(p)];
            if (bad) removed += 1;
            return bad ? [] : [p];
        });
        if (keep.length !== cur2.preds.length) {
            const idx = (idxOf.get(it.id) ?? -1);
            if (idx >= 0) items[idx] = { ...items[idx], preds: keep };
        }
        const after = byId(it.id) as Item;
        if (/سخان/.test(it.name) && !after.preds.some((p) => { const s = byId(p.id); return s && /بلاط|سيراميك|أرضيات|تمديد|مواسير/.test(s.name); })) {
            const tile = items.filter((x) => /بلاط|سيراميك|أرضيات/.test(x.name));
            if (tile[0]) addPred(after, tile[0]);
        }
        if (!after.preds.some((p) => { const s = byId(p.id); return s && /تمديد|مواسير/.test(s.name) && /صحي|صرف|تغذية|سباكة/.test(s.name); })) {
            const rough = items.filter((x) => /تمديد|مواسير/.test(x.name) && /صحي|صرف|تغذية|سباكة/.test(x.name) && !/خارجي|حريق/.test(x.name));
            rough.slice(0, 2).forEach((x) => addPred(after, x));
        }
        if (/علوي|سطح|سقف|أعلى/.test(it.name) && !after.preds.some((p) => { const s = byId(p.id); return s && /عزل/.test(s.name) && /سطح|سقف|أسطح/.test(s.name); })) {
            const proof = items.filter((x) => /عزل/.test(x.name) && /سطح|سقف|أسطح/.test(x.name));
            if (proof[0]) addPred(after, proof[0]);
        }
    }
    // سلسلة الأماكن المبلولة، على البنود الموجودة فقط: تأسيس -> عزل -> اختبار غمر -> بلاط
    const wetProof = items.filter((x) => /عزل/.test(x.name) && (/حمام|مطبخ|مطابخ|مبلول/.test(x.name) || strictStage(x.name) === 8) && !/اختبار|فحص/.test(x.name));
    const floodTests = items.filter((x) => /اختبار|فحص|تجربة/.test(x.name) && /غمر|عزل|تسريب.*حمام/.test(x.name));
    for (const proof of wetProof) {
        if (!proof.manualSet && !(proof.manual > 0) && proof.qty > 0 && proof.qty < 500) proof.manual = Math.max(Math.ceil(proof.qty / 50), 5);
        const rough = items.filter((x) => /تمديد|تأسيس|مواسير/.test(x.name) && /صحي|صرف|تغذية|سباكة/.test(x.name) && !/خارجي|طرق|حريق/.test(x.name));
        rough.forEach((x) => addPred(proof, x));
        for (const test of floodTests) {
            addPred(test, proof);
            test.preds = test.preds.map((p) => p.id === proof.id && p.src !== 'user' && p.status !== 'accepted' ? { ...p, type: 'FS' as LinkType, lag: Math.max(1, p.lag) } : p);
        }
    }
    if (floodTests.length && wetProof.length) {
        for (const tile of items.filter((x) => /سيراميك|بلاط|بورسلين/.test(x.name) && (/حمام|مطبخ|مطابخ|مبلول/.test(x.name) || strictStage(x.name) === 10) && !/أرضية خرسانية/.test(x.name))) floodTests.forEach((x) => addPred(tile, x));
    }
    // اختبار الشبكة بعد أي عزل متاح للأماكن المبلولة، حتى لو مفيش اختبار غمر صريح
    for (const test of items.filter((x) => /اختبار|فحص|تجربة/.test(x.name) && /شبكة|ضغط/.test(x.name))) {
        for (const proof of wetProof) if (test.id !== proof.id && !test.preds.some((p) => p.id === proof.id)) addPred(test, proof);
    }
    // لو مفيش اختبار غمر منفصل، اختبار الشبكة/الضغط يتأكد من عزل الأماكن المبلولة
    if (!floodTests.length) {
        for (const test of items.filter((x) => /اختبار|فحص|تجربة/.test(x.name) && /شبكة|ضغط/.test(x.name))) {
            for (const proof of wetProof) if (test.id !== proof.id && !test.preds.some((p) => p.id === proof.id)) addPred(test, proof);
        }
    }
    // الأرضية الخرسانية: بعد تجهيز التربة (حفر/ردم/دك) مش على الحديد بس
    for (const it of items.slice()) {
        if (!/أرضية خرسانية|خرسانة أرضية|صبة أرضية|أرضية صناعية/.test(it.name)) continue;
        const cur3 = byId(it.id) as Item;
        if (cur3.preds.some((p) => { const s = byId(p.id); return s && /حفر|ردم|تسوية|دك|قواعد|لبشة/.test(s.name); })) continue;
        const soil = items.filter((x) => /حفر|ردم|تسوية|دك/.test(x.name));
        if (soil[0]) addPred(cur3, soil[0]);
    }
    // Mount the pump after its concrete support is ready, not merely after the building shell.
    const pumpMount = /(?:تركيب|تثبيت).{0,45}(?:مضخ|طلمب)/;
    const pumpBase = /(?:قاعدة|قواعد|أساس|اساس).{0,45}(?:مضخ|طلمب)|(?:مضخ|طلمب).{0,45}(?:قاعدة|قواعد|أساس|اساس)/;
    const pours = items.filter((item) => /خرسان|صب/.test(item.name) && !/تكسير|إزالة|ازالة|هدم/.test(item.name));
    const floor = pours.filter((item) => /أرضي[هةات]|ارض[يى][هةات]|أرضيات|ارضيات/.test(item.name));
    const dedicated = pours.filter((item) => pumpBase.test(item.name));
    const soleSupport = dedicated.length === 1 ? dedicated[0] : !dedicated.length && floor.length === 1 && /مخزن|مستودع|هنجر|warehouse/i.test(floor[0].name) ? floor[0] : undefined;
    if (soleSupport) for (const item of items) {
        if (pumpMount.test(item.name) && !/إزالة|ازالة|فك|اختبار/.test(item.name) && !reachesFast(item.id, soleSupport.id))
            addPred(item, soleSupport, 'تركيب المضخات بعد تجهيز قاعدتها الخرسانية أو الأرضية الخرسانية الحاملة');
    }
    return { project: kbPass(refineLinks({ ...project, items })), removed, added, links: linked };
}

function reaches(items: Item[], from: string, target: string): boolean {
    const seen = new Set<string>(); const stack = [from];
    while (stack.length) {
        const id = stack.pop() as string;
        if (id === target) return true;
        if (seen.has(id)) continue;
        seen.add(id);
        const it = items.find((x) => x.id === id);
        (it ? it.preds : []).filter(isActiveLink).forEach((p) => stack.push(p.id));
    }
    return false;
}

// تحسينات هندسية على العلاقات: الحديد يتداخل مع الصب (مش FS كامل)، وأي بند من غير لاحق يتربط بالمرحلة اللي بعده.
// ممنوع تكرار نفس السابق لنفس البند (كان بيحصل من تداخل خطوات الاشتقاق)
function dedupePreds(items: Item[]): Item[] {
    // الهوية = السابق + النوع: SS+FF لنفس الزوج علاقة هندسية صحيحة، والتكرار الحقيقي نفس النوع.
    // لو فيه نسخة معلّقة ونسخة شغّالة لنفس الهوية، الشغّالة تكسب مهما كان ترتيبها.
    const rank = (p: Pred) => p.status === 'accepted' || p.src === 'user' ? 3 : isActiveLink(p) ? 2 : p.status === 'suggested' ? 1 : 0;
    return items.map((it) => {
        const byKey = new Map<string, Pred>();
        (it.preds || []).forEach((p) => {
            const key = `${p.id}|${p.type}`;
            const old = byKey.get(key);
            if (!old || rank(p) > rank(old)) byKey.set(key, p);
        });
        const preds = Array.from(byKey.values());
        return preds.length === (it.preds || []).length ? it : { ...it, preds };
    });
}

export function refineLinks(project: Project): Project {
    const ctx = project.items.map((it) => it.name).join(' ');
    project = { ...project, items: dedupePreds(project.items) };
    const info = new Map<string, { st: number | null; el: string | null; kind: Kind }>();
    project.items.forEach((it) => info.set(it.id, { st: strictStage(it.name), el: elementOf(it.name), kind: kindOf(it.name) }));
    const dur = (it: Item) => (it.manual > 0 ? it.manual : Math.max(1, Math.ceil((it.qty || 0) / Math.max(0.0001, (it.prod || 1) * (it.crew || 1)))));
    const byId = new Map(project.items.map((it) => [it.id, it] as [string, Item]));
    let items: Item[] = project.items.map((it) => {
        const mine = info.get(it.id) as { st: number | null; el: string | null; kind: Kind };
        if (mine.kind !== 'concrete' || !mine.el) return it;
        const preds = it.preds.map((p) => {
            const pi = info.get(p.id);
            const pr = byId.get(p.id);
            if (!pi || !pr || pi.kind !== 'rebar' || pi.el !== mine.el || p.type !== 'FS' || p.lag !== 0 || p.src === 'user' || p.status === 'accepted' || !p.status) return p;
            const rd = dur(pr);
            if (rd < 3) return p;
            return { ...p, type: 'SS' as const, lag: Math.max(1, Math.ceil(rd * 0.4)) };
        });
        return { ...it, preds };
    });
    // التأسيسات داخل الحوائط بعد بدء المباني للأدوار المتكررة
    for (const it of items) {
        if (!/تمديد|مواسير|علب/.test(it.name) || !/أدوار|الأدوار|قطاعات|مناطق متكررة/.test(it.name)) continue;
        for (const src of items.filter((x) => /مباني|طوب|بلوك/.test(x.name))) {
            if (it.id === src.id || it.preds.some((p) => p.id === src.id) || reaches(items, src.id, it.id)) continue;
            it.preds = it.preds.concat([{ id: src.id, type: 'FS', lag: 0, src: 'rules', reason: 'تمديدات الأدوار المتكررة بعد مباني كل دور', conf: 'med', status: 'proposed' } as Pred]);
        }
    }
    // تداخل مبدئي للأعمال الموزعة على أدوار/قطاعات، مش لأنشطة المكان الواحد
    items = items.map((it) => ({ ...it, preds: it.preds.map((p) => {
        const src = byId.get(p.id);
        if (!src || p.type !== 'FS' || p.lag !== 0 || p.src === 'user' || p.status === 'accepted' || !/أدوار|الأدوار|قطاعات|مناطق متكررة/.test(it.name + ' ' + src.name)) return p;
        const masonryRough = /مباني|طوب|بلوك/.test(src.name) && /تمديد|مواسير|علب/.test(it.name);
        const plasterPaint = /محارة|بياض|لياسة/.test(src.name) && /دهان|معجون/.test(it.name);
        if (!masonryRough && !plasterPaint) return p;
        const pd = dur(src), sd = dur(it);
        if (sd <= Math.floor(pd * 2 / 3)) return { ...p, type: 'FF' as LinkType, lag: 2 };
        return { ...p, type: 'SS' as LinkType, lag: Math.max(1, Math.ceil(pd / 3)) };
    }) }));
    // عزل الأساسات: بعد صب القواعد والميد + 3 أيام معالجة على الأقل
    for (const it of items) {
        if (!(/عازل|عزل|ميمبرين|بيتومين/.test(it.name) && strictStage(it.name) === 5)) continue;
        it.preds = it.preds.map((p) => {
            const s = byId.get(p.id);
            if (s && /قواعد|لبشة|لبشه|ميد|أساس|اساس/.test(s.name) && /خرسانة|صب/.test(s.name) && p.type === 'FS' && p.lag < 3 && p.src !== 'user' && p.status !== 'accepted') return { ...p, lag: 3 };
            return p;
        });
    }
    // الردم حول الأساسات: بعد عزل الأساسات (أو بعد خرسانة القواعد لو مفيش بند عزل) — مش قبلهم أبداً
    for (const it of items) {
        if (!/(ردم|دفان)/.test(it.name)) continue;
        // استبعاد ردم الخنادق فوق المواسير/الكابلات — لكن «الغمر بالمياه» طريقة دك مش ردم خنادق
        if (/^\s*(حفر|تكريك|تسوية|إزالة|ازالة)/.test(it.name) || /إحلال|احلال|تحت (ال)?(قواعد|أساس|اساس)|مواسير|أنابيب|خنادق|صرف|كابلات|مياه (ال)?(شرب|الشرب|أمطار|الأمطار)/.test(it.name)) continue;
        const ins = items.find((x) => x.id !== it.id && /عازل|عزل|ميمبرين|بيتومين/.test(x.name) && strictStage(x.name) === 5);
        const found = items.find((x) => x.id !== it.id && /قواعد|لبشة|لبشه|ميد|أساس|اساس/.test(x.name) && /خرسانة|صب/.test(x.name) && strictStage(x.name) === 4);
        const anchor = ins || found;
        if (!anchor || it.preds.some((q) => q.id === anchor.id)) continue;
        it.preds = it.preds.concat([{ id: anchor.id, type: 'FS' as LinkType, lag: 1, src: 'rules' as const, reason: 'الردم بعد عزل الأساسات (أو بعد خرسانة القواعد لو مفيش عزل) + يوم جفاف', conf: 'high' as const, status: 'proposed' as const }]);
    }
    // بند من غير لاحق (غير آخر مرحلة): اربطه بأقرب بند في مرحلة أحدث
    const hasSucc = new Set<string>();
    items.forEach((it) => it.preds.forEach((p) => hasSucc.add(p.id)));
    items = items.map((it) => ({ ...it, preds: it.preds.slice() }));
    items.forEach((it) => {
        const mine = info.get(it.id) as { st: number | null };
        if (hasSucc.has(it.id) || mine.st == null || mine.st >= 13) return;
        const higher = items.filter((o) => o.id !== it.id && o.trade === it.trade && info.get(o.id)!.st != null && (info.get(o.id)!.st as number) > (mine.st as number) && !illogicalLink(it, o, ctx));
        if (!higher.length) return;
        const low = Math.min(...higher.map((o) => info.get(o.id)!.st as number));
        higher.filter((o) => info.get(o.id)!.st === low).slice(0, 2).forEach((o) => {
            if (o.preds.some((p) => p.id === it.id) || reaches(items, o.id, it.id)) return;
            o.preds.push({ id: it.id, type: 'FS', lag: 0, src: 'rules', reason: 'ترتيب المراحل: العنصر في مرحلة أبكر من اللاحق في نفس التخصص', ruleRef: 'STAGE', conf: 'med', status: 'proposed' } as Pred);
            hasSucc.add(it.id);
        });
    });
    const out = breakCycles(linkGasPlant(applyCuring({ ...project, items }, false)));
    return { ...out, items: dedupePreds(out.items) };
}

// فترة معالجة الخرسانة بين صبّتين متتاليتين (قواعد ← أعمدة ← أسقف). force=true يغيّر اللاج الموجود لقيمة الإعداد
// القيم بيانات منظمة في قاعدة المعرفة src/kb/curing.ts
export const DEFAULT_CURING = DEFAULT_CURING_DAYS;
export function applyCuring(project: Project, force: boolean): Project {
    const base = project.curing ?? DEFAULT_CURING;
    const cur = (key: string) => (CURING_RULES.find((r) => r.key === key)?.days ?? DEFAULT_CURING_DAYS);
    // قيم المعالجة حسب العنصر (مراجعة مهندس التخطيط): الأعمدة بعد القواعد 3 أيام، البلاطات بعد الأعمدة 7، الكابولي 21
    const lagFor = (name: string, element: string | null): number => /كابولي|بلكونة|برندة/.test(name) ? cur('cantilever') : element === 'slab' ? Math.max(base, cur('slab')) : element === 'cols' ? Math.min(base, cur('cols')) : base;
    // مرجع القاعدة الخاص بالمعالجة حسب العنصر، عشان كارت المراجعة يعرض مصدر الاقتراح الصح
    const curRef = (name: string, element: string | null): string => /كابولي|بلكونة|برندة/.test(name) ? 'CUR-04' : element === 'slab' ? 'CUR-03' : element === 'cols' ? 'CUR-02' : 'CUR-01';
    const order = ['found', 'cols', 'slab'];
    const pours = project.items.map((it) => ({ it, el: kindOf(it.name) === 'concrete' ? elementOf(it.name) : null }));
    // نسخة عميقة للعلاقات: تعديل لاج المعالجة لازم ما يلمسش العلاقات الأصلية بتاعة المشروع
    const items = project.items.map((it) => ({ ...it, preds: it.preds.map((p) => ({ ...p })) }));
    const get = (id: string) => items.find((x) => x.id === id) as Item;
    pours.forEach((b) => {
        const bi = b.el ? order.indexOf(b.el) : -1;
        if (bi < 1) return;
        pours.filter((a) => a.el === order[bi - 1]).forEach((a) => {
            const B = get(b.it.id);
            const cur = lagFor(b.it.name, b.el);
            const ex = B.preds.find((p) => p.id === a.it.id);
            if (ex) {
                if (ex.type === 'FS' && ex.src !== 'user' && ex.status !== 'accepted' && (force || ex.lag < cur)) ex.lag = cur;
            } else if (cur > 0 && !reaches(items, B.id, a.it.id)) {
                B.preds.push({ id: a.it.id, type: 'FS', lag: cur, src: 'rules', reason: 'فترة معالجة الخرسانة بين صبّتين متتاليتين قبل فك الشدة أو الحمل', ruleRef: curRef(b.it.name, b.el), conf: 'high', status: 'proposed' } as Pred);
            }
        });
    });
    return { ...project, items };
}

export interface LinkIssue { kind: 'cycle' | 'reversed' | 'dayzero' | 'unclassified' | 'neglag' | 'duplicate' | 'baddate'; text: string; ids?: string[] }

/** مراجعة تلقائية للعلاقات بعد الاشتقاق: بترصد النقط اللي محتاجة عين المستخدم من غير ما تغيّر أي حاجة. */
export function auditLinks(project: Project, rootIds?: Set<string>): LinkIssue[] {
    const items = project.items;
    const issues: LinkIssue[] = [];
    if (!items.length) return issues;
    const clip = (n: string) => (n.length > 60 ? `${n.slice(0, 60)}…` : n);
    // 1) اعتمادية دائرية (حلقة مقفولة) — كشف كان بالترتيب الطوبولوجي
    const ids = new Set(items.map((it) => it.id));
    const indeg = new Map<string, number>();
    const succ = new Map<string, string[]>();
    items.forEach((it) => { indeg.set(it.id, 0); succ.set(it.id, []); });
    // المقترحات المعلّقة مش جزء من الجدول، فمينفعش تتحسب في كشف الحلقة وتخلّي الكارت يقول إن المشروع فيه حلقة
    const real = (it: { preds?: { id: string; status?: string }[] }) => (it.preds || []).filter((p) => isActiveLink(p));
    items.forEach((it) => real(it).forEach((p) => { if (ids.has(p.id) && p.id !== it.id) { indeg.set(it.id, (indeg.get(it.id) || 0) + 1); (succ.get(p.id) as string[]).push(it.id); } }));
    const queue = items.filter((it) => !indeg.get(it.id)).map((it) => it.id);
    const done = new Set<string>();
    while (queue.length) {
        const id = queue.pop() as string;
        done.add(id);
        (succ.get(id) as string[]).forEach((n) => { indeg.set(n, (indeg.get(n) || 0) - 1); if (!indeg.get(n)) queue.push(n); });
    }
    const cycIds = items.filter((it) => !done.has(it.id)).map((it) => it.id);
    if (cycIds.length) {
        const loop = findCyclePath(items, cycIds);
        const nameOf = (id: string) => { const it = items.find((x) => x.id === id); return it ? `«${clip(it.name)}»` : id; };
        issues.push({ kind: 'cycle', ids: loop, text: `اعتمادية دائرية (حلقة مقفولة): ${loop.map(nameOf).join(' ← ')} — الحلقة بتعطّل الجدول كله ولازم تتفك من تعديل العلاقات` });
    }
    // 1ب) مقترحات معلّقة هتعمل حلقة لو اعتُمدت — رسالة مستقلة، مش ادعاء إن المشروع فيه حلقة
    if (!cycIds.length) {
        const realItems = items.map((it) => ({ ...it, preds: real(it) as typeof it.preds }));
        const risky: string[] = [];
        items.forEach((it) => (it.preds || []).forEach((p) => {
            if (p.status !== 'suggested') return;
            if (p.id === it.id || !ids.has(p.id)) return;
            if (reachesPred(realItems as typeof items, p.id, it.id)) risky.push(it.id);
        }));
        if (risky.length) {
            issues.push({ kind: 'cycle', ids: risky, text: `${risky.length} مقترح من قاعدة التسلسل هيعمل حلقة لو اعتُمد، فمش هينفع يتعتمد قبل ما تشيل الرابط المقابل — الجدول المعتمد نفسه سليم ومفيهوش حلقة.` });
        }
    }
    // 2) رابط معكوس عن التسلسل الهندسي (دهان قبل محارة، سقف قبل أعمدة…)
    const activeItems = items.map((item) => ({ ...item, preds: item.preds.filter((p) => isActiveLink(p)) }));
    const byId = new Map(activeItems.map((item) => [item.id, item]));
    const reversed = new Set<string>();
    const reportReverse = (a: Item, b: Item, reason: string) => {
        const key = `${a.id}|${b.id}`;
        if (reversed.has(key)) return;
        reversed.add(key);
        issues.push({ kind: 'reversed', ids: [a.id, b.id], text: `«${clip(a.name)}» سابق «${clip(b.name)}» والمفروض العكس (${reason})` });
    };
    auditSequencing(activeItems).filter((v) => v.kind === 'link').forEach((v) => {
        const a = byId.get(v.aId), b = byId.get(v.bId);
        if (a && b) reportReverse(a, b, v.rule);
    });
    // Foundation excavation cannot wait for waterproofing of the structure it makes possible.
    const excavation = /^\s*(?:حفر|تكريك)(?:\s|$)/;
    const waterproofing = /عزل|ميمبرين|بيتومين/;
    for (const b of activeItems) {
        if (!excavation.test(b.name) || !/قواعد|لبش[ةه]|أساس|اساس/.test(b.name)) continue;
        for (const p of b.preds) {
            const a = byId.get(p.id);
            if (a && waterproofing.test(a.name) && /قواعد|لبش[ةه]|أساس|اساس/.test(a.name)) reportReverse(a, b, 'حفر الأساسات لازم يسبق عزلها');
        }
    }
    // An unapproved proposal does not give a day-one orphan a predecessor.
    // الجذر الحقيقي في الشبكة (مالوش رابط داخل وبدايته أول يوم في الجدول) مش «ناقص سابق»:
    // اللي بيحسب الجدول هو اللي بيعرّف الجذور ويمرّرها هنا — مفيش استنتاج من اسم البند ولا من ترتيب الصفوف.
    orphanReport({ ...project, items: activeItems }).noPred.filter((it) => !(rootIds && rootIds.has(it.id))).forEach((it) => {
        issues.push({ kind: 'dayzero', ids: [it.id], text: `«${clip(it.name)}» بيبدأ من أول يوم من غير أي سابق — لو لازم يستنى مرحلة أقدم، اربطه من تعديل العلاقات` });
    });
    // 4) علاقات بفارق سالب: تداخل حقيقي، مش تسريع — فحص محلي بيشتغل أوفلاين
    const nameOf2 = (id: string) => { const it = items.find((x) => x.id === id); return it ? clip(it.name) : id; };
    const realP = (it: Item) => (it.preds || []).filter((p) => isActiveLink(p));
    const negs: { to: string; from: string; lag: number }[] = [];
    items.forEach((it) => realP(it).forEach((p) => { if (p.lag < 0) negs.push({ to: it.id, from: p.id, lag: p.lag }); }));
    if (negs.length) {
        const first = negs.slice(0, 3).map((n) => `«${nameOf2(n.to)}» بيدخل في «${nameOf2(n.from)}» بـ ${Math.abs(n.lag)} يوم`).join(' · ');
        issues.push({ kind: 'neglag', ids: negs.map((n) => n.to), text: `${arRel(negs.length)} بفارق سالب (تداخل): ${first}${negs.length > 3 ? ' …' : ''} — الفارق السالب مش تسريع، البند اللاحق بيبدأ قبل ما السابق يخلص` });
    }
    // 5) نفس الزوج (سابق/لاحق) متكرر أكتر من مرة
    const seenPair = new Map<string, number>();
    items.forEach((it) => realP(it).forEach((p) => { if (!ids.has(p.id) || p.id === it.id) return; const k = `${p.id}|${it.id}|${p.type}`; seenPair.set(k, (seenPair.get(k) || 0) + 1); }));
    const dups = [...seenPair.entries()].filter(([, n]) => n > 1);
    if (dups.length) {
        const ex = dups.slice(0, 3).map(([k]) => { const [from, to] = k.split('|'); return `«${nameOf2(to)}» بعد «${nameOf2(from)}»`; }).join(' · ');
        issues.push({ kind: 'duplicate', ids: dups.map(([k]) => k.split('|')[1]), text: `${dups.length} زوج علاقة متكرر على نفس البندين: ${ex}${dups.length > 3 ? ' …' : ''} — الزيادة بتلخبط حساب الجدول، شيلها من تعديل العلاقات` });
    }
    // 6) تواريخ مستحيلة: نهاية قبل بداية
    const badDate = items.filter((it) => it.startISO && it.endISO && it.endISO < it.startISO);
    if (badDate.length) {
        issues.push({ kind: 'baddate', ids: badDate.map((it) => it.id), text: `${arBand(badDate.length)} تاريخ نهايتها قبل بدايتها: ${badDate.slice(0, 3).map((it) => `«${clip(it.name)}» (${it.startISO} ← ${it.endISO})`).join(' · ')}${badDate.length > 3 ? ' …' : ''} — مستحيل، راجع تواريخ الملف` });
    }
    // 7) بند وصفه مش مطابق لأي قاعدة تصنيف معروفة (ثقة منخفضة في مكانه بالتسلسل)
    const unclassified = items.filter((it) => strictStage(it.name) === null);
    // نفس الوصف متكرر في الملف (shop drawings submittal/approval) — ملاحظة واحدة لكل وصف بدل 15 سطر متكرر
    const seenName = new Set<string>();
    unclassified.filter((it) => { const k = it.name.trim(); if (seenName.has(k)) return false; seenName.add(k); return true; }).slice(0, 15).forEach((it) => {
        issues.push({ kind: 'unclassified', ids: [it.id], text: `«${clip(it.name)}» وصفه مش مطابق لقاعدة معروفة، فاتحطّ تقريبيًا — راجع مكانه في التسلسل` });
    });
    return issues;
}

export function noSuccessor(project: Project): Item[] {
    const has = new Set<string>();
    project.items.forEach((it) => it.preds.filter(isActiveLink).forEach((p) => has.add(p.id)));
    const maxStage = Math.max(0, ...project.items.map((it) => strictStage(it.name) || it.stage || 0));
    return project.items.filter((it) => !has.has(it.id) && (strictStage(it.name) || it.stage || 0) < Math.max(13, maxStage));
}

/** تقرير البنود اليتيمة: مش مربوط بسابق (عدا أول مرحلة في المشروع) ومن غير لاحق (عدا آخر مرحلة). */
export function orphanReport(project: Project): { noPred: Item[]; noSucc: Item[] } {
    if (!project.items.length) return { noPred: [], noSucc: [] };
    const stages = project.items.map((it) => strictStage(it.name) || it.stage || 0);
    const minSt = Math.min(...stages);
    const maxSt = Math.max(...stages);
    const hasSucc = new Set<string>();
    project.items.forEach((it) => it.preds.filter(isActiveLink).forEach((p) => hasSucc.add(p.id)));
    // أول بند في المشروع (أصغر مرحلة وأصغر ترتيب) مش ناقص ربط: هو بداية الشبكة بطبيعته
    const firstIdx = project.items.reduce((best, it, i) => (stages[i] < stages[best] ? i : best), 0);
    // نفس تعريف عدّاد القرارات (unlinkedItems: مستنتج القسم مش مانع، والرفض الصريح مانع)
    // مع إعفاءات التدقيق: أول بند، أول مرحلة، والمثبت بتاريخ
    const unlinked = new Set(unlinkedItems(project).map((it) => it.id));
    const noPred = project.items.filter((it, i) => unlinked.has(it.id) && i !== firstIdx && stages[i] > minSt && it.pin === 0);
    // بند من غير لاحق ومش مربوط بسابق = منعزل تماماً عن الشبكة. أما بنود آخر كل تخصص (زي الفرش) فطبيعي ميكونش ليها لاحق.
    const noSucc = project.items.filter((it, i) => !hasSucc.has(it.id) && stages[i] < maxSt && !it.preds.some(isActiveLink));
    return { noPred, noSucc };
}


// شبكة أمان: لو أي مسار (قواعد، تلقائي، معالجة الخرسانة) عمل حلقة مقفولة، نشيل العلاقات اللي بترجّع للخلف
// (من مرحلة أحدث لأقدم) الأول، وبعدها أضعف علاقة في الحلقة، لحد ما الجدول يبقى من غير حلقات.
// معدات الغاز (كمبروسور/ديسبنسر/خزانات) تبدأ بعد معالجة قواعدها مباشرة (مش بعد الدهان والسور)، والتشغيل بعد كل المعدات والمواسير
export const GAS_EQUIP = /كمبروسور|كمبرسور|كمبروسر|كباس|ضاغط|ديسبنسر|دسبنسر|ديسبنسير|ماكين(ة|ات) (ال)?تموين|موزع(ات)? (ال)?(وقود|غاز)|خزان(ات)?.*(غاز|أسطوان|ضغط)/;
export function linkGasPlant(project: Project): Project {
    const items = project.items.map((it) => ({ ...it, preds: it.preds.slice() }));
    const concrete = (n: string) => /خرسانة/.test(n) && /قواعد/.test(n);
    const bases = items.filter((it) => concrete(it.name) && /كمبروسور|كمبرسور|كمبروسر|كباس|ضاغط|ديسبنسر|دسبنسر|ديسبنسير|ماكين(ة|ات) (ال)?تموين|موزع(ات)? (ال)?(وقود|غاز)|معدات|ماكينات|خزان|حاويات|غاز/.test(it.name));
    const equip = items.filter((it) => GAS_EQUIP.test(it.name.slice(0, 80)) && !concrete(it.name) && !/اختبار|تشغيل|تسليم/.test(it.name.slice(0, 40)));
    const lag = project.curing ?? DEFAULT_CURING;
    if (bases.length) {
        equip.forEach((it) => { const add = bases.filter((b) => b.id !== it.id && !it.preds.some((p) => p.id === b.id)).map((b) => ({ id: b.id, type: 'FS' as LinkType, lag, src: 'rules' as const, reason: 'معدات المحطة بتركب بعد خرسانة قواعدها ومعالجتها', conf: 'high' as const, status: 'proposed' as const })); it.preds = it.preds.concat(add); });
    }
    const piping = items.filter((it) => /مواسير/.test(it.name.slice(0, 60)) && /غاز|ضغط عالي/.test(it.name) && !/اختبار|تشغيل|تسليم/.test(it.name.slice(0, 40)));
    const tests = items.filter((it) => ((/غاز/.test(it.name) && /(اختبار|فحص).*(ضغط|تشغيل)|تشغيل تجريبي|تسليم/.test(it.name)) || (/(اختبار|فحص)\s*(ال)?ضغط|تشغيل تجريبي|تسليم (ال)?محطة/.test(it.name) && !/مياه|صرف|حريق|ردم|خرسانة|شبكة/.test(it.name))) && !equip.includes(it) && (bases.length || equip.length));
    tests.forEach((t) => {
        equip.concat(piping).forEach((src) => {
            if (src.id === t.id || t.preds.some((p) => p.id === src.id) || reaches(items, src.id, t.id)) return;
            t.preds.push({ id: src.id, type: 'FS', lag: 0, src: 'rules', reason: 'الاختبار والتشغيل التجريبي بعد تركيب المعدات والمواسير', conf: 'high', status: 'proposed' } as Pred);
        });
    });
    return { ...project, items };
}

export function breakCycles(project: Project): Project {
    const stageOf = new Map(project.items.map((it) => [it.id, it.stage] as [string, number]));
    let items = project.items;
    for (let round = 0; round < 400; round++) {
        const ids = new Set(items.map((it) => it.id));
        const indeg = new Map<string, number>();
        const succ = new Map<string, string[]>();
        items.forEach((it) => { indeg.set(it.id, 0); succ.set(it.id, []); });
        items.forEach((it) => (it.preds || []).filter(isActiveLink).forEach((p) => { if (ids.has(p.id) && p.id !== it.id) { indeg.set(it.id, (indeg.get(it.id) || 0) + 1); (succ.get(p.id) as string[]).push(it.id); } }));
        const queue = items.filter((it) => !indeg.get(it.id)).map((it) => it.id);
        const done = new Set<string>();
        while (queue.length) {
            const id = queue.pop() as string;
            done.add(id);
            (succ.get(id) as string[]).forEach((n) => { indeg.set(n, (indeg.get(n) || 0) - 1); if (!indeg.get(n)) queue.push(n); });
        }
        const rest = new Set(items.filter((it) => !done.has(it.id)).map((it) => it.id));
        if (!rest.size) break;
        const backward = (it: Item, p: Pred) => isActiveLink(p) && p.src !== 'user' && p.status !== 'accepted' && rest.has(it.id) && rest.has(p.id) && (stageOf.get(p.id) as number) > (stageOf.get(it.id) as number);
        let changed = false;
        let next = items.map((it) => {
            const keep = (it.preds || []).filter((p) => !backward(it, p));
            if (keep.length !== (it.preds || []).length) changed = true;
            return keep.length === (it.preds || []).length ? it : { ...it, preds: keep };
        });
        if (!changed) {
            // مفيش علاقة للخلف: نشيل علاقة واحدة (الأضعف: ليها لاج أو مش FS) من الحلقة
            let cut: { id: string; pred: string; type: string; score: number } | null = null;
            for (const it of next) {
                if (!rest.has(it.id)) continue;
                for (const p of it.preds || []) {
                    if (!isActiveLink(p) || !rest.has(p.id) || p.src === 'user' || p.status === 'accepted') continue; // قرار المهندس ما يتقطعش — الحلقة بتفضل للتدقيق
                    // الأضعف أولًا: مقترح القواعد قبل رابط الملف، وقرار المهندس/المعتمد آخر حاجة تتقطع
                    const score = (p.status === 'proposed' ? 0 : p.src === 'user' || p.status === 'accepted' ? 3 : 1) + (p.lag > 0 || p.type !== 'FS' ? 0 : 0.5);
                    if (!cut || score < cut.score) cut = { id: it.id, pred: p.id, type: p.type, score };
                }
            }
            if (!cut) break;
            const c = cut;
            next = next.map((it) => (it.id === c.id ? { ...it, preds: it.preds.filter((p) => !(p.id === c.pred && p.type === c.type && isActiveLink(p))) } : it));
        }
        items = next;
    }
    return items === project.items ? project : { ...project, items };
}


// قواعد تسلسل عابرة للتخصصات: بتتطبق بعد توليد السوابق وبتضمن التسليمات الأساسية حتى لو البندين في نفس المرحلة الرقمية.
const roleOf = (it: Item): string | null => {
    const head = enTerms(it.name || '').slice(0, 90);
    const st = strictStage(it.name);
    if (/تكسير|هدم|إزالة|ازالة|فك\s/.test(head.slice(0, 40))) return null;
    if (/مباني|مبانى|طوب|بلوك/.test(head) && !/غرف(ة)?\s*(تفتيش|ال?غاز)|دكت|مانهول/.test(head)) return 'mason';
    if (/محارة|بياض|لياسة|تخشين|طرطشة/.test(head)) return 'plaster';
    if (/مرحاض|حوض (غسيل|مطبخ)|بيديه|بانيو|خلاط|سخان|أطقم صحية|أطقم/.test(head)) return 'fixture';
    if (/كشاف|مفاتيح|بريزات|بريزة|مقبس|شفاط|لوحة توزيع|لوحة تحكم|كاميرا|كاميرات|كشف|إنذار|انذار|جرس|فلاشر|صندوق توصيل/.test(head) && st !== 14) return 'efinal';
    if (/دهان|دهانات|معجون|بويه|بوية/.test(head) && !/عازل|عزل|ميمبرين|بيتومين/.test(head) && !/مواسير/.test(head)) return 'paint';
    if (/سيراميك|بلاط|رخام|جرانيت|بورسلين|موزايكو|باركيه/.test(head) && !/تكسير/.test(head)) return 'floor';
    if ((it.trade === 'plumbing' || it.trade === 'electrical' || it.trade === 'mech') && st === 7
        && /تأسيس|تأسيسات|تمديد|دائرة|دوائر|مخرج|علب|شامل المواسير|سباكة|صرف داخلي/.test(head)
        && !/غرف(ة)?|أرضي|خنادق|HDPE|كابل|مجرى|فخار|بئر|بير/.test(head)) return 'rough';
    if (st === 14) return 'test';
    return null;
};
export function applyCrossRules(project: Project): Project {
    const roles = new Map<string, string>();
    project.items.forEach((it) => { const r = roleOf(it); if (r) roles.set(it.id, r); });
    const by = (r: string) => project.items.filter((it) => roles.get(it.id) === r);
    // القواعد العابرة للتخصصات بيانات منظمة في قاعدة المعرفة src/kb/cross.ts
    const RULES2 = CROSS_RULES.filter((r) => r.status === 'active');
    const items = project.items.map((it) => ({ ...it, preds: it.preds.slice() }));
    const idx = new Map(items.map((it, i) => [it.id, i]));
    // السوابق المتجاهلة: بنود مرحلتها الرقمية بعد اللاحق (عشان ما نعملش حلقة)
    const reach = (from: string, target: string): boolean => {
        const seen = new Set<string>(); const st = [from];
        while (st.length) { const id = st.pop() as string; if (id === target) return true; if (seen.has(id)) continue; seen.add(id); (items[idx.get(id) as number]?.preds || []).forEach((q) => st.push(q.id)); }
        return false;
    };
    RULES2.forEach((r) => {
        by(r.from).forEach((a) => by(r.to).forEach((b) => {
            if (a.id === b.id) return;
            const bi = idx.get(b.id) as number;
            if (items[bi].preds.some((q) => q.id === a.id)) return;
            if (reach(a.id, b.id)) return; // موجودة بشكل غير مباشر
            if (reach(b.id, a.id)) return; // هتعمل حلقة
            items[bi].preds.push({ id: a.id, type: r.rel, lag: r.lag, src: 'rules' as const, reason: r.reason, ruleRef: r.id, conf: 'high' as const, status: 'proposed' as const });
        }));
    });
    // المظلة: هيكلها وتغطيتها بيتبعوا الأساسات والأعمدة بس، ومش سابق للمباني والتشطيبات (بس سابق لكشافاتها)
    const head = (it: Item) => (it.name || '').slice(0, 80);
    const isCanopy = (it: Item) => /مظل(ة|ات)|قطاعات حديد لزوم|تغطية السقف/.test(head(it)) && !/قواعد|أساس|اساس|خرسانة|حفر|ردم|عزل/.test(head(it).slice(0, 40));
    const isLamp = (it: Item) => /كشاف/.test(head(it).slice(0, 60));
    const canopies = items.filter(isCanopy);
    items.forEach((it) => {
        if (isCanopy(it)) {
            it.preds = it.preds.filter((q) => { const pi = items[idx.get(q.id) as number]; return pi && (isCanopy(pi) || /خرسانة (مسلحة|عادية)/.test(head(pi))); });
        } else if (!isLamp(it) && (it.stage || 0) < 13) {
            it.preds = it.preds.filter((q) => !isCanopy(items[idx.get(q.id) as number]));
        }
    });
    const steel = canopies.find((c) => /قطاعات حديد|هيكل/.test(head(c)));
    canopies.forEach((c) => { if (steel && c.id !== steel.id && !c.preds.some((q) => q.id === steel.id) && !reach(c.id, steel.id)) c.preds.push({ id: steel.id, type: 'FS', lag: 0, src: 'rules' as const, reason: 'الهيكل المعدني قبل تغطية السقف والحوائط', ruleRef: 'PREC-04', conf: 'high' as const, status: 'proposed' as const }); });
    const roof = canopies.find((c) => (!steel || c.id !== steel.id) && /تغطية|صاج|كلادينج|ساندوتش/.test(head(c)));
    if (roof) items.forEach((it) => { if (isLamp(it) && /بالمظل|المظل/.test((it.name || '').slice(0, 120)) && !it.preds.some((q) => q.id === roof.id) && !reach(roof.id, it.id) ) it.preds.push({ id: roof.id, type: 'FS', lag: 0, src: 'rules' as const, reason: 'كشافات المظلة بتركب بعد تغطية سقف المظلة', conf: 'high' as const, status: 'proposed' as const }); });
    // بلاطات الحوش (ترابيع) بعد طبقة الأساس
    const baseCourse = items.filter((it) => /طبقة أساس|دقشوم/.test(head(it).slice(0, 40)));
    items.filter((it) => /ترابيع|أسفلت|اسفلت|إنترلوك|إنترلوك/.test(head(it).slice(0, 70)) && !/طبقة أساس|دقشوم|تكسير|هدم|إزالة|ازالة|فك|اختبار/.test(head(it).slice(0, 70))).forEach((pv) => baseCourse.forEach((bc) => { if (!pv.preds.some((q) => q.id === bc.id) && !reach(bc.id, pv.id)) pv.preds.push({ id: bc.id, type: 'FS', lag: 0, src: 'rules' as const, reason: 'الرصف والترابيع بعد طبقة الأساس/الدقشوم', conf: 'high' as const, status: 'proposed' as const }); }));
    // الهدم قبل الحفر، والحفر قبل الإحلال
    const demo = items.filter((it) => /تكسير|هدم|فك\s*و?\s*(إزالة|ازالة)|إزالة|ازالة/.test(head(it).slice(0, 40)) && !/اختبار/.test(head(it).slice(0, 40)));
    const dig = items.filter((it) => /^.{0,25}حفر/.test(head(it)));
    const repl = items.filter((it) => /إحلال|احلال/.test(head(it).slice(0, 70)) && /ترب|رمل|رمال|دك|دمك|بديل/.test(head(it).slice(0, 70)));
    const link = (a: Item, b: Item) => { if (a.id !== b.id && !b.preds.some((q) => q.id === a.id) && !reach(a.id, b.id) && !reach(b.id, a.id)) b.preds.push({ id: a.id, type: 'FS', lag: 0, src: 'rules' as const, reason: 'الهدم والإزالة قبل الحفر، والحفر قبل الإحلال', ruleRef: 'PREC-07', conf: 'high' as const, status: 'proposed' as const }); };
    demo.forEach((d) => dig.forEach((g) => link(d, g)));
    dig.forEach((g) => repl.forEach((r) => link(g, r)));
    // الإحلال قبل الخرسانة العادية/النظافة تحت الأساسات
    const lean = items.filter((it) => /عادية|نظافة/.test(head(it)) && /قواعد|أساس|اساس/.test(head(it)) && !/مسلحة/.test(head(it)));
    repl.forEach((r) => lean.forEach((l) => { if (r.id !== l.id && !l.preds.some((q) => q.id === r.id) && !reach(r.id, l.id) && !reach(l.id, r.id)) l.preds.push({ id: r.id, type: 'FS', lag: 0, src: 'rules' as const, reason: 'الإحلال قبل الخرسانة العادية/النظافة', conf: 'high' as const, status: 'proposed' as const }); }));
    // المواسير المدفونة واختبار الضغط قبل ردم الخنادق (PREC-01/PREC-02) — مع شيل الاتجاه الغلط لو موجود
    const fills = items.filter((it) => /^\s*(ردم|دفان)/.test(head(it)) && /خنادق|قناة|قنوات|مواسير|أنابيب|انابيب|رمل|شبكة|دك|دمك/.test(head(it)) && !/حول الأساسات|منتجات الحفر/.test(head(it)));
    const ugPipes = items.filter((it) => /مواسير|أنابيب|انابيب/.test(head(it).slice(0, 70)) && (/تحت (ال)?(أرض|ارض)|خنادق|قناة|قنوات/.test(head(it)) || /(توريد و)?مد\s|تمديد/.test(head(it).slice(0, 40))) && !/اختبار|فحص|تجربة|خرسانة|داخل الحوائط|داخل الحوايط/.test(head(it).slice(0, 50)));
    const pTests = items.filter((it) => /اختبار|فحص|تجربة/.test(head(it).slice(0, 40)) && /ضغط/.test(head(it)));
    const beforeFill = (a: Item, f: Item, reason: string, ruleRef: string) => {
        a.preds = a.preds.filter((q) => q.id !== f.id); // شيل «الردم قبل المواسير/الاختبار» الغلط
        if (a.id !== f.id && !f.preds.some((q) => q.id === a.id) && !reach(a.id, f.id) && !reach(f.id, a.id)) f.preds.push({ id: a.id, type: 'FS', lag: 0, src: 'rules' as const, reason, ruleRef, conf: 'high' as const, status: 'proposed' as const });
    };
    ugPipes.forEach((a) => {
        pTests.forEach((t) => { if (a.id !== t.id) { a.preds = a.preds.filter((q) => q.id !== t.id); if (!t.preds.some((q) => q.id === a.id) && !reach(a.id, t.id) && !reach(t.id, a.id)) t.preds.push({ id: a.id, type: 'FS', lag: 0, src: 'rules' as const, reason: 'اختبار الضغط بعد تمديد المواسير', ruleRef: 'PREC-02', conf: 'high' as const, status: 'proposed' as const }); } });
        fills.forEach((f) => beforeFill(a, f, 'تمديد المواسير قبل الردم عليها', 'PREC-01'));
    });
    pTests.forEach((t) => fills.forEach((f) => beforeFill(t, f, 'اختبار الضغط قبل ردم الخنادق', 'PREC-02')));
    // المباني بعد الهيكل الخرساني (أساسات وأعمدة)، ومش بعد طبقة الأساس بتاعة الحوش
    const structure = items.filter((it) => /خرسانة مسلحة/.test(head(it).slice(0, 60)) && /أعمدة|اعمدة|أساسات|اساسات/.test(head(it).slice(0, 90)) && !/أسوار|مظل/.test(head(it).slice(0, 40)));
    items.forEach((it) => {
        if (roles.get(it.id) !== 'mason') return;
        it.preds = it.preds.filter((q) => !/طبقة أساس|دقشوم/.test(head(items[idx.get(q.id) as number])));
        structure.forEach((st) => link(st, it));
    });
    return { ...project, items };
}

// اعتماد آلي لعلاقات مشروع جديد أو مقايسة مستوردة: كل علاقة مقترحة (قواعد أو مدقق) بتتعتمد من نفسها —
// طلب المالك: إنشاء/استيراد ← ربط ← تدقيق ← اعتماد بيحصل لوحده من غير تدخل، وكل اعتماد بينتج قيد في سجل الملاحظات من جهة الاستدعاء
export function autoAcceptRels(project: Project): { project: Project; accepted: { itemId: string; predId: string }[] } {
    const accepted: { itemId: string; predId: string }[] = [];
    const items = project.items.map((it) => {
        if (!it.preds.some((p) => p.status !== 'rejected' && (p.status ?? (p.src === 'user' ? 'accepted' : 'proposed')) !== 'accepted')) return it;
        return {
            ...it,
            preds: it.preds.map((p) => {
                const st = p.status ?? (p.src === 'user' ? 'accepted' : 'proposed');
                // suggested مقترح معلّق مش شغّال: ما يتعتمدش آليًا أبدًا — قراره للمهندس في طابور المراجعة
                if (st === 'accepted' || st === 'rejected' || st === 'suggested') return p;
                accepted.push({ itemId: it.id, predId: p.id });
                return { ...p, status: 'accepted' as const };
            }),
        };
    });
    return { project: { ...project, items }, accepted };
}

/**
 * معلما البداية والنهاية: كل بند ملهوش سابق بيتربط بمعلم «بداية المشروع» (FS)،
 * وكل بند ملهوش لاحق بيتربط بمعلم «تسليم المشروع» (FS).
 * المعلمان بنود حقيقية في المشروع (مش حساب وقت العرض) عشان العلاقات تبان في مدير العلاقات وتتحفظ.
 * بيرجع نفس المشروع لو مفيش حاجة سايبة (مفيش كتابة زيادة).
 */
export function linkProjectEnds(project: Project): Project {
    const adjust = /^(تعديل سعري|علاوة|فرق سعر)/;
    const isAdj = (it: Item) => it.adjustment === true || adjust.test(String(it.name || ''));
    const real = project.items.filter((it) => !it.milestone && !isAdj(it));
    if (!real.length) return project;
    const ids = new Set(project.items.map((it) => it.id));
    const hasPred = new Set<string>();
    const hasSucc = new Set<string>();
    real.forEach((it) => {
        (it.preds || []).forEach((p) => {
            if (!p || !p.id || !ids.has(p.id) || !isActiveLink(p)) return;
            hasPred.add(it.id);
            hasSucc.add(p.id);
        });
    });
    const looseStarts = real.filter((it) => !it.entry && !hasPred.has(it.id));
    const looseEnds = real.filter((it) => !hasSucc.has(it.id));
    let items = project.items.slice();
    const baseOf = (src: Item) => ({ ...src, code: '', dur: 0, qty: 0, rate: 0, manual: 0, manualSet: true, prod: 0, milestone: true as const });
    if (looseStarts.length) {
        const hasStart = items.some((it) => it.id === '__start');
        items = items.map((it) => (looseStarts.some((x) => x.id === it.id) && !(it.preds || []).some((p) => p.id === '__start' && isActiveLink(p))
            ? { ...it, preds: [{ id: '__start', type: 'FS' as LinkType, lag: 0, src: 'rules' as const, reason: 'ربط ببداية المشروع: البند ملهوش سابق شغّال', status: 'accepted' as const }, ...(it.preds || [])] }
            : it));
        if (!hasStart) {
            const ms: Item = { ...baseOf(looseStarts[0] as Item), id: '__start', name: 'بداية المشروع', preds: [] };
            items = [ms, ...items];
        }
    }
    if (looseEnds.length) {
        const finish = items.find((it) => it.id === '__finish');
        const add = looseEnds.filter((it) => !(finish?.preds || []).some((p) => p.id === it.id && isActiveLink(p)))
            .map((it) => ({ id: it.id, type: 'FS' as LinkType, lag: 0, src: 'rules' as const, reason: 'ربط بنهاية المشروع: البند ملهوش لاحق شغّال', status: 'accepted' as const }));
        if (finish) items = items.map((it) => (it.id === '__finish' ? { ...it, preds: (it.preds || []).concat(add) } : it));
        else {
            const ms: Item = { ...baseOf(looseEnds[0] as Item), id: '__finish', name: 'تسليم المشروع', preds: add };
            items = [...items, ms];
        }
    }
    return { ...project, items };
}

// مشروع جديد أو مقايسة مستوردة بتجهز نهائيًا: اعتماد آلي لكل العلاقات المقترحة + ختم نسخة القواعد + تسجيل كل اعتماد في سجل الملاحظات
export function finalizeFreshProject(project: Project, rulesV: number, note: string): Project {
    const acc = autoAcceptRels(project);
    const linked = linkProjectEnds(acc.project);
    const fb: FeedbackEntry[] = acc.accepted.map((a) => ({ ts: new Date().toISOString(), itemId: a.itemId, predId: a.predId, action: 'accept', note }));
    return { ...linked, rulesV, feedback: (linked.feedback || []).concat(fb) };
}

/** أعطال العلاقات الحقيقية بس: دورة، رابط معكوس، رابط لبند مش موجود، نوع مش متسق لنفس الزوج.
 *  الاقتراحات (dayzero / unclassified / neglag / مقترح هيعمل حلقة) مش عطل — مش بتظهر كتنبيه. */
export function relationDefects(project: Project, audit: LinkIssue[]): { total: number; items: { kind: string; text: string }[] } {
    const out: { kind: string; text: string }[] = [];
    const ids = new Set(project.items.map((i) => i.id));
    audit.forEach((a) => { if (a.kind === 'cycle' && /حلقة مقفولة/.test(a.text)) out.push({ kind: 'cycle', text: a.text }); });
    audit.forEach((a) => { if (a.kind === 'reversed') out.push({ kind: 'reversed', text: a.text }); });
    let dangling = 0;
    const exact = new Map<string, number>();
    project.items.forEach((it) => (it.preds || []).forEach((p) => {
        if (!p || !p.id || !isActiveLink(p)) return;
        if (p.id === it.id || !ids.has(p.id)) { dangling += 1; return; }
        const k = `${p.id}>${it.id}|${p.type}`;
        exact.set(k, (exact.get(k) || 0) + 1);
    }));
    if (dangling) out.push({ kind: 'dangling', text: `${dangling} رابط شغّال بيشاور على بند مش موجود (أو على البند نفسه)` });
    let clash = 0;
    exact.forEach((n) => { if (n > 1) clash += 1; });
    if (clash) out.push({ kind: 'typeclash', text: `${clash} علاقة شغّالة مكررة بنفس السابق والنوع على نفس البند` });
    return { total: out.length, items: out };
}
