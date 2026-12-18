// D-16: حساب الجدول بتقويم لكل بند (زي بريمافيرا).
// الحساب بيتعمل في فضاء "أيام تقويمية" من أول يوم شغل في المشروع، وكل بند بيستخدم تقويمه
// في تحويل المدة (أيام عمل) لأيام تقويمية، وفي الوصول لأول يوم شغل، وفي تحويل الـlag.
import { durationOf as boqDurationOf, type Calendar, type Item, type Project, type Schedule } from './boq.ts';
import { effectiveHolidays } from './egHolidays';
import { computeHours, hasHoursCal, type HCal } from './hourcal';

export interface CalDef { id: string; weekend: number[]; holidays: Set<string>; hoursPerDay: number }

const DAY_MS = 86400000;

export function calendarIndex(project: Project): Map<string, CalDef> {
    const map = new Map<string, CalDef>();
    map.set('', { id: '', weekend: (project.weekend || []).slice(), holidays: new Set(effectiveHolidays(project)), hoursPerDay: 8 });
    (project.calendars || []).forEach((c: Calendar) => {
        map.set(String(c.id), { id: String(c.id), weekend: (c.weekend || []).slice(), holidays: new Set(c.holidays || []), hoursPerDay: c.hoursPerDay || 8 });
    });
    return map;
}

export function calOf(item: Item, cals: Map<string, CalDef>): CalDef {
    return cals.get(item.cal ? String(item.cal) : '') || cals.get('') || { id: '', weekend: [], holidays: new Set(), hoursPerDay: 8 };
}

function parseStart(start: string): number {
    const parts = (start || '2026-12-06').split('-').map(Number);
    return Date.UTC(parts[0] || 2026, (parts[1] || 12) - 1, parts[2] || 6);
}

function isoAt(base: number, offset: number): string {
    return new Date(base + offset * DAY_MS).toISOString().slice(0, 10);
}

function isWork(base: number, cal: CalDef, offset: number): boolean {
    const t = base + offset * DAY_MS;
    if (cal.weekend.indexOf(new Date(t).getUTCDay()) !== -1) return false;
    return !cal.holidays.has(new Date(t).toISOString().slice(0, 10));
}

/** أول يوم شغل من offset (لو اليوم نفسه شغل بيرجع نفسه) */
export function snapForward(base: number, cal: CalDef, offset: number): number {
    let off = Math.max(0, Math.round(offset));
    let guard = 0;
    while (!isWork(base, cal, off) && guard < 400) { off += 1; guard += 1; }
    return off;
}

/** نهاية بند مدته workDays يوم شغل وبيبدأ عند startOff (نهاية غير شاملة) */
export function advance(base: number, cal: CalDef, startOff: number, workDays: number): number {
    const need = Math.max(0, Math.round(workDays));
    if (need === 0) return startOff;
    let off = startOff;
    let counted = 0;
    let guard = 0;
    while (counted < need && guard < 400000) {
        if (isWork(base, cal, off)) counted += 1;
        off += 1;
        guard += 1;
    }
    return off;
}

/** بداية بند مدته workDays يوم شغل ونهايته (غير شامل) عند endOff */
export function retreat(base: number, cal: CalDef, endOff: number, workDays: number): number {
    const need = Math.max(0, Math.round(workDays));
    if (need === 0) return endOff;
    let off = endOff;
    let counted = 0;
    let guard = 0;
    while (counted < need && off > 0 && guard < 400000) {
        off -= 1;
        if (isWork(base, cal, off)) counted += 1;
        guard += 1;
    }
    return off;
}

/** عدد أيام الشغل بين بداية ونهاية (غير شامل) */
export function workDaysBetween(base: number, cal: CalDef, fromOff: number, toOff: number): number {
    let n = 0;
    for (let off = fromOff; off < toOff; off += 1) if (isWork(base, cal, off)) n += 1;
    return n;
}

