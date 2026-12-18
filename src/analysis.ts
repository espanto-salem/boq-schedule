// Resources, cost, S-curve and progress tracking, all derived from the CPM schedule.
import { dateFor, fmtISO, workIndexFor, workdayCalendar, type Computed, type Project, type Schedule } from './boq';

export const CREW_SIZE = 4;
/** حجم الطقم الافتراضي لكل تخصص: المدني 4 (نجار + حداد + مساعدين)، والباقي 2.
 *  ده اللي بيدخل في «عمالة يومياً» وفي سعة الموقع — وبيتعدّل من إعدادات الأطقم. */
export const CREW_SIZE_BY_TRADE: Record<string, number> = { civil: 4, arch: 2, plumbing: 2, electrical: 2, mech: 2 };

export function crewSizeOf(trade?: string, sizes?: Record<string, number>): number {
    const table = sizes || CREW_SIZE_BY_TRADE;
    const v = table[String(trade || '')];
    return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : CREW_SIZE;
}
// تقسيم التكلفة مواد/عمالة/معدات: نسب استرشادية لكل تخصص، تُعدَّل لكل بند، ومجموعها 100% من تكلفة البند.
// التكلفة الكلية للبند ما بتتغيرش — التقسيم بيوصّفها بس، وأي نسبة جاية من الجدول ده معلّمة «تقدير».
export const SPLIT_BY_TRADE: Record<string, { m: number; l: number; e: number }> = {
    civil: { m: 55, l: 30, e: 15 },
    arch: { m: 62, l: 30, e: 8 },
    plumbing: { m: 60, l: 32, e: 8 },
    electrical: { m: 65, l: 25, e: 10 },
    mech: { m: 58, l: 30, e: 12 },
};
export function splitOf(item: { split?: { m: number; l: number; e: number }; trade?: string }): { m: number; l: number; e: number; est: boolean } {
    const own = item.split;
    if (own && Number(own.m) + Number(own.l) + Number(own.e) > 0) return { m: Number(own.m) || 0, l: Number(own.l) || 0, e: Number(own.e) || 0, est: false };
    const d = SPLIT_BY_TRADE[String(item.trade || 'civil')] || SPLIT_BY_TRADE.civil;
    return { ...d, est: true };
}
export function splitTotals(items: { qty: number; rate?: number; extraCost?: number; trade?: string; split?: { m: number; l: number; e: number } }[]): { m: number; l: number; e: number; total: number; est: number; own: number } {
    let m = 0; let l = 0; let e = 0; let total = 0; let est = 0; let own = 0;
    items.forEach((it) => {
        const c = costOf(it);
        const sp = splitOf(it);
        if (sp.est) est += 1; else own += 1;
        m += c * sp.m / 100; l += c * sp.l / 100; e += c * sp.e / 100; total += c;
    });
    return { m, l, e, total, est, own };
}

export function workersOf(item: { workers?: number; crew: number; trade?: string }, sizes?: Record<string, number>): number {
    return item.workers && item.workers > 0 ? item.workers : Math.max(1, item.crew || 1) * crewSizeOf(item.trade, sizes);
}

export function costOf(item: { qty: number; rate?: number; extraCost?: number }): number {
    return Math.max(0, (item.qty || 0) * (item.rate || 0) + (item.extraCost || 0));
}

/** حالة بند واحد — مصدر واحد للشاشة والتصدير والـPDF.
 *  البند اللي ملوش إنجاز مسجّل (null أو صفر) ما ينفعش يظهر «متأخر» في أي مكان. */
export function itemStatus(planned: number, progress: number | null | undefined): { key: 'idle' | 'unrecorded' | 'late' | 'ahead' | 'ontime'; text: string; late: boolean } {
    const actual = progress == null ? 0 : progress;
    if (progress == null || actual <= 0) {
        return planned > 0 ? { key: 'unrecorded', text: 'لم يُسجَّل بعد', late: false } : { key: 'idle', text: 'لسه', late: false };
    }
    if (planned - actual > 5) return { key: 'late', text: `متأخر ${Math.round(planned - actual)}%`, late: true };
    return actual - planned > 5 ? { key: 'ahead', text: 'قدّام', late: false } : { key: 'ontime', text: 'ماشي', late: false };
}

export function itemPlanned(item: Computed, idx: number): number {
    if (idx < 0) return 0;
    return Math.max(0, Math.min(1, (idx + 1 - item.es) / Math.max(1, item.dur))) * 100;
}

export interface MonthRow { key: string; label: string; cost: number; cum: number }

