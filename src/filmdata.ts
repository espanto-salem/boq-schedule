// «الفيلم»: الجدول بيتحول لعرض متحرك شهر بشهر من بيانات المشروع نفسه — مفيش موديل ولا تخمين.
import { dateFor, type Project, type Schedule } from './boq';

export interface FilmBar { id: string; name: string; code: string; sec: string; es: number; ef: number; dur: number; critical: boolean }
export interface FilmMonth { label: string; year: string; yearStart: boolean; startDay: number; endDay: number; active: number }
export interface FilmMoment {
    /** البند اللي اللحظة بتتكلم عنه — عشان نضيء شريطه في الفيلم */
    id?: string; day: number; title: string; line: string; tone: 'warn' | 'info' | 'ok';
    /** اسم البند وكوده: الكارت بيعرّف البند زي ما القايمة والمختار بيعرّفوه، مش باسم مقصوص */
    code?: string; name?: string;
    /** أزحم شهر: مدى الشهر نفسه — الصفوف المرسومة والرقم في الكارت لازم يقروا من نفس المدى */
    span?: { startDay: number; endDay: number } }
export interface FilmPlan {
    total: number;
    bars: FilmBar[];
    months: FilmMonth[];
    moments: FilmMoment[];
    finishLabel: string;
    maxConcurrent: number;
    criticalCount: number;
}

const MONTH_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const short = (name: string) => {
    const t = (name || '').trim();
    if (t.length <= 60) return t;
    const cut = t.slice(0, 60);
    const at = cut.lastIndexOf(' ');
    return `${(at > 20 ? cut.slice(0, at) : cut).trim()}…`;
};

// أرقام عربية + صيغة الجمع الصح: «بند واحد» / «بندين» / «٧ بنود» / «١٣ بند»
const F = (n: number) => Math.round(n).toLocaleString('en-US', { useGrouping: false });
export const itemsAr = (n: number) => n === 1 ? 'بند واحد' : n === 2 ? 'بندين' : n <= 10 ? `${F(n)} بنود` : `${F(n)} بند`;
export const activeAr = (n: number) => n === 1 ? 'بند واحد شغال' : n === 2 ? 'بندين شغالين' : n <= 10 ? `${F(n)} بنود شغالين` : `${F(n)} بند شغال`;
export const daysAr = (n: number) => n === 1 ? 'يوم عمل واحد' : n === 2 ? 'يومين عمل' : n <= 10 ? `${F(n)} أيام عمل` : `${F(n)} يوم عمل`;
export const remainingAr = (n: number) => n === 1 ? 'فاضل يوم عمل واحد' : n === 2 ? 'فاضل يومين عمل' : n <= 10 ? `فاضل ${F(n)} أيام عمل` : `فاضل ${F(n)} يوم عمل`;

