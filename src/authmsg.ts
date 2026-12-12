// سبب قطع الجلسة — دالة نقية عشان تتختبر.
// قاعدة الصدق: «الجلسة خلصت» بتتقال بس لما فعلاً مفيش توكن. أي حالة تانية (نت، سيرفر، ساعة)
// معناها «مش قادرين نوصل» أو «مش قادرين ندخل» — مش إن جلسته خلصت.
export type AuthWhy = 'no-store' | 'restore-failed' | null;
export interface Notice { title: string; reason: string }

export function sessionLostNotice(a: { online: boolean; hasAuthRecord: boolean; authWhy: AuthWhy; skewMin: number; skewDir?: 'behind' | 'ahead' }): Notice {
    if (!a.online) return {
        title: 'مش قادرين نوصل بالسيرفر',
        reason: 'النت قطع. مشاريعك على الجهاز زي ما هي، وجرّب تاني لما النت يرجع.',
    };
    if (a.hasAuthRecord || a.authWhy === 'restore-failed') {
        if (a.skewMin >= 2) {
            const dir = a.skewDir === 'behind' ? 'متأخرة' : a.skewDir === 'ahead' ? 'متقدمة' : 'مش مظبوطة';
            const unit = a.skewMin >= 3 && a.skewMin <= 10 ? 'دقايق' : 'دقيقة';
            return {
                title: 'ساعة الجهاز مش مظبوطة',
                reason: `ساعة الجهاز ${dir}${a.skewDir ? ` ${a.skewMin} ${unit}` : ` (فارقة ${a.skewMin} ${unit})`} — ممكن ده اللي بيمنع الدخول. شغّل «الوقت التلقائي» في إعدادات الموبايل وجرّب تاني، ومشاريعك على الجهاز زي ما هي.`,
            };
        }
        return {
            title: 'مش قادرين نسجّل دخولك دلوقتي',
            reason: 'السيرفر أو الشبكة مش بترد (التوكن لسه على الجهاز). جرّب تحديث الصفحة، ولو فضلت كده سجّل الدخول تاني — مشاريعك على الجهاز زي ما هي.',
        };
    }
    if (a.authWhy === 'no-store') return {
        title: 'الجلسة خلصت لوحدها',
        reason: 'المتصفح مسح بيانات الدخول من الجهاز (مساحة تخزين أو تصفح خاص). سجّل الدخول تاني ومشاريع حسابك ترجع.',
    };
    return {
        title: 'الجلسة خلصت لوحدها',
        reason: 'الجهاز مش لاقي بيانات دخول محفوظة — ممكن تكون اتمسحت مع مساحة المتصفح، وممكن صلاحية الجلسة خلصت. سجّل الدخول تاني ومشاريع حسابك ترجع.',
    };
}

/** للتوافق: نص واحد مجمّع */
export function sessionLostWhy(a: Parameters<typeof sessionLostNotice>[0]): string {
    const n = sessionLostNotice(a);
    return `${n.title}: ${n.reason}`;
}
