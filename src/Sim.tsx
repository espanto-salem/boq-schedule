// «محاكاة اليوم»: شريط تتمرّج عليه على أيام المشروع، وكل يوم بيقول مين بيبدأ فيه وكام بند شغال.
// مفيش رسوم جدول هنا ومفيش كانفس: كله من بيانات الخطة نفسها، ونفس اليوم بيدي نفس النتيجة دايمًا.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { dateFor, emptyWorkdays, proposeGapClosure, compute, shortName, type GapProposal } from './boq';
import { applyCalDates } from './calplan';
import { crewSizeOf } from './analysis';
import type { Project, Schedule } from './boq';

const WEEKDAY_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTH_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
// أرقام لاتينية زي باقي التطبيق — الأرقام الهندية في الخط ده بتتقرا غلط
const N = (n: number) => Math.round(n).toLocaleString('en-US', { useGrouping: false });
const fmtQty = (n: number) => (n >= 10 ? N(n) : n.toLocaleString('en-US', { maximumFractionDigits: 1 }));
const TRADE_AR: Record<string, string> = { civil: 'أعمال مدنية', arch: 'أعمال معمارية', plumbing: 'أعمال صحية', electrical: 'أعمال كهربائية', mech: 'ميكانيكا وغاز' };
// صيغ الجمع الصح: صفر / واحد / اتنين / ٣-١٠ / ١١+ — كل رقم في الشاشة بيمشي على القاعدة دي
const itemsAr = (n: number) => n === 0 ? 'مفيش بنود' : n === 1 ? 'بند واحد' : n === 2 ? 'بندين' : n <= 10 ? `${N(n)} بنود` : `${N(n)} بند`;
// الأعداد بالمصرى: ١ / ٢ / ٣–١٠ جمع / ١١+ مفرد
const crewsAr = (n: number) => (n === 1 ? 'طقم واحد' : n === 2 ? 'طقمين' : n >= 3 && n <= 10 ? `${N(n)} أطقم` : `${N(n)} طقم`);
const workersAr = (n: number) => (n === 1 ? 'عامل واحد' : n === 2 ? 'عاملين' : n >= 3 && n <= 10 ? `${N(n)} عمال` : `${N(n)} عامل`);
// الليبل مبيشيلش الرقم — الرقم الكبير جنبه هو اللي بيعرضه، وإلا الرقم بيتكرر مرتين
const startsAr = (n: number) => n === 0 ? 'مفيش بند بيبدأ النهارده' : n === 1 ? 'بند واحد بيبدأ النهارده' : n === 2 ? 'بندين بيبدأوا النهارده' : n <= 10 ? 'بنود بتبدأ النهارده' : 'بند بيبدأ النهارده';
const runningAr = (n: number) => n === 0 ? 'مفيش بند شغال في اليوم ده' : n === 1 ? 'بند واحد شغال في اليوم ده' : n === 2 ? 'بندين شغالين في اليوم ده' : n <= 10 ? 'بنود شغالة في اليوم ده' : 'بند شغال في اليوم ده';
const durAr = (n: number) => n === 1 ? 'يوم واحد' : n === 2 ? 'يومين' : n <= 10 ? `${N(n)} أيام` : `${N(n)} يوم`;
const workDaysAr = (n: number) => n === 1 ? 'يوم عمل واحد' : n === 2 ? 'يومين عمل' : n <= 10 ? `${N(n)} أيام عمل` : `${N(n)} يوم عمل`;

interface SimItem { id: string; code: string; name: string; es: number; ef: number; dur: number; critical: boolean }

