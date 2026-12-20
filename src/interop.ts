// MS Project (MSPDI XML) and Primavera P6 (XER) import and export.
import { effectiveHolidays } from './egHolidays';
import { costOf, todayISO } from './analysis';
import { TRADE_LABEL, arRel, arBand, isAdjustmentName, isActiveLink } from './boq';
import { applyCalDates, prevWorkdayISO } from './calplan';
import { compute, dateFor, fmtISO, setHolidays, workIndexFor, emptyProject, guessStage, guessTrade, type CalHours, type Calendar, type Item, type LinkType, type Project } from './boq';

const DAY_H = 8;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const iso = (d: Date) => d.toISOString().slice(0, 10);
const pad = (n: number) => String(n).padStart(2, '0');

export interface Imported { project: Project; name: string; notes: string[] }

function ordered(project: Project) {
    setHolidays(effectiveHolidays(project));
    const schedule = applyCalDates(project, compute(project));
    // المعلَمان المولّدان تلقائيًا (__start/__finish) مش بنود مستخدم ومبيتصدّروش:
    // تصديرهم كان بيرجعهم مهام حقيقية عند إعادة الاستيراد (علاقات وحرج زيادة،
    // وبداية __start بتقويم غلط كانت بتزحزح تواريخ لاحقيه ساعة فاليوم كله).
    // compute() بيولّدهم من جديد عند الاستيراد، والعلاقات ليهم بتتفلتر في effPreds.
    const items = schedule.items.filter((it) => it.id !== '__start' && it.id !== '__finish').slice().sort((a, b) => a.es - b.es || a.stage - b.stage);
    return { schedule, items };
}

/**
 * الشبكة الفعّالة: الروابط اللي دخلت حساب الجدول فعلًا. صفوف العلاوة (تعديل سعري) مش أنشطة، فـcompute بيتجاهل سوابقها
 * وبيصفّر سوابقها هي (boq.ts سطر 849-856). المحفوظ في المشروع (item.preds) مش هو الفعّال، والتصدير بيكتب الفعّال بس.
 */
function adjustIds(items: { id: string; name: string }[]): Set<string> {
    return new Set(items.filter((it) => isAdjustmentName(it.name)).map((it) => it.id));
}
function effPreds<T extends { id: string; preds?: Item['preds'] }>(item: T, ids: Set<string>, adj: Set<string>): Item['preds'] {
    if (adj.has(item.id)) return [];
    // المستنتج غير المثبت ما بيتصدّرش كرابط حقيقي — التثبيت الصريح بس هو اللي بيخليه يتصدر
    return (item.preds || []).filter((p) => p && p.id !== item.id && ids.has(p.id) && !adj.has(p.id) && isActiveLink(p) && !p.inferred);
}

// MSPDI (mspdi.xsd): 0=FF, 1=FS, 2=SF, 3=SS — مش ترتيبنا الداخلي، ده ترتيب المواصفة
const TYPE_TO_MSP: Record<LinkType, number> = { FF: 0, FS: 1, SF: 2, SS: 3 };
// خرائط أنواع القيود بين P6 وMS Project (MSP: 1=ALAP, 2=MSO, 3=MFO, 4=MSOA, 5=SNLT, 6=MEOA, 7=FNLT)
const MSP_CSTR_TYPE: Record<number, string> = { 1: 'CS_ALAP', 2: 'CS_MSO', 3: 'CS_MFO', 4: 'CS_MSOA', 5: 'CS_SNLT', 6: 'CS_MEOA', 7: 'CS_FNLT' };
const MSP_CSTR_CODE: Record<string, number> = { CS_ALAP: 1, CS_MSO: 2, CS_MFO: 3, CS_MSOA: 4, CS_MSOB: 4, CS_SNLT: 5, CS_MEOA: 6, CS_MEOB: 7, CS_FNLT: 7 };
const MSP_TO_TYPE: LinkType[] = ['FF', 'FS', 'SF', 'SS'];

// ---------------- MSPDI export ----------------
/** اسم المشروع زي ما هو: من غير امتداد ملف اتلزق فيه من استيراد أو تصدير قديم */
export function cleanProjectName(name: string): string {
    return String(name || '').replace(/\.(xml|xer|mpp|xlsx|xls|csv|pdf|json)$/i, '').trim();
}
/** ذروة الأطقم لكل مهنة من الجدول نفسه: أقصى مجموع أطقم شغال في نفس اليوم — مش أكبر بند لوحده */
function peakCrewByTrade(items: { trade: string; crew?: number; es: number; ef: number }[]): Map<string, number> {
    const per = new Map<string, Map<number, number>>();
    for (const it of items) {
        const t = String(it.trade || '');
        const a = Math.max(0, Math.round(it.es || 0));
        // ef نهاية غير شاملة: البند شغال من es لحد ef-1
        const z = Math.max(a + 1, Math.round(it.ef || 0));
        const crew = Math.max(1, Math.round(it.crew || 1));
        let row = per.get(t);
        if (!row) { row = new Map<number, number>(); per.set(t, row); }
        for (let d = a; d < z; d += 1) row.set(d, (row.get(d) || 0) + crew);
    }
    const out = new Map<string, number>();
    for (const [t, row] of per) {
        let peak = 0;
        for (const v of row.values()) if (v > peak) peak = v;
        out.set(t, peak);
    }
    return out;
}
export function exportMspdi(project: Project, name: string): string {
    const { schedule, items: items0 } = ordered(project);
    // الأقسام بتتصدّر كمهام ملخّصة (Summary) عشان ترجع أقسام بعد إعادة الاستيراد وتظهر شجرة في MS Project: البنود متجمعة تحت قسمها
    const secNames: string[] = [];
    items0.forEach((it) => { const s = (it.sec || '').trim(); if (s && !secNames.includes(s)) secNames.push(s); });
    const items = secNames.flatMap((s) => items0.filter((it) => (it.sec || '').trim() === s)).concat(items0.filter((it) => !(it.sec || '').trim()));
    const outline = new Map<string, { uid: number; on: string; lvl: number; firstOf?: string }>();
    {
        let u = 0; let top = 0; const seenSec = new Map<string, number>(); const kidN = new Map<string, number>();
        items.forEach((it) => {
            const s = (it.sec || '').trim();
            if (s) {
                let first: string | undefined;
                if (!seenSec.has(s)) { top += 1; u += 1; seenSec.set(s, top); first = s; }
                const n = (kidN.get(s) || 0) + 1; kidN.set(s, n); u += 1;
                outline.set(it.id, { uid: u, on: `${seenSec.get(s)}.${n}`, lvl: 2, firstOf: first });
                if (first) outline.set('sum:' + s, { uid: u - 1, on: String(seenSec.get(s)), lvl: 1 });
            } else { top += 1; u += 1; outline.set(it.id, { uid: u, on: String(top), lvl: 1 }); }
        });
    }
    const uid = new Map(items.map((item) => [item.id, (outline.get(item.id) as { uid: number }).uid] as [string, number]));
    const adjSet = adjustIds(items);
    const startOf = (item: typeof items[0]) => (item.startISO ? new Date(item.startISO + 'T00:00:00Z') : dateFor(project.start, item.es, project.weekend));
    // تصدير بريمافيرا: نهاية المعلم = اليوم اللي قبل بدايته (اتفاق D-55)، والباقي آخر يوم شغل في البند
    const finishOf = (item: typeof items[0]) => {
        const st = startOf(item);
        if (item.dur === 0 && !item.endISO) return new Date(prevWorkdayISO(project, item, fmtISO(st)) + 'T00:00:00Z');
        return item.endISO ? new Date(item.endISO + 'T00:00:00Z') : dateFor(project.start, Math.max(item.es, item.ef - 1), project.weekend);
    };
    const projStart = items.length ? startOf(items[0]) : new Date(project.start + 'T00:00:00Z');
    const projFinish = dateFor(project.start, Math.max(0, schedule.total - 1), project.weekend);
    const stamp = (d: Date, t: string) => `${iso(d)}T${t}`;
    // تقاويم MS Project: نفس تقاويم المشروع كلها، وكل بند بيشاور على تقويمه
    const projCals = project.calendars || [];
    const usedIds = new Set(projCals.map((c) => String(c.id)));
    // UID التقويم = رقمه الأصلي لما يكون رقم صحيح: البنود بتحفظ تقويمها برقمه الأصلي (1422/1423)،
    // فلو المصدّر رقّم التقاويم 1..n والبنود فضلت بتشاور على 1422، الاستيراد بيقع على التقويم الافتراضي والتواريخ بتتغيّر
    const seenUid = new Set<number>();
    const calDefs: { c: Calendar; uid: number }[] = projCals.map((c) => {
        const n = Number(c.id);
        const ok = Number.isFinite(n) && n > 0 && !seenUid.has(n);
        if (ok) seenUid.add(n);
        return { c, uid: ok ? n : 0 };
    });
    let nextUid = 1 + Math.max(0, ...Array.from(seenUid));
    const takeUid = () => { while (seenUid.has(nextUid)) nextUid += 1; seenUid.add(nextUid); return nextUid; };
    calDefs.forEach((d) => { if (!d.uid) d.uid = takeUid(); });
    const needDef = !projCals.length || items.some((it) => !it.cal || !usedIds.has(String(it.cal)));
    if (needDef) calDefs.push({ c: { id: '__def', name: 'Standard', weekend: project.weekend, holidays: effectiveHolidays(project), hoursPerDay: DAY_H }, uid: takeUid() });
    const calUidOf = (item: { cal?: string }) => { const hit = calDefs.find((x) => String(x.c.id) === String(item.cal)); return hit ? hit.uid : calDefs[calDefs.length - 1].uid; };
    const hpdM = (item: { cal?: string }) => { const hit = calDefs.find((x) => x.uid === calUidOf(item)); return (hit && hit.c.hoursPerDay) || DAY_H; };
    const hrsM = (item: typeof items[0]) => { const h = hpdM(item); const d = Math.ceil(Math.max(0, item.dur) - 1e-9); const ok = typeof item.hrs === 'number' && (item.hrs === 0 ? item.dur === 0 : Math.max(1, Math.ceil(item.hrs / h - 1e-9)) === d); return ok ? (item.hrs as number) : item.dur * h; };
    const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}:00`;
    const timesXml = (iv: [number, number][]) => (iv.length ? `<WorkingTimes>${iv.map(([a, b]) => `<WorkingTime><FromTime>${hhmm(a)}</FromTime><ToTime>${hhmm(b)}</ToTime></WorkingTime>`).join('')}</WorkingTimes>` : '');
    const weekDaysOf = (c: Calendar) => [1, 2, 3, 4, 5, 6, 7].map((type) => {
        const iv = c.hrs && c.hrs.dow ? c.hrs.dow[String(type)] : undefined;
        const working = iv ? iv.length > 0 : c.weekend.indexOf(type - 1) === -1;
        const times = iv && iv.length ? iv : (working ? ([[480, 720], [780, 1020]] as [number, number][]) : []);
        return `<WeekDay><DayType>${type}</DayType><DayWorking>${working ? 1 : 0}</DayWorking>${timesXml(times)}</WeekDay>`;
    }).join('');
    const excOf = (c: Calendar) => {
        const partial = (c.hrs && c.hrs.exc) || {};
        const days = Array.from(new Set((c.holidays || []).concat(Object.keys(partial)))).sort();
        return days.map((day) => {
            const iv = partial[day];
            const head = `<Exception><EnteredByOccurrences>0</EnteredByOccurrences><TimePeriod><FromDate>${day}T00:00:00</FromDate><ToDate>${day}T23:59:00</ToDate></TimePeriod><Occurrences>1</Occurrences>`;
            if (iv && iv.length) return `${head}<Name>Work</Name><Type>1</Type><DayWorking>1</DayWorking>${timesXml(iv)}</Exception>`;
            return `${head}<Name>Holiday</Name><Type>1</Type><DayWorking>0</DayWorking></Exception>`;
        }).join('');
    };
    const calendarsXml = calDefs.map(({ c, uid }) => { const ex = excOf(c); return `<Calendar><UID>${uid}</UID><Name>${esc(c.name || 'Standard')}</Name><IsBaseCalendar>1</IsBaseCalendar><BaseCalendarUID>-1</BaseCalendarUID><WeekDays>${weekDaysOf(c)}</WeekDays>${ex ? `<Exceptions>${ex}</Exceptions>` : ''}</Calendar>`; }).join('');
    const defUid = calDefs.length ? calUidOf(items[0] || {}) : 1;
    const defHpd = calDefs.length ? (calDefs.find((x) => x.uid === defUid) as { c: Calendar }).c.hoursPerDay || DAY_H : DAY_H;
    const pct = (item: typeof items[0]) => Math.max(0, Math.min(100, Math.round(Number(item.progress) || 0)));
    const xmlMoney = (item: typeof items[0], st: Date) => {
        // ترتيب MSPDI: FixedCost ثم PercentComplete ثم Cost ثم ActualStart
        const c = Math.round(costOf(item));
        const p = pct(item);
        return `<FixedCost>${c}</FixedCost>${p > 0 ? `<PercentComplete>${p}</PercentComplete>` : ''}<Cost>${c}</Cost>${p > 0 ? `<ActualStart>${stamp(st, '08:00:00')}</ActualStart>` : ''}`;
    };
    const xmlBaseline = (item: typeof items[0], st: Date, fin: Date) => {
        const c = Math.round(costOf(item));
        // خط أساس مجمّد في المشروع يتصدّر زي ما هو؛ من غيره الـBaseline هو الخطة الحالية (اتفاق MS Project)
        const frozen = project.baselinePlan && project.baselinePlan.items ? project.baselinePlan.items[item.id] : undefined;
        const bSt = frozen ? dateFor(project.start, frozen.es, project.weekend) : st;
        const bFin = frozen ? dateFor(project.start, Math.max(frozen.es, frozen.ef - 1), project.weekend) : fin;
        const bDur = frozen ? frozen.dur : item.dur;
        return `<Baseline><Number>0</Number><Start>${stamp(bSt, '08:00:00')}</Start><Finish>${stamp(bFin, '17:00:00')}</Finish><Duration>PT${bDur * DAY_H}H0M0S</Duration><DurationFormat>7</DurationFormat><Cost>${c}</Cost></Baseline>`;
    };
    // فصل المؤكد/التقديري جوّه ملف XML نفسه (زي مذكرة XER): رقم واحد في MS Project
    // مايبانش نهائي وهو تقديري. التكلفة بـcostOf (شاملة التكلفة الإضافية) عشان المجموع يطابق الإجمالي.
    const xmlSplit = (() => { let conf = 0, est = 0, none = 0; project.items.forEach((it) => { const v = costOf(it); if (!(v > 0)) none += 1; else if (it.rateSrc === 'file' || it.rateSrc === 'manual') conf += v; else est += v; }); return { conf, est, none }; })();
    const xmlNum = (v: number) => Math.round(v).toLocaleString('en-US');
    const itemNote = (item: typeof items[0]) => {
        const stored = project.items.find((x) => x.id === item.id);
        if (!stored) return '';
        if (!(costOf(stored) > 0)) return '<Notes>بند بلا سعر — مش داخل في إجمالي التكلفة.</Notes>';
        if (stored.rateSrc !== 'file' && stored.rateSrc !== 'manual') return '<Notes>سعر تقديري (مش مؤكد من الملف أو تعديل يدوي) — راجعه قبل الاعتماد.</Notes>';
        return '';
    };
    const trades = Array.from(new Set(items.map((item) => item.trade)));
    // MaxUnits = ذروة الأطقم اللي الخطة نفسها بتشغلها من المهنة دي في يوم واحد.
    // قبل كده كان أكبر طقم بند واحد، فالمشروع كان بيتقرأ في MS Project كأنه محمّل زيادة وهو مش كذلك
    const peakCrew = peakCrewByTrade(items);
    const resources = trades.map((t, i) => `<Resource><UID>${i + 1}</UID><ID>${i + 1}</ID><Name>${esc('عمالة ' + (TRADE_LABEL[t] || t))}</Name><Type>1</Type><IsNull>0</IsNull><MaxUnits>${Math.max(1, peakCrew.get(t) || 1)}</MaxUnits></Resource>`).join('');
    const assignments = items.map((item, i) => `<Assignment><UID>${i + 1}</UID><TaskUID>${uid.get(item.id)}</TaskUID><ResourceUID>${trades.indexOf(item.trade) + 1}</ResourceUID><Cost>${Math.round(costOf(item))}</Cost><Units>${item.crew || 1}</Units></Assignment>`).join('');
    const tasks = items.map((item, i) => {
        const lagHrsOf = (p: { lag?: number; lagH?: number }) => { const base = (p.lag || 0) * hpdM(item); return typeof p.lagH === 'number' && Math.abs(p.lagH - base) < 0.01 ? p.lagH : base; };
        const preds = effPreds(item, new Set(uid.keys()), adjSet).map((p) => `<PredecessorLink><PredecessorUID>${uid.get(p.id)}</PredecessorUID><Type>${TYPE_TO_MSP[p.type] ?? 1}</Type><CrossProject>0</CrossProject><LinkLag>${Math.round(lagHrsOf(p) * 600)}</LinkLag><LagFormat>7</LagFormat></PredecessorLink>`).join('');
        const o = outline.get(item.id) as { uid: number; on: string; lvl: number; firstOf?: string };
        let sumXml = '';
        if (o.firstOf) { const g = items.filter((x) => (x.sec || '').trim() === o.firstOf); const so = outline.get('sum:' + o.firstOf) as { uid: number; on: string }; const sMin = Math.min(...g.map((x) => startOf(x).getTime())); const sMax = Math.max(...g.map((x) => finishOf(x).getTime())); const esMin = Math.min(...g.map((x) => x.es)); const efMax = Math.max(...g.map((x) => x.ef)); sumXml = `<Task><UID>${so.uid}</UID><ID>${so.uid}</ID><Name>${esc(o.firstOf)}</Name><Type>1</Type><IsNull>0</IsNull><WBS>${so.on}</WBS><OutlineNumber>${so.on}</OutlineNumber><OutlineLevel>1</OutlineLevel><Priority>500</Priority><Start>${stamp(new Date(sMin), '08:00:00')}</Start><Finish>${stamp(new Date(sMax), '17:00:00')}</Finish><Duration>PT${Math.max(0, efMax - esMin) * DAY_H}H0M0S</Duration><DurationFormat>7</DurationFormat><Milestone>0</Milestone><Summary>1</Summary></Task>`; }
        return sumXml + `<Task><UID>${o.uid}</UID><ID>${o.uid}</ID><Name>${esc(item.name)}</Name><Type>1</Type><IsNull>0</IsNull><WBS>${esc(item.code || String(i + 1))}</WBS><OutlineNumber>${o.on}</OutlineNumber><OutlineLevel>${o.lvl}</OutlineLevel><Priority>500</Priority><Start>${stamp(startOf(item), '08:00:00')}</Start><Finish>${stamp(finishOf(item), '17:00:00')}</Finish><Duration>PT${hrsM(item)}H0M0S</Duration><DurationFormat>7</DurationFormat><Milestone>${item.dur === 0 ? 1 : 0}</Milestone><Summary>0</Summary><Critical>${item.critical ? 1 : 0}</Critical>${xmlMoney(item, startOf(item))}<ConstraintType>${item.cstr ? (MSP_CSTR_CODE[(item.cstrType || '').toUpperCase()] || (item.cstrOn ? 2 : 4)) : 0}</ConstraintType><CalendarUID>${calUidOf(item)}</CalendarUID>${item.cstr ? `<ConstraintDate>${item.cstr}T08:00:00</ConstraintDate>` : ''}${preds}${item.msKind ? `<ExtendedAttribute><FieldID>188743731</FieldID><Value>g=ms:${item.msKind}</Value></ExtendedAttribute>` : ''}<ExtendedAttribute><FieldID>188743731</FieldID><Value>g=boq:${boqPack(project.items.find((x) => x.id === item.id) || item, project.items.findIndex((x) => x.id === item.id))}</Value></ExtendedAttribute>${xmlBaseline(item, startOf(item), finishOf(item))}${itemNote(item)}</Task>`;
    }).join('');
    const summary = `<Task><UID>0</UID><ID>0</ID><Name>${esc(name)}</Name><Type>1</Type><IsNull>0</IsNull><OutlineNumber>0</OutlineNumber><OutlineLevel>0</OutlineLevel><Start>${stamp(projStart, '08:00:00')}</Start><Finish>${stamp(projFinish, '17:00:00')}</Finish><Duration>PT${schedule.total * DAY_H}H0M0S</Duration><DurationFormat>7</DurationFormat><Summary>1</Summary><ExtendedAttribute><FieldID>188743731</FieldID><Value>g=lagCal:${project.lagCal || 'succ'}</Value></ExtendedAttribute><Notes>${esc(`التكلفة المؤكدة: ${xmlNum(xmlSplit.conf)} EGP — التكلفة التقديرية: ${xmlNum(xmlSplit.est)} EGP${xmlSplit.none ? ` — ${arBand(xmlSplit.none)} بلا سعر (مش داخل الإجمالي)` : ''}${xmlSplit.est > 0 ? ' — الأسعار التقديرية مش مؤكدة ولازم تتراجع قبل الاعتماد.' : ''}`)}</Notes></Task>`;
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Project xmlns="http://schemas.microsoft.com/project"><SaveVersion>14</SaveVersion><Name>${esc(cleanProjectName(name))}</Name><Title>${esc(cleanProjectName(name))}</Title><CreationDate>${new Date().toISOString().slice(0, 19)}</CreationDate><ScheduleFromStart>1</ScheduleFromStart><StartDate>${stamp(projStart, '08:00:00')}</StartDate><FinishDate>${stamp(projFinish, '17:00:00')}</FinishDate><CurrencyDigits>0</CurrencyDigits><CurrencySymbol>ج.م</CurrencySymbol><CurrencyCode>EGP</CurrencyCode><CurrencySymbolPosition>1</CurrencySymbolPosition><CalendarUID>${defUid}</CalendarUID><DefaultStartTime>08:00:00</DefaultStartTime><DefaultFinishTime>17:00:00</DefaultFinishTime><MinutesPerDay>${Math.round(defHpd * 60)}</MinutesPerDay><MinutesPerWeek>${Math.round(defHpd * 5 * 60)}</MinutesPerWeek><DaysPerMonth>20</DaysPerMonth><DurationFormat>7</DurationFormat><ExtendedAttributes><ExtendedAttribute><FieldID>188743731</FieldID><FieldName>Text1</FieldName><Alias>gadwal</Alias></ExtendedAttribute></ExtendedAttributes><Calendars>${calendarsXml}</Calendars><Tasks>${summary}${tasks}</Tasks><Resources>${resources}</Resources><Assignments>${assignments}</Assignments></Project>`;
}

