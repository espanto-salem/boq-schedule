// «الفيلم»: الجدول بيتحول لعرض متحرك شهر بشهر من بيانات المشروع نفسه — مفيش موديل ولا تخمين.
import { dateFor, type Project, type Schedule } from './boq';

export interface FilmBar { id: string; name: string; sec: string; es: number; ef: number; dur: number; critical: boolean }
export interface FilmMonth { label: string; year: string; yearStart: boolean; startDay: number; endDay: number; active: number }
export interface FilmMoment { day: number; title: string; line: string; tone: 'warn' | 'info' | 'ok' }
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
const short = (name: string) => (name || '').length > 34 ? `${name.slice(0, 33)}…` : (name || '');

// أرقام عربية + صيغة الجمع الصح: «بند واحد» / «بندين» / «٧ بنود» / «١٣ بند»
const F = (n: number) => Math.round(n).toLocaleString('ar-EG', { useGrouping: false });
export const itemsAr = (n: number) => n === 1 ? 'بند واحد' : n === 2 ? 'بندين' : n <= 10 ? `${F(n)} بنود` : `${F(n)} بند`;
export const activeAr = (n: number) => n === 1 ? 'بند واحد شغال' : n === 2 ? 'بندين شغالين' : n <= 10 ? `${F(n)} بنود شغالين` : `${F(n)} بند شغال`;
export const daysAr = (n: number) => n === 1 ? 'يوم عمل واحد' : n === 2 ? 'يومين عمل' : n <= 10 ? `${F(n)} أيام عمل` : `${F(n)} يوم عمل`;
export const remainingAr = (n: number) => n === 1 ? 'فاضل يوم عمل واحد' : n === 2 ? 'فاضل يومين عمل' : n <= 10 ? `فاضل ${F(n)} أيام عمل` : `فاضل ${F(n)} يوم عمل`;

/** خط الزمن: كل يوم عمل ليه تاريخه، والشهور بتتقسم على التواريخ دي — مش على أرقام مقدّرة */
export function filmPlan(schedule: Schedule, project: Project): FilmPlan {
    const total = Math.max(1, schedule.total || 1);
    const bars: FilmBar[] = (schedule.items || []).map((item) => ({
        id: item.id, name: item.name || '', sec: item.sec || '', es: Math.max(0, item.es || 0), ef: Math.max(0, item.ef || 0),
        dur: Math.max(0, item.dur || 0), critical: !!item.critical,
    })).sort((a, b) => (a.es - b.es) || (a.ef - b.ef));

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
    if (maxConcurrent) moments.push({
        day: Math.round((busiest.startDay + busiest.endDay) / 2),
        title: `أزحم شهر: ${busiest.label} ${busiest.year}`,
        line: `${activeAr(maxConcurrent)} في نفس الوقت — أي تعطيل هنا بيبان على طول في الجدول.`,
        tone: 'warn',
    });
    if (firstCritical) moments.push({
        day: firstCritical.es,
        title: 'أول بند على المسار الحرج',
        line: `«${short(firstCritical.name)}» — ${daysAr(firstCritical.dur)}، وأي تأخير فيه بيمشي على المشروع كله.`,
        tone: 'info',
    });
    if (longest) moments.push({
        day: longest.es,
        title: 'أطول بند في الجدول',
        line: `«${short(longest.name)}» — ${daysAr(longest.dur)} لوحده.`,
        tone: 'info',
    });
    moments.sort((a, b) => a.day - b.day);
    return { total, bars, months, moments, finishLabel, maxConcurrent, criticalCount: criticalBars.length };
}

/** اليوم اللي بيتعرض عنده تعليق اللحظة: قبل اللحظة بشوية وبعدها بشوية */
export function momentAt(moments: FilmMoment[], day: number, window = 3): FilmMoment | null {
    const hit = moments.find((m) => day >= m.day - window && day <= m.day + window);
    return hit || null;
}
