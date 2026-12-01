// معدلات الإنتاجية الموثقة من قاعدة المعرفة — بيانات (كانت kb1..kb20 مبعثرة في normFor في boq.ts).
// المصدر: مراجعة Noor، خبرة سوق مصر 2024-2026، لا يوجد كود مصري يعطي معدلات — مسجلة «راجعها خبير» بقرار المستخدم.
// القيمة = منتصف مدى الفني الواحد (prod) × حجم الطاقم (crew). النص الكامل: kb/noor-2026-12-02.txt وkb/README.md قسم ز.
import type { Norm } from '../boq';
import { SRC_MARKET, type KBMeta } from './types';

export interface ProdRule extends KBMeta {
    match: RegExp;
    /** استبعاد لو تحقق */
    not?: RegExp;
    /** نطاق المطابقة: أول 90 حرف (head) أو الاسم كله (name) — الافتراضي head */
    scope?: 'head' | 'name';
    norm: Norm;
    /** مدى الفني الواحد كما ورد من المصدر */
    range?: string;
}

export const PROD_RULES: ProdRule[] = [
    { id: 'PROD-01', v: 1, name: 'دهانات بلاستيك', type: 'soft', src: SRC_MARKET, status: 'active', range: '20-35 م2/يوم/دهّان للوجه؛ طاقم 2: 40-70', match: /دهانات? بلاستيك|دهان (ال)?واجهات|توريد ودهان/, not: /عازل|عزل|مواسير/, scope: 'name', norm: { id: 'kb1', trade: 'arch', name: 'دهانات بلاستيك (kb)', unit: 'م2', prod: 28, crew: 2 }, reason: 'معدل دهانات سوق مصر — 120 م2/طاقم/يوم غير واقعي' },
    { id: 'PROD-02', v: 1, name: 'نقاط كهرباء', type: 'soft', src: SRC_MARKET, status: 'active', range: '8-12 نقطة/يوم/فني؛ طاقم 2: 16-22', match: /^[^\n]{0,40}(مخرج مفتاح|مخرج بريزة|دائرة بريزة)/, not: /كشاف/, scope: 'name', norm: { id: 'kb2', trade: 'electrical', name: 'نقاط كهرباء (kb)', unit: 'عدد', prod: 10, crew: 2 }, reason: 'معدل تأسيس نقاط الكهرباء' },
    { id: 'PROD-03', v: 1, name: 'كابل نحاس 1kV في مواسير', type: 'soft', src: SRC_MARKET, status: 'active', range: '60-100 م.ط/يوم/فني (حتى 35مم²)؛ طاقم 2+مساعد: 150-220', match: /كابل نحاس ضغط منخفض/, norm: { id: 'kb3', trade: 'electrical', name: 'كابل نحاس 1kV (kb)', unit: 'م.ط', prod: 80, crew: 2 }, reason: 'معدل سحب كابل نحاس ضغط منخفض', note: 'ثقة متوسطة' },
    { id: 'PROD-04', v: 1, name: 'مواسير UPVC 10 بار تحت الأرض', type: 'soft', src: SRC_MARKET, status: 'active', range: '15-20 م.ط/يوم/فني؛ طاقم: 35-50', match: /مواسير\s*U\.?P\.?V\.?C[^.]{0,30}10\s*بار/i, norm: { id: 'kb4', trade: 'plumbing', name: 'مواسير UPVC تحت الأرض (kb)', unit: 'م.ط', prod: 17.5, crew: 2 }, reason: 'معدل تمديد مواسير UPVC 4 بوصة تحت الأرض', note: 'ثقة متوسطة-عالية' },
    { id: 'PROD-05', v: 1, name: 'غرفة تفتيش مباني 40×40', type: 'soft', src: SRC_MARKET, status: 'active', range: 'طاقم: 2-3 غرفة/يوم', match: /غرفة تفتيش من المباني[^]{0,40}40\s*[×x]\s*40/, norm: { id: 'kb5', trade: 'civil', name: 'غرفة تفتيش 40 (kb)', unit: 'عدد', prod: 2.5, crew: 1 }, reason: 'معدل بناء غرفة تفتيش طوب 40×40', note: 'ثقة متوسطة-عالية' },
    { id: 'PROD-06', v: 1, name: 'غرفة تفتيش مباني 60×60', type: 'soft', src: SRC_MARKET, status: 'active', range: 'طاقم: 1.5-2 غرفة/يوم', match: /غرفة تفتيش من المباني[^]{0,40}60\s*[×x]\s*60/, norm: { id: 'kb6', trade: 'civil', name: 'غرفة تفتيش 60 (kb)', unit: 'عدد', prod: 1.75, crew: 1 }, reason: 'معدل بناء غرفة تفتيش طوب 60×60', note: 'ثقة متوسطة-عالية' },
    { id: 'PROD-07', v: 1, name: 'غرفة تفتيش مباني 100×100', type: 'soft', src: SRC_MARKET, status: 'active', range: 'طاقم: 0.8-1 غرفة/يوم', match: /غرفة تفتيش من المباني[^]{0,40}100\s*[×x]\s*100/, norm: { id: 'kb7', trade: 'civil', name: 'غرفة تفتيش 100 (kb)', unit: 'عدد', prod: 0.9, crew: 1 }, reason: 'معدل بناء غرفة تفتيش طوب 100×100', note: 'ثقة متوسطة-عالية' },
    { id: 'PROD-08', v: 1, name: 'مفتاح شنيدر 125 أمبير', type: 'soft', src: SRC_MARKET, status: 'active', range: '2-3/يوم/فني؛ طاقم: 3-4', match: /مفتاح شنيدر\s*125/, norm: { id: 'kb8', trade: 'electrical', name: 'مفتاح 125 أمبير (kb)', unit: 'عدد', prod: 3.5, crew: 1 }, reason: 'معدل تركيب مفتاح 125 أمبير', note: 'ثقة متوسطة' },
    { id: 'PROD-09', v: 1, name: 'مفتاح شنيدر 630 أمبير', type: 'soft', src: SRC_MARKET, status: 'active', range: '0.5-1/يوم/فني؛ طاقم: 1', match: /مفتاح شنيدر\s*630/, norm: { id: 'kb9', trade: 'electrical', name: 'مفتاح 630 أمبير (kb)', unit: 'عدد', prod: 1, crew: 1 }, reason: 'معدل تركيب مفتاح 630 أمبير', note: 'ثقة متوسطة' },
    { id: 'PROD-10', v: 1, name: 'لوحة توزيع 18 خط', type: 'soft', src: SRC_MARKET, status: 'active', range: '0.5-1/يوم/فني؛ طاقم: 1-1.5', match: /لوحة توزيع/, norm: { id: 'kb10', trade: 'electrical', name: 'لوحة توزيع (kb)', unit: 'عدد', prod: 1, crew: 1 }, reason: 'معدل تركيب لوحة توزيع', note: 'ثقة متوسطة' },
    { id: 'PROD-11', v: 1, name: 'كاشف دخان', type: 'soft', src: SRC_MARKET, status: 'active', range: '15-20/يوم/فني؛ طاقم: 30-40', match: /كاشف الدخان|الكشف عن الدخان|SMOKE DETECTOR/i, norm: { id: 'kb11', trade: 'electrical', name: 'كاشف دخان (kb)', unit: 'عدد', prod: 17.5, crew: 2 }, reason: 'معدل تركيب كاشف الدخان', note: 'ثقة متوسطة' },
    { id: 'PROD-12', v: 1, name: 'كاسر زجاج (كشف يدوي)', type: 'soft', src: SRC_MARKET, status: 'active', range: '10-15/يوم/فني؛ طاقم: 20-25', match: /الكشف اليدوى|الكشف اليدوي|كاسر زجاج/, norm: { id: 'kb12', trade: 'electrical', name: 'كاسر زجاج (kb)', unit: 'عدد', prod: 12.5, crew: 2 }, reason: 'معدل تركيب كاسر الزجاج', note: 'ثقة متوسطة' },
    { id: 'PROD-13', v: 1, name: 'جرس/فلاشر إنذار', type: 'soft', src: SRC_MARKET, status: 'active', range: '8-12/يوم/فني؛ طاقم: 15-20', match: /وحدة الجرس|وحدة فلاشر/, norm: { id: 'kb13', trade: 'electrical', name: 'جرس/فلاشر إنذار (kb)', unit: 'عدد', prod: 10, crew: 2 }, reason: 'معدل تركيب جرس وفلاشر الإنذار', note: 'ثقة متوسطة' },
    { id: 'PROD-14', v: 1, name: 'لوحة تحكم إنذار', type: 'soft', src: SRC_MARKET, status: 'active', range: 'طاقم: 0.5-1 لوحة/يوم', match: /لوحة تحكم/, norm: { id: 'kb14', trade: 'electrical', name: 'لوحة تحكم إنذار (kb)', unit: 'عدد', prod: 0.75, crew: 1 }, reason: 'معدل تركيب لوحة تحكم الإنذار', note: 'ثقة منخفضة-متوسطة، تعتمد على المورد' },
    { id: 'PROD-15', v: 1, name: 'مخرج معلومات RJ45', type: 'soft', src: SRC_MARKET, status: 'active', range: '15-20/يوم/فني؛ طاقم: 30-40', match: /مقبس معلومات|مخرج معلومات/, norm: { id: 'kb15', trade: 'electrical', name: 'مخرج معلومات RJ45 (kb)', unit: 'عدد', prod: 17.5, crew: 2 }, reason: 'معدل تركيب مخرج المعلومات', note: 'ثقة متوسطة' },
    { id: 'PROD-16', v: 1, name: 'صندوق توصيل تليفونات', type: 'soft', src: SRC_MARKET, status: 'active', range: '2-3/يوم/فني؛ طاقم: 3-5', match: /صندوق توصيل تليفونات/, norm: { id: 'kb16', trade: 'electrical', name: 'صندوق تليفونات (kb)', unit: 'عدد', prod: 2.5, crew: 1 }, reason: 'معدل تركيب صندوق التليفونات', note: 'ثقة متوسطة' },
    { id: 'PROD-17', v: 1, name: 'جاليتراب', type: 'soft', src: SRC_MARKET, status: 'active', range: '4-6/يوم/فني؛ طاقم: 8-10', match: /جاليتراب/, norm: { id: 'kb17', trade: 'plumbing', name: 'جاليتراب (kb)', unit: 'عدد', prod: 5, crew: 2 }, reason: 'معدل تركيب الجاليتراب', note: 'ثقة متوسطة' },
    { id: 'PROD-18', v: 1, name: 'مزراب جرجوري', type: 'soft', src: SRC_MARKET, status: 'active', range: '3-5/يوم/فني؛ طاقم: 6-8', match: /مزراب|جرجور/, norm: { id: 'kb18', trade: 'plumbing', name: 'مزراب جرجوري (kb)', unit: 'عدد', prod: 4, crew: 2 }, reason: 'معدل تركيب المزراب الجرجوري', note: 'ثقة منخفضة-متوسطة' },
    { id: 'PROD-19', v: 1, name: 'شفاط حمام', type: 'soft', src: SRC_MARKET, status: 'active', range: '4-6/يوم/فني؛ طاقم: 8-10', match: /شفاط/, norm: { id: 'kb19', trade: 'arch', name: 'شفاط حمام (kb)', unit: 'عدد', prod: 5, crew: 2 }, reason: 'معدل تركيب شفاط الحمام', note: 'ثقة متوسطة-عالية' },
    { id: 'PROD-20', v: 1, name: 'عزل استيروبور أسطح', type: 'soft', src: SRC_MARKET, status: 'active', range: '60-80 م2/يوم/فني؛ طاقم: 180-240', match: /(ألواح|الواح)\s*(ال)?(استيروبور|ستايروفوم)|استيروبور/, norm: { id: 'kb20', trade: 'civil', name: 'عزل استيروبور أسطح (kb)', unit: 'م2', prod: 70, crew: 3 }, reason: 'معدل فرز عزل الاستيروبور للأسطح', note: 'ثقة متوسطة-عالية' },
];
