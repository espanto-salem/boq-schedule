/**
 * تجربة 14 يوم — قرار مصطفى المعتمد (23:51): «14 يوم» قرار منتج مش نص إعلاني.
 * القواعد:
 *  - عدّاد ظاهر من اليوم الأول (يوم 0 = «فاضل 14 يوم»).
 *  - آخر 3 أيام: بانر واضح.
 *  - عند اليوم 14: ميزات «سلاحك السري» (بريميوم) تتقفل بنافذة ترقية،
 *    وبيانات المشروع تفضل موجودة ومقروءة بالكامل — مفيش قفل على البيانات.
 *  - «محاولة مجانية واحدة لكل ميزة» بقت جوّه التجربة، مش بديل عنها.
 */
export const TRIAL_DAYS = 14;
/** آخر كام يوم يظهر فيهم البانر */
export const TRIAL_WARN_DAYS = 3;
export const TRIAL_KEY = 'boq.trial.v1';

export interface TrialState {
    startedAt: string;
    /** يوم 0 = أول يوم استخدام */
    day: number;
    daysLeft: number;
    phase: 'active' | 'ending' | 'expired';
}

function store(): Storage | null {
    try {
        return typeof localStorage === 'undefined' ? null : localStorage;
    } catch (e) {
        void e;
        return null;
    }
}

/** بداية التجربة: أول مرة يفتح التطبيق. لو فيه تاريخ محفوظ بنستخدمه (ومفيش إعادة تصفير). */
export function trialStart(now = Date.now()): string {
    const ls = store();
    try {
        const raw = ls?.getItem(TRIAL_KEY);
        const parsed = raw ? (JSON.parse(raw) as { startedAt?: unknown }) : null;
        if (parsed && typeof parsed.startedAt === 'string' && Number.isFinite(Date.parse(parsed.startedAt))) return parsed.startedAt;
    } catch (e) {
        void e;
    }
    const startedAt = new Date(now).toISOString();
    try {
        ls?.setItem(TRIAL_KEY, JSON.stringify({ startedAt }));
    } catch (e) {
        void e;
    }
    return startedAt;
}

export function trialState(now = Date.now(), startedAt = trialStart(now)): TrialState {
    const t0 = Date.parse(startedAt);
    const day = Number.isFinite(t0) ? Math.max(0, Math.floor((now - t0) / 86400000)) : 0;
    const daysLeft = Math.max(0, TRIAL_DAYS - day);
    const phase: TrialState['phase'] = daysLeft === 0 ? 'expired' : daysLeft <= TRIAL_WARN_DAYS ? 'ending' : 'active';
    return { startedAt, day, daysLeft, phase };
}

const dayWord = (n: number): string => (n === 1 ? 'يوم' : n === 2 ? 'يومين' : n >= 3 && n <= 10 ? 'أيام' : 'يوم');
export const trialLeftTxt = (s: TrialState): string => (s.phase === 'expired' ? 'التجربة خلصت' : `فاضل ${s.daysLeft} ${dayWord(s.daysLeft)}`);