export function Sim({ project, schedule, onStart, onOpen, onCloseGap }: { project: Project; schedule: Schedule; onStart?: () => void; onOpen?: (id: string) => void; onCloseGap?: (day: number) => void }) {
    // نفس اختيار البنود اللي كان في الفيلم: بيفضل محفوظ على الجهاز، وبيغيّر الأرقام مش الصورة بس
    const pickKey = `gadwal.film.pick:${(project.name || '').slice(0, 80)}:${project.start || ''}`;
    const [picked, setPicked] = useState<string[]>(() => {
        try {
            const raw = localStorage.getItem(pickKey);
            const a = raw ? JSON.parse(raw) : [];
            return Array.isArray(a) ? a.filter((x) => typeof x === 'string') : [];
        } catch { return []; }
    });
    useEffect(() => {
        try {
            if (picked.length) localStorage.setItem(pickKey, JSON.stringify(picked));
            else localStorage.removeItem(pickKey);
        } catch { /* متصفح مقفول التخزين: الاختيار يشتغل للجلسة بس */ }
    }, [picked, pickKey]);
    const [q, setQ] = useState('');
    const [open, setOpen] = useState(false);

    const all = ((schedule.items || []) as unknown as SimItem[]).filter((it) => !String(it.id).startsWith('__'));
    const totalItems = all.length;
    const only = useMemo(() => (picked.length ? new Set(picked) : null), [picked]);
    const items = useMemo(() => all.filter((i) => !only || only.has(i.id)), [all, only]);

    // المحور: أيام المشروع. لو فيه اختيار، المحور بيقف عند آخر بند مختار — الرقم بيوصف اللي بيتعرض
    const total = useMemo(() => {
        const full = Math.max(1, schedule.total || 1);
        if (!only) return full;
        return Math.max(1, Math.min(full, items.reduce((m, b) => Math.max(m, b.ef || 0), 1)));
    }, [schedule, items, only]);

    // كل يوم: البنود اللي بتبدأ فيه، وعدد الشغال فيه — بتتحسب مرة واحدة
    const days = useMemo(() => {
        const start: SimItem[][] = Array.from({ length: total }, () => []);
        const runningItems: SimItem[][] = Array.from({ length: total }, () => []);
        const running = new Array<number>(total).fill(0);
        for (const b of items) {
            const s = Math.min(total - 1, Math.max(0, Math.round(b.es || 0)));
            start[s].push(b);
            // ef نهاية غير شاملة: البند شغال من es لحد ef-1. اليوم اللي بعد نهايته مش شغال فيه
            const a = Math.max(0, Math.min(total - 1, Math.round(b.es || 0)));
            const z = Math.max(0, Math.min(total, Math.round(b.ef || 0)));
            for (let d = a; d < z; d += 1) { running[d] += 1; runningItems[d].push(b); }
        }
        for (const row of start) row.sort((x, y) => (x.code || '').localeCompare(y.code || '') || x.name.localeCompare(y.name));
        return { start, running, runningItems };
    }, [items, total]);

    const [day, setDay] = useState(0);
    useEffect(() => { setDay((d) => Math.max(0, Math.min(total - 1, d))); }, [total]);

    const clamp = (d: number) => Math.max(0, Math.min(total - 1, d));
    const go = (d: number) => { if (!started.current) { started.current = true; onStart?.(); } setDay(clamp(d)); };
    const started = useRef(false);

    const trackRef = useRef<HTMLDivElement | null>(null);
    // عرض الشريط: على الموبايل بنباعد أسماء الشهور أكتر عشان ما تتراكبش
    const [trackW, setTrackW] = useState(0);
    useEffect(() => {
        const el = trackRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return undefined;
        const ro = new ResizeObserver(() => setTrackW(el.getBoundingClientRect().width));
        ro.observe(el);
        setTrackW(el.getBoundingClientRect().width);
        return () => ro.disconnect();
    }, []);
    const dragging = useRef(false);
    // RTL: أول يوم على اليمين
    const fromX = (clientX: number) => {
        const el = trackRef.current;
        if (!el) return 0;
        const r = el.getBoundingClientRect();
        const t = Math.min(1, Math.max(0, (clientX - r.left) / Math.max(1, r.width)));
        return Math.round((1 - t) * (total - 1));
    };
    const pct = total > 1 ? (day / (total - 1)) * 100 : 100;

    const date = dateFor(project.start, day, project.weekend || [5, 6]);
    const dateLabel = `${WEEKDAY_AR[date.getDay()]} ${N(date.getDate())} ${MONTH_AR[date.getMonth()]} ${N(date.getFullYear())}`;
    const starting = days.start[day] || [];
    // الطلب اليومي: كل تخصص شغال النهارده، بأطقمه وعماله وبنوده، وكل بند بكمية يومه
    const demand = useMemo(() => {
        const rows = new Map<string, { trade: string; crews: number; workers: number; items: { id: string; code: string; name: string; perDay: number; unit: string; workers: number }[] }>();
        for (const it of (days.runningItems[day] || [])) {
            const trade = String((it as unknown as { trade?: string }).trade || '');
            const crew = Math.max(1, Math.round((it as unknown as { crew?: number }).crew || 1));
            const size = crewSizeOf(trade);
            const qty = Number((it as unknown as { qty?: number }).qty || 0);
            const dur = Math.max(1, Math.round(it.dur || 1));
            const perDay = qty > 0 ? qty / dur : 0;
            const row = rows.get(trade) || { trade, crews: 0, workers: 0, items: [] };
            row.crews += crew;
            row.workers += crew * size;
            row.items.push({ id: it.id, code: it.code, name: it.name, perDay, unit: String((it as unknown as { unit?: string }).unit || ''), workers: crew * size });
            rows.set(trade, row);
        }
        const list = Array.from(rows.values()).filter((r) => r.items.length);
        list.forEach((r) => r.items.sort((a, b) => b.perDay - a.perDay));
        const totalCrews = list.reduce((n, r) => n + r.crews, 0);
        const totalWorkers = list.reduce((n, r) => n + r.workers, 0);
        return { list, totalCrews, totalWorkers, items: list.reduce((n, r) => n + r.items.length, 0) };
    }, [days, day]);
    const running = days.running[day] || 0;
    const emptyDays = useMemo(() => emptyWorkdays(schedule), [schedule]);
    const closure = useMemo<GapProposal | null>(() => !only && running === 0 && !(days.start[day] || []).length && emptyDays.includes(day)
        ? proposeGapClosure(project, day, p => applyCalDates(p, compute(p)), schedule, emptyDays)
        : null, [only, running, days, day, project, schedule, emptyDays]);
    const gap = closure?.explain;
    const nextStart = useMemo(() => {
        for (let d = day + 1; d < total; d += 1) if ((days.start[d] || []).length) return d;
        return -1;
    }, [days, day, total]);
    const nextLabel = nextStart >= 0 ? (() => {
        const d = dateFor(project.start, nextStart, project.weekend || [5, 6]);
        return `${WEEKDAY_AR[d.getDay()]} ${N(d.getDate())} ${MONTH_AR[d.getMonth()]}`;
    })() : '';

    // شهور المحور: اسم الشهر عند أول يوم فيه
    const allMonths = useMemo(() => {
        const out: { label: string; at: number; day: number }[] = [];
        let last = '';
        for (let d = 0; d < total; d += 1) {
            const dt = dateFor(project.start, d, project.weekend || [5, 6]);
            const key = `${dt.getFullYear()}-${dt.getMonth()}`;
            if (key !== last) { out.push({ label: MONTH_AR[dt.getMonth()], at: total > 1 ? (d / (total - 1)) * 100 : 100, day: d }); last = key; }
        }
        return out;
    }, [project.start, project.weekend, total]);
    // المحور: أول شهر وآخر شهر بيتكتبوا دايمًا، واللي بينهم بيتخف على الضيق — والشهر اللي تحت الإصبع بيتكتب دايمًا
    const months = useMemo(() => {
        // كل لافتة محتاجة حوالي ٥٦ بكسل + فاصل — بنحسب الكام اللي بيدخل في العرض الفعلي
        const per = trackW ? ((56 + 10) / trackW) * 100 : 9;
        const gap = Math.max(6, Math.min(14, per));
        const keep = new Set<number>([0, allMonths.length - 1]);
        let prev = -999;
        allMonths.forEach((m, i) => { if (m.at - prev >= gap) { keep.add(i); prev = m.at; } });
        const cur = allMonths.findIndex((m, i) => day >= m.day && (i === allMonths.length - 1 || day < allMonths[i + 1].day));
        if (cur >= 0) {
            keep.add(cur);
            // الشهر الحالي بيزق اللي قبله لو لازق فيه
            if (cur > 0 && allMonths[cur].at - allMonths[cur - 1].at < gap) keep.delete(cur - 1);
        }
        // الشهر اللي تحت الإصبع ليه لافتة لوحده — مش بنكرره على المحور
        const curIdx = allMonths.findIndex((m, i) => day >= m.day && (i === allMonths.length - 1 || day < allMonths[i + 1].day));
        return allMonths.filter((m, i) => keep.has(i) && i !== curIdx);
    }, [allMonths, trackW, day]);
    const curMonth = allMonths.find((m, i) => day >= m.day && (i === allMonths.length - 1 || day < allMonths[i + 1].day));

    const pickList = useMemo(() => all.slice().sort((a, b) => (a.es || 0) - (b.es || 0)), [all]);
    const pickShown = useMemo(() => {
        const t = q.trim();
        return t ? pickList.filter((i) => `${i.code || ''} ${i.name || ''}`.includes(t)) : pickList;
    }, [pickList, q]);

    return <div className="boq-sim" dir="rtl">
        <div className="boq-sim-head">
            <div className="boq-sim-day">
                <span className="boq-sim-date">{dateLabel}</span>
                <span className="boq-sim-daynum">يوم {N(day + 1)} من {N(total)}</span>
            </div>
            <div className="boq-sim-kpis">
                <div className="boq-sim-kpi is-hero">
                    <b key={`s${day}`} className={`boq-sim-num${starting.length ? '' : ' is-quiet'}`}>{N(starting.length)}</b>
                    <span className="boq-sim-kpi-label">{startsAr(starting.length)}</span>
                </div>
                <div className="boq-sim-kpi is-context">
                    <b key={`r${day}`} className="boq-sim-run">{N(running)}</b>
                    <span className="boq-sim-kpi-label">{runningAr(running)}</span>
                </div>
            </div>
        </div>

        <div
            className="boq-sim-track"
            ref={trackRef}
            role="slider"
            tabIndex={0}
            aria-label="يوم المشروع"
            aria-valuemin={1}
            aria-valuemax={total}
            aria-valuenow={day + 1}
            aria-valuetext={dateLabel}
            onPointerDown={(e) => { dragging.current = true; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); go(fromX(e.clientX)); }}
            onPointerMove={(e) => { if (dragging.current) go(fromX(e.clientX)); }}
            onPointerUp={(e) => { dragging.current = false; (e.target as HTMLElement).releasePointerCapture?.(e.pointerId); }}
            onPointerCancel={() => { dragging.current = false; }}
            onWheel={(e) => { e.preventDefault(); go(day + (e.deltaY > 0 ? 1 : -1)); }}
            onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') { e.preventDefault(); go(day + 1); }
                else if (e.key === 'ArrowRight') { e.preventDefault(); go(day - 1); }
                else if (e.key === 'PageDown') { e.preventDefault(); go(day + 5); }
                else if (e.key === 'PageUp') { e.preventDefault(); go(day - 5); }
                else if (e.key === 'Home') { e.preventDefault(); go(0); }
                else if (e.key === 'End') { e.preventDefault(); go(total - 1); }
            }}
        >
            <div className="boq-sim-rail" />
            <div className="boq-sim-fill" style={{ width: `${pct}%` }} />
            <div className="boq-sim-thumb" style={{ right: `${pct}%` }} aria-hidden="true" />
            <div className="boq-sim-months" aria-hidden="true">
                {months.map((m, i) => <span key={`${m.label}${m.at}`} className={`boq-sim-month${i === 0 ? ' is-first' : ''}${i === months.length - 1 ? ' is-last' : ''}`} style={{ right: `${m.at}%` }}>{m.label}</span>)}
            </div>
            {curMonth ? <span className="boq-sim-thumblabel" style={{ right: `${pct}%` }} aria-hidden="true">{curMonth.label}</span> : null}
        </div>

        <div className="boq-sim-body">
            <h3 className="boq-sim-title">بيبدأ النهارده</h3>
            {starting.length === 0
                ? <div className="boq-sim-empty">
                    <p>مفيش بند بيبدأ في اليوم ده.</p>
                    {nextLabel ? <p className="boq-sim-next">أقرب بداية بعد كده: {nextLabel}</p> : <p className="boq-sim-next">مفيش بدايات تانية بعد اليوم ده.</p>}
                </div>
                : <ul className="boq-sim-list">
                    {starting.map((it, i) => <li key={`${day}:${it.id}`} className={`boq-sim-row${it.critical ? ' is-critical' : ''}`} style={{ animationDelay: `${Math.min(i, 12) * 45}ms` }}>
                        {it.code ? <span className="boq-sim-code">{it.code}</span> : null}
                        {onOpen
                            ? <button type="button" className="boq-sim-name is-open" title={it.name} aria-label={`افتح البند: ${it.name}`} onClick={() => onOpen(it.id)}>{it.name}</button>
                            : <span className="boq-sim-name" title={it.name}>{it.name}</span>}
                        <span className="boq-sim-dur">{durAr(it.dur)}</span>
                    </li>)}
                </ul>}
        </div>

        {!only && schedule.items.length > 0 && <p className="boq-sim-gap-count">أيام عمل فاضية في المشروع: <b>{N(emptyDays.length)}</b></p>}
        {gap && gap.kind !== 'none' && <div className={`boq-sim-gap is-${gap.kind}`}>
            <p className="boq-sim-gap-line" role="status">
                {gap.kind === 'pinned' ? <>اليوم فاضي لأن البند {gap.holdCode ? `${gap.holdCode} ` : ''}«{shortName(gap.holdName || '', '', false, 6)}» مثبّت على يوم {N((gap.pinDay || 0) + 1)}. التثبيت بتاعك، مش هيتغيّر.</>
                    : gap.kind === 'lag' ? <>اليوم فاضي لأن البند {gap.holdCode ? `${gap.holdCode} ` : ''}«{shortName(gap.holdName || '', '', false, 6)}» مستني فارق {durAr(gap.lagDays || 0)} على الرابط من {gap.predCode ? `${gap.predCode} ` : ''}{shortName(gap.predName || '', '', false, 5)}. الفارق بتاعك، مش هيتغيّر.</>
                    : gap.kind === 'slack' ? <>اليوم فاضي لأن البند {gap.succName ? `«${shortName(gap.succName, '', false, 6)}»` : ''} مستني {gap.holdCode ? `${gap.holdCode} ` : ''}«{shortName(gap.holdName || '', '', false, 6)}» اللي لسه مأخّره. مفيش رابط جديد يقدّمه.</>
                    : gap.kind === 'ready' ? <>ممكن نقفل الفراغ برابط من «{shortName(gap.predName || '', '', false, 5)}» لـ «{shortName(gap.succName || '', '', false, 5)}» من غير ما نغيّر تثبيت ولا فارق: {N(closure!.beforeCount)} ← {N(closure!.afterCount)} يوم فاضي.</>
                    : gap.kind === 'cycle' ? 'مفيش رابط آمن يقفل اليوم ده من غير ما يعمل حلقة.'
                    : 'مفيش رابط آمن بيقلل الأيام الفاضية. الجدول اتساب زي ما هو.'}
            </p>
            {closure?.project && onCloseGap
                ? <button type="button" className="boq-btn is-primary" onClick={() => onCloseGap(day)}>اقفل الفراغ ({N(closure.beforeCount)} ← {N(closure.afterCount)})</button>
                : gap.holdId && onOpen
                    ? <button type="button" className="boq-btn" onClick={() => onOpen(gap.holdId as string)}>افتح البند{gap.holdCode ? ` ${gap.holdCode}` : ''}</button>
                    : null}
        </div>}

        <div className="boq-sim-demand">
            <h3 className="boq-sim-title">مطلوب النهارده</h3>
            {demand.items === 0
                ? <p className="boq-sim-none">مفيش شغل مطلوب في اليوم ده.</p>
                : <>
                    {demand.list.map((r) => <div key={r.trade} className="boq-sim-trade">
                        <div className="boq-sim-trade-head">
                            <b>{TRADE_AR[r.trade] || r.trade}</b>
                            <span>{crewsAr(r.crews)} = {workersAr(r.workers)}</span>
                        </div>
                        <ul>
                            {r.items.map((it) => <li key={it.id}>
                                {onOpen
                                    ? <button type="button" className="boq-sim-demand-nm is-open" title={`${it.code ? `${it.code} · ` : ''}${it.name}`} aria-label={`افتح البند: ${it.name}`} onClick={() => onOpen(it.id)}>{it.code ? <em>{it.code}</em> : null}{it.name}</button>
                                    : <span className="boq-sim-demand-nm" title={`${it.code ? `${it.code} · ` : ''}${it.name}`}>{it.code ? <em>{it.code}</em> : null}{it.name}</span>}
                                <span className="boq-sim-demand-qty">{it.perDay > 0 ? `مطلوب النهارده: ${fmtQty(it.perDay)} ${it.unit}` : 'من غير كمية محددة'}</span>
                            </li>)}
                        </ul>
                    </div>)}
                    <p className="boq-sim-demand-total">النهارده محتاج {crewsAr(demand.totalCrews)} = {workersAr(demand.totalWorkers)}</p>
                </>}
        </div>
        <details className="boq-filmpick" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
            <summary>البنود اللي بتتحسب — {picked.length ? `${itemsAr(picked.length)} مختار من ${itemsAr(totalItems)}` : `كل البنود (${itemsAr(totalItems)})`}</summary>
            <div className="boq-filmpick-acts">
                <button type="button" className="boq-btn" onClick={() => setPicked([])}>كل البنود</button>
                <button type="button" className="boq-btn" onClick={() => setPicked(pickList.filter((i) => i.critical).map((i) => i.id))}>المسار الحرج بس</button>
            </div>
            <input type="search" className="boq-input boq-filmpick-q" value={q} placeholder="دوّر بالكود أو الاسم…" aria-label="بحث في البنود" onChange={(e) => setQ(e.target.value)} />
            <div className="boq-filmpick-list">
                {pickShown.length === 0 ? <p className="boq-filmpick-empty">مفيش بند بالاسم أو الكود ده.</p> : null}
                {pickShown.map((i) => <label key={i.id} className="boq-filmpick-row">
                    <input type="checkbox" checked={picked.includes(i.id)} onChange={(e) => setPicked((prev) => e.target.checked ? [...prev, i.id] : prev.filter((x) => x !== i.id))} />
                    <span className="boq-filmpick-nm">{i.name}</span>
                    {i.code ? <span className="boq-filmpick-cd">{`\u2066${i.code}\u2069`}</span> : null}
                </label>)}
            </div>
        </details>
        <p className="boq-muted">
            الأرقام من الخطة نفسها: {itemsAr(items.length)}{picked.length ? ` من أصل ${itemsAr(totalItems)}` : ''}، والمحور {workDaysAr(total)}.
        </p>
    </div>;
}
