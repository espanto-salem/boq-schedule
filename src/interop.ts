// MS Project (MSPDI XML) and Primavera P6 (XER) import and export.
import { effectiveHolidays } from './egHolidays';
import { costOf, todayISO } from './analysis';
import { TRADE_LABEL, arRel, arBand } from './boq';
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
    const items = schedule.items.slice().sort((a, b) => a.es - b.es || a.stage - b.stage);
    return { schedule, items };
}

const TYPE_TO_MSP: Record<LinkType, number> = { FF: 0, FS: 1, SF: 2, SS: 3 };
// خرائط أنواع القيود بين P6 وMS Project (MSP: 1=ALAP, 2=MSO, 3=MFO, 4=MSOA, 5=SNLT, 6=MEOA, 7=FNLT)
const MSP_CSTR_TYPE: Record<number, string> = { 1: 'CS_ALAP', 2: 'CS_MSO', 3: 'CS_MFO', 4: 'CS_MSOA', 5: 'CS_SNLT', 6: 'CS_MEOA', 7: 'CS_FNLT' };
const MSP_CSTR_CODE: Record<string, number> = { CS_ALAP: 1, CS_MSO: 2, CS_MFO: 3, CS_MSOA: 4, CS_MSOB: 4, CS_SNLT: 5, CS_MEOA: 6, CS_MEOB: 7, CS_FNLT: 7 };
const MSP_TO_TYPE: LinkType[] = ['FF', 'FS', 'SF', 'SS'];

