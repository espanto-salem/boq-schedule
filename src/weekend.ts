// تغيير إعداد الإجازة الأسبوعية على مشروع فيه تقويمات مستوردة (XER).
// التقويم المستورد بيشيل ساعات الشغل في hrs.dow، فلو غيّرنا weekend بس التواريخ مش بتتحرك.
// هنا بنشيل ساعات اليوم اللي بقى إجازة، وبنحفظ النسخة الأصلية في hrsBak عشان الرجوع يرجعها بالظبط.
// مابيتنادى غير لما المستخدم يغيّر الإعداد بنفسه — التحميل والاستيراد ما بيلمسوش التقويمات.
import type { Calendar, Project } from './boq';

type Dow = Record<string, [number, number][]>;
type Hrs = { dow?: Dow; [k: string]: unknown };
export type CalendarWithBak = Calendar & { hrsBak?: Dow; hrs?: Hrs };

export function applyWeekend(project: Project, next: number[]): { calendars: Calendar[]; changed: number } {
    const prevKey = (project.weekend || []).slice().sort().join(',');
    const nextKey = next.slice().sort().join(',');
    let changed = 0;
    const calendars = (project.calendars || []).map((raw) => {
        const c = raw as CalendarWithBak;
        const ck = (c.weekend || []).slice().sort().join(',');
        const hit = ck === prevKey || ck === nextKey || (prevKey === '' && ck !== '');
        if (!hit) return raw;
        changed += 1;
        const dow = c.hrs && c.hrs.dow ? c.hrs.dow : null;
        if (!dow) return { ...c, weekend: next.slice() } as Calendar;
        const bak: Dow = c.hrsBak || JSON.parse(JSON.stringify(dow));
        // ساعات يوم الشغل العادي: أكتر نمط متكرر في أيام الشغل الأصلية.
        // أيام الإجازة الأصلية (زي الجمعة لو التقويم كان بيجيزها) ساعاتها فاضية، فلما تخرج
        // من الإجازة الجديدة لازم ترجع شغل بساعات عادية — وإلا الإعداد يقول إنها شغل والواقع يقول لأ.
        let defSlots: [number, number][] = [];
        {
            const tally = new Map<string, number>();
            for (let d = 1; d <= 7; d += 1) {
                const slots = bak[String(d)];
                if (slots && slots.length) { const key = JSON.stringify(slots); tally.set(key, (tally.get(key) || 0) + 1); }
            }
            let best = ''; let bestN = 0;
            tally.forEach((n, key) => { if (n > bestN) { bestN = n; best = key; } });
            if (best) defSlots = JSON.parse(best) as [number, number][];
            if (!defSlots.length) defSlots = [[0, (c.hoursPerDay || 8) * 60]];
        }
        const rebuilt: Dow = {};
        for (let d = 1; d <= 7; d += 1) {
            const k = String(d);
            const off = next.indexOf(d - 1) !== -1;
            const orig = bak[k] || [];
            rebuilt[k] = off ? [] : (orig.length ? orig : defSlots);
        }
        return { ...c, weekend: next.slice(), hrs: { ...c.hrs, dow: rebuilt }, hrsBak: bak } as Calendar;
    });
    return { calendars, changed };
}

export function hasImportedCalendars(project: Project): boolean {
    return (project.calendars || []).some((c) => !!(c as CalendarWithBak).hrs);
}
