// محرك الساعات (D17أ): حساب الجدول بساعات الشغل الفعلية لتقاويم بريمافيرا (فترات اليوم + استثناءات بساعات جزئية).
// الوقت بالدقايق من بداية يوم القاعدة. بيتفعّل بس لو التقويم فيه hrs (جاي من استيراد XER).
import { durationOf as boqDurationOf, type CalHours, type Item, type Project } from './boq.ts';

const DAY_MIN = 1440;
const DAY_MS = 86400000;

export interface HCal { id: string; hoursPerDay: number; hrs: CalHours | null; weekend: number[]; holidays: Set<string> }
export interface HItem {
    id: string; es: number; ef: number; ls: number; lf: number;
    tfMin: number; ffMin: number; cal: HCal; durMin: number; zero: boolean; tfNetMin: number;
    /** البداية/النهاية المتأخرة من الجولة من غير القيود الإجبارية (دقايق) */
    lsNetMin: number; lfNetMin: number;
}

function iso(baseMs: number, day: number): string { return new Date(baseMs + day * DAY_MS).toISOString().slice(0, 10); }

export class Clock {
    private cache = new Map<number, [number, number][]>();
    constructor(private baseMs: number, private cal: HCal) {}
    day(d: number): [number, number][] {
        let v = this.cache.get(d);
        if (v) return v;
        const key = iso(this.baseMs, d);
        const dow = new Date(this.baseMs + d * DAY_MS).getUTCDay();
        if (this.cal.hrs) {
            const exc = this.cal.hrs.exc[key];
            v = exc !== undefined ? exc : (this.cal.hrs.dow[String(dow + 1)] || []);
        } else if (this.cal.weekend.indexOf(dow) !== -1 || this.cal.holidays.has(key)) v = [];
        else { const h = Math.round(this.cal.hoursPerDay * 60); v = [[8 * 60, Math.min(DAY_MIN, 8 * 60 + h)]]; }
        this.cache.set(d, v);
        return v;
    }
    /** أول لحظة شغل >= t */
    next(t: number): number {
        let d = Math.floor(t / DAY_MIN);
        for (let g = 0; g < 4000; g += 1, d += 1) {
            for (const [s, e] of this.day(d)) {
                const sa = d * DAY_MIN + s, ea = d * DAY_MIN + e;
                if (t < ea) return Math.max(t, sa);
            }
        }
        return t;
    }
    /** آخر لحظة نهاية شغل <= t (للرجوع لورا) */
    prev(t: number): number {
        let d = Math.floor((t - 1) / DAY_MIN);
        for (let g = 0; g < 4000 && d >= -400; g += 1, d -= 1) {
            const iv = this.day(d);
            for (let k = iv.length - 1; k >= 0; k -= 1) {
                const sa = d * DAY_MIN + iv[k][0], ea = d * DAY_MIN + iv[k][1];
                if (t > sa) return Math.min(t, ea);
            }
        }
        return t;
    }
    add(t: number, m: number): number {
        let cur = this.next(t);
        let rem = Math.round(m);
        if (rem <= 0) return cur;
        for (let g = 0; g < 400000; g += 1) {
            const d = Math.floor(cur / DAY_MIN);
            let end = cur;
            for (const [s, e] of this.day(d)) { const sa = d * DAY_MIN + s, ea = d * DAY_MIN + e; if (cur < ea && cur >= sa) { end = ea; break; } }
            const avail = end - cur;
            if (rem <= avail) return cur + rem;
            rem -= avail;
            cur = this.next(end);
        }
        return cur;
    }
    sub(t: number, m: number): number {
        let cur = this.prev(t);
        let rem = Math.round(m);
        if (rem <= 0) return cur;
        for (let g = 0; g < 400000; g += 1) {
            const d = Math.floor((cur - 1) / DAY_MIN);
            let st = cur;
            for (const [s, e] of this.day(d)) { const sa = d * DAY_MIN + s, ea = d * DAY_MIN + e; if (cur > sa && cur <= ea) { st = sa; break; } }
            const avail = cur - st;
            if (rem <= avail) return cur - rem;
            rem -= avail;
            cur = this.prev(st);
        }
        return cur;
    }
    /** دقايق الشغل بين a و b (a<b) */
    between(a: number, b: number): number {
        if (b <= a) return 0;
        let n = 0;
        for (let d = Math.floor(a / DAY_MIN); d <= Math.floor((b - 1) / DAY_MIN); d += 1) {
            for (const [s, e] of this.day(d)) {
                const lo = Math.max(a, d * DAY_MIN + s), hi = Math.min(b, d * DAY_MIN + e);
                if (hi > lo) n += hi - lo;
            }
        }
        return n;
    }
}

