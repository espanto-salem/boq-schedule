/**
 * قرار مصطفى 2026-12-18: «اعمل التطبيق حاليا كله مجاني» — كل المميزات مجانية حاليًا،
 * والدخول بجوجل بس من غير ضيف. مفيش سعر معلن ومفيش تجربة بعدّاد ومفيش قفل على أي ميزة.
 * FREE_ALL هو seam التسعير المستقبلي الوحيد: طول ما هو true مفيش أي بوابة دفع في الواجهة.
 * وثيقة الخطة تحت دي باقية لتوافق بيانات الإدارة القديمة بس، ومش بتقفل حاجة على المستخدم.
 */
export const FREE_ALL = true;
export const FREE_ALL_TXT = 'كل المميزات مجانية حاليًا';

/** مدة كل خطة بالأيام — توافق بيانات الإدارة القديمة بس */
export const PLAN_DAYS = { monthly: 30, yearly: 365 } as const;
export type PlanKey = keyof typeof PLAN_DAYS;
export const PLAN_LABEL = { monthly: 'شهري · 30 يوم', yearly: 'سنوي · 365 يوم' } as const;
export interface PremiumDoc { plan: PlanKey; startedAt: string; expiresAt: string }
export function premiumDoc(value: unknown): PremiumDoc | null {
    if (!value || typeof value !== 'object') return null;
    const v = value as Record<string, unknown>;
    const plan = v.plan === 'yearly' ? 'yearly' : v.plan === 'monthly' ? 'monthly' : null;
    if (!plan || typeof v.expiresAt !== 'string' || !Number.isFinite(Date.parse(v.expiresAt))) return null;
    return { plan, startedAt: typeof v.startedAt === 'string' ? v.startedAt : '', expiresAt: v.expiresAt };
}
/** فحص وثيقة الخطة القديمة بس — مش بوابة: FREE_ALL هو اللي بيفتح المميزات للكل في الواجهة. */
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
