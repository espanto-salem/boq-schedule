import React, { useEffect, useRef, useState } from 'react';
import { TERM_TIP, dateFor, fmtShort, TRADE_LABEL, TRADE_ORDER, type Computed, type Project, type Schedule } from './boq';
import { ColDrag, useLocalState } from './ui';

interface Props {
    schedule: Schedule;
    project: Project;
    openId: string | null;
    zoom: 'week' | 'day';
    todayIndex: number;
    onPick: (id: string) => void;
    onPin: (id: string, pin: number) => void;
    onDuration: (id: string, days: number) => void;
    linkMode?: boolean;
    selected?: string[];
    onToggle?: (id: string) => void;
    onLink?: (from: string, to: string) => void;
}

const DAY_PX = 26;

function pct(value: number, total: number): number {
    if (total <= 0) return 0;
    return Math.max(0, Math.min(100, (value / total) * 100));
}

export function Gantt({ schedule, project, openId, zoom, todayIndex, onPick, onPin, onDuration, linkMode, selected, onToggle, onLink }: Props) {
    const [collapsed, setCollapsed] = useState<string[]>([]);
    const [hidden, setHidden] = useState<string[]>([]);
    const rootRef = useRef<HTMLDivElement>(null);
    const [full, setFull] = useState(false);
    const [gNameRaw, setGNameW] = useLocalState('boq.gname.v1', 0);
    const gNameW = typeof gNameRaw === 'number' ? Math.max(0, gNameRaw) : 0;
    useEffect(() => {
        const onChange = () => { if (!document.fullscreenElement) setFull(false); };
        document.addEventListener('fullscreenchange', onChange);
        return () => document.removeEventListener('fullscreenchange', onChange);
    }, []);
    const toggleFull = () => {
        if (full) {
            if (document.fullscreenElement) { try { void document.exitFullscreen(); } catch (e) { void e; } }
            setFull(false);
            return;
        }
        const el = rootRef.current;
        if (el) { try { const req = el.requestFullscreen() as unknown as Promise<void> | undefined; if (req && req.catch) req.catch(() => undefined); } catch (e) { void e; } }
        setFull(true);
    };
    const [critOnly, setCritOnly] = useState(false);
    const [showMonths, setShowMonths] = useState(true);
    const [showDates, setShowDates] = useState(true);
    const [showCode, setShowCode] = useState(true);
    const [linkDrag, setLinkDrag] = useState<{ from: string; over: string | null } | null>(null);
    const sel = new Set(selected || []);
    const rowAt = (x: number, y: number): string | null => {
        const el = document.elementFromPoint(x, y) as HTMLElement | null;
        const hit = el && el.closest ? (el.closest('[data-row-id]') as HTMLElement | null) : null;
        return hit ? hit.getAttribute('data-row-id') : null;
    };
    const total = Math.max(1, schedule.total);
    const dayMode = zoom === 'day';
    const byId = new Map(schedule.items.map((item) => [item.id, item] as [string, Computed]));
    const [drag, setDrag] = useState<{ id: string; label: string } | null>(null);
    const [scale, setScale] = useState(1);
    const dragRef = useRef<{ id: string; mode: 'move' | 'resize'; startX: number; pxPerDay: number; es0: number; dur0: number } | null>(null);

    const groups = TRADE_ORDER
        .map((trade) => ({ trade, rows: schedule.items.filter((item) => item.trade === trade).sort((a, b) => a.es - b.es || a.stage - b.stage) }))
        .filter((group) => group.rows.length > 0);

    type Row = { kind: 'group'; trade: string; label: string; count: number; shown: number } | { kind: 'item'; item: Computed };
    const rows: Row[] = [];
    groups.forEach((group) => {
        const visible = group.rows.filter((item) => !hidden.includes(item.id) && (!critOnly || item.critical));
        const open = !collapsed.includes(group.trade);
        rows.push({ kind: 'group', trade: group.trade, label: TRADE_LABEL[group.trade], count: group.rows.length, shown: visible.length });
        if (open) visible.forEach((item) => rows.push({ kind: 'item', item }));
    });

    const index = new Map<string, number>();
    rows.forEach((row, position) => {
        if (row.kind === 'item') index.set(row.item.id, position);
    });

    const step = dayMode
        ? total <= 150 ? 5 : total <= 400 ? 10 : total <= 1200 ? 30 : 60
        : total <= 30 ? 5 : total <= 80 ? 10 : total <= 160 ? 20 : total <= 400 ? 30 : total <= 900 ? 60 : total <= 2000 ? 120 : 365;
    const rawTicks: number[] = [];
    for (let day = 0; day <= total; day += step) rawTicks.push(day);
    if (rawTicks[rawTicks.length - 1] !== total) rawTicks.push(total);
    const minGap = typeof window !== "undefined" && window.innerWidth < 500 ? 28 : 7;
    const px = (day: number) => pct(Math.min(day, total), total);
    const ticks = rawTicks.filter((day, index) => index === 0 || index === rawTicks.length - 1 || (Math.abs(px(day) - px(rawTicks[index - 1])) >= minGap && Math.abs(px(rawTicks[index + 1]) - px(day)) >= minGap));

    const links: { x1: number; y1: number; x2: number; y2: number; hot: boolean }[] = [];
    rows.forEach((row, position) => {
        if (row.kind !== 'item') return;
        (row.item.preds || []).forEach((pred) => {
            const from = index.get(pred.id);
            const source = byId.get(pred.id);
            if (from === undefined || !source) return;
            links.push({
                x1: pct(source.ef, total),
                y1: from + 0.5,
                x2: pct(row.item.es, total),
                y2: position + 0.5,
                hot: source.critical && row.item.critical,
            });
        });
    });

    const beginDrag = (event: React.PointerEvent<HTMLSpanElement>, item: Computed, mode: 'move' | 'resize') => {
        const track = event.currentTarget.parentElement as HTMLElement | null;
        if (!track) return;
        const rect = track.getBoundingClientRect();
        event.stopPropagation();
        event.preventDefault();
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        dragRef.current = { id: item.id, mode, startX: event.clientX, pxPerDay: rect.width / total, es0: item.es, dur0: item.dur };
        setDrag({ id: item.id, label: `${item.code}: ${item.dur} يوم` });
    };

    const moveDrag = (event: React.PointerEvent<HTMLSpanElement>) => {
        const current = dragRef.current;
        if (!current) return;
        const item = byId.get(current.id);
        if (!item) return;
        const days = Math.round((event.clientX - current.startX) / Math.max(0.6, current.pxPerDay));
        if (current.mode === 'move') {
            const next = Math.max(0, current.es0 + days);
            onPin(current.id, next);
            const label = `${item.code}: يبدأ ${fmtShort(dateFor(project.start, next, project.weekend))} · ${item.dur} يوم`;
            setDrag({ id: current.id, label });
        } else {
            const next = Math.max(1, current.dur0 + days);
            onDuration(current.id, next);
            setDrag({ id: current.id, label: `${item.code}: ${next} يوم` });
        }
    };

    const endDrag = (event: React.PointerEvent<HTMLSpanElement>) => {
        if (dragRef.current) {
            try {
                (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
            } catch (error) {
                void error;
            }
        }
        dragRef.current = null;
        setDrag(null);
    };

    const monthSegs: { label: string; from: number; to: number }[] = [];
    for (let day = 0; day < total; day += 1) {
        const d = dateFor(project.start, day, project.weekend);
        const label = d.toLocaleDateString('ar-EG-u-nu-latn', { month: 'long', year: 'numeric', timeZone: 'UTC' });
        const last = monthSegs[monthSegs.length - 1];
        if (last && last.label === label) last.to = day + 1; else monthSegs.push({ label, from: day, to: day + 1 });
    }
    const firstWork = ((Math.max(...project.weekend) + 1) % 7);
    const rulerSegs: { label: string; from: number; to: number }[] = [];
    for (let day = 0; day < total; day += 1) {
        const d = dateFor(project.start, day, project.weekend);
        if (dayMode) { rulerSegs.push({ label: String(d.getUTCDate()), from: day, to: day + 1 }); continue; }
        const last = rulerSegs[rulerSegs.length - 1];
        if (day === 0 || d.getUTCDay() === firstWork) { if (last) last.to = day; rulerSegs.push({ label: fmtShort(d), from: day, to: total }); }
    }
    const axis = (
        <div className="boq-axiswrap">
            {showMonths ? <div className="boq-months">
                {monthSegs.map((m) => <span key={m.label + m.from} className="boq-month" style={{ left: `${pct(m.from, total)}%`, width: `${pct(m.to - m.from, total)}%` }}>{m.label}</span>)}
            </div> : null}
            <div className="boq-axis boq-ruler">
                {rulerSegs.map((g) => <span key={g.from} className={`boq-rcell${dayMode ? ' is-day' : ''}`} style={{ left: `${pct(g.from, total)}%`, width: `${pct(g.to - g.from, total)}%` }}>{g.label}</span>)}
            </div>
        </div>
    );
    const dstr = (workIndex: number) => fmtShort(dateFor(project.start, Math.max(0, Math.min(workIndex, total - 1)), project.weekend));

    const allTrades = groups.map((group) => group.trade as string);
    return <div ref={rootRef} className={`boq-gantt${full ? ' is-full' : ''}`} style={gNameW > 0 ? ({ '--boq-name': `${gNameW}px` } as React.CSSProperties) : undefined}>
        <div className="boq-gtools">
            <button type="button" className="boq-gtool" aria-label="تكبير الجانت" title="تكبير الجانت" onClick={() => setScale((z) => Math.min(6, Math.round((z + 0.25) * 100) / 100))}>تكبير +</button>
            <button type="button" className="boq-gtool" aria-label="تصغير الجانت" title="تصغير الجانت" onClick={() => setScale((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))}>تصغير −</button>
            <span className="boq-gzoom">مقياس ×{scale.toFixed(2).replace(/\.00$/, '')}</span>
            <button type="button" className="boq-gtool" onClick={() => setScale(1)}>المقياس الأصلي</button>
            <button type="button" className={`boq-gtool${full ? ' is-on' : ''}`} aria-pressed={full} onClick={toggleFull}>{full ? 'إغلاق ملء الشاشة' : 'ملء الشاشة'}</button>
            <button type="button" className="boq-gtool" onClick={() => setCollapsed(allTrades)}>طيّ الكل</button>
            <button type="button" className="boq-gtool" onClick={() => setCollapsed([])}>فتح الكل</button>
            <button type="button" className={`boq-gtool${critOnly ? ' is-on' : ''}`} aria-pressed={critOnly} onClick={() => setCritOnly(!critOnly)} title={TERM_TIP.CP}>المسار الحرج بس (CP)</button>
            <button type="button" className={`boq-gtool${showMonths ? ' is-on' : ''}`} aria-pressed={showMonths} onClick={() => setShowMonths(!showMonths)}>شريط الشهور</button>
            <button type="button" className={`boq-gtool${showDates ? ' is-on' : ''}`} aria-pressed={showDates} onClick={() => setShowDates(!showDates)}>تواريخ البداية والنهاية</button>
            <button type="button" className={`boq-gtool${showCode ? ' is-on' : ''}`} aria-pressed={showCode} onClick={() => setShowCode(!showCode)}>عمود الكود</button>
            {hidden.length > 0 ? <button type="button" className="boq-gtool" onClick={() => setHidden([])}>إظهار المخفي ({hidden.length})</button> : null}
        </div>
        <div className={`boq-gscroll${dayMode ? ' is-day' : ''}`} dir="ltr">
            <div className="boq-ginner" style={{ width: `calc(var(--boq-name) + ${Math.round(total * (dayMode ? DAY_PX : 7) * scale)}px)` }}>
                <div className="boq-ghead">
                    <div className="boq-glabel">البند<ColDrag label="عرض عمود البند في الجانت" onDrag={(w) => setGNameW(w)} /></div>
                    {axis}
                </div>
                <div className="boq-gbody" style={{ gridTemplateRows: `repeat(${rows.length}, var(--boq-row, 30px))` }}>
                    {rows.map((row, position) => row.kind === 'group'
                        ? <React.Fragment key={`g-${row.trade}`}>
                            <div className="boq-glabel is-group is-click" role="button" tabIndex={0} aria-expanded={!collapsed.includes(row.trade)} onClick={() => setCollapsed((list) => (list.includes(row.trade) ? list.filter((x) => x !== row.trade) : list.concat([row.trade])))} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setCollapsed((list) => (list.includes(row.trade) ? list.filter((x) => x !== row.trade) : list.concat([row.trade]))); } }}><span className="boq-gchev">{collapsed.includes(row.trade) ? '▸' : '▾'}</span><span className="boq-gname">{row.label} ({row.shown === row.count ? row.count : `${row.shown}/${row.count}`})</span></div>
                            <div className="boq-gtrack is-group" />
                        </React.Fragment>
                        : <React.Fragment key={row.item.id}>
                            <div
                                data-row-id={row.item.id}
                                className={`boq-glabel is-item${row.item.id === openId ? ' is-open' : ''}${sel.has(row.item.id) ? ' is-sel' : ''}${linkDrag && linkDrag.over === row.item.id ? ' is-target' : ''}`}
                                onClick={() => (linkMode && onToggle ? onToggle(row.item.id) : onPick(row.item.id))}
                                title={`${row.item.code} · ${row.item.name}\nDur ${row.item.dur} | ES ${dstr(row.item.es)} | EF ${dstr(row.item.ef - 1)} | LS ${dstr(row.item.ls)} | LF ${dstr(row.item.lf - 1)} | TF ${row.item.tf} | FF ${row.item.ff}`}
                            >
                                {showCode ? <span className="boq-gcode">{row.item.code}</span> : null}
                                <span className="boq-gname">{row.item.name}</span>
                                <button type="button" className="boq-ghide" aria-label="إخفاء البند من الرسم" title="إخفاء البند من الرسم" onClick={(event) => { event.stopPropagation(); setHidden((list) => list.concat([row.item.id])); }}>×</button>
                            </div>
                            <div
                                data-row-id={row.item.id}
                                className={`boq-gtrack${sel.has(row.item.id) ? ' is-sel' : ''}${linkDrag && linkDrag.over === row.item.id ? ' is-target' : ''}`}
                                onClick={() => (linkMode && onToggle ? onToggle(row.item.id) : onPick(row.item.id))}
                                style={{ backgroundSize: `${100 / Math.max(1, ticks.length - 1)}% 100%` }}
                            >
                                {showDates ? <span className="boq-gdates" style={pct(row.item.es, total) > 60 ? { right: `${100 - pct(row.item.es, total)}%` } : { left: `${pct(row.item.ef, total)}%` }}>{dstr(row.item.es)} ← {dstr(row.item.ef - 1)}</span> : null}
                                {row.item.ff > 0 && <span
                                    className="boq-float"
                                    style={{ left: `${pct(row.item.ef, total)}%`, width: `${Math.max(pct(row.item.ff, total), 0.3)}%` }}
                                />}
                                <span
                                    className={`boq-bar${row.item.critical ? ' is-critical' : ' is-normal'}${row.item.id === openId ? ' is-open' : ''}${row.item.pin > 0 ? ' is-pinned' : ''}`}
                                    style={{ left: `${pct(row.item.es, total)}%`, width: `${Math.max(pct(row.item.dur, total), 0.9)}%` }}
                                    onPointerDown={(event) => {
                                        if (!linkMode) return beginDrag(event, row.item, 'move');
                                        event.stopPropagation(); event.preventDefault();
                                        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
                                        setLinkDrag({ from: row.item.id, over: null });
                                    }}
                                    onPointerMove={(event) => {
                                        if (linkMode) { if (linkDrag) { const over = rowAt(event.clientX, event.clientY); setLinkDrag({ from: linkDrag.from, over: over && over !== linkDrag.from ? over : null }); } return; }
                                        moveDrag(event);
                                    }}
                                    onPointerUp={(event) => {
                                        if (linkMode) {
                                            const d = linkDrag; setLinkDrag(null);
                                            if (!d) return;
                                            const over = rowAt(event.clientX, event.clientY);
                                            if (over && over !== d.from && onLink) onLink(d.from, over);
                                            else if (!over || over === d.from) onToggle && onToggle(d.from);
                                            return;
                                        }
                                        endDrag(event);
                                    }}
                                    onClick={(event) => { if (linkMode) event.stopPropagation(); }}
                                    onPointerCancel={(event) => { if (linkMode) setLinkDrag(null); else endDrag(event); }}
                                    onDoubleClick={(event) => { event.stopPropagation(); if (row.item.pin > 0) onPin(row.item.id, 0); }}
                                    title={`${row.item.code} · ${row.item.dur} يوم · اسحب لتغيير البداية`}
                                >
                                    {pct(row.item.dur, total) >= 6 ? <em>{row.item.dur}</em> : null}
                                    <span
                                        className="boq-grip"
                                        onPointerDown={(event) => { if (!linkMode) beginDrag(event, row.item, 'resize'); }}
                                        title="اسحب لتغيير المدة"
                                    />
                                </span>
                                {pct(row.item.dur, total) < 6
                                    ? <span className="boq-gdays" style={{ left: `${pct(row.item.ef, total)}%` }}>{row.item.dur}</span>
                                    : null}
                            </div>
                        </React.Fragment>)}
                    {todayIndex >= 0 && todayIndex <= total && <span
                        className="boq-today"
                        style={{ left: `calc(var(--boq-name) + (100% - var(--boq-name)) * ${pct(todayIndex, total) / 100})` }}
                        title="النهارده"
                    />}
                    <svg className="boq-links" viewBox={`0 0 100 ${rows.length}`} preserveAspectRatio="none" aria-hidden="true">
                        {links.map((link, position) => {
                            const stub = Math.min(2.5, Math.abs(link.x2 - link.x1) / 2 + 0.6);
                            const midX = link.x2 > link.x1 ? link.x2 - stub : link.x2 + stub;
                            return <polyline
                                key={position}
                                points={`${link.x1},${link.y1} ${midX},${link.y1} ${midX},${link.y2} ${link.x2},${link.y2}`}
                                fill="none"
                                stroke={link.hot ? 'rgba(237,49,62,0.55)' : 'rgba(77,53,51,0.22)'}
                                strokeWidth={1}
                                vectorEffect="non-scaling-stroke"
                            />;
                        })}
                    </svg>
                </div>
            </div>
        </div>
        <div className="boq-legend">
            <span><i className="boq-key is-critical" />مسار حرج Critical</span>
            <span><i className="boq-key is-normal" />بند عادي Normal</span>
            <span><i className="boq-key is-float" />السماحية الحرة Free Float</span>
            {todayIndex >= 0 && todayIndex <= total ? <span><i className="boq-key is-today" />النهارده</span> : null}
        </div>
        <p className="boq-hint">{linkMode ? (linkDrag ? 'سيب الماوس/إصبعك على البند اللي هيبدأ بعده عشان تربطهم.' : 'وضع الربط: اسحب من شريط أي بند وسيبه على بند تاني عشان تربطهم (الأول سابق للتاني). أو اضغط على أكتر من بند عشان تحددهم وتربطهم مرة واحدة من اللوحة اللي فوق.') : drag ? drag.label : 'اسحب الشريط عشان تغيّر بداية البند، واسحب طرفه اليمين عشان تغيّر المدة. الحساب بيتحدّث وأنت بتسحب.'}</p>
    </div>;
}