// ---------------- helpers for import ----------------
// ناقل بيانات المقايسة: الملف اللي بيطلّعه جدول بيشيل كمية/وحدة/سعر/إنتاجية/طاقم/ساعات/قسم/كود جوّاه،
// فلما يتفتح تاني في جدول الحقول دي بترجع زي ما كانت. ملفات بريمافيرا وMS Project العادية مالهاش الناقل ومعاملتها زي ما هي.
const BOQ_KEYS = ['code', 'trade', 'unit', 'qty', 'rate', 'rateSrc', 'fileRate', 'crew', 'prod', 'prodSrc', 'stage', 'manual', 'manualSet', 'pin', 'sec', 'sub', 'hrs', 'extraCost', 'cal'] as const;
function boqPack(item: object, ord?: number): string {
    const src = item as Record<string, unknown>; const o: Record<string, unknown> = {};
    BOQ_KEYS.forEach((k) => { if (src[k] !== undefined && src[k] !== null) o[k] = src[k]; });
    o.manualSet = !!src.manualSet;
    if (typeof ord === 'number') o.ord = ord;
    return btoa(unescape(encodeURIComponent(JSON.stringify(o))));
}
function boqUnpack(b64: string): Record<string, unknown> | undefined {
    try {
        const o = JSON.parse(decodeURIComponent(escape(atob(b64.trim()))));
        if (!o || typeof o !== 'object') return undefined;
        const out: Record<string, unknown> = {};
        BOQ_KEYS.forEach((k) => { if (k in o) out[k] = (o as Record<string, unknown>)[k]; });
        if (typeof (o as Record<string, unknown>).ord === 'number') out.ord = (o as Record<string, unknown>).ord;
        return Object.keys(out).length ? out : undefined;
    } catch (e) { void e; return undefined; }
}
// مدة الملف بترجع **إنتاجية** مش تثبيت يدوي: البند يفضل محسوب، فأي تعديل كمية يعيد حساب المدة
// والجدول من غير ما المستخدم يدوس «قدّر تلقائيًا». prod = الكمية ÷ الأيام ⇒ نفس المدة بالحرف
// (durationOf = ceil(qty ÷ (prod × crew))). قبل كده كان كل بند مستورد بيتعلّم manualSet
// كأن المستخدم حدد مدته بنفسه، فتعديل الكمية ما كانش بيحرك الجدول خالص.
// الأيام الصفر (معلم) والكسور (2.5 يوم) مالهاش إنتاجية بتطلّع نفس الرقم بالظبط، فبتفضل مثبّتة.
function derivedDays(days: number): { manual: number; manualSet: boolean; prod: number; prodSrc?: 'file' } {
    const d = Number(days);
    if (!Number.isFinite(d) || d < 1 || !Number.isInteger(d)) return { manual: Math.max(0, Number.isFinite(d) ? d : 0), manualSet: true, prod: 1 };
    return { manual: 0, manualSet: false, prod: 1 / d, prodSrc: 'file' as const };
}