/** إزاحة بعدد أيام شغل (سالبة = لفوق) حسب تقويم البند */
export function shiftWorkdays(base: number, cal: CalDef, fromOff: number, days: number): number {
    if (!days) return fromOff;
    return days > 0 ? advance(base, cal, fromOff, days) : retreat(base, cal, fromOff, -days);
}

export interface CalItem extends Item {
    es: number; ef: number; ls: number; lf: number; tf: number; ff: number; critical: boolean;
    /** أول يوم شغل للبند حسب تقويمه */
    startISO: string;
    /** آخر يوم شغل في البند (للمعلم = نفس يوم البداية) */
    endISO: string;
    lateStartISO: string;
    lateEndISO: string;
    /** دقايق محرك الساعات (بس للمشاريع اللي بتتقاس بالساعات) — للمقارنة مع بريمافيرا بالساعات مش بأيام مقرّبة */
    durMin?: number; tfMin?: number; tfNetMin?: number; durHpd?: number;
    /** لحظة البداية/النهاية اللي المحرك ماسكها بالدقيقة (ISO) */
    esISO?: string; efISO?: string;
    lsNetISO?: string; lfNetISO?: string; cstr?: string; cstrType?: string;
}

export interface CalPlan {
    items: CalItem[];
    total: number;
    cycle: boolean;
    cycleIds: string[];
    criticalIds: string[];
    /** أول يوم شغل في المشروع (نقطة الصفر) */
    baseISO: string;
}

function durationOf(item: Item): number {
    if (typeof item.dur === 'number') return Math.max(0, item.dur);
    // نفس مصدر مدة compute(): البند المستورد مدته إنتاجية مشتقة (manual=0, prod=1/أيام)
    // من 43820a1، فقراءة manual لوحدها كانت بتصفّر كل المدد في محرك التقاويم.
    return boqDurationOf(item);
}