export interface Analysis {
    total: number;
    workers: number[];
    equip: number[];
    cost: number[];
    cum: number[];
    actualDur: number;
    topMonths: { label: string; cost: number; pct: number; item: string }[];
    totalCost: number;
    byCost: boolean;
    /** تغطية التكلفة: كام بند مسعّر من إجمالي البنود — الوزن بالتكلفة بيغطي المسعّر بس */
    costCoverage: { priced: number; total: number };
    manDays: number;
    peakWorkers: number;
    peakDay: number;
    peakEquip: number;
    statusIdx: number;
    plannedNow: number;
    actualNow: number;
    spi: number;
    late: number;
    months: MonthRow[];
    statusDate: string;
}

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

// تاريخ النهارده بالتوقيت المحلي للجهاز — toISOString بترجع UTC، وفي القاهرة بعد نص الليل بتطلع أمس
export function todayISO(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export interface Evm { bac: number; pv: number; ev: number; ac: number; evAc: number; cpi: number; spi: number; eac: number; vac: number }

// مؤشرات القيمة المكتسبة: BAC/PV/EV/AC وCPI/SPI/EAC/VAC — دالة نقية عشان تتختبر بقيم معروفة
export function evmOf(project: Project, an: Analysis): Evm {
    const bac = an.totalCost;
    const items = project.items;
    const ev = items.reduce((sum, item) => sum + costOf(item) * Math.min(100, Math.max(0, item.progress || 0)) / 100, 0);
    const withAc = items.filter((item) => (item.ac || 0) > 0);
    const ac = withAc.reduce((sum, item) => sum + (item.ac || 0), 0);
    const evAc = withAc.reduce((sum, item) => sum + costOf(item) * Math.min(100, Math.max(0, item.progress || 0)) / 100, 0);
    const pv = bac * an.plannedNow / 100;
    const cpi = ac > 0 && evAc > 0 ? evAc / ac : 0;
    const spi = pv > 0 ? ev / pv : 0;
    const eac = cpi > 0 ? bac / cpi : 0;
    return { bac, pv, ev, ac, evAc, cpi, spi, eac, vac: eac ? bac - eac : 0 };
}

export function analyse(schedule: Schedule, project: Project): Analysis {
    // طول المصفوفة لازم يبقى عدد صحيح — أي كسر هنا بيرمي RangeError: Invalid array length ويقفل الشاشة
    const total = Math.max(1, Math.ceil(schedule.total));
    const workers = new Array<number>(total).fill(0);
    const equip = new Array<number>(total).fill(0);
    const cost = new Array<number>(total).fill(0);
    // المعلمان المحسوبان (بداية/تسليم) مش بنود مخزّنة: دخولهم هنا كان بيضخّم العمالة
    // وبيكرّر تكلفة إضافية وبيعدّ بنود متأخرة وهمية — التحليل على بنود المشروع بس.
    const stored = new Set(project.items.map((item) => item.id));
    const rows = schedule.items.filter((item) => stored.has(item.id));
    let totalCost = 0;
    rows.forEach((item) => { totalCost += costOf(item); });
    const byCost = totalCost > 0;
    const pricedCount = rows.filter((item) => costOf(item) > 0).length;
    let weightSum = 0;
    const byDayItem: [number, string, number][] = [];
    const weight = (item: Computed) => (byCost ? costOf(item) : item.dur);
    rows.forEach((item) => {
        weightSum += weight(item);
        const lump = item.pay === 'advance' ? 0.3 : item.pay === 'delivery' ? 0.5 : 0;
        const perDay = (costOf(item) * (1 - lump)) / Math.max(1, item.dur);
        if (lump > 0 && item.es < total) { cost[item.es] += costOf(item) * lump; byDayItem.push([item.es, item.name, costOf(item) * lump]); }
        for (let day = item.es; day < Math.min(total, item.ef); day += 1) {
            workers[day] += workersOf(item);
            equip[day] += item.equip || 0;
            cost[day] += perDay;
            byDayItem.push([day, item.name, perDay]);
        }
    });
    const cum = new Array<number>(total).fill(0);
    for (let day = 0; day < total; day += 1) {
        let acc = 0;
        rows.forEach((item) => {
            if (item.es <= day) acc += weight(item) * Math.min(1, (day + 1 - item.es) / Math.max(1, item.dur));
        });
        cum[day] = weightSum > 0 ? (acc / weightSum) * 100 : 0;
    }
    let manDays = 0;
    let peakWorkers = 0;
    let peakDay = 0;
    let peakEquip = 0;
    workers.forEach((value, day) => {
        manDays += value;
        if (value > peakWorkers) { peakWorkers = value; peakDay = day; }
    });
    equip.forEach((value) => { if (value > peakEquip) peakEquip = value; });

    // الافتراضي: بداية المشروع — مش تاريخ اليوم، عشان لو المشروع لسه ما بدأش ما يطلعش كله صفر
    const statusDate = project.statusDate || todayISO();
    const statusIdx = workIndexFor(project.start, statusDate, project.weekend);
    const plannedNow = statusIdx < 0 ? 0 : statusIdx >= total ? 100 : cum[statusIdx];
    let actual = 0;
    rows.forEach((item) => { actual += weight(item) * Math.max(0, Math.min(100, item.progress || 0)) / 100; });
    const actualNow = weightSum > 0 ? (actual / weightSum) * 100 : 0;
    const durSum = rows.reduce((s, it) => s + it.dur, 0);
    const actualDur = durSum > 0 ? rows.reduce((s, it) => s + it.dur * Math.max(0, Math.min(100, it.progress || 0)), 0) / durSum : 0;
    const spi = plannedNow > 0 ? actualNow / plannedNow : 0;
    // بند من غير إنجاز مسجّل مش بيتحسب متأخر (لسه ما اتسجّلش)، بس بعد ما يتسجّل لو أقل من المخطط بيتحسب
    const late = rows.filter((item) => (item.progress || 0) > 0 && itemPlanned(item, statusIdx) - (item.progress || 0) > 5).length;

    const dayISO = workdayCalendar(project.start, project.weekend, total);
    const monthMap = new Map<string, number>();
    const order: string[] = [];
    for (let day = 0; day < total; day += 1) {
        const key = dayISO[day].slice(0, 7);
        if (!monthMap.has(key)) { monthMap.set(key, 0); order.push(key); }
        monthMap.set(key, (monthMap.get(key) || 0) + cost[day]);
    }
    let running = 0;
    const months = order.map((key) => {
        const value = monthMap.get(key) || 0;
        running += value;
        const [year, month] = key.split('-').map(Number);
        return { key, label: `${MONTHS[month - 1]} ${year}`, cost: value, cum: running };
    });
    const monthOf = (day: number) => dayISO[Math.min(Math.max(0, day), total - 1)].slice(0, 7);
    const topMonths = months.slice().sort((x, y) => y.cost - x.cost).slice(0, 3).map((m) => {
        const mp = new Map<string, number>();
        byDayItem.forEach(([day, name, v]) => { if (monthOf(day) === m.key) mp.set(name, (mp.get(name) || 0) + v); });
        const best = Array.from(mp.entries()).sort((x, y) => y[1] - x[1])[0];
        return { label: m.label, cost: m.cost, pct: totalCost > 0 ? (m.cost / totalCost) * 100 : 0, item: best ? best[0] : '' };
    });
    return { costCoverage: { priced: pricedCount, total: schedule.itemCount || schedule.items.length }, total, workers, equip, cost, cum, actualDur, topMonths, totalCost, byCost, manDays, peakWorkers, peakDay, peakEquip, statusIdx, plannedNow, actualNow, spi, late, months, statusDate };
}

export function money(value: number): string {
    const v = Math.round(value);
    const a = Math.abs(v);
    if (a >= 1e12) return `${(v / 1e12).toFixed(1).replace(/\.0$/, '')} تريليون`;
    if (a >= 1e9) return `${(v / 1e9).toFixed(1).replace(/\.0$/, '')} مليار`;
    return v.toLocaleString('en-US');
}

export function tsvFor(schedule: Schedule, project: Project): string {
    const head = ['الرمز', 'البند', 'الوحدة', 'الكمية', 'سعر الوحدة', 'التكلفة', 'المدة (يوم)', 'البداية', 'النهاية', 'السماحية TF', 'حرج Critical', 'العمالة', 'المعدات', 'نسبة الإنجاز %'];
    const clean = (value: string | number) => { const t = `${value}`.replace(/[\t\r\n]+/g, ' '); return /^[=+\-@]/.test(t) ? `'${t}` : t; };
    const stored = new Set(project.items.map((item) => item.id));
    const rows = schedule.items.filter((item) => stored.has(item.id)).map((item) => {
        const startDate = fmtISO(dateFor(project.start, item.es, project.weekend));
        const endDate = fmtISO(dateFor(project.start, Math.max(item.es, item.ef - 1), project.weekend));
        return [item.code, item.name, item.unit, item.qty, item.rate || 0, Math.round(costOf(item)), item.dur, startDate, endDate, item.tf, item.critical ? 'نعم' : 'لا', workersOf(item), item.equip || 0, item.progress || 0].map(clean).join('\t');
    });
    return [head.join('\t')].concat(rows).join('\n');
}
