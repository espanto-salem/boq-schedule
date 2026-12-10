// «الفيلم»: الجدول بيتحول لعرض متحرك شهر بشهر من بيانات المشروع نفسه — مفيش موديل ولا تخمين.
import { dateFor, type Project, type Schedule } from './boq';

export interface FilmBar { id: string; name: string; sec: string; es: number; ef: number; dur: number; critical: boolean }
export interface FilmMonth { label: string; startDay: number; endDay: number; active: number }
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

/** خط الزمن: كل يوم عمل ليه تاريخه، والشهور بتتقسم على التواريخ دي — مش على أرقام مقدّرة */
export function filmPlan(schedule: Schedule, project: Project): FilmPlan {
    const total = Math.max(1, schedule.total || 1);
    const bars: FilmBar[] = (schedule.items || []).map((item) => ({
        id: item.id, name: item.name || '', sec: item.sec || '', es: Math.max(0, item.es || 0), ef: Math.max(0, item.ef || 0),
        dur: Math.max(0, item.dur || 0), critical: !!item.critical,
    })).sort((a, b) => (a.es - b.es) || (a.ef - b.ef));

    // تقويم: يوم عمل → تاريخه → شهره
    const monthOf = new Map<string, { label: string; startDay: number; endDay: number }>();
    for (let day = 0; day < total; day += 1) {
        const d = dateFor(project.start, day, project.weekend || [5, 6]);
        const key = `${d.getFullYear()}-${d.getMonth()}`;
        const label = `${MONTH_AR[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
        const hit = monthOf.get(key);
        if (hit) hit.endDay = day;
        else monthOf.set(key, { label, startDay: day, endDay: day });
    }
    const months: FilmMonth[] = Array.from(monthOf.values()).map((m) => ({
        ...m,
        active: bars.filter((b) => b.es <= m.endDay && b.ef >= m.startDay).length,
    }));

    // أكتر شهر زحمة: أكبر عدد بنود شغالة في نفس الوقت
    const busiest = months.reduce((best, m) => (m.active > best.active ? m : best), months[0] || { label: '', startDay: 0, endDay: 0, active: 0 });
    const maxConcurrent = busiest.active || 0;
    const criticalBars = bars.filter((b) => b.critical);
    const firstCritical = criticalBars.slice().sort((a, b) => a.es - b.es)[0];
    const longest = bars.slice().sort((a, b) => b.dur - a.dur)[0];
    const finish = dateFor(project.start, total - 1, project.weekend || [5, 6]);
    const finishLabel = `${finish.getDate()}/${finish.getMonth() + 1}/${finish.getFullYear()}`;

    const moments: FilmMoment[] = [];
    if (maxConcurrent) moments.push({
        day: Math.round((busiest.startDay + busiest.endDay) / 2),
        title: `أزحم شهر: ${busiest.label}`,
        line: `${maxConcurrent} بند شغالين في نفس الوقت — أي تعطيل هنا بيبان على طول في الجدول.`,
        tone: 'warn',
    });
    if (firstCritical) moments.push({
        day: firstCritical.es,
        title: 'أول بند على المسار الحرج',
        line: `«${short(firstCritical.name)}» — ${firstCritical.dur} يوم عمل، وأي تأخير فيه بيمشي على المشروع كله.`,
        tone: 'info',
    });
    if (longest) moments.push({
        day: longest.es,
        title: 'أطول بند في الجدول',
        line: `«${short(longest.name)}» — ${longest.dur} يوم عمل لوحده.`,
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