/** حساب الجدول بتقويم لكل بند. نفس منطق compute() بس في فضاء الأيام التقويمية. */
export function computeCal(project: Project, constraints?: Record<string, number>): CalPlan {
    const cals = calendarIndex(project);
    const def = cals.get('') as CalDef;
    const startMs = parseStart(project.start);
    const base = startMs + snapForward(startMs, def, 0) * DAY_MS;

    if (hasHoursCal(project)) return computeCalHours(project, cals, def, startMs, base, constraints);
    const items = project.items;
    const byId = new Map(items.map((item) => [item.id, item] as [string, Item]));
    const preds = new Map<string, { id: string; type: string; lag: number }[]>();
    items.forEach((item) => {
        preds.set(item.id, ((item.preds || []) as { id: string; type?: string; lag?: number }[])
            // مقترحات قاعدة التسلسل ('suggested') مش بتدخل التقويم قبل الاعتماد
            .filter((p) => p && p.id !== item.id && byId.has(p.id) && (p as { status?: string }).status !== 'suggested')
            .map((p) => ({ id: p.id, type: p.type || 'FS', lag: p.lag || 0 })));
    });

    const indegree = new Map<string, number>();
    items.forEach((item) => indegree.set(item.id, (preds.get(item.id) || []).length));
    const queue = items.filter((item) => (indegree.get(item.id) || 0) === 0).map((item) => item.id);
    const order: string[] = [];
    while (queue.length) {
        const id = queue.shift() as string;
        order.push(id);
        preds.forEach((list, key) => {
            const hits = list.filter((p) => p.id === id).length;
            if (hits > 0) {
                const value = (indegree.get(key) || 0) - hits;
                indegree.set(key, value);
                if (value === 0) queue.push(key);
            }
        });
    }
    const cycleIds = items.filter((item) => !order.includes(item.id)).map((item) => item.id);
    const cycle = cycleIds.length > 0;
    cycleIds.forEach((id) => { preds.set(id, []); order.push(id); });

    const dur = new Map(items.map((item) => [item.id, durationOf(item)] as [string, number]));
    // المدة التقويمية = ceil (بريمافيرا بتخزن التواريخ أيام كاملة)
    const span = new Map(items.map((item) => [item.id, Math.ceil(durationOf(item))] as [string, number]));
    const es = new Map<string, number>();
    const ef = new Map<string, number>();
    const zeroOff = snapForward(startMs, def, 0);

    order.forEach((id) => {
        const item = byId.get(id) as Item;
        const cal = calOf(item, cals);
        const d = span.get(id) as number;
        const pinOff = item.pin ? advance(base, def, zeroOff, item.pin) : 0;
        const cstrOff = item.cstr ? snapForward(base, cal, Math.round((Date.parse(item.cstr + 'T00:00:00Z') - startMs) / DAY_MS)) : 0;
        const conOff = Math.max(cstrOff, constraints?.[id] ? advance(base, def, zeroOff, constraints[id]) : 0);
        let start = Math.max(0, pinOff, conOff);
        // الـlag في بريمافيرا أيام شغل بتقويم البند، وبيقى سالب كتير (Lead) — لازم يتزحزح من نقطة السابق نفسها مش من بداية البند
        const shift = (from: number, days: number) => (days ? shiftWorkdays(base, cal, Math.max(0, from), days) : Math.max(0, from));
        (preds.get(id) || []).forEach((pred) => {
            const pEs = es.get(pred.id) || 0;
            const pEf = ef.get(pred.id) || 0;
            const lagDays = Math.round(pred.lag || 0);
            // D14: الطرح لازم يكون أيام شغل (retreat) مش أيام تقويم — الطرح بالتقويم كان بيوقع على يوم راحة ويتزحزح لقدام
            if (pred.type === 'SS') start = Math.max(start, shift(pEs, lagDays));
            else if (pred.type === 'FF') start = Math.max(start, retreat(base, cal, shift(pEf, lagDays), d));
            // SF: آخر يوم عمل للاحق = بداية السابق + الفارق، فبنزحزح يوم زيادة (كان ناقص يوم)
            else if (pred.type === 'SF') start = Math.max(start, retreat(base, cal, shift(pEs, lagDays + 1), d));
            else start = Math.max(start, shift(pEf, lagDays));
        });
        start = Math.min(Math.max(0, start), 20000);
        start = snapForward(base, cal, start);
        es.set(id, start);
        ef.set(id, advance(base, cal, start, d));
    });

    const total = items.reduce((max, item) => Math.max(max, ef.get(item.id) || 0), 0);

    const ls = new Map<string, number>();
    const lf = new Map<string, number>();
    order.slice().reverse().forEach((id) => {
        const item = byId.get(id) as Item;
        const cal = calOf(item, cals);
        const d = span.get(id) as number;
        let finish = total;
        preds.forEach((list, key) => {
            list.forEach((pred) => {
                if (pred.id !== id) return;
                const lagDays = Math.round(pred.lag || 0);
                const oLs = ls.has(key) ? (ls.get(key) as number) : total;
                const oLf = lf.has(key) ? (lf.get(key) as number) : total;
                const back = (from: number) => (lagDays ? shiftWorkdays(base, cal, Math.max(0, from), -lagDays) : from);
                if (pred.type === 'SS') finish = Math.min(finish, advance(base, cal, back(oLs), d));
                else if (pred.type === 'FF') finish = Math.min(finish, back(oLf));
                else if (pred.type === 'SF') finish = Math.min(finish, advance(base, cal, (lagDays + 1 ? shiftWorkdays(base, cal, Math.max(0, oLf), -(lagDays + 1)) : oLf), d));
                else finish = Math.min(finish, back(oLs));
            });
        });
        let lateS = retreat(base, cal, finish, d);
        // بداية إلزامية / «يبدأ في»: البداية المتأخرة لا تعدّي تاريخ القيد (زي بريمافيرا)، فالفلوت صفر
        if (item.cstrOn && item.cstr) {
            const cOff = snapForward(base, cal, Math.round((Date.parse(item.cstr + 'T00:00:00Z') - startMs) / DAY_MS));
            if (lateS > cOff) { lateS = cOff; finish = advance(base, cal, lateS, d); }
        }
        lf.set(id, finish);
        ls.set(id, lateS);
    });

    const out: CalItem[] = items.map((item) => {
        const d = dur.get(item.id) as number;
        const start = es.get(item.id) || 0;
        const finish = ef.get(item.id) || 0;
        const lateStart = ls.get(item.id) || 0;
        const lateFinish = lf.get(item.id) || 0;
        // الفلوت بأيام شغل بتقويم البند نفسه (زي بريمافيرا)، مش بأيام تقويم
        const icl = calOf(item, cals);
        const tfRaw = lateStart >= start ? workDaysBetween(base, icl, start, lateStart) : -workDaysBetween(base, icl, lateStart, start);
        const tf = tfRaw; // الفلوت السالب بيتحفظ زي بريمافيرا (كان بيقص لصفر ويخفي تجاوز القيود)
        return {
            ...item, dur: d, es: start, ef: finish, ls: lateStart, lf: lateFinish, tf, ff: 0,
            critical: tfRaw <= 0 && total > 0,
            // D18: معلم بريمافيرا: TT_Mile تاريخه بداية اليوم (بداية = نهاية)، TT_FinMile تاريخه آخر يوم شغل قبل البداية، والمهمة صفر المدة نهايتها آخر يوم شغل قبل بدايتها
            startISO: d === 0 && item.msKind === 'F' ? isoAt(base, retreat(base, calOf(item, cals), start, 1)) : isoAt(base, start),
            // D28: بند صفر المدة من غير نوع معلم: بريمافيرا نهايته اليوم اللي قبل البداية بيوم تقويمي (مش آخر يوم شغل)
            endISO: d === 0 ? (item.msKind === 'S' ? isoAt(base, start) : item.msKind === 'F' ? isoAt(base, retreat(base, calOf(item, cals), start, 1)) : isoAt(base, Math.max(0, start - 1))) : isoAt(base, Math.max(start, finish - 1)),
            lateStartISO: isoAt(base, lateStart),
            lateEndISO: isoAt(base, Math.max(lateStart, lateFinish - 1)),
        };
    });

    out.forEach((item) => {
        let free = total - item.ef;
        out.forEach((other) => {
            (other.preds || []).forEach((pred) => {
                if (pred.id !== item.id) return;
                const lag = pred.lag || 0;
                const candidate = pred.type === 'SS' ? other.es - lag - item.es
                    : pred.type === 'FF' ? other.ef - lag - item.ef
                        : pred.type === 'SF' ? other.ef - lag - 1 - item.es
                            : other.es - lag - item.ef;
                free = Math.min(free, candidate);
            });
        });
        const ffOff = Math.max(0, Math.round(free));
        item.ff = ffOff ? workDaysBetween(base, calOf(item, cals), item.ef, item.ef + ffOff) : 0;
    });

    const criticalIds = out.filter((item) => item.critical).sort((a, b) => a.es - b.es).map((item) => item.id);
    return { items: out, total, cycle, cycleIds, criticalIds, baseISO: isoAt(base, 0) };
}