function finishImport(name: string, start: string, weekend: number[], holidays: string[], rows: { key: string; name: string; days: number; startISO: string; endISO?: string; preds: { key: string; type: LinkType; lag: number; lagH?: number }[]; milestone: boolean; ord?: number; boq?: Record<string, unknown>; code?: string; cal?: string; hrs?: number; cstr?: string; cstrOn?: boolean; cstrType?: string; msKind?: 'S' | 'F'; cost?: number; sec?: string; progress?: number; actStart?: string; actEnd?: string }[], notes: string[], calendars?: Calendar[], lagCal?: 'pred' | '24h'): Imported {
    const project: Project = { ...emptyProject(), start, weekend, holidays, holidayPack: { on: false, off: [], opt: [] }, ...(calendars && calendars.length ? { calendars } : {}), ...(lagCal ? { lagCal } : {}) };
    setHolidays(holidays);
    const ids = new Map<string, string>();
    rows.forEach((row, i) => {
        // المعلمان المحسوبان اللي صدّرناهم (ord=-1 في الناقل) بيرجعوا بهويتهم،
        // وإلا كل دورة تصدير/استيراد بتزوّد زوج معالم جديد والعدد بيكبر بلا نهاية.
        const boqCode = row.boq ? String((row.boq as { code?: unknown }).code || '') : '';
        const synthId = row.boq && row.milestone && !boqCode && row.name === 'بداية المشروع' ? '__start' : row.boq && row.milestone && !boqCode && row.name === 'تسليم المشروع' ? '__finish' : '';
        ids.set(row.key, synthId && ![...ids.values()].includes(synthId) ? synthId : `m${i.toString(36)}${Math.random().toString(36).slice(2, 5)}`);
    });
    let restored = 0;
    let boqBroken = 0;
    const items: Item[] = rows.map((row) => {
        const trade = guessTrade(row.name) || 'civil';
        // تاريخ البداية في الملف بيانات، مش قيد: الاستيراد مبقاش بيثبّت أي بند.
        // اللي عايز يثبّت على تواريخ الملف عنده «رجّع أرقام الملف» وهو بيقولها صريحة.
        const pin = 0;
        const base: Item = {
            id: ids.get(row.key) as string, code: row.code || '', trade, name: row.name, unit: 'مهمة', sec: row.sec || '', ...(row.startISO ? { fileStart: row.startISO } : {}), ...(row.endISO ? { fileEnd: row.endISO } : {}),
            // U-1: التكلفة اللي في الملف بترجع كسعر إجمالي للبند (كمية 1 × سعر = تكلفة البند)
            qty: 1, rate: Number(row.cost) > 0 ? Math.round(Number(row.cost)) : 0, crew: 1, prod: 1,
            stage: guessStage(row.name, trade), ...derivedDays(row.days), pin,
            preds: row.preds.filter((p) => ids.has(p.key) && p.key !== row.key).map((p) => ({ id: ids.get(p.key) as string, type: p.type, lag: p.lag, ...(p.lagH !== undefined ? { lagH: p.lagH } : {}) })), cal: row.cal, ...(row.hrs !== undefined ? { hrs: row.hrs } : {}), cstr: row.cstr, ...(row.cstrOn && row.cstr ? { cstrOn: true } : {}), ...(row.cstrType ? { cstrType: row.cstrType } : {}), ...(row.msKind ? { msKind: row.msKind } : {}),
            // الإنجاز المسجّل في الملف بيرجع زي ما هو — استيراد بيمسح الإنجاز معناه ضياع شغل المستخدم
            ...(row.progress !== undefined ? { progress: row.progress } : {}),
            ...(row.actStart ? { actStart: row.actStart } : {}),
            ...(row.actEnd ? { actEnd: row.actEnd } : {}),
            // المعلم في الملف يفضل معلم بعد الاستيراد — من غير العلامة دي المحرك بيولّد معالم جديدة فوقه
            ...(row.milestone ? { milestone: true } : {}),
        };
        if (row.boq) { restored += 1; const merged = { ...base, ...(row.boq as Partial<Item>) } as unknown as Record<string, unknown>; BOQ_KEYS.forEach((k) => { if (!(k in (row.boq as object))) delete merged[k]; }); return merged as unknown as Item; }
        return base;
    });
    // أمانة الاستيراد: أي علاقة اتشالت أو اتغيّرت لازم تتقال بالعدد
    let selfRel = 0; let missingRel = 0;
    rows.forEach((row) => row.preds.forEach((p) => { if (p.key === row.key) selfRel += 1; else if (!ids.has(p.key)) missingRel += 1; }));
    if (selfRel) notes.push(`${arRel(selfRel)} بند بيشاور على نفسه اتشالت من الاستيراد.`);
    if (missingRel) notes.push(`${arRel(missingRel)} بتشاور على بند مش موجود في الملف اتشالت من الاستيراد.`);
    {
        // حلقة دائرية: الاستيراد بيحصل زي ما هو، بس بنقول البنود المشتركة
        const indeg = new Map<string, number>(); const succ = new Map<string, string[]>();
        items.forEach((it) => { indeg.set(it.id, it.preds.length); it.preds.forEach((p) => succ.set(p.id, (succ.get(p.id) || []).concat([it.id]))); });
        const queue = items.filter((it) => !indeg.get(it.id)).map((it) => it.id);
        let seen = 0;
        while (queue.length) { const id = queue.shift() as string; seen += 1; (succ.get(id) || []).forEach((n) => { indeg.set(n, (indeg.get(n) || 0) - 1); if (indeg.get(n) === 0) queue.push(n); }); }
        if (seen < items.length) {
            let rest = items.filter((it) => (indeg.get(it.id) || 0) > 0 && it.preds.length);
            for (let guard = 0; guard < items.length; guard += 1) {
                const ids2 = new Set(rest.map((it) => it.id));
                const hasSucc = new Set<string>(); rest.forEach((it) => it.preds.forEach((p) => { if (ids2.has(p.id)) hasSucc.add(p.id); }));
                const next = rest.filter((it) => hasSucc.has(it.id));
                if (next.length === rest.length) break;
                rest = next;
            }
            const stuck = rest;
            notes.unshift(`تنبيه: العلاقات في الملف فيها حلقة دائرية (بنود بتستنى بعضها). الجدول مش هيتحسب لحد ما تتصلح. أمثلة: ${stuck.slice(0, 4).map((it) => `«${(it.code ? it.code + ' ' : '') + it.name}»`.slice(0, 50)).join('، ')}${stuck.length > 4 ? ` و${stuck.length - 4} تانيين` : ''}.`);
        }
    }
    const miles = rows.filter((row) => row.milestone).length;
    if (miles) notes.push(`فيه ${miles} معلم (مدة صفر) اتقرا مدته صفر زي ما هو في الملف.`);
    if (restored) notes.unshift(`الملف اتطلّع من جدول: رجّعت كمية ووحدة وسعر وإنتاجية وطاقم وساعات وقسم وكود ${arBand(restored)} من ${arBand(items.length)} زي ما كانوا.`);
    // ترتيب البنود زي ما كان في المشروع الأصلي: الناقل بيشيل رقم كل بند، والاستيراد بيرتّب عليه
    if (restored === items.length && items.length > 1 && rows.every((r) => r.boq && typeof (r.boq as { ord?: unknown }).ord === 'number')) {
        const order = rows.map((r, i) => [(r.boq as { ord: number }).ord, i] as [number, number]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
        const sorted = order.map((i) => items[i]);
        items.length = 0;
        sorted.forEach((it) => items.push(it));
    }
    const allRestored = restored === items.length && items.length > 0;
    // مشروع جدول ما كانش فيه تقاويم مخصصة: التقويم الافتراضي اللي كان في الملف بس بيتشال، والإجازات والراحة بترجع من الملف زي ما هي
    const dropCals = allRestored && !items.some((it) => it.cal);
    const outProject: Project = { ...project, items, ...(allRestored ? {} : { importedAsIs: true }) };
    if (dropCals) delete (outProject as { calendars?: unknown }).calendars;
    return { project: outProject, name, notes };
}

function hoursToDays(hours: number, dayH: number): number {
    // المدة بتفضل أيام صحيحة عند حدود اليوم: أي ساعة في اليوم = يوم كامل، والصفر يفضل صفر (معلم)
    if (!(hours > 0)) return 0;
    return Math.max(1, Math.ceil(hours / Math.max(1, dayH) - 1e-9));
}

// ---------------- MSPDI import ----------------
export function importMspdi(xmlText: string): Imported {
    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('XML غير صالح');
    const root = doc.documentElement;
    if (!root || root.localName !== 'Project') throw new Error('الملف مش MS Project XML');
    const kids = (el: Element, tag: string) => (Array.from(el.childNodes) as Element[]).filter((c) => c.nodeType === 1 && c.localName === tag);
    const text = (el: Element | undefined | null, tag: string) => { const k = el ? kids(el, tag)[0] : undefined; return k ? (k.textContent || '').trim() : ''; };
    const notes: string[] = [];
    const minutesPerDay = Number(text(root, 'MinutesPerDay')) || 480;
    const dayH = minutesPerDay / 60;
    const name = text(root, 'Title') || text(root, 'Name').replace(/\.xml$/i, '') || 'مشروع MS Project';
    // calendar: weekend + holidays
    let weekend = [5, 6];
    const holidays: string[] = [];
    const calUid = text(root, 'CalendarUID');
    const cals = kids(root, 'Calendars')[0] ? kids(kids(root, 'Calendars')[0], 'Calendar') : [];
    const cal = cals.find((c) => text(c, 'UID') === calUid) || cals[0];
    if (cal) {
        const wd = kids(cal, 'WeekDays')[0];
        if (wd) {
            const off: number[] = [];
            kids(wd, 'WeekDay').forEach((d) => { const t = Number(text(d, 'DayType')); if (t >= 1 && t <= 7 && text(d, 'DayWorking') === '0') off.push(t - 1); });
            // D19: لو الملف عرّف الأيام السبعة كلها فالراحة هي اللي مكتوب عليها صفر حتى لو مفيش (أسبوع 7 أيام)، مش الجمعة والسبت
            const defined = new Set(kids(wd, 'WeekDay').map((d) => Number(text(d, 'DayType')))).size;
            if (off.length || defined >= 7) weekend = off;
        }
        const ex = kids(cal, 'Exceptions')[0];
        if (ex) kids(ex, 'Exception').forEach((e) => {
            if (text(e, 'DayWorking') !== '0') return;
            const tp = kids(e, 'TimePeriod')[0];
            const from = text(tp, 'FromDate').slice(0, 10); const to = text(tp, 'ToDate').slice(0, 10);
            if (!from) return;
            const cur = new Date(from + 'T00:00:00Z'); const end = new Date((to || from) + 'T00:00:00Z');
            for (let n = 0; n < 400 && cur <= end; n += 1) { holidays.push(iso(cur)); cur.setUTCDate(cur.getUTCDate() + 1); }
        });
    } else notes.push('مفيش تقويم في الملف، اتحسب الجمعة والسبت راحة.');
    const taskEls = kids(kids(root, 'Tasks')[0] || root, 'Task');
    const extOf = (el: Element) => (Array.from(el.getElementsByTagName('ExtendedAttribute')) as Element[]).map((x) => (x.getElementsByTagName('Value')[0]?.textContent || '').trim()).join(' ');
    const toMin = (v: string) => { const [h, m] = v.split(':').map(Number); return (h || 0) * 60 + (m || 0); };
    const wtOf = (el: Element | undefined) => { const w = el ? kids(el, 'WorkingTimes')[0] : undefined; if (!w) return [] as [number, number][]; return kids(w, 'WorkingTime').map((x) => [toMin(text(x, 'FromTime')), toMin(text(x, 'ToTime'))] as [number, number]).filter(([a, b]) => b > a); };
    const parseCalEl = (c: Element): Calendar => {
        const uid = text(c, 'UID');
        const dow: Record<string, [number, number][]> = { '1': [], '2': [], '3': [], '4': [], '5': [], '6': [], '7': [] };
        const off: number[] = [];
        const wd = kids(c, 'WeekDays')[0];
        if (wd) kids(wd, 'WeekDay').forEach((d) => {
            const type = Number(text(d, 'DayType'));
            if (!(type >= 1 && type <= 7)) return;
            if (text(d, 'DayWorking') === '0') { off.push(type - 1); dow[String(type)] = []; return; }
            const times = wtOf(d);
            dow[String(type)] = times.length ? times : [[480, 720], [780, 1020]];
        });
        const holidays: string[] = [];
        const exc: Record<string, [number, number][]> = {};
        let partial = 0;
        const ex = kids(c, 'Exceptions')[0];
        if (ex) kids(ex, 'Exception').forEach((e) => {
            const tp = kids(e, 'TimePeriod')[0];
            const from = text(tp, 'FromDate').slice(0, 10);
            const to = text(tp, 'ToDate').slice(0, 10) || from;
            if (!from) return;
            const working = text(e, 'DayWorking') !== '0';
            const times = wtOf(e);
            const cur = new Date(from + 'T00:00:00Z'); const end = new Date(to + 'T00:00:00Z');
            for (let n = 0; n < 400 && cur <= end; n += 1) {
                const day = iso(cur); cur.setUTCDate(cur.getUTCDate() + 1);
                if (working) { if (times.length) { exc[day] = times; partial += 1; } } else { holidays.push(day); exc[day] = []; }
            }
        });
        const hpd = Math.max(0, ...Object.keys(dow).map((k) => dow[k].reduce((t, [a, b]) => t + (b - a), 0) / 60)) || DAY_H;
        const standard = [1, 2, 3, 4, 5, 6, 7].every((t) => { const iv = dow[String(t)]; const isOff = off.includes(t - 1); return isOff ? iv.length === 0 : JSON.stringify(iv) === JSON.stringify([[480, 720], [780, 1020]]); });
        const keep = !standard || partial > 0;
        return { id: uid, name: text(c, 'Name') || 'Standard', weekend: off, holidays, hoursPerDay: hpd, ...(keep ? { hrs: { dow, exc } } : {}) };
    };
    const calList: Calendar[] = cals.map((c) => parseCalEl(c));
    const rows: Parameters<typeof finishImport>[4] = [];
    let minStart = '';
    // D19: علاقة بمهمة ملخّصة (Summary) = علاقة بكل مهامها الفرعية. بنحسب الأبناء من مستوى الهيكل (OutlineLevel)
    const leafKidsOf = new Map<string, string[]>();
    {
        const lvl = (t: Element) => Number(text(t, 'OutlineLevel')) || 0;
        taskEls.forEach((t, i) => {
            if (text(t, 'Summary') !== '1') return;
            const mine = lvl(t); const list: string[] = [];
            for (let j = i + 1; j < taskEls.length && lvl(taskEls[j]) > mine; j += 1) {
                const k = taskEls[j];
                if (text(k, 'Summary') !== '1' && text(k, 'IsNull') !== '1') list.push(text(k, 'UID'));
            }
            leafKidsOf.set(text(t, 'UID'), list);
        });
    }
    const daysPerWeek = 5; const daysPerMonth = Number(text(root, 'DaysPerMonth')) || 20;
    const unsupportedLag = new Set<number>();
    let summaryLinks = 0;
    const parentPreds = new Map<string, { key: string; type: LinkType; lag: number }[]>();
    const lagOf = (p: Element) => {
        const fmt = Number(text(p, 'LagFormat')) || 7;
        const raw = Number(text(p, 'LinkLag')) || 0; // عُشر دقيقة
        const mins = raw / 10;
        if (raw === 0) return 0;
        if (fmt === 3 || fmt === 4) return mins / 60 / dayH;
        if (fmt === 5 || fmt === 6) return mins / 60 / dayH;
        if (fmt === 7 || fmt === 8) return mins / minutesPerDay;
        if (fmt === 9 || fmt === 10) return (mins / minutesPerDay);
        if (fmt === 11 || fmt === 12) return (mins / minutesPerDay);
        unsupportedLag.add(fmt);
        return 0;
    };
    void daysPerWeek; void daysPerMonth;
    // «القسم» من شجرة الـWBS في ملف MS Project: اسم الملخّص الأب (نفس الميزة اللي ترتيب المقترحات بيستخدمها)
    const outlineName = new Map<string, string>();
    taskEls.forEach((t) => { const on = text(t, 'OutlineNumber'); if (on) outlineName.set(on, text(t, 'Name') || ''); });
    const msCanon = unifySections([...outlineName.values()]);
    taskEls.forEach((t) => {
        if (text(t, 'Summary') !== '1') return;
        const lp = kids(t, 'PredecessorLink').map((p) => ({ key: text(p, 'PredecessorUID'), type: MSP_TO_TYPE[Number(text(p, 'Type'))] || 'FS', lag: Math.round(lagOf(p) * 100) / 100 }));
        if (lp.length) parentPreds.set(text(t, 'UID'), lp);
    });
    taskEls.forEach((t) => {
        const u = text(t, 'UID');
        if (u === '0' || text(t, 'Summary') === '1' || text(t, 'IsNull') === '1') return;
        const m = /^P(?:(\d+)D)?T?(?:(\d+(?:\.\d+)?)H)?(?:(\d+)M)?/.exec(text(t, 'Duration'));
        const hours = m ? (Number(m[1] || 0) * dayH + Number(m[2] || 0) + Number(m[3] || 0) / 60) : 0;
        const start = text(t, 'Start').slice(0, 10);
        if (start && (!minStart || start < minStart)) minStart = start;
        const expand = (key: string): string[] => { const k = leafKidsOf.get(key); if (k) { summaryLinks += 1; return k; } return [key]; };
        const own = kids(t, 'PredecessorLink').flatMap((p) => expand(text(p, 'PredecessorUID')).map((pk) => ({ key: pk, type: (MSP_TO_TYPE[Number(text(p, 'Type'))] || 'FS') as LinkType, lag: Math.round(lagOf(p) * 100) / 100 })));
        // مهمة جوه ملخّص عليه سوابق: بتورث سوابق الملخّص (كل الأجداد)
        const inherited: { key: string; type: LinkType; lag: number }[] = [];
        leafKidsOf.forEach((kidsList, sum) => { if (kidsList.includes(u)) (parentPreds.get(sum) || []).forEach((q) => expand(q.key).forEach((pk) => inherited.push({ ...q, key: pk }))); });
        const seen = new Set<string>();
        const preds = own.concat(inherited).filter((q) => { const id = `${q.key}|${q.type}|${q.lag}`; if (seen.has(id) || q.key === u) return false; seen.add(id); return true; });
        const myCal = text(t, 'CalendarUID') || calUid;
        const ctype = Number(text(t, 'ConstraintType')) || 0;
        const cdate = text(t, 'ConstraintDate').slice(0, 10);
        // كل أنواع القيود بتتحفظ بنوعها (كان بياخد MSO/MSOA بس ويرمي الباقي)
        const cstrM = ctype > 0 && cdate ? cdate : '';
        const cstrTypeM = cstrM ? (MSP_CSTR_TYPE[ctype] || '') : '';
        const myH = (calList.find((c) => c.id === myCal) || ({} as Calendar)).hoursPerDay || dayH;
        const msNote = /g=ms:([SF])/.exec(extOf(t));
        const taskCostM = Number(text(t, 'Cost')) || Number(text(t, 'FixedCost')) || 0;
        const onum = text(t, 'OutlineNumber');
        const parentOn = onum && onum.includes('.') ? onum.slice(0, onum.lastIndexOf('.')) : '';
        rows.push({ boq: (() => { const m = /g=boq:([A-Za-z0-9+/=]+)/.exec(extOf(t)); return m ? boqUnpack(m[1]) : undefined; })(), key: u, name: text(t, 'Name') || `مهمة ${u}`, days: hoursToDays(hours, myH), startISO: start, preds, milestone: text(t, 'Milestone') === '1' || hours === 0, code: text(t, 'WBS'), sec: parentOn ? (msCanon.get(outlineName.get(parentOn) || '') || '') : '', cal: myCal, hrs: hours, cstr: cstrM, cstrOn: ctype === 2, cstrType: cstrTypeM || undefined, cost: taskCostM, ...(msNote ? { msKind: msNote[1] as 'S' | 'F' } : {}) });
    });
    if (!rows.length) throw new Error('مفيش مهام في الملف');
    if (summaryLinks) notes.push(`${summaryLinks} علاقة كانت على مهام ملخّصة (Summary)، اتحوّلت لعلاقات على كل مهامها الفرعية.`);
    if (unsupportedLag.size) notes.push(`فيه فاصل زمني بصيغة مش مدعومة (كود ${Array.from(unsupportedLag).join('، ')}، زي النسبة المئوية)، اتحط صفر. راجع العلاقات المتأثرة.`);
    notes.push('التواريخ اتحسبت من جديد بالعلاقات والتقويم (CPM)، ومهام من غير سوابق اتثبّتت على تاريخ بدايتها.');
    const sumEl = taskEls.find((t) => text(t, 'UID') === '0');
    const lagMark = /g=lagCal:(pred|24h|succ)/.exec(sumEl ? extOf(sumEl) : '');
    return finishImport(name, minStart || iso(new Date()), weekend, holidays, rows, notes, calList, lagMark ? (lagMark[1] as 'pred' | '24h' | 'succ') : undefined);
}

// ---------------- XER ----------------
const xerDate = (d: Date, t: string) => `${iso(d)} ${t}`;
const serial = (day: string) => Math.round((Date.parse(day + 'T00:00:00Z') - Date.UTC(1899, 11, 30)) / 86400000);
const XER_PRED: Record<LinkType, string> = { FS: 'PR_FS', SS: 'PR_SS', FF: 'PR_FF', SF: 'PR_SF' };

const F = (s: string) => s.split('\t');
// أعمدة الجداول: '8.4' = الأعمدة اللي موجودة في المرجع القديم (7.0) وفي 22.12 مع بعض، و'7.0' = أعمدة المرجع القديم بالحرف.
// مفيش عمود بيظهر في نسخة إلا لو موجود في ملف شغال من النسخة دي أو أقدم — عشان ما نعلنش عمود مش موجود.
const XER_SCHEMA: Record<string, Record<string, string[]>> = {
    '8.4': {
        CURRTYPE: F('curr_id\tdecimal_digit_cnt\tcurr_symbol\tdecimal_symbol\tdigit_group_symbol\tpos_curr_fmt_type\tneg_curr_fmt_type\tcurr_type\tcurr_short_name\tgroup_digit_cnt\tbase_exch_rate'),
        UDFTYPE: F('udf_type_id\ttable_name\tudf_type_name\tudf_type_label\tlogical_data_type'),
        MEMOTYPE: F('memo_type_id\tseq_num\teps_flag\tproj_flag\twbs_flag\ttask_flag\tmemo_type'),
        OBS: F('obs_id\tparent_obs_id\tguid\tseq_num\tobs_name\tobs_descr'),
        PROJECT: F('proj_id\trsrc_self_add_flag\trsrc_multi_assign_flag\tproject_flag\tname_sep_char\tproj_short_name\tclndr_id\tcritical_drtn_hr_cnt\tdef_cost_per_qty\tlast_recalc_date\tplan_start_date\tplan_end_date\tscd_end_date\tadd_by_name\tcritical_path_type\trem_target_link_flag\tloaded_scope_level'),
        CALENDAR: F('clndr_id\tdefault_flag\tclndr_name\tproj_id\tbase_clndr_id\tlast_chng_date\tclndr_type\tday_hr_cnt\tweek_hr_cnt\tmonth_hr_cnt\tyear_hr_cnt\tclndr_data'),
        SCHEDOPTIONS: F('schedoptions_id\tproj_id\tsched_retained_logic\tsched_float_type\tsched_calendar_on_relationship_lag\tsched_use_expect_end_flag\tsched_progress_override'),
        PROJWBS: F('wbs_id\tproj_id\tobs_id\tseq_num\tproj_node_flag\twbs_short_name\twbs_name\tphase_id\tparent_wbs_id'),
        RSRC: F('rsrc_id\tparent_rsrc_id\tguid\trsrc_seq_num\trsrc_name\trsrc_short_name\tcost_qty_type\tactive_flag\tdef_cost_qty_link_flag\trsrc_type'),
        RSRCRATE: F('rsrc_rate_id\trsrc_id\tmax_qty_per_hr\tcost_per_qty'),
        TASK: F('task_id\tproj_id\twbs_id\tclndr_id\tphys_complete_pct\tcomplete_pct_type\ttask_type\tduration_type\tstatus_code\ttask_code\ttask_name\ttotal_float_hr_cnt\tfree_float_hr_cnt\tremain_drtn_hr_cnt\tact_work_qty\tremain_work_qty\ttarget_work_qty\ttarget_drtn_hr_cnt\ttarget_equip_qty\tact_equip_qty\tremain_equip_qty\tcstr_date\tact_start_date\tact_end_date\tlate_start_date\tlate_end_date\texpect_end_date\tearly_start_date\tearly_end_date\trestart_date\treend_date\ttarget_start_date\ttarget_end_date\tcstr_type\tsuspend_date\tresume_date\tguid\tcstr_date2\tcstr_type2\tdriving_path_flag\texternal_early_start_date\texternal_late_end_date'),
        TASKPRED: F('task_pred_id\ttask_id\tpred_task_id\tproj_id\tpred_proj_id\tpred_type\tlag_hr_cnt'),
        TASKRSRC: F('taskrsrc_id\ttask_id\tproj_id\tcost_qty_link_flag\trsrc_id\tremain_qty\ttarget_qty\tremain_qty_per_hr\ttarget_qty_per_hr\tact_reg_qty\tcost_per_qty\ttarget_cost\tact_reg_cost\tremain_cost\tact_start_date\tact_end_date\trestart_date\treend_date\ttarget_start_date\ttarget_end_date\trem_late_start_date\trem_late_end_date\trollup_dates_flag\trate_type\trsrc_type\tcost_per_qty_source_type'),
        WBSMEMO: F('wbs_memo_id\tproj_id\tmemo_type_id\twbs_id\twbs_memo'),
        UDFVALUE: F('udf_type_id\tfk_id\tproj_id\tudf_date\tudf_number\tudf_text'),
    },
    '7.0': {
        CURRTYPE: F('curr_id\tdecimal_digit_cnt\tcurr_symbol\tdecimal_symbol\tdigit_group_symbol\tpos_curr_fmt_type\tneg_curr_fmt_type\tcurr_type\tcurr_short_name\tgroup_digit_cnt\tbase_exch_rate'),
        UDFTYPE: F('udf_type_id\ttable_name\tudf_type_name\tudf_type_label\tlogical_data_type'),
        MEMOTYPE: F('memo_type_id\tseq_num\teps_flag\tproj_flag\twbs_flag\ttask_flag\tmemo_type'),
        OBS: F('obs_id\tparent_obs_id\tguid\tseq_num\tobs_name\tobs_descr'),
        PROJECT: F('proj_id\tproject_flag\tname_sep_char\tproj_short_name\tclndr_id\tcritical_drtn_hr_cnt\tdef_cost_per_qty\tlast_recalc_date\tplan_start_date\tplan_end_date\tscd_end_date\tadd_by_name\tloaded_scope_level\trsrc_self_add_flag\trsrc_multi_assign_flag\tcritical_path_type\trem_target_link_flag'),
        CALENDAR: F('clndr_id\tclndr_name\tproj_id\tclndr_type\tclndr_data\tdefault_flag'),
        SCHEDOPTIONS: F('schedoptions_id\tproj_id\tsched_retained_logic\tsched_float_type\tsched_calendar_on_relationship_lag\tsched_use_expect_end_flag\tsched_progress_override'),
        PROJWBS: F('wbs_id\tproj_id\tobs_id\tproj_node_flag\twbs_short_name\twbs_name\tphase_id\tparent_wbs_id\tseq_num'),
        RSRC: F('rsrc_id\tparent_rsrc_id\tguid\trsrc_seq_num\trsrc_name\trsrc_short_name\tdef_qty_per_hour\tcost_qty_type\tactive_flag\tauto_compute_acts_flag\tdef_cost_qty_link_flag\trsrc_type'),
        RSRCRATE: F('rsrc_rate_id\trsrc_id\tmax_qty_per_hr\tcost_per_qty'),
        TASK: F('task_id\tproj_id\twbs_id\tclndr_id\tphys_complete_pct\tcomplete_pct_type\ttask_type\tstatus_code\ttask_code\ttask_name\ttotal_float_hr_cnt\tfree_float_hr_cnt\tremain_drtn_hr_cnt\tact_work_qty\tremain_work_qty\ttarget_work_qty\ttarget_drtn_hr_cnt\ttarget_equip_qty\tact_equip_qty\tremain_equip_qty\tcstr_date\tact_start_date\tact_end_date\tlate_start_date\tlate_end_date\texpect_end_date\tearly_start_date\tearly_end_date\ttarget_start_date\ttarget_end_date\tcstr_type\tguid\tsuspend_date\tresume_date\tcstr_date2\tcstr_type2\tdriving_path_flag\texternal_early_start_date\texternal_late_end_date\tduration_type\trestart_date\treend_date'),
        TASKPRED: F('task_pred_id\ttask_id\tpred_task_id\tproj_id\tpred_proj_id\tpred_type\tlag_hr_cnt'),
        TASKRSRC: F('taskrsrc_id\ttask_id\tproj_id\trsrc_id\tremain_qty\ttarget_qty\tremain_qty_per_hr\ttarget_qty_per_hr\tact_reg_qty\ttarget_cost\tact_reg_cost\tremain_cost\tact_start_date\tact_end_date\trestart_date\treend_date\ttarget_start_date\ttarget_end_date\trem_late_start_date\trem_late_end_date\trollup_dates_flag\trate_type\trsrc_type\tcost_per_qty_source_type\tcost_qty_link_flag\tcost_per_qty'),
        WBSMEMO: F('wbs_memo_id\tproj_id\tmemo_type_id\twbs_id\twbs_memo'),
        UDFVALUE: F('udf_type_id\tfk_id\tproj_id\tudf_date\tudf_text\tudf_number'),
    }
};

// ترميز بريمافيرا: ملفات XER الشغالة كلها بترميز ويندوز-1256 مش UTF-8، والـUTF-8 بيطلّع العربي مشفّر في P6
const CP1256_HIGH = '20AC 067E 201A 0192 201E 2026 2020 2021 02C6 2030 0679 2039 0152 0686 0698 0688 06AF 2018 2019 201C 201D 2022 2013 2014 06A9 2122 0691 203A 0153 200C 200D 06BA 00A0 060C 00A2 00A3 00A4 00A5 00A6 00A7 00A8 00A9 06BE 00AB 00AC 00AD 00AE 00AF 00B0 00B1 00B2 00B3 00B4 00B5 00B6 00B7 00B8 00B9 061B 00BB 00BC 00BD 00BE 061F 06C1 0621 0622 0623 0624 0625 0626 0627 0628 0629 062A 062B 062C 062D 062E 062F 0630 0631 0632 0633 0634 0635 0636 00D7 0637 0638 0639 063A 0640 0641 0642 0643 00E0 0644 00E2 0645 0646 0647 0648 00E7 00E8 00E9 00EA 00EB 0649 064A 00EE 00EF 064B 064C 064D 064E 00F4 064F 0650 00F7 0651 00F9 0652 00FB 00FC 200E 200F 06D2';
const cp1256Map = (() => {
    const m = new Map<string, number>();
    CP1256_HIGH.trim().split(/\s+/).forEach((h, i) => { const cp = parseInt(h, 16); if (cp !== 0xfffd) m.set(String.fromCharCode(cp), 0x80 + i); });
    return m;
})();
// P6 17.7 بيقرا الملف UTF-8، والبايتات اللي كنا بنكتبها cp1256 بتظهر عنده لاتيني مشوّه («âÈÇíÉ»).
// بنكتب UTF-8 دايمًا (من غير BOM)، والقراءة بتفضل UTF-8 الأول وcp1256 كاحتياطي لملفات بريمافيرا القديمة.
export function xerBytes(text: string): Uint8Array {
    return new TextEncoder().encode(text);
}
/** استيراد: UTF-8 لو سليم، وإلا ويندوز-1256 (ملفات بريمافيرا العربية) */
export function xerTextFromBytes(buf: ArrayBuffer): string {
    const bytes = new Uint8Array(buf);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1256').decode(bytes); }
}

export function exportXer(project: Project, name: string, ver: '8.4' | '7.0' = '8.4'): string {
    name = cleanProjectName(name);
    const { schedule, items } = ordered(project);
    const today = todayISO();
    const startOf = (item: typeof items[0]) => (item.startISO ? new Date(item.startISO + 'T00:00:00Z') : dateFor(project.start, item.es, project.weekend));
    // تصدير بريمافيرا: نهاية المعلم = اليوم اللي قبل بدايته (اتفاق D-55)، والباقي آخر يوم شغل في البند
    const finishOf = (item: typeof items[0]) => {
        const st = startOf(item);
        if (item.dur === 0 && !item.endISO) return new Date(prevWorkdayISO(project, item, fmtISO(st)) + 'T00:00:00Z');
        return item.endISO ? new Date(item.endISO + 'T00:00:00Z') : dateFor(project.start, Math.max(item.es, item.ef - 1), project.weekend);
    };
    const projStart = items.length ? startOf(items[0]) : new Date(project.start + 'T00:00:00Z');
    const projFinish = dateFor(project.start, Math.max(0, schedule.total - 1), project.weekend);
    const dow = [1, 2, 3, 4, 5, 6, 7].map((d) => (project.weekend.indexOf(d - 1) !== -1 ? `(0||${d}()())` : `(0||${d}()((0||0(s|08:00|f|12:00)())(0||1(s|13:00|f|17:00)())))`)).join('');
    const exc = effectiveHolidays(project).map((h, i) => `(0||${i}(d|${serial(h)})())`).join('');
    const clndr = `(0||CalendarData()((0||DaysOfWeek()(${dow}))(0||VIEW(ShowTotal|Y)())(0||Exceptions()(${exc}))))`;
    // S-1: كل تقاويم المشروع (فترات الشغل الفعلية لو متاحة) بتتصدّر، وكل نشاط بيرجع لتقويمه
    const hhmm = (m: number) => `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const ivStr = (iv: [number, number][]) => iv.map(([a, b], k) => `(0||${k}(s|${hhmm(a)}|f|${b >= 1440 ? '00:00' : hhmm(b)})())`).join('');
    const calRow = (c: { id: string; name: string; hrs?: { dow: Record<string, [number, number][]>; exc: Record<string, [number, number][]> }; weekend: number[]; holidays: string[]; hoursPerDay: number }, def: boolean): Record<string, string | number> => {
        let data = clndr;
        if (c.hrs) {
            const dw = [1, 2, 3, 4, 5, 6, 7].map((d) => `(0||${d}()(${ivStr(c.hrs!.dow[String(d)] || [])}))`).join('');
            const ex = Object.keys(c.hrs.exc).map((k, i) => `(0||${i}(d|${serial(k)})(${ivStr(c.hrs!.exc[k])}))`).join('');
            data = `(0||CalendarData()((0||DaysOfWeek()(${dw}))(0||VIEW(ShowTotal|Y)())(0||Exceptions()(${ex}))))`;
        } else if (c.id !== '__def') {
            const dw = [1, 2, 3, 4, 5, 6, 7].map((d) => (c.weekend.indexOf(d - 1) !== -1 ? `(0||${d}()())` : `(0||${d}()((0||0(s|08:00|f|12:00)())(0||1(s|13:00|f|17:00)())))`)).join('');
            const ex = c.holidays.map((h, i) => `(0||${i}(d|${serial(h)})())`).join('');
            data = `(0||CalendarData()((0||DaysOfWeek()(${dw}))(0||VIEW(ShowTotal|Y)())(0||Exceptions()(${ex}))))`;
        }
        const hpd = c.hoursPerDay || DAY_H;
        // عدد أيام العمل في الأسبوع من نمط التقويم نفسه (ملفات العميل فيها تقويم 7 أيام: 9×7=63، ومش 45)
        const wd = c.hrs ? [1, 2, 3, 4, 5, 6, 7].filter((d) => (c.hrs!.dow[String(d)] || []).length > 0).length : Math.max(1, 7 - (c.weekend || []).length);
        const wk = hpd * wd;
        // ملاحظة معروفة: day/week محسوبين من نمط التقويم وبيطابقوا ملفات العميل (9/63 للتقويم 7 أيام و9/45 للتقويم 5 أيام).
        // month/year مش بنستوردهم، فبيتحسبوا من الأسبوع. لو التقويم عنده year_hr_cnt مكتوب بإيد (مثال: 2000 في تقويم 1422
        // في ملف Expressway) هنكتب القيمة المحسوبة (3180) مش قيمته. الفرق ده مقصود ومكتوب هنا بس، ومش بيظهر في الواجهة.
        return { clndr_id: c.id === '__def' ? defId : c.id, default_flag: def ? 'Y' : 'N', clndr_name: c.name || 'Standard', proj_id: '', base_clndr_id: '', last_chng_date: today, clndr_type: 'CA_Base', day_hr_cnt: hpd, week_hr_cnt: wk, month_hr_cnt: Math.round(wk * 4.2), year_hr_cnt: Math.round(wk * 4.2 * 12), rsrc_private: 'N', clndr_data: data };
    };
    const projCals = project.calendars || [];
    const usedIds = new Set(projCals.map((c) => String(c.id)));
    let defId: string = '1';
    while (usedIds.has(defId)) defId = String(Number(defId) + 1);
    const needDef = !projCals.length || items.some((it) => !it.cal || !usedIds.has(String(it.cal)));
    const calRows = projCals.map((c, k) => calRow(c, !needDef && k === 0)).concat(needDef ? [calRow({ id: '__def', name: 'Standard', weekend: project.weekend, holidays: effectiveHolidays(project), hoursPerDay: DAY_H }, true)] : []);
    const calHpd = new Map<string, number>(projCals.map((c) => [String(c.id), c.hoursPerDay || DAY_H] as [string, number]));
    const itemCal = (item: { cal?: string }) => (item.cal && usedIds.has(String(item.cal)) ? String(item.cal) : defId);
    const hpdOf = (item: { cal?: string }) => calHpd.get(itemCal(item)) || DAY_H;
    // مدة الساعات الأصلية بتتصدّر لو لسه مطابقة للمدة بالأيام (زي المحرك)
    const hrsOf = (item: typeof items[0]) => { const h = hpdOf(item); const d = Math.ceil(Math.max(0, item.dur) - 1e-9); const ok = typeof item.hrs === 'number' && (item.hrs === 0 ? item.dur === 0 : Math.max(1, Math.ceil(item.hrs / h - 1e-9)) === d); return ok ? (item.hrs as number) : item.dur * h; };
    const line = (cells: (string | number)[]) => cells.map((c) => String(c).replace(/[\t\r\n]+/g, ' ')).join('\t');
    const T = (table: string, fields: string[], rows: (string | number)[][]) => [`%T\t${table}`, `%F\t${fields.join('\t')}`].concat(rows.map((r) => `%R\t${line(r)}`)).join('\n');
    const taskId = new Map(items.map((item, i) => [item.id, 1000 + i] as [string, number]));
const xTrades = Array.from(new Set(items.map((item) => item.trade)));
    const xSecs: string[] = [];
    items.forEach((it) => { const sc = (it.sec || '').trim(); if (sc && !xSecs.includes(sc)) xSecs.push(sc); });
    const S = XER_SCHEMA[ver] || XER_SCHEMA['8.4'];
    const tbl = (table: string, rows: (string | number)[][]) => (S[table] ? T(table, S[table], rows) : null);
    const defaultCalId = needDef ? defId : String(projCals[0]?.id ?? defId);
    const mk = (fields: string[], vals: Record<string, string | number>) => fields.map((f) => (vals[f] === undefined ? '' : vals[f]));
    // نفس قاعدة MSPDI: أقصى أطقم المهنة في يوم واحد من الخطة، مش أكبر بند
    const peakXer = peakCrewByTrade(items);
    const crewOf = (t: string) => Math.max(1, peakXer.get(t) || 1);
    const lagVal = project.lagCal === 'pred' ? 'rcal_Predecessor' : project.lagCal === '24h' ? 'rcal_24Hour' : 'rcal_Successor';
    const wbsRows = [mk(S.PROJWBS, {
        wbs_id: 1, proj_id: 1, obs_id: 1, seq_num: 0, est_wt: 1, proj_node_flag: 'Y', sum_data_flag: 'N', status_code: 'WS_Open',
        wbs_short_name: name.slice(0, 20), wbs_name: name, ev_user_pct: 6, ev_etc_user_value: 0.88, orig_cost: 0,
        indep_remain_total_cost: 0, indep_remain_work_qty: 0, ev_compute_type: 'EC_Cmp_pct', ev_etc_compute_type: 'EE_Rem_hr',
    })].concat(xSecs.map((sc, k) => mk(S.PROJWBS, {
        wbs_id: k + 2, proj_id: 1, obs_id: 1, seq_num: k + 1, est_wt: 1, proj_node_flag: 'N', sum_data_flag: 'N', status_code: 'WS_Open',
        wbs_short_name: 'S' + (k + 1), wbs_name: sc, parent_wbs_id: 1, ev_user_pct: 6, ev_etc_user_value: 0.88, orig_cost: 0,
        indep_remain_total_cost: 0, indep_remain_work_qty: 0, ev_compute_type: 'EC_Cmp_pct', ev_etc_compute_type: 'EE_Rem_hr',
    })));
    const taskRows = items.map((item, i) => {
        const pct = Math.max(0, Math.min(100, Number(item.progress) || 0));
        const row: Record<string, string | number> = {
            task_id: taskId.get(item.id) as number, proj_id: 1, wbs_id: (item.sec || '').trim() ? xSecs.indexOf((item.sec || '').trim()) + 2 : 1, clndr_id: itemCal(item),
            phys_complete_pct: pct, rev_fdbk_flag: 'N', est_wt: 1, lock_plan_flag: 'N', auto_compute_act_flag: 'N',
            complete_pct_type: 'CP_Drtn', task_type: item.dur === 0 ? (item.msKind === 'F' ? 'TT_FinMile' : item.msKind === 'S' ? 'TT_Mile' : 'TT_Task') : 'TT_Task', duration_type: 'DT_FixedDUR2',
            status_code: pct >= 100 ? 'TK_Complete' : pct > 0 ? 'TK_Active' : 'TK_NotStart',
            task_code: (item.code || `A${1000 + i}`), task_name: item.name, rsrc_id: '',
            total_float_hr_cnt: item.tf * hpdOf(item), free_float_hr_cnt: item.ff * hpdOf(item),
            remain_drtn_hr_cnt: Math.round(hrsOf(item) * (1 - pct / 100)), act_work_qty: Math.round(hrsOf(item) * (pct / 100)),
            remain_work_qty: Math.round(hrsOf(item) * (1 - pct / 100)), target_work_qty: hrsOf(item), target_drtn_hr_cnt: hrsOf(item),
            target_equip_qty: 0, act_equip_qty: 0, remain_equip_qty: 0,
            cstr_date: item.cstr ? xerDate(new Date(item.cstr + 'T00:00:00Z'), '08:00') : '', act_start_date: item.actStart ? xerDate(new Date(item.actStart + 'T00:00:00Z'), '08:00') : pct > 0 ? xerDate(startOf(item), '08:00') : '', act_end_date: item.actEnd ? xerDate(new Date(item.actEnd + 'T00:00:00Z'), '17:00') : pct >= 100 ? xerDate(finishOf(item), '17:00') : '',
            late_start_date: xerDate(item.lateStartISO ? new Date(item.lateStartISO + 'T00:00:00Z') : dateFor(project.start, item.ls, project.weekend), '08:00'),
            late_end_date: xerDate(item.lateEndISO ? new Date(item.lateEndISO + 'T00:00:00Z') : dateFor(project.start, Math.max(item.ls, item.lf - 1), project.weekend), '17:00'),
            expect_end_date: '',
            early_start_date: xerDate(startOf(item), '08:00'), early_end_date: xerDate(finishOf(item), '17:00'),
            restart_date: '', reend_date: '',
            target_start_date: xerDate(startOf(item), '08:00'), target_end_date: xerDate(finishOf(item), '17:00'),
            rem_late_start_date: '', rem_late_end_date: '',
            cstr_type: item.cstr ? ((item.cstrType || '').toUpperCase() || (item.cstrOn ? 'CS_MSO' : 'CS_MSOA')) : '', priority_type: 'PT_Normal', suspend_date: '', resume_date: '',
            float_path: '', float_path_order: '', guid: '', tmpl_guid: '', cstr_date2: '', cstr_type2: '',
            driving_path_flag: item.critical ? 'Y' : 'N', act_this_per_work_qty: 0, act_this_per_equip_qty: 0,
            external_early_start_date: '', external_late_end_date: '',
            create_date: today + ' 00:00', update_date: today + ' 00:00', create_user: 'admin', update_user: 'admin', location_id: '', crt_path_num: '',
        };
        return S.TASK.map((f) => row[f] ?? '');
    });
    const adjSetX = adjustIds(items);
    const predRows = items.flatMap((item) => effPreds(item, new Set(taskId.keys()), adjSetX).map((p) => mk(S.TASKPRED, {
        task_pred_id: 0, task_id: taskId.get(item.id) as number, pred_task_id: taskId.get(p.id) as number, proj_id: 1, pred_proj_id: 1,
        pred_type: XER_PRED[p.type] || 'PR_FS',
        lag_hr_cnt: typeof p.lagH === 'number' && Math.abs(p.lagH / hpdOf(item) - (p.lag || 0)) < 0.01 ? p.lagH : (p.lag || 0) * hpdOf(item),
    }))).map((row, i) => { row[0] = 5000 + i; return row; });
    const rsrcRows = xTrades.map((t, i) => mk(S.RSRC, {
        rsrc_id: i + 1, parent_rsrc_id: '', clndr_id: defaultCalId, rsrc_name: 'عمالة ' + (TRADE_LABEL[t] || t), rsrc_short_name: 'R' + (i + 1),
        rsrc_type: 'RT_Labor', active_flag: 'Y', def_qty_per_hr: crewOf(t), def_qty_per_hour: crewOf(t), curr_id: 1, cost_qty_type: 'COST_PER_QTY',
        rsrc_seq_num: i + 1, ot_flag: 'N', level_flag: 'N', load_tasks_flag: 'N', auto_compute_act_flag: 'N', auto_compute_acts_flag: 'N',
        def_cost_qty_link_flag: 'N', guid: '',
    }));
    const rateRows = xTrades.map((t, i) => mk(S.RSRCRATE, {
        rsrc_rate_id: i + 1, rsrc_id: i + 1, max_qty_per_hr: crewOf(t), cost_per_qty: 0, start_date: xerDate(projStart, '00:00'),
    }));
    const assignRows = items.map((item, i) => mk(S.TASKRSRC, {
        taskrsrc_id: i + 1, task_id: taskId.get(item.id) as number, proj_id: 1, rsrc_id: xTrades.indexOf(item.trade) + 1,
        remain_qty: (item.crew || 1) * item.dur * DAY_H, target_qty: (item.crew || 1) * item.dur * DAY_H,
        target_cost: Math.round(costOf(item)), act_reg_cost: Math.round(costOf(item) * Math.max(0, Math.min(100, Number(item.progress) || 0)) / 100),
        target_start_date: xerDate(startOf(item), '08:00'), target_end_date: xerDate(finishOf(item), '17:00'),
        target_qty_per_hr: item.crew || 1, remain_qty_per_hr: item.crew || 1, rsrc_type: 'RT_Labor', rollup_dates_flag: 'Y',
        has_rsrchours: 'Y', cost_qty_link_flag: 'N', rate_type: 'COST_PER_QTY', cost_qty_source_type: 'COST_PER_QTY',
        create_date: today + ' 00:00', create_user: 'admin',
    }));
    const udfRows = items.map((item) => mk(S.UDFVALUE, {
        udf_type_id: 9001, fk_id: taskId.get(item.id) as number, proj_id: 1,
        udf_text: 'g=boq:' + boqPack(project.items.find((x) => x.id === item.id) || item, project.items.findIndex((x) => x.id === item.id)),
    }));
    // قرار المنتج 3: الرقمين المؤكد والتقديري مسجلين جوّه الملف نفسه (WBS memo — بتظهر في بريمافيرا)، وممنوع رقم واحد يبان كأنه نهائي
    const xSplit = (() => { let conf = 0, est = 0, none = 0; project.items.forEach((it) => { const v = costOf(it); if (!(v > 0)) none += 1; else if (it.rateSrc === 'file' || it.rateSrc === 'manual') conf += v; else est += v; }); return { conf, est, none }; })();
    const xNum = (v: number) => Math.round(v).toLocaleString('en-US');
    const out = [
        `ERMHDR\t${ver}\t${today}\tProject\tadmin\tadmin\tdbxDatabaseNoName\tProject Management\tEGP`,
        tbl('CURRTYPE', [mk(S.CURRTYPE || [], {
            curr_id: 1, decimal_digit_cnt: 2, curr_symbol: 'ج.م', decimal_symbol: '.', digit_group_symbol: ',', pos_curr_fmt_type: '#1.1',
            neg_curr_fmt_type: '(#1.1)', curr_type: 'Egyptian Pound', curr_short_name: 'EGP', group_digit_cnt: 3, base_exch_rate: 1,
        })]),
        tbl('UDFTYPE', [mk(S.UDFTYPE || [], { udf_type_id: 9001, table_name: 'TASK', udf_type_name: 'gadwal_boq', udf_type_label: 'Gadwal BOQ', logical_data_type: 'FT_TEXT', super_flag: 'N' })]),
        tbl('MEMOTYPE', [mk(S.MEMOTYPE || [], { memo_type_id: 1, seq_num: 2600, eps_flag: 'N', proj_flag: 'Y', wbs_flag: 'Y', task_flag: 'N', memo_type: 'Cost Breakdown' })]),
        tbl('OBS', [mk(S.OBS || [], { obs_id: 1, parent_obs_id: '', guid: '', seq_num: 0, obs_name: (name || 'Enterprise').slice(0, 60), obs_descr: '<HTML><BODY></BODY></HTML>' })]),
        tbl('PROJECT', [mk(S.PROJECT || [], {
            proj_id: 1, fy_start_month_num: 1, rsrc_self_add_flag: 'Y', allow_complete_flag: 'N', rsrc_multi_assign_flag: 'Y', checkout_flag: 'N',
            project_flag: 'Y', step_complete_flag: 'N', cost_qty_recalc_flag: 'N', batch_sum_flag: 'Y', name_sep_char: '.', def_complete_pct_type: 'CP_Drtn',
            proj_short_name: name.slice(0, 40), clndr_id: defaultCalId, task_code_base: 1000, task_code_step: 10, priority_num: 10, wbs_max_sum_level: 2,
            strgy_priority_num: 500, critical_drtn_hr_cnt: 0, def_cost_per_qty: 0, last_recalc_date: today + ' 00:00',
            plan_start_date: xerDate(projStart, '08:00'), plan_end_date: xerDate(projFinish, '17:00'), scd_end_date: xerDate(projFinish, '17:00'),
            add_date: today + ' 00:00', def_duration_type: 'DT_FixedDUR2', task_code_prefix: 'A', def_qty_type: 'QT_Hour', add_by_name: 'admin',
            def_rate_type: 'COST_PER_QTY', add_act_remain_flag: 'N', act_this_per_link_flag: 'N', def_task_type: 'TT_Task', act_pct_link_flag: 'N',
            critical_path_type: 'CT_TotFloat', task_code_prefix_flag: 'Y', def_rollup_dates_flag: 'N', use_project_baseline_flag: 'Y',
            rem_target_link_flag: 'N', reset_planned_flag: 'N', allow_neg_act_flag: 'N', sum_assign_level: 'SL_Taskrsrc', fintmpl_id: 1,
            last_schedule_date: today + ' 00:00', loaded_scope_level: 7, export_flag: 'Y', close_period_flag: 'N',
        })]),
        tbl('CALENDAR', calRows.map((r) => mk(S.CALENDAR || [], r))),
        tbl('SCHEDOPTIONS', [mk(S.SCHEDOPTIONS || [], {
            schedoptions_id: 1, proj_id: 1, sched_outer_depend_type: 'SD_Both', sched_open_critical_flag: 'N', sched_lag_early_start_flag: 'Y',
            sched_retained_logic: 'Y', sched_setplantoforecast: 'N', sched_float_type: 'FT_FF', sched_calendar_on_relationship_lag: lagVal,
            sched_use_expect_end_flag: 'N', sched_progress_override: 'N', level_float_thrs_cnt: 0, level_outer_assign_flag: 'N',
            level_outer_assign_priority: 5, level_over_alloc_pct: 25, level_within_float_flag: 'N', level_keep_sched_date_flag: 'Y',
            level_all_rsrc_flag: 'N', sched_use_project_end_date_for_float: 'Y', enable_multiple_longest_path_calc: 'N',
            limit_multiple_longest_path_calc: 'Y', max_multiple_longest_path: 5, use_total_float_multiple_longest_paths: 'N',
            key_activity_for_multiple_longest_paths: 'N',
        })]),
        tbl('PROJWBS', wbsRows),
        tbl('RSRC', rsrcRows),
        tbl('RSRCRATE', rateRows),
        tbl('TASK', taskRows),
        tbl('TASKPRED', predRows),
        tbl('TASKRSRC', assignRows),
        tbl('WBSMEMO', [mk(S.WBSMEMO || [], {
            wbs_memo_id: 1, proj_id: 1, memo_type_id: 1, wbs_id: 1,
            wbs_memo: `<HTML><BODY><P>التكلفة المؤكدة: ${xNum(xSplit.conf)} EGP</P><P>التكلفة التقديرية: ${xNum(xSplit.est)} EGP</P>${xSplit.none ? `<P>${arBand(xSplit.none)} بلا سعر (مش داخل الإجمالي)</P>` : ''}</BODY></HTML>`,
        })]),
        tbl('UDFVALUE', udfRows),
        '%E',
    ].filter((x): x is string => !!x);
    return out.join('\n') + '\n';
}

/** فترات الشغل الفعلية من clndr_data بتاع بريمافيرا (أيام الأسبوع + الاستثناءات بساعات) */
function parseCalHours(data: string): CalHours | null {
    const dowAt = data.indexOf('DaysOfWeek'), exAt = data.indexOf('Exceptions');
    if (dowAt < 0) return null;
    const tm = (x: string) => { const [h, m] = x.split(':').map(Number); return h * 60 + (m || 0); };
    const ivs = (txt: string): [number, number][] => { const out: [number, number][] = []; const re = /\((s|f)\|(\d+:\d+)\|(?:s|f)\|(\d+:\d+)\)/g; let m: RegExpExecArray | null; while ((m = re.exec(txt))) { const x = tm(m[2]), y = tm(m[3]); const a = m[1] === 's' ? x : y, b = m[1] === 's' ? y : x; out.push([a, b <= a ? b + 1440 : b]); } return out; };
    const dowTxt = data.slice(dowAt, exAt > dowAt ? exAt : undefined);
    const dow: Record<string, [number, number][]> = {};
    const dm: { at: number; d: string; end: number }[] = [];
    { const re = /\(0\|\|([1-7])\(\)\(/g; let m: RegExpExecArray | null; while ((m = re.exec(dowTxt))) dm.push({ at: m.index, d: m[1], end: re.lastIndex }); }
    for (let d = 1; d <= 7; d += 1) dow[String(d)] = [];
    dm.forEach((mk, i) => { dow[mk.d] = ivs(dowTxt.slice(mk.end, i + 1 < dm.length ? dm[i + 1].at : undefined)); });
    const exc: Record<string, [number, number][]> = {};
    if (exAt >= 0) {
        const exTxt = data.slice(exAt);
        const re = /\(0\|\|\d+\(d\|(\d+)\)\(/g;
        const marks: { at: number; day: number; end: number }[] = [];
        let m: RegExpExecArray | null;
        while ((m = re.exec(exTxt))) marks.push({ at: m.index, day: Number(m[1]), end: re.lastIndex });
        marks.forEach((mk, i) => { const body = exTxt.slice(mk.end, i + 1 < marks.length ? marks[i + 1].at : undefined); exc[iso(new Date(Date.UTC(1899, 11, 30) + mk.day * 86400000))] = ivs(body); });
    }
    return { dow, exc };
}

function parseCalRow(row: Record<string, string>): Calendar {
    const data = row.clndr_data || '';
    let weekend: number[] = [5, 6];
    const holidays: string[] = [];
    const dowAt = data.indexOf('DaysOfWeek');
    if (dowAt >= 0) {
        const off: number[] = [];
        for (let d = 1; d <= 7; d += 1) {
            const m = new RegExp(`\\(0\\|\\|${d}\\(\\)\\(([\\s\\S]{0,80}?)\\)\\)`).exec(data.slice(dowAt));
            if (m && !/s\|/.test(m[1])) off.push(d - 1);
        }
        if (off.length < 7) weekend = off;
    }
    const exAt = data.indexOf('Exceptions');
    if (exAt >= 0) {
        const re = /\(0\|\|\d+\(d\|(\d+)\)\(\)\)/g;
        let m: RegExpExecArray | null;
        const sub = data.slice(exAt);
        while ((m = re.exec(sub))) { const d = new Date(Date.UTC(1899, 11, 30) + Number(m[1]) * 86400000); holidays.push(iso(d)); }
    }
    return { id: String(row.clndr_id || ''), name: row.clndr_name || '', weekend, holidays, hoursPerDay: Number(row.day_hr_cnt) || DAY_H, ...(parseCalHours(data) ? { hrs: parseCalHours(data) as CalHours } : {}) };
}

export function importXer(text: string): Imported {
    const tables = new Map<string, { fields: string[]; rows: Record<string, string>[] }>();
    let cur: { fields: string[]; rows: Record<string, string>[] } | null = null;
    text.split(/\r?\n/).forEach((ln) => {
        const cells = ln.split('\t');
        if (cells[0] === '%T') { cur = { fields: [], rows: [] }; tables.set(cells[1], cur); }
        else if (cells[0] === '%F' && cur) cur.fields = cells.slice(1);
        else if (cells[0] === '%R' && cur) { const r: Record<string, string> = {}; cur.fields.forEach((f, i) => { r[f] = (cells[i + 1] || '').trim(); }); cur.rows.push(r); }
    });
    const taskT = tables.get('TASK');
    if (!taskT || !taskT.rows.length) throw new Error('مفيش جدول TASK في ملف XER');
    const notes: string[] = [];
    const proj = (tables.get('PROJECT') || { rows: [] as Record<string, string>[] }).rows[0] || {};
    const name = proj.proj_short_name || 'مشروع Primavera';
    // calendar: first one used by most tasks
    const cals = tables.get('CALENDAR')?.rows || [];
    const calList: Calendar[] = cals.map(parseCalRow);
    const count = new Map<string, number>();
    taskT.rows.forEach((r) => count.set(r.clndr_id, (count.get(r.clndr_id) || 0) + 1));
    const calId = Array.from(count.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
    const cal = cals.find((c) => c.clndr_id === calId) || cals[0];
    let weekend = [5, 6];
    const holidays: string[] = [];
    let dayH = Number(cal?.day_hr_cnt) || DAY_H;
    if (cal && cal.clndr_data) {
        const data = cal.clndr_data;
        const dowAt = data.indexOf('DaysOfWeek');
        if (dowAt >= 0) {
            const off: number[] = [];
            for (let d = 1; d <= 7; d += 1) {
                const m = new RegExp(`\\(0\\|\\|${d}\\(\\)\\(([\\s\\S]{0,80}?)\\)\\)`).exec(data.slice(dowAt));
                if (m && !/s\|/.test(m[1])) off.push(d - 1);
            }
            // لو كل أيام الأسبوع شغالة (7 أيام) يبقى مفيش إجازة أسبوعية خالص — مش نرجع للافتراضي جمعة/سبت
            if (off.length < 7) weekend = off;
        }
        const exAt = data.indexOf('Exceptions');
        if (exAt >= 0) { const re = /\(0\|\|\d+\(d\|(\d+)\)\(\)\)/g; let m: RegExpExecArray | null; const sub = data.slice(exAt); while ((m = re.exec(sub))) { const d = new Date(Date.UTC(1899, 11, 30) + Number(m[1]) * 86400000); holidays.push(iso(d)); } }
    } else notes.push('مفيش تقويم مقروء في الملف، اتحسب الجمعة والسبت راحة.');
    const lagOpt = String((tables.get('SCHEDOPTIONS')?.rows[0] || {}).sched_calendar_on_relationship_lag || '');
    const lagCal: 'pred' | '24h' | undefined = /Predecessor/i.test(lagOpt) ? 'pred' : /24/.test(lagOpt) ? '24h' : undefined;
    const rows: Parameters<typeof finishImport>[4] = [];
    let minStart = '';
    const preds = new Map<string, { key: string; type: LinkType; lag: number; lagH?: number }[]>();
    // D21: اللاج بالساعات بيتحوّل بساعات يوم تقويم البنود نفسها (لو الاتنين نفس الساعات)، مش بتقويم المشروع الأكتر استخدامًا
    const taskHrs = new Map<string, number>();
    taskT.rows.forEach((r) => { const c = cals.find((x) => x.clndr_id === r.clndr_id); taskHrs.set(r.task_id, Number(c?.day_hr_cnt) || dayH); });
    // U-1: تكلفة كل بند من TASKRSRC (target_cost) عشان ماتضيعش في الرجوع
    const taskCost = new Map<string, number>();
    (tables.get('TASKRSRC')?.rows || []).forEach((r) => {
        const id = r.task_id; if (!id) return;
        const c = Number(r.target_cost) || 0;
        if (c > 0) taskCost.set(id, Math.max(taskCost.get(id) || 0, c));
    });
    const udfBoq = new Map<string, string>();
    {
        const typeIds = new Set((tables.get('UDFTYPE')?.rows || []).filter((r) => r.udf_type_name === 'gadwal_boq').map((r) => r.udf_type_id));
        (tables.get('UDFVALUE')?.rows || []).forEach((r) => { if (typeIds.has(r.udf_type_id) && r.fk_id) udfBoq.set(r.fk_id, r.udf_text || ''); });
    }
    let lagMixed = 0;
    if (taskT.rows.length > 1 && !(tables.get('TASKPRED')?.rows || []).length) notes.push('الملف مفيهوش جدول علاقات (TASKPRED) أو فاضي: اتستوردت البنود من غير أي علاقة بينها، وكل بند اتثبّت على تاريخ بدايته. راجع العلاقات قبل ما تعتمد.');
    (tables.get('TASKPRED')?.rows || []).forEach((p) => {
        const hp = taskHrs.get(p.pred_task_id), hs = taskHrs.get(p.task_id);
        let lagH = dayH;
        if (hp && hs && hp === hs) lagH = hp; else if (hp && hs && Number(p.lag_hr_cnt)) lagMixed += 1;
        const t = (p.pred_type || 'PR_FS').replace('PR_', '') as LinkType;
        const list = preds.get(p.task_id) || [];
        list.push({ key: p.pred_task_id, type: (['FS', 'SS', 'FF', 'SF'] as string[]).includes(t) ? t : 'FS', lag: Math.round((Number(p.lag_hr_cnt) || 0) / lagH * 100) / 100, lagH: Number(p.lag_hr_cnt) || 0 });
        preds.set(p.task_id, list);
    });
    if (lagMixed) notes.push(`تنبيه: ${arRel(lagMixed)} فيها فارق زمني بين بنود بتقاويم مختلفة. الفارق اتحوّل لساعات يوم المشروع، فراجعه.`);
    // اسم الـWBS لكل بند = «القسم» بتاعه (نفس الميزة اللي ترتيب المقترحات بيستخدمها)
    const wbsName = new Map<string, string>();
    (tables.get('PROJWBS')?.rows || []).forEach((w) => {
        const nm = (w.wbs_name || w.wbs_short_name || '').trim();
        if (w.wbs_id && nm) wbsName.set(w.wbs_id, nm);
    });
    const wbsCanon = unifySections([...wbsName.values()]);
    taskT.rows.forEach((r) => {
        const mile = /Mile/i.test(r.task_type || '');
        if (/WBS/i.test(r.task_type || '')) return;
        // الجدول الحالي في بريمافيرا (early_*) بيتحسب من المدة المتبقية للنشاط اللي لسه ما بدأش، مش المدة المستهدفة
        const notStarted = /NotStart/i.test(r.status_code || '') && r.remain_drtn_hr_cnt !== '' && r.early_start_date;
        const hours = Number(notStarted ? r.remain_drtn_hr_cnt : (r.target_drtn_hr_cnt || r.remain_drtn_hr_cnt)) || 0;
        const start = (notStarted ? r.early_start_date : (r.target_start_date || r.early_start_date || '')).slice(0, 10);
        if (start && (!minStart || start < minStart)) minStart = start;
        const calH = calList.find((c) => c.id === String(r.clndr_id || ''))?.hoursPerDay || dayH;
        // قيود التواريخ: «يبدأ في أو بعد» و«بداية إلزامية» بنحترمهم كأبكر بداية
        const ctype = String(r.cstr_type || '').trim().toUpperCase();
        const cdate = String(r.cstr_date || '').slice(0, 10);
        // كل أنواع القيود (بداية ونهاية) بتتحفظ — قبل كده كان بيتجاهل MFO/MEOB/SNLT/FNLT تمامًا والقيد يضيع في التصدير
        const cstr = cdate && /^CS_/i.test(ctype) ? cdate : '';
        rows.push({ boq: (() => { const v = udfBoq.get(r.task_id); const m = v ? /g=boq:([A-Za-z0-9+/=]+)/.exec(v) : null; return m ? boqUnpack(m[1]) : undefined; })(), key: r.task_id, name: r.task_name || r.task_code || `مهمة ${r.task_id}`, days: hoursToDays(hours, calH), startISO: start, preds: preds.get(r.task_id) || [], milestone: mile || hours === 0, code: r.task_code, cal: String(r.clndr_id || ''), hrs: hours, cstr, cstrOn: !!cstr && /^CS_(MSO|MANDSTART)$/i.test(ctype), cstrType: /^CS_/.test(ctype) ? ctype : undefined, progress: (() => { const pct = Number(r.phys_complete_pct); return Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : undefined; })(), actStart: (r.act_start_date || '').slice(0, 10) || undefined, actEnd: (r.act_end_date || '').slice(0, 10) || undefined, cost: taskCost.get(r.task_id) || 0, sec: wbsCanon.get(wbsName.get(r.wbs_id) || '') || '', msKind: /FinMile/i.test(r.task_type || '') ? 'F' : /Mile/i.test(r.task_type || '') ? 'S' : undefined });
    });
    // D17: التقاويم بساعات جزئية بتتحسب بمحرك الساعات (hourcal.ts) فمفيش تنبيه فرق مطلوب
    notes.push('التواريخ اتحسبت من جديد بالعلاقات والتقويم (CPM)، ومهام من غير سوابق اتثبّتت على تاريخ بدايتها.');
    return finishImport(name, minStart || iso(new Date()), weekend, holidays, rows, notes, calList, lagCal);
}

/**
 * توحيد أسماء الأقسام: (1) تنظيف المسافات والفواصل، (2) تجميع الأسماء اللي كل كلماتها زي بعض
 * ما عدا كلمة واحدة جذرها واحد (Structural Steel / Structure Steel) على اسم واحد.
 * أقسام مختلفة فعلاً (Civil Works / Concrete Works) ما بتتجمعش لأن الجذور مختلفة.
 */
// اسم القسم بعد تنظيف بسيط: علامات الترقيم بتتشال والمسافات بتتوحد
export const cleanSecName = (v: string): string => (v || '').replace(/[\u0640]/g, '').replace(/[_,;،|/\\]+/g, ' ').replace(/\s+/g, ' ').trim();

// قاموس مرادفات محدود: بيمسك فروق الكتابة الشائعة بس — مش بيدمج أقسام مختلفة فعلاً
const SEC_SYN: Record<string, string> = {
    structure: 'structural', structural: 'structural', structual: 'structural', structral: 'structural', struct: 'structural',
    finish: 'finishes', finishes: 'finishes', finishing: 'finishes', finishingworks: 'finishes',
    electricals: 'electrical', plumbings: 'plumbing', sanitary: 'plumbing', meps: 'mep', hvac: 'hvac',
    works: '', work: '', works_: '', general: '', 'عامة': '', 'عام': '', 'أعمال': '', 'اعمال': '',
    various: '', misc: '', miscellaneous: '', 'متنوعة': '', 'متفرقة': '',
};

const lev = (a: string, b: string): number => {
    if (a === b) return 0;
    if (!a.length || !b.length) return Math.max(a.length, b.length);
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i += 1) {
        const cur = [i];
        for (let j = 1; j <= b.length; j += 1) {
            cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
        prev = cur;
    }
    return prev[b.length];
};

const secTokens = (name: string): string[] => cleanSecName(name).toLowerCase().split(' ').map((t) => (SEC_SYN[t] !== undefined ? SEC_SYN[t] : t)).filter(Boolean);

export function unifySections(names: string[]): Map<string, string> {
    const counts = new Map<string, number>();
    names.forEach((n) => { const c = cleanSecName(n); if (c) counts.set(c, (counts.get(c) || 0) + 1); });
    // الأشهر الأول عشان الاسم اللي بيتكرر أكتر يبقى هو المرجع
    const list = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).map(([n]) => n);
    const sameRoot = (a: string, b: string) => {
        if (a === b) return true;
        if (a.length < 5 || b.length < 5) return false;
        const n = Math.min(a.length, b.length);
        let i = 0;
        while (i < n && a[i] === b[i]) i += 1;
        return i >= 5;
    };
    const canon = new Map<string, string>();
    const groups: { rep: string; toks: string[] }[] = [];
    list.forEach((name) => {
        const toks = secTokens(name);
        const hit = groups.find((g) => {
            if (!toks.length || !g.toks.length) return false;
            // كلمات زيادة عامة بس (Works / General / أعمال): نفس القسم
            if (toks.join(' ') === g.toks.join(' ')) return true;
            if (toks.length !== g.toks.length) return false;
            // نفس عدد الكلمات: كلمة واحدة مختلفة بجذر واحد أو بمسافة تعديل 1
            const diffAt = toks.map((x, i) => (x === g.toks[i] ? -1 : i)).filter((i) => i >= 0);
            if (diffAt.length !== 1) return false;
            const i = diffAt[0];
            return sameRoot(toks[i], g.toks[i]) || lev(toks[i], g.toks[i]) <= 1;
        }) || groups.find((g) => Math.min(toks.join(' ').length, g.toks.join(' ').length) >= 8 && lev(toks.join(' '), g.toks.join(' ')) <= 2);
        if (hit) { canon.set(name, hit.rep); return; }
        groups.push({ rep: name, toks });
        canon.set(name, name);
    });
    return canon;
}

// خطة دمج أسماء الأقسام المتشابهة في مشروع موجود: مين هيدخل في مين وكام بند
export function sectionMergePlan(items: { sec?: string }[]): { from: string; to: string; n: number }[] {
    const canon = unifySections(items.map((i) => i.sec || ''));
    const agg = new Map<string, { from: string; to: string; n: number }>();
    items.forEach((i) => {
        const raw = cleanSecName(i.sec || '');
        if (!raw) return;
        const to = canon.get(raw) || raw;
        if (to === raw) return;
        const key = `${raw}→${to}`;
        const cur = agg.get(key) || { from: raw, to, n: 0 };
        cur.n += 1;
        agg.set(key, cur);
    });
    return [...agg.values()].sort((a, b) => b.n - a.n);
}

// بتنفّذ الخطة على مشروع قائم (بتتنادى بزرار، مش تلقائي)
export function applySectionMerge(project: Project): { project: Project; merges: { from: string; to: string; n: number }[] } {
    const merges = sectionMergePlan(project.items);
    if (!merges.length) return { project, merges };
    const canon = unifySections(project.items.map((i) => i.sec || ''));
    const items = project.items.map((it) => {
        const raw = cleanSecName(it.sec || '');
        if (!raw) return it;
        const to = canon.get(raw) || raw;
        return to === raw ? it : { ...it, sec: to };
    });
    return { project: { ...project, items }, merges };
}

export function importProjectFile(filename: string, text: string): Imported {
    if (!text || !text.trim()) throw new Error('الملف فاضي (0 بايت أو من غير محتوى)، فمفيش حاجة تتستورد.');
    if (/\.xer$/i.test(filename) || text.startsWith('ERMHDR')) return importXer(text);
    return importMspdi(text);
}
export { fmtISO };

// فحص ملف التصدير قبل التنزيل: الحقول الإلزامية + إعادة استيراد نفس الملف ومقارنة العدد والعلاقات.
export function validateExport(kind: 'xml' | 'xer', text: string, project: Project): { ok: boolean; problems: string[]; items: number; links: number; notes?: string[]; saved?: number; effective?: number; dates?: number } {
    const problems: string[] = [];
    const wantItems = project.items.length;
    try {
        if (kind === 'xml') {
            const doc = new DOMParser().parseFromString(text, 'application/xml');
            if (doc.getElementsByTagName('parsererror').length) problems.push('XML غير صالح');
            const allTasks = Array.from(doc.getElementsByTagName('Task')).filter((t) => (t.getElementsByTagName('UID')[0]?.textContent || '') !== '0');
            const tasks = allTasks.filter((t) => (t.getElementsByTagName('Summary')[0]?.textContent || '') !== '1');
            const uids = new Set(allTasks.map((t) => t.getElementsByTagName('UID')[0]?.textContent || ''));
            let missing = 0; let badPred = 0;
            tasks.forEach((t) => {
                ['UID', 'Name', 'Start', 'Finish', 'Duration'].forEach((tag) => { if (!(t.getElementsByTagName(tag)[0]?.textContent || '').trim()) missing += 1; });
                Array.from(t.getElementsByTagName('PredecessorLink')).forEach((l) => { if (!uids.has(l.getElementsByTagName('PredecessorUID')[0]?.textContent || '')) badPred += 1; });
            });
            if (missing) problems.push(`${missing} حقل إلزامي ناقص (UID/Name/Start/Finish/Duration)`);
            if (badPred) problems.push(`${arRel(badPred)} بتشاور على بند مش موجود`);
            if (!doc.getElementsByTagName('Resource').length || !doc.getElementsByTagName('Assignment').length) problems.push('الموارد أو التخصيصات ناقصة في الملف');
            if (tasks.some((t) => !t.getElementsByTagName('Baseline').length)) problems.push('بند من غير Baseline');
            if (tasks.length < wantItems) problems.push('عدد البنود في الملف أقل من المشروع');
        } else {
            ['%T\tTASK', '%T\tTASKPRED', '%T\tPROJECT', '%T\tRSRC', '%T\tTASKRSRC'].forEach((t) => { if (!text.includes(t)) problems.push(`جدول ${t.slice(3)} ناقص في ملف XER`); });
        }
        // عقد متوقّع مستقل: بيتبني من الشبكة الفعّالة في الجدول المحسوب، مش من اللي الكاتب كتبه. لو الكاتب نسي رابط فعّال،
        // العقد بيطلبه والفحص بيرفض.
        const { schedule: sch0 } = ordered(project);
        const projIds = new Set(project.items.map((it) => it.id));
        const adj = adjustIds(sch0.items);
        const allIds = new Set(sch0.items.map((it) => it.id));
        // قرار التكامل 2026-12-18: المعلمان المحسوبان (__start/__finish) مش بيتصدّروا أصلًا
        // (ordered بيستثنيهم) وبيتولّدوا من جديد عند الاستيراد/الحساب، فالمتوقع = بنود المشروع بس.
        // هوية ثابتة: الناقل g=boq بيشيل رقم البند في المشروع (ord) والاستيراد بيرتّب عليه.
        const isSynth = (id: string) => id === '__start' || id === '__finish';
        const synthExp = sch0.items.filter((it) => isSynth(it.id));
        const expOrder = project.items.map((it) => ({ id: it.id, name: it.name, code: it.code || '' }));
        const back = kind === 'xml' ? importMspdi(text) : importXer(text);
        const gotItems = back.project.items.length;
        if (gotItems !== expOrder.length) problems.push(`إعادة الاستيراد رجّعت ${arBand(gotItems)} والمتوقع ${arBand(expOrder.length)} (بنود المشروع بس — المعالم المحسوبة مش بتتصدّر)`);
        const map = new Map<string, string>(); const mapBack = new Map<string, string>();
        let identityBad = 0;
        if (gotItems === expOrder.length) {
            back.project.items.forEach((b, k) => {
                const e = expOrder[k];
                if (b.name !== e.name || (b.code || '') !== e.code) identityBad += 1;
                map.set(e.id, b.id); mapBack.set(b.id, e.id);
            });
            if (identityBad) problems.push(`${identityBad} بند اتغيّر اسمه أو رمزه بعد إعادة الاستيراد`);
        }
        const keyOf = (s0: string, p0: string, t: string, l: number) => `${s0}<-${p0}|${t}|${Math.round(l * 100) / 100}`;
        const want = new Map<string, number>();
        let wantLinks = 0;
        sch0.items.filter((it) => !isSynth(it.id)).forEach((it) => effPreds(it, allIds, adj).filter((pr) => !isSynth(pr.id)).forEach((pr) => { const k = keyOf(it.id, pr.id, pr.type, pr.lag || 0); want.set(k, (want.get(k) || 0) + 1); wantLinks += 1; }));
        const got = new Map<string, number>();
        let gotLinks = 0;
        back.project.items.forEach((b) => (b.preds || []).forEach((pr) => { const sId = mapBack.get(b.id); const pId = mapBack.get(pr.id); if (!sId || !pId) return; const k = keyOf(sId, pId, pr.type, pr.lag || 0); got.set(k, (got.get(k) || 0) + 1); gotLinks += 1; }));
        let lost = 0; let extra = 0;
        want.forEach((n, k) => { const m = got.get(k) || 0; if (m < n) lost += n - m; });
        got.forEach((n, k) => { const m = want.get(k) || 0; if (m < n) extra += n - m; });
        if (lost) problems.push(`${arRel(lost)} فعّالة مكتوبة في الجدول ومارجعتش بعد إعادة الاستيراد`);
        if (extra) problems.push(`${arRel(extra)} رجعت بعد إعادة الاستيراد ومش في الشبكة الفعّالة`);
        // تواريخ الأنشطة: الجدول المحسوب من الملف المعاد استيراده لازم يطلع نفس البداية والنهاية لكل بند
        let dateDiff = 0; let dateCmp = 0;
        if (gotItems === expOrder.length && !identityBad) {
            try {
                setHolidays(effectiveHolidays(back.project));
                const sch1 = applyCalDates(back.project, compute(back.project));
                const by1 = new Map(sch1.items.map((it) => [it.id, it] as [string, typeof it]));
                sch0.items.filter((a0) => projIds.has(a0.id)).forEach((a0) => { const bId = map.get(a0.id); const b1 = bId ? by1.get(bId) : undefined; if (!b1) return; dateCmp += 1; if (a0.es !== b1.es || a0.ef !== b1.ef) dateDiff += 1; });
            } finally { setHolidays(effectiveHolidays(project)); }
            if (dateDiff) problems.push(`${dateDiff} بند من ${dateCmp} تواريخه (بداية/نهاية) اختلفت بعد إعادة الاستيراد`);
        }
        // الفرق المقصود بين المحفوظ والفعّال: بيتعرض للمستخدم بالعدد قبل التنزيل، ومش بيمرّر أي فرق خارج الفئات دي
        const savedLinks = project.items.reduce((c, it) => c + (it.preds || []).filter((q) => projIds.has(q.id)).length, 0);
        const adjLinks = project.items.reduce((c, it) => c + (it.preds || []).filter((q) => projIds.has(q.id) && (adj.has(it.id) || adj.has(q.id))).length, 0);
        const inferred = sch0.items.filter((it) => projIds.has(it.id) && (it.preds || []).some((q) => q.inferred)).length;
        const notes: string[] = [];
        if (adjLinks) notes.push(`${arRel(adjLinks)} على صفوف علاوة (تعديل سعري، مش أنشطة) ما اتكتبتش في الملف لأنها مش داخلة في حساب الجدول`);
        if (inferred) notes.push(`${arRel(inferred)} مستنتجة من ترتيب القسم ما اتكتبتش في الملف — ثبّتها صراحة من محرر العلاقات لو عايزها تتصدّر`);
        notes.push('ملحوظة صيغة: MSPDI/XER ما بيحفظوش حالة العلاقة ولا مصدرها — الشغّالة بتتصدّر رابط حقيقي، والمقترحة/المرفوضة بتتساب، وإعادة الاستيراد بترجعها من الملف من غير حالة جدول.');
        if (synthExp.length) notes.push('معلما بداية/تسليم المشروع المحسوبان مش داخلين الملف — بيتولّدوا من جديد عند الاستيراد');
        return { ok: !problems.length, problems, items: gotItems, links: gotLinks, notes, saved: savedLinks, effective: wantLinks, dates: dateCmp };
    } catch (e) {
        problems.push('فشل فحص الملف: ' + String((e as Error).message || e));
        return { ok: false, problems, items: 0, links: 0 };
    }
}