// ---------------- MSPDI export ----------------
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
    const calDefs: { c: Calendar; uid: number }[] = projCals.map((c, i) => ({ c, uid: i + 1 }));
    const needDef = !projCals.length || items.some((it) => !it.cal || !usedIds.has(String(it.cal)));
    if (needDef) calDefs.push({ c: { id: '__def', name: 'Standard', weekend: project.weekend, holidays: effectiveHolidays(project), hoursPerDay: DAY_H }, uid: projCals.length + 1 });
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
        return `<Baseline><Number>0</Number><Start>${stamp(st, '08:00:00')}</Start><Finish>${stamp(fin, '17:00:00')}</Finish><Duration>PT${item.dur * DAY_H}H0M0S</Duration><DurationFormat>7</DurationFormat><Cost>${c}</Cost></Baseline>`;
    };
    const trades = Array.from(new Set(items.map((item) => item.trade)));
    const resources = trades.map((t, i) => `<Resource><UID>${i + 1}</UID><ID>${i + 1}</ID><Name>${esc('عمالة ' + (TRADE_LABEL[t] || t))}</Name><Type>1</Type><IsNull>0</IsNull><MaxUnits>${Math.max(1, ...items.filter((x) => x.trade === t).map((x) => x.crew || 1))}</MaxUnits></Resource>`).join('');
    const assignments = items.map((item, i) => `<Assignment><UID>${i + 1}</UID><TaskUID>${uid.get(item.id)}</TaskUID><ResourceUID>${trades.indexOf(item.trade) + 1}</ResourceUID><Cost>${Math.round(costOf(item))}</Cost><Units>${item.crew || 1}</Units></Assignment>`).join('');
    const tasks = items.map((item, i) => {
        const lagHrsOf = (p: { lag?: number; lagH?: number }) => { const base = (p.lag || 0) * hpdM(item); return typeof p.lagH === 'number' && Math.abs(p.lagH - base) < 0.01 ? p.lagH : base; };
        const preds = (item.preds || []).filter((p) => uid.has(p.id)).map((p) => `<PredecessorLink><PredecessorUID>${uid.get(p.id)}</PredecessorUID><Type>${TYPE_TO_MSP[p.type] ?? 1}</Type><CrossProject>0</CrossProject><LinkLag>${Math.round(lagHrsOf(p) * 600)}</LinkLag><LagFormat>7</LagFormat></PredecessorLink>`).join('');
        const o = outline.get(item.id) as { uid: number; on: string; lvl: number; firstOf?: string };
        let sumXml = '';
        if (o.firstOf) { const g = items.filter((x) => (x.sec || '').trim() === o.firstOf); const so = outline.get('sum:' + o.firstOf) as { uid: number; on: string }; const sMin = Math.min(...g.map((x) => startOf(x).getTime())); const sMax = Math.max(...g.map((x) => finishOf(x).getTime())); const esMin = Math.min(...g.map((x) => x.es)); const efMax = Math.max(...g.map((x) => x.ef)); sumXml = `<Task><UID>${so.uid}</UID><ID>${so.uid}</ID><Name>${esc(o.firstOf)}</Name><Type>1</Type><IsNull>0</IsNull><WBS>${so.on}</WBS><OutlineNumber>${so.on}</OutlineNumber><OutlineLevel>1</OutlineLevel><Priority>500</Priority><Start>${stamp(new Date(sMin), '08:00:00')}</Start><Finish>${stamp(new Date(sMax), '17:00:00')}</Finish><Duration>PT${Math.max(0, efMax - esMin) * DAY_H}H0M0S</Duration><DurationFormat>7</DurationFormat><Milestone>0</Milestone><Summary>1</Summary></Task>`; }
        return sumXml + `<Task><UID>${o.uid}</UID><ID>${o.uid}</ID><Name>${esc(item.name)}</Name><Type>1</Type><IsNull>0</IsNull><WBS>${esc(item.code || String(i + 1))}</WBS><OutlineNumber>${o.on}</OutlineNumber><OutlineLevel>${o.lvl}</OutlineLevel><Priority>500</Priority><Start>${stamp(startOf(item), '08:00:00')}</Start><Finish>${stamp(finishOf(item), '17:00:00')}</Finish><Duration>PT${hrsM(item)}H0M0S</Duration><DurationFormat>7</DurationFormat><Milestone>${item.dur === 0 ? 1 : 0}</Milestone><Summary>0</Summary><Critical>${item.critical ? 1 : 0}</Critical>${xmlMoney(item, startOf(item))}<ConstraintType>${item.cstr ? (MSP_CSTR_CODE[(item.cstrType || '').toUpperCase()] || (item.cstrOn ? 2 : 4)) : 0}</ConstraintType><CalendarUID>${calUidOf(item)}</CalendarUID>${item.cstr ? `<ConstraintDate>${item.cstr}T08:00:00</ConstraintDate>` : ''}${preds}${item.msKind ? `<ExtendedAttribute><FieldID>188743731</FieldID><Value>g=ms:${item.msKind}</Value></ExtendedAttribute>` : ''}<ExtendedAttribute><FieldID>188743731</FieldID><Value>g=boq:${boqPack(project.items.find((x) => x.id === item.id) || item, project.items.findIndex((x) => x.id === item.id))}</Value></ExtendedAttribute>${xmlBaseline(item, startOf(item), finishOf(item))}</Task>`;
    }).join('');
    const summary = `<Task><UID>0</UID><ID>0</ID><Name>${esc(name)}</Name><Type>1</Type><IsNull>0</IsNull><OutlineNumber>0</OutlineNumber><OutlineLevel>0</OutlineLevel><Start>${stamp(projStart, '08:00:00')}</Start><Finish>${stamp(projFinish, '17:00:00')}</Finish><Duration>PT${schedule.total * DAY_H}H0M0S</Duration><DurationFormat>7</DurationFormat><Summary>1</Summary><ExtendedAttribute><FieldID>188743731</FieldID><Value>g=lagCal:${project.lagCal || 'succ'}</Value></ExtendedAttribute></Task>`;
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Project xmlns="http://schemas.microsoft.com/project"><SaveVersion>14</SaveVersion><Name>${esc(name)}.xml</Name><Title>${esc(name)}</Title><CreationDate>${new Date().toISOString().slice(0, 19)}</CreationDate><ScheduleFromStart>1</ScheduleFromStart><StartDate>${stamp(projStart, '08:00:00')}</StartDate><FinishDate>${stamp(projFinish, '17:00:00')}</FinishDate><CurrencyDigits>0</CurrencyDigits><CurrencySymbol>ج.م</CurrencySymbol><CurrencyCode>EGP</CurrencyCode><CurrencySymbolPosition>1</CurrencySymbolPosition><CalendarUID>${defUid}</CalendarUID><DefaultStartTime>08:00:00</DefaultStartTime><DefaultFinishTime>17:00:00</DefaultFinishTime><MinutesPerDay>${Math.round(defHpd * 60)}</MinutesPerDay><MinutesPerWeek>${Math.round(defHpd * 5 * 60)}</MinutesPerWeek><DaysPerMonth>20</DaysPerMonth><DurationFormat>7</DurationFormat><ExtendedAttributes><ExtendedAttribute><FieldID>188743731</FieldID><FieldName>Text1</FieldName><Alias>gadwal</Alias></ExtendedAttribute></ExtendedAttributes><Calendars>${calendarsXml}</Calendars><Tasks>${summary}${tasks}</Tasks><Resources>${resources}</Resources><Assignments>${assignments}</Assignments></Project>`;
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
function finishImport(name: string, start: string, weekend: number[], holidays: string[], rows: { key: string; name: string; days: number; startISO: string; endISO?: string; preds: { key: string; type: LinkType; lag: number; lagH?: number }[]; milestone: boolean; ord?: number; boq?: Record<string, unknown>; code?: string; cal?: string; hrs?: number; cstr?: string; cstrOn?: boolean; cstrType?: string; msKind?: 'S' | 'F'; cost?: number; sec?: string; progress?: number; actStart?: string; actEnd?: string }[], notes: string[], calendars?: Calendar[], lagCal?: 'pred' | '24h'): Imported {
    const project: Project = { ...emptyProject(), start, weekend, holidays, holidayPack: { on: false, off: [], opt: [] }, ...(calendars && calendars.length ? { calendars } : {}), ...(lagCal ? { lagCal } : {}) };
    setHolidays(holidays);
    const ids = new Map<string, string>();
    rows.forEach((row, i) => ids.set(row.key, `m${i.toString(36)}${Math.random().toString(36).slice(2, 5)}`));
    let restored = 0;
    let boqBroken = 0;
    const items: Item[] = rows.map((row) => {
        const trade = guessTrade(row.name) || 'civil';
        const hasPreds = row.preds.some((p) => ids.has(p.key) && p.key !== row.key);
        const pin = !hasPreds && row.startISO ? Math.max(0, workIndexFor(start, row.startISO, weekend)) : 0;
        const base: Item = {
            id: ids.get(row.key) as string, code: row.code || '', trade, name: row.name, unit: 'مهمة', sec: row.sec || '', ...(row.startISO ? { fileStart: row.startISO } : {}), ...(row.endISO ? { fileEnd: row.endISO } : {}),
            // U-1: التكلفة اللي في الملف بترجع كسعر إجمالي للبند (كمية 1 × سعر = تكلفة البند)
            qty: 1, rate: Number(row.cost) > 0 ? Math.round(Number(row.cost)) : 0, crew: 1, prod: 1,
            stage: guessStage(row.name, trade), manual: Math.max(0, row.days), manualSet: true, pin,
            preds: row.preds.filter((p) => ids.has(p.key) && p.key !== row.key).map((p) => ({ id: ids.get(p.key) as string, type: p.type, lag: p.lag, ...(p.lagH !== undefined ? { lagH: p.lagH } : {}) })), cal: row.cal, ...(row.hrs !== undefined ? { hrs: row.hrs } : {}), cstr: row.cstr, ...(row.cstrOn && row.cstr ? { cstrOn: true } : {}), ...(row.cstrType ? { cstrType: row.cstrType } : {}), ...(row.msKind ? { msKind: row.msKind } : {}),
            // الإنجاز المسجّل في الملف بيرجع زي ما هو — استيراد بيمسح الإنجاز معناه ضياع شغل المستخدم
            ...(row.progress !== undefined ? { progress: row.progress } : {}),
            ...(row.actStart ? { actStart: row.actStart } : {}),
            ...(row.actEnd ? { actEnd: row.actEnd } : {}),
        };
        if (row.boq) { restored += 1; const merged = { ...base, ...(row.boq as Partial<Item>) } as unknown as Record<string, unknown>; BOQ_KEYS.forEach((k) => { if (!(k in (row.boq as object))) delete merged[k]; }); return merged as unknown as Item; }
        return base;
    });
    // أمانة الاستيراد: أي علاقة اتشالت أو اتغيّرت لازم تتقال بالعدد
    let selfRel = 0; let missingRel = 0;
    rows.forEach((row) => row.preds.forEach((p) => { if (p.key === row.key) selfRel += 1; else if (!ids.has(p.key)) missingRel += 1; }));
    if (selfRel) notes.push(`${selfRel} علاقة بند بيشاور على نفسه اتشالت من الاستيراد.`);
    if (missingRel) notes.push(`${missingRel} علاقة بتشاور على بند مش موجود في الملف اتشالت من الاستيراد.`);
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

const TASK_FIELDS = [
    'task_id', 'proj_id', 'wbs_id', 'clndr_id', 'phys_complete_pct', 'rev_fdbk_flag', 'est_wt', 'lock_plan_flag', 'auto_compute_act_flag', 'complete_pct_type', 'task_type', 'duration_type', 'status_code', 'task_code', 'task_name', 'rsrc_id', 'total_float_hr_cnt', 'free_float_hr_cnt', 'remain_drtn_hr_cnt', 'act_work_qty', 'remain_work_qty', 'target_work_qty', 'target_drtn_hr_cnt', 'target_equip_qty', 'act_equip_qty', 'remain_equip_qty', 'cstr_date', 'act_start_date', 'act_end_date', 'late_start_date', 'late_end_date', 'expect_end_date', 'early_start_date', 'early_end_date', 'restart_date', 'reend_date', 'target_start_date', 'target_end_date', 'rem_late_start_date', 'rem_late_end_date', 'cstr_type', 'priority_type', 'suspend_date', 'resume_date', 'float_path', 'float_path_order', 'guid', 'tmpl_guid', 'cstr_date2', 'cstr_type2', 'driving_path_flag', 'act_this_per_work_qty', 'act_this_per_equip_qty', 'external_early_start_date', 'external_late_end_date', 'create_date', 'update_date', 'create_user', 'update_user', 'location_id'];

export function exportXer(project: Project, name: string): string {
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
    const calRow = (c: { id: string; name: string; hrs?: { dow: Record<string, [number, number][]>; exc: Record<string, [number, number][]> }; weekend: number[]; holidays: string[]; hoursPerDay: number }, def: boolean): (string | number)[] => {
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
        return [c.id === '__def' ? defId : c.id, def ? 'Y' : 'N', c.name || 'Standard', '', '', today, 'CA_Base', hpd, hpd * 5, hpd * 21, hpd * 260, 'N', data];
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
    const out = [
        `ERMHDR\t8.4\t${today}\tProject\tadmin\tadmin\tdbxDatabaseNoName\tProject Management\tEGP`,
        T('CURRTYPE', ['curr_id', 'decimal_digit_cnt', 'curr_symbol', 'decimal_symbol', 'digit_group_symbol', 'pos_curr_fmt_type', 'neg_curr_fmt_type', 'curr_type', 'curr_short_name', 'group_digit_cnt', 'base_exch_rate'], [[1, 2, 'ج.م', '.', ',', '#1.1', '(#1.1)', 'Egyptian Pound', 'EGP', 3, 1]]),
        T('CALENDAR', ['clndr_id', 'default_flag', 'clndr_name', 'proj_id', 'base_clndr_id', 'last_chng_date', 'clndr_type', 'day_hr_cnt', 'week_hr_cnt', 'month_hr_cnt', 'year_hr_cnt', 'rsrc_private', 'clndr_data'], calRows),
        T('PROJECT', ['proj_id', 'fy_start_month_num', 'rsrc_self_add_flag', 'allow_complete_flag', 'rsrc_multi_assign_flag', 'checkout_flag', 'project_flag', 'step_complete_flag', 'cost_qty_recalc_flag', 'batch_sum_flag', 'name_sep_char', 'def_complete_pct_type', 'proj_short_name', 'acct_id', 'orig_proj_id', 'source_proj_id', 'base_type_id', 'clndr_id', 'sum_base_proj_id', 'task_code_base', 'task_code_step', 'priority_num', 'wbs_max_sum_level', 'strgy_priority_num', 'last_checksum', 'critical_drtn_hr_cnt', 'def_cost_per_qty', 'last_recalc_date', 'plan_start_date', 'plan_end_date', 'scd_end_date', 'add_date', 'last_tasksum_date', 'fcst_start_date', 'def_duration_type', 'task_code_prefix', 'guid', 'def_qty_type', 'add_by_name', 'web_local_root_path', 'proj_url', 'def_rate_type', 'add_act_remain_flag', 'act_this_per_link_flag', 'def_task_type', 'act_pct_link_flag', 'critical_path_type', 'task_code_prefix_flag', 'def_rollup_dates_flag', 'use_project_baseline_flag', 'rem_target_link_flag', 'reset_planned_flag', 'allow_neg_act_flag', 'sum_assign_level', 'last_fin_dates_id', 'last_baseline_update_date', 'cr_external_key', 'apply_actuals_date', 'location_id', 'loaded_scope_level', 'export_flag', 'new_fin_dates_id', 'baselines_to_export', 'baseline_names_to_export', 'next_data_date', 'close_period_flag', 'sum_refresh_date', 'trsrcsum_loaded'],
            [[1, 1, 'Y', 'N', 'Y', 'N', 'Y', 'N', 'N', 'Y', '.', 'CP_Drtn', name.slice(0, 40), '', '', '', '', 1, '', 1000, 10, 10, 2, 500, '', 0, 0, today + ' 00:00', xerDate(projStart, '08:00'), xerDate(projFinish, '17:00'), xerDate(projFinish, '17:00'), today + ' 00:00', '', '', 'DT_FixedDUR2', 'A', '', 'QT_Hour', 'admin', '', '', 'COST_PER_QTY', 'N', 'N', 'TT_Task', 'N', 'CT_TotFloat', 'Y', 'N', 'Y', 'N', 'N', 'N', 2, '', '', '', '', '', 2, 'Y', '', '', '', '', 'N', '', 'N']]),
        T('PROJWBS', ['wbs_id', 'proj_id', 'obs_id', 'seq_num', 'est_wt', 'proj_node_flag', 'sum_data_flag', 'status_code', 'wbs_short_name', 'wbs_name', 'phase_id', 'parent_wbs_id', 'ev_user_pct', 'ev_etc_user_value', 'orig_cost', 'indep_remain_total_cost', 'ann_dscnt_rate_pct', 'dscnt_period_type', 'indep_remain_work_qty', 'anticip_start_date', 'anticip_end_date', 'ev_compute_type', 'ev_etc_compute_type', 'guid', 'tmpl_guid', 'plan_open_state'], [[1, 1, '', 0, 1, 'Y', 'N', 'WS_Open', name.slice(0, 20), name, '', '', 6, 0.88, 0, 0, '', '', 0, '', '', 'EC_Cmp_pct', 'EE_Rem_hr', '', '', '']].concat(xSecs.map((sc, k) => [k + 2, 1, '', k + 1, 1, 'N', 'N', 'WS_Open', 'S' + (k + 1), sc, '', 1, 6, 0.88, 0, 0, '', '', 0, '', '', 'EC_Cmp_pct', 'EE_Rem_hr', '', '', '']))),
        T('TASK', TASK_FIELDS,
            items.map((item, i) => {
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
                    // ع-3: لو الفلوت سالب، LS الحقيقي قبل بداية المشروع — بنستخدم lateStartISO المحسوب بدقة بدل ما يتقص عند البداية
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
                    create_date: today + ' 00:00', update_date: today + ' 00:00', create_user: 'admin', update_user: 'admin', location_id: '',
                };
                return TASK_FIELDS.map((f) => row[f] ?? '');
            })),
        T('TASKPRED', ['task_pred_id', 'task_id', 'pred_task_id', 'proj_id', 'pred_proj_id', 'pred_type', 'lag_hr_cnt', 'comments', 'float_path', 'aref', 'arls'],
            items.flatMap((item) => (item.preds || []).filter((p) => taskId.has(p.id)).map((p) => [0, taskId.get(item.id) as number, taskId.get(p.id) as number, 1, 1, XER_PRED[p.type] || 'PR_FS', (typeof p.lagH === 'number' && Math.abs(p.lagH / hpdOf(item) - (p.lag || 0)) < 0.01 ? p.lagH : (p.lag || 0) * hpdOf(item)), '', '', '', ''])).map((row, i) => { row[0] = 5000 + i; return row; })),
        T('UDFTYPE', ['udf_type_id', 'table_name', 'udf_type_name', 'udf_type_label', 'logical_data_type', 'super_flag'], [[9001, 'TASK', 'gadwal_boq', 'Gadwal BOQ', 'FT_TEXT', 'N']]),
        T('UDFVALUE', ['udf_type_id', 'fk_id', 'proj_id', 'udf_date', 'udf_number', 'udf_text', 'udf_code_id'], items.map((item) => [9001, taskId.get(item.id) as number, 1, '', '', 'g=boq:' + boqPack(project.items.find((x) => x.id === item.id) || item, project.items.findIndex((x) => x.id === item.id)), ''])),
        T('SCHEDOPTIONS', ['schedoptions_id', 'proj_id', 'sched_calendar_on_relationship_lag'], [[1, 1, project.lagCal === 'pred' ? 'rcal_Predecessor' : project.lagCal === '24h' ? 'rcal_24Hour' : 'rcal_Successor']]),
        T('RSRC', ['rsrc_id', 'parent_rsrc_id', 'clndr_id', 'rsrc_name', 'rsrc_short_name', 'rsrc_type', 'active_flag', 'max_qty_per_hr'],
            xTrades.map((t, i) => [i + 1, '', 1, 'عمالة ' + (TRADE_LABEL[t] || t), 'R' + (i + 1), 'RT_Labor', 'Y', Math.max(1, ...items.filter((x) => x.trade === t).map((x) => x.crew || 1))])),
        T('TASKRSRC', ['taskrsrc_id', 'task_id', 'proj_id', 'rsrc_id', 'remain_qty', 'target_qty', 'target_cost', 'act_reg_cost', 'target_start_date', 'target_end_date'],
            items.map((item, i) => [i + 1, taskId.get(item.id) as number, 1, xTrades.indexOf(item.trade) + 1, (item.crew || 1) * item.dur * DAY_H, (item.crew || 1) * item.dur * DAY_H, Math.round(costOf(item)), Math.round(costOf(item) * Math.max(0, Math.min(100, Number(item.progress) || 0)) / 100), xerDate(startOf(item), '08:00'), xerDate(finishOf(item), '17:00')])),
        '%E',
    ];
    // قرار المنتج 3: الرقمين المؤكد والتقديري مسجلين جوّه الملف نفسه (WBS memo — بتظهر في بريمافيرا)،
    // وممنوع رقم واحد يبان كأنه نهائي
    const xSplit = (() => { let conf = 0, est = 0, none = 0; project.items.forEach((it) => { const v = (it.qty || 0) * (it.rate || 0); if (!(it.rate > 0)) none += 1; else if (it.rateSrc === 'file' || it.rateSrc === 'manual') conf += v; else est += v; }); return { conf, est, none }; })();
    const xNum = (v: number) => Math.round(v).toLocaleString('en-US');
    out.push(
        T('MEMOTYPE', ['memo_type_id', 'seq_num', 'eps_flag', 'proj_flag', 'wbs_flag', 'task_flag', 'memo_type'], [[1, 2600, 'N', 'Y', 'Y', 'N', 'Cost Breakdown']]),
        T('WBSMEMO', ['wbs_memo_id', 'proj_id', 'memo_type_id', 'wbs_id', 'wbs_memo'], [[1, 1, 1, 1, `<HTML><BODY><P>التكلفة المؤكدة: ${xNum(xSplit.conf)} EGP</P><P>التكلفة التقديرية: ${xNum(xSplit.est)} EGP</P>${xSplit.none ? `<P>${xSplit.none} بند بلا سعر (مش داخل الإجمالي)</P>` : ''}</BODY></HTML>`]]),
    );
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
export function validateExport(kind: 'xml' | 'xer', text: string, project: Project): { ok: boolean; problems: string[]; items: number; links: number } {
    const problems: string[] = [];
    const wantItems = project.items.length;
    const wantLinks = project.items.reduce((s, it) => s + it.preds.filter((p) => project.items.some((o) => o.id === p.id)).length, 0);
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
            if (badPred) problems.push(`${badPred} علاقة بتشاور على بند مش موجود`);
            if (!doc.getElementsByTagName('Resource').length || !doc.getElementsByTagName('Assignment').length) problems.push('الموارد أو التخصيصات ناقصة في الملف');
            if (tasks.some((t) => !t.getElementsByTagName('Baseline').length)) problems.push('بند من غير Baseline');
            if (tasks.length < wantItems) problems.push('عدد البنود في الملف أقل من المشروع');
        } else {
            ['%T\tTASK', '%T\tTASKPRED', '%T\tPROJECT', '%T\tRSRC', '%T\tTASKRSRC'].forEach((t) => { if (!text.includes(t)) problems.push(`جدول ${t.slice(3)} ناقص في ملف XER`); });
        }
        const back = kind === 'xml' ? importMspdi(text) : importXer(text);
        const gotItems = back.project.items.length;
        const gotLinks = back.project.items.reduce((s, it) => s + it.preds.length, 0);
        if (gotItems !== wantItems) problems.push(`إعادة الاستيراد رجّعت ${gotItems} بند بدل ${wantItems}`);
        if (gotLinks !== wantLinks) problems.push(`إعادة الاستيراد رجّعت ${gotLinks} علاقة بدل ${wantLinks}`);
        return { ok: !problems.length, problems, items: gotItems, links: gotLinks };
    } catch (e) {
        problems.push('فشل فحص الملف: ' + String((e as Error).message || e));
        return { ok: false, problems, items: 0, links: 0 };
    }
}