export function hasHoursCal(project: Project): boolean {
    return !!(project.calendars || []).some((c) => c.hrs);
}

export interface HoursResult { items: Map<string, HItem>; order: string[]; total: number; cycle: boolean; cycleIds: string[]; baseMs: number; clocks: Map<string, Clock> }

export function computeHours(project: Project, startMs: number, calOfItem: (it: Item) => HCal, pinTime: (it: Item) => number, constraints?: Record<string, number>): HoursResult {
    const items = project.items;
    const byId = new Map(items.map((it) => [it.id, it] as [string, Item]));
    const clocks = new Map<string, Clock>();
    const clockOf = (c: HCal) => { let k = clocks.get(c.id); if (!k) { k = new Clock(startMs, c); clocks.set(c.id, k); } return k; };
    const preds = new Map<string, { id: string; type: string; lagMin: number }[]>();
    items.forEach((it) => {
        const hpd = calOfItem(it).hoursPerDay;
        preds.set(it.id, ((it.preds || []) as { id: string; type?: string; lag?: number; lagH?: number }[])
            .filter((p) => p && p.id !== it.id && byId.has(p.id))
            .map((p) => {
                const lag = p.lag || 0;
                const useH = typeof p.lagH === 'number' && Math.abs(p.lagH / hpd - lag) < 0.01;
                return { id: p.id, type: p.type || 'FS', lagMin: Math.round((useH ? (p.lagH as number) : lag * hpd) * 60) };
            }));
    });
    const indeg = new Map<string, number>();
    items.forEach((it) => indeg.set(it.id, (preds.get(it.id) || []).length));
    const queue = items.filter((it) => (indeg.get(it.id) || 0) === 0).map((it) => it.id);
    const order: string[] = [];
    while (queue.length) {
        const id = queue.shift() as string;
        order.push(id);
        preds.forEach((list, key) => {
            const hits = list.filter((p) => p.id === id).length;
            if (hits > 0) { const v = (indeg.get(key) || 0) - hits; indeg.set(key, v); if (v === 0) queue.push(key); }
        });
    }
    const cycleIds = items.filter((it) => !order.includes(it.id)).map((it) => it.id);
    cycleIds.forEach((id) => { preds.set(id, []); order.push(id); });

    // تقويم اللاج (إعداد بريمافيرا sched_calendar_on_relationship_lag): السابق / اللاحق / 24 ساعة
    const mode = (project as { lagCal?: string }).lagCal || 'succ';
    const all24: HCal = { id: '__24', hoursPerDay: 24, hrs: { dow: { 1: [[0, 1440]], 2: [[0, 1440]], 3: [[0, 1440]], 4: [[0, 1440]], 5: [[0, 1440]], 6: [[0, 1440]], 7: [[0, 1440]] }, exc: {} }, weekend: [], holidays: new Set() };
    const lagClock = (succClock: Clock, predClock: Clock): Clock => (mode === 'pred' ? predClock : mode === '24h' ? clockOf(all24) : succClock);
    const durMin = new Map<string, number>();
    items.forEach((it) => {
        const c = calOfItem(it);
        const days = typeof it.dur === 'number' ? it.dur : boqDurationOf(it); // مدة المستورد إنتاجية مشتقة، مش manual (43820a1)
        const dayRounded = Math.ceil(Math.max(0, days) - 1e-9);
        // الساعات الأصلية بتتستخدم بس لو لسه مطابقة للمدة بالأيام (المستخدم ممكن يكون عدّلها)
        const useH = typeof it.hrs === 'number' && it.hrs >= 0 && (it.hrs === 0 ? days === 0 : Math.max(1, Math.ceil(it.hrs / c.hoursPerDay - 1e-9)) === dayRounded);
        durMin.set(it.id, Math.round((useH ? (it.hrs as number) : dayRounded * c.hoursPerDay) * 60));
    });

    const es = new Map<string, number>(), ef = new Map<string, number>();
    order.forEach((id) => {
        const it = byId.get(id) as Item;
        const cal = calOfItem(it), ck = clockOf(cal);
        const d = durMin.get(id) as number;
        // قيود النهاية (MFO/MEOB/FNLT) مش قيد بداية: بتتطبق بعد العلاقات على النهاية
        const ctypeE = (it.cstrType || '').toUpperCase();
        const endCstrT = !!it.cstr && (ctypeE === 'CS_MFO' || ctypeE === 'CS_MEOB');
        // SNLT/FNLT قيود «مش بعد» (soft): بتقص التواريخ المتأخرة بس ومش بتحرّك البداية
        const softCstrT = !!it.cstr && (ctypeE === 'CS_SNLT' || ctypeE === 'CS_FNLT');
        const cstrT = it.cstr && !endCstrT && !softCstrT ? Math.max(0, Math.round((Date.parse(it.cstr + 'T00:00:00Z') - startMs) / DAY_MS)) * DAY_MIN : 0;
        let start = Math.max(0, pinTime(it), cstrT, constraints?.[id] ? constraints[id] * DAY_MIN : 0);
        (preds.get(id) || []).forEach((p) => {
            const lk = lagClock(ck, clockOf(calOfItem(byId.get(p.id) as Item)));
            const shift = (from: number, lag: number) => (lag > 0 ? lk.add(from, lag) : lag < 0 ? lk.sub(from, -lag) : from);
            const pEs = es.get(p.id) || 0, pEf = ef.get(p.id) || 0;
            if (p.type === 'SS') start = Math.max(start, shift(pEs, p.lagMin));
            else if (p.type === 'FF') start = Math.max(start, ck.sub(shift(pEf, p.lagMin), d));
            else if (p.type === 'SF') start = Math.max(start, ck.sub(shift(pEs, p.lagMin + Math.round(cal.hoursPerDay * 60)), d)); // +1 يوم عمل: آخر يوم للاحق = يوم بداية السابق (نفس محرك الأيام)
            else start = Math.max(start, shift(pEf, p.lagMin));
        });
        if (endCstrT) {
            const cT = Math.max(0, Math.round((Date.parse(it.cstr + 'T00:00:00Z') - startMs) / DAY_MS)) * DAY_MIN;
            // MFO: النهاية مثبّتة على تاريخ القيد. MEOB/FNLT: ديدلاين، النهاية ما تعدّيهوش
            const cEndB = cT + DAY_MIN; // تاريخ القيد = آخر يوم شغل، فالحد الفاصل = اليوم اللي بعده
            if (ctypeE === 'CS_MFO' || (d > 0 ? ck.add(start, d) : start) > cEndB) start = d > 0 ? ck.sub(cEndB, d) : cT;
        }
        // المعلم (مدة صفر) بياخد لحظة نهاية سابقه زي ما هي: 16:00 تفضل 16:00،
        // مش أول ساعة شغل في اليوم اللي بعده (بريمافيرا بتحفظ نفس اللحظة).
        // المعلم الحقيقي (TT_Mile) بياخد لحظة نهاية سابقه زي ما هي، حتى لو واقعة على حد اليوم —
        // ده اللي بريمافيرا بتخزنه (MDL4D: C4110 عند 16:00). أما نشاط صفري المدة من نوع مهمة
        // فبريمافيرا بتخلي بدايته أول لحظة شغل بعد الحد (Project_Schedule: 08:00 اليوم اللي بعده).
        const snapped = ck.next(Math.max(0, start));
        const hasPreds = (preds.get(id) || []).length > 0;
        start = d === 0 && hasPreds && it.msKind ? start : snapped;
        es.set(id, start);
        ef.set(id, d === 0 ? start : ck.add(start, d));
    });
    let total = 0;
    ef.forEach((v) => { total = Math.max(total, v); });

    const succ = new Map<string, { id: string; type: string; lagMin: number }[]>();
    preds.forEach((list, key) => list.forEach((p) => { const a = succ.get(p.id) || []; a.push({ id: key, type: p.type, lagMin: p.lagMin }); succ.set(p.id, a); }));
    const backward = (pin: boolean) => {
        const ls = new Map<string, number>(), lf = new Map<string, number>();
    order.slice().reverse().forEach((id) => {
        const it = byId.get(id) as Item;
        const cal = calOfItem(it), ck = clockOf(cal);
        const d = durMin.get(id) as number;
        let finish = total;
        (succ.get(id) || []).forEach((s) => {
            const lk = lagClock(clockOf(calOfItem(byId.get(s.id) as Item)), ck);
            const back = (x: number, lag: number) => (lag > 0 ? lk.sub(x, lag) : lag < 0 ? lk.add(x, -lag) : x);
            const oLs = ls.has(s.id) ? (ls.get(s.id) as number) : total, oLf = lf.has(s.id) ? (lf.get(s.id) as number) : total;
            if (s.type === 'SS') finish = Math.min(finish, ck.add(back(oLs, s.lagMin), d));
            else if (s.type === 'FF') finish = Math.min(finish, back(oLf, s.lagMin));
            else if (s.type === 'SF') finish = Math.min(finish, ck.add(back(oLf, s.lagMin + Math.round(calOfItem(byId.get(s.id) as Item).hoursPerDay * 60)), d));
            else finish = Math.min(finish, back(oLs, s.lagMin));
        });
        // صفرية المدة: البداية المتأخرة = آخر لحظة شغل قبل الحد الفاصل (نفس يوم النهاية المتأخرة)،
        // ولو الحد الفاصل نفسه قبل بداية المشروع (فلوت سالب جاي من علاقة SS/FF) تفضل سالبة زي المهام العادية
        let lateS = d === 0 ? (finish < 0 ? finish : Math.max(0, ck.prev(finish))) : ck.sub(finish, d);
        let lateF = finish;
        if (pin && it.cstrOn && it.cstr) {
            const cT = ck.next(Math.max(0, Math.round((Date.parse(it.cstr + 'T00:00:00Z') - startMs) / DAY_MS)) * DAY_MIN);
            if (lateS > cT) { lateS = cT; lateF = d === 0 ? cT : ck.add(cT, d); }
        }
        // نفس القيد على التواريخ المتأخرة: MFO يثبّت النهاية المتأخرة، والديدلاين يقصّها
        const ctypeB = (it.cstrType || '').toUpperCase();
        if (pin && it.cstr && /^CS_(MFO|MEOB|FNLT)$/.test(ctypeB)) {
            const cB = ck.next(Math.max(0, Math.round((Date.parse(it.cstr + 'T00:00:00Z') - startMs) / DAY_MS)) * DAY_MIN);
            // نهاية يوم القيد نفسه (من غير ما نسنبّ الساعة لأول فترات الشغل) عشان LF يتعرض على تاريخ القيد
            const cBb = Math.floor(cB / DAY_MIN) * DAY_MIN + DAY_MIN - 1;
            if (ctypeB === 'CS_MFO' || lateF > cBb) { lateF = cBb; lateS = d === 0 ? cB : ck.sub(cBb, d); }
        } else if (pin && it.cstr && ctypeB === 'CS_SNLT') {
            const cB = ck.next(Math.max(0, Math.round((Date.parse(it.cstr + 'T00:00:00Z') - startMs) / DAY_MS)) * DAY_MIN);
            if (lateS > cB) { lateS = cB; lateF = d === 0 ? cB : ck.add(cB, d); }
        }
        if (lateF > total) { lateF = total; lateS = d === 0 ? Math.max(0, ck.prev(total)) : ck.sub(total, d); }
        lf.set(id, lateF); ls.set(id, lateS);
    });
        return { ls, lf };
    };
    const pinned = backward(true);
    const net = backward(false);
    const ls = pinned.ls, lf = pinned.lf;
    const out = new Map<string, HItem>();
    items.forEach((it) => {
        const cal = calOfItem(it), ck = clockOf(cal);
        const s = es.get(it.id) as number, l = ls.get(it.id) as number;
        const tfMin = l >= s ? ck.between(s, l) : -ck.between(l, s);
        const ln = net.ls.get(it.id) as number;
        const tfNetMin = ln >= s ? ck.between(s, ln) : -ck.between(ln, s);
        out.set(it.id, { id: it.id, es: s, ef: ef.get(it.id) as number, ls: l, lf: lf.get(it.id) as number, tfMin, tfNetMin, ffMin: 0, cal, durMin: durMin.get(it.id) as number, zero: (durMin.get(it.id) as number) === 0, lsNetMin: ln, lfNetMin: net.lf.get(it.id) as number });
    });
    out.forEach((h, id) => {
        const ck = clockOf(h.cal);
        let free = Infinity;
        (succ.get(id) || []).forEach((sx) => {
            const o = out.get(sx.id) as HItem;
            const lk = lagClock(clockOf(o.cal), ck);
            const back = (x: number, lag: number) => (lag > 0 ? lk.sub(x, lag) : lag < 0 ? lk.add(x, -lag) : x);
            let a: number, b: number;
            if (sx.type === 'SS') { a = h.es; b = back(o.es, sx.lagMin); }
            else if (sx.type === 'FF') { a = h.ef; b = back(o.ef, sx.lagMin); }
            else if (sx.type === 'SF') { a = h.es; b = back(o.ef, sx.lagMin + Math.round(o.cal.hoursPerDay * 60)); }
            else { a = h.ef; b = back(o.es, sx.lagMin); }
            free = Math.min(free, b >= a ? ck.between(a, b) : -ck.between(b, a));
        });
        if (!isFinite(free)) free = ck.between(h.ef, total);
        h.ffMin = Math.max(0, free);
    });
    return { items: out, order, total, cycle: cycleIds.length > 0, cycleIds, baseMs: startMs, clocks };
}