/** يحط تواريخ تقويم كل بند على الجدول العادي (للتصدير والشاشة). مشروع من غير تقاويم بيرجع زي ما هو. */
export function applyCalDates(project: Project, schedule: Schedule): Schedule {
    const hasCal = !!(project.calendars && project.calendars.length);
    if (!hasCal && !project.items.some((it) => it.cstrOn && it.cstr)) return schedule;
    const plan = computeCal(project);
    const cals = calendarIndex(project);
    // محور العد: تقويم أكتر البنود بتستخدمه، مش تقويم المشروع الافتراضي —
    // وإلا العداد يمشي على تقويم والتواريخ على تقويم تاني.
    const tally = new Map<string, number>();
    (project.items || []).forEach((it) => { const k = it.cal ? String(it.cal) : ''; if (cals.has(k)) tally.set(k, (tally.get(k) || 0) + 1); });
    let axisId = '';
    let axisN = 0;
    tally.forEach((n, k) => { if (n > axisN) { axisN = n; axisId = k; } });
    const def = (cals.get(axisId) || cals.get('')) as CalDef;
    const baseMs = Date.parse(plan.baseISO + 'T00:00:00Z');
    // مؤشرات es/ef/ls/lf والإجمالي بأيام شغل تقويم المشروع، فكل الشاشات والتصدير بتتكلم بنفس الوحدة
    const cum: number[] = [0];
    for (let o = 0; o < plan.total + 2; o += 1) cum.push(cum[o] + (isWork(baseMs, def, o) ? 1 : 0));
    const wi = (off: number) => cum[Math.min(cum.length - 1, Math.max(0, Math.round(off)))];
    const byId = new Map(plan.items.map((it) => [it.id, it] as [string, CalItem]));
    const items = schedule.items.map((it) => {
        const c = byId.get(it.id);
        return c ? {
            ...it, startISO: c.startISO, endISO: c.endISO, lateStartISO: c.lateStartISO, lateEndISO: c.lateEndISO,
            ...(typeof c.durMin === 'number' ? { durMin: c.durMin, tfMin: c.tfMin, tfNetMin: c.tfNetMin, durHpd: c.durHpd, lsNetISO: c.lsNetISO, lfNetISO: c.lfNetISO, esISO: c.esISO, efISO: c.efISO } : {}),
            es: wi(c.es), ef: wi(c.ef), ls: wi(c.ls), lf: wi(c.lf), tf: c.tf, ff: c.ff, critical: c.critical,
        } : it;
    });
    const total = wi(plan.total);
    const criticalIds = items.filter((it) => it.critical).sort((a, b) => a.es - b.es).map((it) => it.id);
    return { ...schedule, items, total, criticalIds, calBaseISO: plan.baseISO, calTotal: plan.total };
}

