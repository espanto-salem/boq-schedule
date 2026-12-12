export const APP_BILLING_REPLY = 'الاشتراك في جدول بيتم بالاتفاق مع صاحب التطبيق على واتساب، والتفعيل يدوي. مفيش دفع جوه التطبيق، ومش بقدر أقولك سعر أو شروط من هنا.';

/** Route app billing before project matching or the remote analysis fallback. */
export function isAppBillingQuestion(raw: string): boolean {
    const q = raw.toLowerCase().normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
    const app = /التطبيق|الابلكيشن|برنامج جدول|منصه جدول|بريميوم|سلاحك السري|\b(?:gadwal|app|premium|checkout|paywall)\b/.test(q);
    const subscription = /اشتراك|اشترك|الاشتراكات|\b(?:subscri\w*|membership)\b/.test(q);
    const payment = /دفع|سداد|تحويل|فواتير|فاتوره|استرجاع|استرداد|استرجع|فلوسي|الغاء|بطاقه|فيزا|\b(?:pay\w*|bill\w*|invoic\w*|refund\w*|receipt|cancel\w*)\b/.test(q);
    const price = /سعر|اسعار|تكلف|فلوس|بكام|بكم|كام|خصم|عرض|باك[هت]|الباقه|باقات|خطط|خطه|شهري|سنوي|تفعيل|how much|\b(?:pric\w*|cost\w*|plan\w*|discount\w*|coupon\w*|month\w*|annual\w*|yearly|fee\w*|charg\w*|activat\w*)\b/.test(q);
    const project = /مقايس|مشروع|بند|بنود|ميزاني|تدفق|مصروف|عمال|مورد|مقاول|مستخلص|خام[اهت]|مواد|معد[اهت]|\b(?:project|boq|item\w*|budget|cash\s*flow|supplier|contractor|labor|material\w*)\b/.test(q);
    const plan = /الباقه|باقات|باك[هت]|شهري|سنوي|\b(?:plans?|monthly|yearly|annual|coupon\w*)\b/.test(q);
    if (subscription || /\b(?:checkout|paywall)\b/.test(q) || (app && (payment || price))) return true;
    if (project) return false;
    const commercialPrice = /بكام|بكم|خصم|كوبون|سعره كام|سعرها كام|سعر الاشتراك|تسعير التطبيق|\b(?:price|pricing|discount\w*|fees?|charges?)\b/.test(q);
    return payment || plan || commercialPrice;
}