/** خط الزمن: كل يوم عمل ليه تاريخه، والشهور بتتقسم على التواريخ دي — مش على أرقام مقدّرة */
export function filmPlan(schedule: Schedule, project: Project, ids?: string[]): FilmPlan {
    const only = ids && ids.length ? new Set(ids) : null;
    const fullTotal = Math.max(1, schedule.total || 1);
    const bars: FilmBar[] = (schedule.items || []).filter((item) => !only || only.has(item.id)).map((item) => ({
        id: item.id, name: item.name || '', code: (item.code || '').trim(), sec: item.sec || '', es: Math.max(0, item.es || 0), ef: Math.max(0, item.ef || 0),
        dur: Math.max(0, item.dur || 0), critical: !!item.critical,
    })).sort((a, b) => (a.es - b.es) || (a.ef - b.ef));
    // اختيار جزئي: المحور بيتقف عند آخر بند مختار — الرقم لازم يوصف اللي بيتعرض، مش المشروع كله
    // نفس تعريف المشروع كله: عدد الأيام = آخر ef (مش ef+1) عشان تاريخ النهاية يطابق المدة
    const pickedEnd = bars.reduce((m, b) => Math.max(m, b.ef), 1);
    const total = only ? Math.max(1, Math.min(fullTotal, pickedEnd)) : fullTotal;

    // تقويم: يوم عمل → تاريخه → شهره (اسم الشهر وبعده السنة ٤ أرقام، مش رقمين بيتقروا يوم)
    const monthOf = new Map<string, { label: string; year: string; startDay: number; endDay: number }>();
    for (let day = 0; day < total; day += 1) {
        const d = dateFor(project.start, day, project.weekend || [5, 6]);
        const key = `${d.getFullYear()}-${d.getMonth()}`;
        const hit = monthOf.get(key);
        if (hit) hit.endDay = day;
        else monthOf.set(key, { label: MONTH_AR[d.getMonth()], year: F(d.getFullYear()), startDay: day, endDay: day });
    }
    let lastYear = '';
    const months: FilmMonth[] = Array.from(monthOf.values()).map((m) => {
        const yearStart = m.year !== lastYear;
        lastYear = m.year;
        return { ...m, yearStart, active: bars.filter((b) => b.es <= m.endDay && b.ef >= m.startDay).length };
    });

    // أكتر شهر زحمة: أكبر عدد بنود شغالة في نفس الوقت
    const busiest = months.reduce((best, m) => (m.active > best.active ? m : best), months[0] || { label: '', year: '', yearStart: false, startDay: 0, endDay: 0, active: 0 });
    const maxConcurrent = busiest.active || 0;
    const criticalBars = bars.filter((b) => b.critical);
    const firstCritical = criticalBars.slice().sort((a, b) => a.es - b.es)[0];
    const longest = bars.slice().sort((a, b) => b.dur - a.dur)[0];
    const finish = dateFor(project.start, total - 1, project.weekend || [5, 6]);
    const finishLabel = `${F(finish.getDate())}/${F(finish.getMonth() + 1)}/${F(finish.getFullYear())}`;

    const moments: FilmMoment[] = [];
    if (maxConcurrent) {
        // رقمين من الخطة نفسها: كام بند شغال خلال الشهر، وأكتر يوم فيه كام بند في نفس الوقت
        let peakDay = 0;
        for (let day = busiest.startDay; day <= busiest.endDay; day += 1) {
            const n = bars.filter((b) => b.es <= day && b.ef >= day).length;
            if (n > peakDay) peakDay = n;
        }
        moments.push({
            day: Math.round((busiest.startDay + busiest.endDay) / 2),
            span: { startDay: busiest.startDay, endDay: busiest.endDay },
            title: `أزحم شهر: ${busiest.label} ${busiest.year}`,
            line: `${activeAr(maxConcurrent)} خلال الشهر — وأكتر يوم فيه ${activeAr(peakDay)} في نفس الوقت.`,
            tone: 'warn',
        });
    }
    const mid = (b: { es: number; ef: number }) => Math.max(2, Math.min(total - 2, Math.round((b.es + b.ef) / 2)));
    if (firstCritical) moments.push({
        day: mid(firstCritical),
        id: firstCritical.id,
        title: 'أول بند على المسار الحرج',
        code: firstCritical.code || '', name: short(firstCritical.name),
        line: `${daysAr(firstCritical.dur)}، وأي تأخير فيه بيمشي على المشروع كله.`,
        tone: 'info',
    });
    if (longest) moments.push({
        day: mid(longest),
        id: longest.id,
        title: 'أطول بند في الجدول',
        code: longest.code || '', name: short(longest.name),
        line: `${daysAr(longest.dur)} لوحده.`,
        tone: 'info',
    });
    moments.sort((a, b) => a.day - b.day);
    // كل لحظة لازم تقف لوحدها وبتعليقها كامل جوه جسم الفيلم:
    // بنحجز مساحة الكارت الأخير، وبنحجز نافذة التعليق نفسها، وممنوع لحظتين على نفس اليوم
    const outroDays = Math.max(6, Math.round(total * 0.13));
    const win = Math.max(2, Math.round(total / 40));
    const lo = Math.max(1, Math.min(win + 1, Math.round(total * 0.08)));
    const hi = Math.max(lo + 1, total - outroDays - win - 1);
    const gap = Math.max(8, Math.round(total / 20));
    const n = moments.length;
    if (n === 1) moments[0].day = Math.max(lo, Math.min(hi, moments[0].day));
    else if (n > 1) {
        if (hi - lo >= (n - 1) * gap) {
            for (let i = 0; i < n; i += 1) {
                const minDay = i === 0 ? lo : moments[i - 1].day + gap;
                const maxDay = hi - (n - 1 - i) * gap;
                moments[i].day = Math.max(minDay, Math.min(maxDay, moments[i].day));
            }
        } else {
            // مساحة مش كفاية للتباعد: بنوزّعهم بالتساوي على جسم الفيلم، وبيفضلوا أيام مختلفة
            for (let i = 0; i < n; i += 1) moments[i].day = lo + Math.round(((hi - lo) * i) / (n - 1));
        }
    }
    return { total, bars, months, moments, finishLabel, maxConcurrent, criticalCount: criticalBars.length };
}

