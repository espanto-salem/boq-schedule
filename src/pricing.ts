/** F08: السعر المعلن لبريميوم «سلاحك السري» — قرار المنتج: 299 ج.م شهريًا أو 2,400 ج.م سنويًا */
export const PRICE = { monthly: 299, yearly: 2400 };
export const PRICE_MONTHLY_TXT = `${PRICE.monthly} ج.م شهريًا`;
export const PRICE_YEARLY_TXT = `${PRICE.yearly.toLocaleString('en-US')} ج.م سنويًا`;
/** الوفر السنوي مقابل الدفع الشهري */
export const PRICE_SAVE = PRICE.monthly * 12 - PRICE.yearly;
/** قرار مصطفى المعتمد: 14 يوم تجربة كاملة (مش «محاولة واحدة لكل ميزة» — دي بقت جوّه التجربة) */
export const TRIAL_TXT = '14 يوم تجربة كاملة لكل ميزات «سلاحك السري»';
export const waUrl = (msg = 'أهلاً، عايز أشترك في بريميوم في تطبيق جدول — ميزات «سلاحك السري»') => `https://wa.me/201022311617?text=${encodeURIComponent(msg)}`;
/** مدة كل خطة بالأيام — نفس أرقام التفعيل في الإدارة */
export const PLAN_DAYS = { monthly: 30, yearly: 365 } as const;
export type PlanKey = keyof typeof PLAN_DAYS;
export const PLAN_TXT: Record<PlanKey, string> = { monthly: PRICE_MONTHLY_TXT, yearly: PRICE_YEARLY_TXT };
export const PLAN_BTN: Record<PlanKey, string> = {
    monthly: `شهري · ${PRICE.monthly} ج.م`,
    yearly: `سنوي · ${PRICE.yearly.toLocaleString('en-US')} ج.م (توفير ${PRICE_SAVE.toLocaleString('en-US')})`
};
/** رسالة واتساب جاهزة فيها الخطة والسعر والمدة واسم المشروع لو موجود */
export const waPlanUrl = (plan: PlanKey, projectName?: string) => waUrl(
    `أهلاً، عايز أشترك في بريميوم تطبيق جدول («سلاحك السري»).`
    + ` الخطة: ${plan === 'monthly' ? 'شهري' : 'سنوي'} — ${PLAN_TXT[plan]} — مدة ${PLAN_DAYS[plan]} يوم.`
    + (plan === 'yearly' ? ` (توفير ${PRICE_SAVE.toLocaleString('en-US')} ج.م عن الدفع الشهري)` : '')
    + (projectName ? ` المشروع: ${projectName}.` : '')
);

/** خطة بريميوم — نفس أرقام التفعيل اليدوي في الإدارة */
export const PLAN_LABEL = { monthly: 'شهري · 30 يوم', yearly: 'سنوي · 365 يوم' } as const;
export interface PremiumDoc { plan: PlanKey; startedAt: string; expiresAt: string }
export function premiumDoc(value: unknown): PremiumDoc | null {
    if (!value || typeof value !== 'object') return null;
    const v = value as Record<string, unknown>;
    const plan = v.plan === 'yearly' ? 'yearly' : v.plan === 'monthly' ? 'monthly' : null;
    if (!plan || typeof v.expiresAt !== 'string' || !Number.isFinite(Date.parse(v.expiresAt))) return null;
    return { plan, startedAt: typeof v.startedAt === 'string' ? v.startedAt : '', expiresAt: v.expiresAt };
}
/** نشط؟ `true` القديمة = بلا تاريخ انتهاء، والخطة نشطة لحد تاريخ الانتهاء */
export function premiumActive(value: unknown, now = Date.now()): boolean {
    if (value === true) return true;
    const d = premiumDoc(value);
    return !!d && Date.parse(d.expiresAt) > now;
}
export function premiumDaysLeft(value: unknown, now = Date.now()): number | null {
    const d = premiumDoc(value);
    if (!d) return null;
    return Math.max(0, Math.ceil((Date.parse(d.expiresAt) - now) / 86400000));
}