/** يوم الشغل اللي قبل تاريخ معيّن حسب تقويم البند (لتصدير نهاية المعلم زي بريمافيرا) */
export function prevWorkdayISO(project: Project, item: Item, startISO: string): string {
    const cals = calendarIndex(project);
    const cal = calOf(item, cals);
    const base = parseStart(project.start);
    const off = Math.round((Date.parse(startISO + 'T00:00:00Z') - base) / DAY_MS);
    return isoAt(base, retreat(base, cal, off, 1));
}

/** محور الجانت لما المشروع مستورد من بريمافيرا: أيام تقويمية، وموضع كل بند من تاريخه الحقيقي */
export interface CalView { dates: string[]; total: number; planEnd: string; items: Map<string, { es: number; ef: number; ls: number; lf: number }> }

export function calView(project: Project, schedule: Schedule): CalView | null {
    if (!project.calendars || !project.calendars.length) return null;
    const dated = schedule.items.filter((it) => it.startISO && it.endISO);
    if (!dated.length) return null;
    const baseISO = dated.reduce((m, it) => ((it.startISO as string) < m ? (it.startISO as string) : m), dated[0].startISO as string);
    const baseMs = Date.parse(baseISO + 'T00:00:00Z');
    const day = (iso: string) => Math.round((Date.parse(iso + 'T00:00:00Z') - baseMs) / DAY_MS);
    const items = new Map<string, { es: number; ef: number; ls: number; lf: number }>();
    let total = 1;
    let maxEf = 1;
    schedule.items.forEach((it) => {
        if (!it.startISO || !it.endISO) return;
        const es = day(it.startISO);
        const ef = it.dur === 0 ? es + 1 : day(it.endISO) + 1;
        const ls = it.lateStartISO ? day(it.lateStartISO) : it.ls;
        const lf = it.lateEndISO ? day(it.lateEndISO) + 1 : it.lf;
        items.set(it.id, { es, ef, ls, lf });
        total = Math.max(total, ef, lf);
        maxEf = Math.max(maxEf, ef);
    });
    const dates: string[] = [];
    for (let i = 0; i <= total; i += 1) dates.push(new Date(baseMs + i * DAY_MS).toISOString().slice(0, 10));
    const planEnd = new Date(baseMs + (maxEf - 1) * DAY_MS).toISOString().slice(0, 10);
    return { dates, total, planEnd, items };
}