/** اليوم اللي بيتعرض عنده تعليق اللحظة: قبل اللحظة بشوية وبعدها بشوية */
export function momentAt(moments: FilmMoment[], day: number, window = 3): FilmMoment | null {
    const hit = moments.find((m) => day >= m.day - window && day <= m.day + window);
    return hit || null;
}

/** مشهد الفيلم: صفوف أنشطة (جانت) بدل أعمدة — المسار الحرج دايمًا موجود، والتأخير من خط الأساس لو موجود */
export interface SceneRow {
    id: string; name: string; code: string; sec: string; es: number; ef: number; dur: number; critical: boolean;
    /** كام يوم عمل اتأخر عن خط الأساس — null يعني مفيش خط أساس فمش بنقول رقم */
    delay: number | null;
}
export interface FilmScene { rows: SceneRow[]; total: number; months: FilmMonth[]; finishLabel: string; criticalCount: number; hasBaseline: boolean; hiddenRows: number }

const ROW_CAP = 14;
/** اختيار صريح: نعرض كل المختار (لحد ٢٦ صف ينفعوا على الشاشة) بدل ١٤ */
const ROW_CAP_PICKED = 26;
export function filmScene(schedule: Schedule, project: Project, ids?: string[]): FilmScene {
    const plan = filmPlan(schedule, project, ids);
    const base = project.baselinePlan && project.baselinePlan.items ? project.baselinePlan.items : null;
    const only = ids && ids.length ? new Set(ids) : null;
    const all = (schedule.items || []).filter((i) => !only || only.has(i.id));
    const critical = all.filter((i) => i.critical).sort((a, b) => (a.es - b.es) || (b.dur - a.dur));
    const rest = all.filter((i) => !i.critical).sort((a, b) => (b.dur - a.dur) || (a.es - b.es));
    // اسم القسم الحقيقي بس: «قسم» أو أي بديل فاضي مش اسم قسم
    const secOf = (i: { sec?: string; sub?: string }) => {
        const raw = (i.sec || i.sub || '').trim();
        if (!raw || raw === 'قسم' || raw.length < 3) return '';
        return raw;
    };
    // الصفوف: لازم المشهد يغطي الشهور كلها — بنقسم الزمن لشرائح وناخد من كل شريحة أطول بند (والحرج أولوية)
    // بدل ما نكدّس أول المشروع ونفضّي آخره
    const span = Math.max(1, schedule.total || 1);
    const cap = only ? ROW_CAP_PICKED : ROW_CAP;
    const buckets: typeof all[] = Array.from({ length: cap }, () => [] as typeof all);
    all.forEach((i) => {
        const slot = Math.min(cap - 1, Math.max(0, Math.floor(((i.es || 0) / span) * cap)));
        buckets[slot].push(i);
    });
    const rank = (a: typeof all[number], b: typeof all[number]) => ((b.critical ? 1 : 0) - (a.critical ? 1 : 0)) || ((b.dur || 0) - (a.dur || 0));
    const picked: typeof all = [];
    const taken = new Set<string>();
    // ٠) بنود اللحظات: الكارت بيسمّي بند معيّن، فصفه لازم يكون في المشهد وإلا الفيلم بيتكلم عن صف مش موجود
    plan.moments.forEach((m) => {
        if (!m.id) return;
        const i = all.find((x) => x.id === m.id);
        if (i && !taken.has(i.id) && picked.length < cap) { picked.push(i); taken.add(i.id); }
    });
    // ٠ب) أزحم شهر: الكارت بيقول «N بند شغال في نفس الوقت» — لازم الصفوف دي تبان كلها،
    // وإلا العميل يقرا رقم ويشوف صفين. بنرسم البنود الشغالة في الشهر ده كلها (بحد أقصى ٣٢ صف)
    const busySpan = (plan.moments.find((m) => m.span) || {}).span || null;
    const busyCap = 32;
    if (busySpan) {
        const running = all
            .filter((i) => (i.es || 0) <= busySpan.endDay && (i.ef || 0) >= busySpan.startDay)
            .sort((a, b) => (a.es || 0) - (b.es || 0) || (b.dur || 0) - (a.dur || 0))
            .slice(0, busyCap);
        running.forEach((i) => { if (!taken.has(i.id) && picked.length < busyCap) { picked.push(i); taken.add(i.id); } });
    }
    // ١) كل بنود المسار الحرج الأول — هو اللي المشهد بيتكلم عنه، لازم يبان أحمر
    critical.slice().sort((a, b) => (b.dur || 0) - (a.dur || 0)).forEach((i) => {
        if (picked.length < cap && !taken.has(i.id)) { picked.push(i); taken.add(i.id); }
    });
    // ٢) وبعدين شريحة من كل فترة زمنية مش مغطاة، عشان المشهد يغطي المشروع من أوله لآخره
    const slotOf = (es: number) => Math.min(cap - 1, Math.max(0, Math.floor((es / span) * cap)));
    const covered = new Set<number>(picked.map((i) => slotOf(i.es || 0)));
    buckets.forEach((list, slot) => {
        if (picked.length >= cap || covered.has(slot)) return;
        const hit = list.slice().sort(rank).find((i) => !taken.has(i.id));
        if (hit) { picked.push(hit); taken.add(hit.id); covered.add(slot); }
    });
    // ٣) كمالة لو لسه فيه مكان
    if (picked.length < ROW_CAP) {
        [...critical, ...rest].forEach((i) => { if (picked.length < cap && !taken.has(i.id)) { picked.push(i); taken.add(i.id); } });
    }
    // الترتيب للعرض: مجموعات الأقسام ورا بعض (زي الجانت الحقيقي)، وجوه كل قسم بالبداية
    const secOrder = new Map<string, number>();
    picked.forEach((i) => {
        const sec = secOf(i);
        if (!sec) return;
        const prev = secOrder.get(sec);
        if (prev === undefined || (i.es || 0) < prev) secOrder.set(sec, i.es || 0);
    });
    picked.sort((a, b) => {
        const sa = secOf(a); const sb = secOf(b);
        const oa = sa ? (secOrder.get(sa) ?? 1e9) : 1e9;
        const ob = sb ? (secOrder.get(sb) ?? 1e9) : 1e9;
        if (oa !== ob) return oa - ob;
        // قسمين بيبدأوا نفس اليوم: لازم يفضلوا مجموعة واحدة ورا بعض، مش متشابكين
        if (sa !== sb) return sa < sb ? -1 : 1;
        return (a.es - b.es) || (b.dur - a.dur);
    });
    const rows: SceneRow[] = picked.map((i) => {
        const b = base ? base[i.id] : undefined;
        const delay = b && Number.isFinite(b.es) ? Math.round((i.es || 0) - b.es) : null;
        return {
            id: i.id, name: short(i.name || ''), code: (i.code || '').trim(), sec: secOf(i), es: Math.max(0, i.es || 0), ef: Math.max(0, i.ef || 0),
            dur: Math.max(0, i.dur || 0), critical: !!i.critical, delay: delay !== null && delay > 0 ? delay : null,
        };
    });
    return {
        rows,
        total: plan.total,
        months: plan.months,
        finishLabel: plan.finishLabel,
        criticalCount: plan.criticalCount,
        hasBaseline: !!base,
        hiddenRows: Math.max(0, all.length - rows.length),
    };
}