/** نسخة الجدول بمواضع الأيام التقويمية (للرسم بس) */
export function applyView(schedule: Schedule, view: CalView): Schedule {
    return { ...schedule, total: view.total, items: schedule.items.map((it) => { const v = view.items.get(it.id); return v ? { ...it, es: v.es, ef: v.ef, ls: v.ls, lf: v.lf } : it; }) };
}


/** محرك الساعات: نفس شكل نتيجة computeCal بس بحساب ساعات الشغل الفعلية (فترات اليوم والاستثناءات الجزئية) */
function computeCalHours(project: Project, cals: Map<string, CalDef>, def: CalDef, startMs: number, base: number, constraints?: Record<string, number>): CalPlan {
    const hcals = new Map<string, HCal>();
    const hOf = (id: string): HCal => {
        let h = hcals.get(id);
        if (!h) {
            const c = (project.calendars || []).find((x) => String(x.id) === id);
            const cd = cals.get(id) || def;
            h = { id, hoursPerDay: cd.hoursPerDay, hrs: c && c.hrs ? c.hrs : null, weekend: cd.weekend, holidays: cd.holidays };
            hcals.set(id, h);
        }
        return h;
    };
    const zeroOff = snapForward(startMs, def, 0);
    const calOfItem = (it: Item) => hOf(it.cal && cals.has(String(it.cal)) ? String(it.cal) : '');
    const pinTime = (it: Item) => (it.pin ? advance(base, def, zeroOff, it.pin) * 1440 : 0);
    // نفس استبعاد مقترحات القاعدة اللي في المسار اليومي: محرك الساعات كان بيحسبها فالجدول كان بيتغير قبل الاعتماد
    const noSug: Project = project.items.some((it) => (it.preds || []).some((q) => q.status === 'suggested'))
        ? { ...project, items: project.items.map((it) => ((it.preds || []).some((q) => q.status === 'suggested') ? { ...it, preds: (it.preds || []).filter((q) => q.status !== 'suggested') } : it)) }
        : project;
    let r = computeHours(noSug, base, calOfItem, pinTime, constraints);
    // CS_ALAP (أقرب موعد ممكن في بريمافيرا): البند بيتأجل لأقصى حد، يعني بيتحط على بدايته المتأخرة
    // من الرجوع العكسي — مش على أبكر تاريخ. الرجوع العكسي بيتحسب في نفس المحرك، فبنعيد الجولة مرة
    // واحدة بالبدايات المتأخرة كتثبيت للبنود اللي عليها القيد ده بس.
    const alapItems = project.items.filter((it) => String((it as { cstrType?: string }).cstrType || '').toUpperCase() === 'CS_ALAP');
    if (alapItems.length > 0) {
        const pins: Record<string, number> = { ...(constraints || {}) };
        alapItems.forEach((it) => { const h = r.items.get(it.id); if (h) pins[it.id] = Math.max(0, Math.round(h.ls / 1440)); });
        r = computeHours(noSug, base, calOfItem, pinTime, pins);
    }
    const dayOf = (t: number) => Math.floor(t / 1440);
    const lastDay = (t: number) => Math.floor((t - 1) / 1440);
    const out: CalItem[] = project.items.map((item) => {
        const h = r.items.get(item.id)!;
        const ck = r.clocks.get(h.cal.id)!;
        const hpd = h.cal.hoursPerDay || 8;
        const eOff = dayOf(h.es), fOff = h.zero ? eOff : lastDay(h.ef) + 1;
        // القاعدة: LS = ES + TF و LF = EF + TF (بأيام عمل)، محسوبة في فضاء أيام العرض نفسه
        const startDay = h.zero && item.msKind === 'F' ? Math.max(0, lastDay(ck.prev(h.es))) : eOff;
        const endDay = h.zero ? (item.msKind === 'S' ? eOff : item.msKind === 'F' ? Math.max(0, lastDay(ck.prev(h.es))) : Math.max(0, eOff - 1)) : Math.max(eOff, fOff - 1);
        // البداية المتأخرة من المحرك نفسه؛ والمهمة صفرية المدة (TT_Task) بتقع على اليوم اللي بعد آخر لحظة شغل
        const lsBase = dayOf(h.ls);
        const lsOff = h.zero && !item.msKind ? lsBase + 1 : lsBase;
        // LF = EF + TF: للنشاط العادي = LS + المدة؛ ولصفرية المدة نفس إزاحة LS عن ES مطبقة على يوم النهاية
        const lfShift = endDay + (lsOff - startDay);
        const lfDay = h.zero ? (lfShift < 0 ? lfShift : Math.max(0, lfShift)) : lastDay(ck.add(h.ls, h.durMin));
        const lfOff = lfDay + 1;
        let startISO = isoAt(base, eOff), endISO = isoAt(base, Math.max(eOff, fOff - 1));
        // المعلم بيبدأ وينتهي في نفس اللحظة فبيتعرضوا على نفس اليوم. النشاط الصفري من نوع مهمة
        // بريمافيرا بتخزنه ببداية أول لحظة شغل بعد الحد ونهاية على الحد نفسه، فبنعرض زيها.
        if (h.zero) {
            const prevDay = Math.max(0, lastDay(ck.prev(h.es)));
            if (item.msKind === 'F') { startISO = isoAt(base, prevDay); endISO = isoAt(base, prevDay); }
            else if (item.msKind === 'S') { endISO = startISO; }
            else { endISO = isoAt(base, Math.max(0, eOff - 1)); }
        }
        const tfRaw = h.tfMin / 60 / hpd;
        return {
            ...item, dur: durationOf(item),
            es: eOff, ef: fOff, ls: lsOff, lf: lfDay + 1, tf: Math.round(tfRaw), ff: Math.round(h.ffMin / 60 / hpd),
            critical: (typeof h.tfNetMin === 'number' ? h.tfNetMin : h.tfMin) <= 0 && r.total > 0,
            startISO, endISO, lateStartISO: isoAt(base, lsOff), lateEndISO: isoAt(base, lfDay),
            durMin: h.durMin, tfMin: h.tfMin, tfNetMin: h.tfNetMin, durHpd: hpd,
            esISO: new Date(r.baseMs + Math.round(h.es) * 60000).toISOString().slice(0, 16).replace('T', ' '),
            efISO: new Date(r.baseMs + Math.round(h.ef) * 60000).toISOString().slice(0, 16).replace('T', ' '),
            lsNetISO: isoAt(base, dayOf(h.lsNetMin)), lfNetISO: isoAt(base, h.zero ? dayOf(h.lsNetMin) : lastDay(ck.add(h.lsNetMin, h.durMin))),
            cstr: item.cstr, cstrType: item.cstrType,
        };
    });
    let total = 0;
    out.forEach((i) => { total = Math.max(total, i.ef); });
    const criticalIds = out.filter((i) => i.critical).sort((a, b) => a.es - b.es).map((i) => i.id);
    return { items: out, total, cycle: r.cycle, cycleIds: r.cycleIds, criticalIds, baseISO: isoAt(base, 0) };
}
