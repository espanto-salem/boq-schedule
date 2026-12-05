import React, { useEffect, useMemo, useRef, useState } from 'react';
import { dateFor, fmtDate, MONTH_SHORT, phaseColorOf, workdayCalendar, type Computed, type Project, type Schedule } from './boq';

// جانت الموبايل المبسّط: عمود اسم ضيق على الشمال + بارات على خط زمني أفقي.
// البنود بترسم بنافذة (virtualization) عشان 4000 بند تفضل سريعة على الموبايل.

import type { CalView } from './calplan';

interface Props {
    view?: CalView | null;
    schedule: Schedule;
    project: Project;
    todayIndex: number;
}

const ROW_H = 30;
const NAME_W = 120;
const ZOOMS = { week: 22, month: 7, year: 2.6 } as const;
type ZoomKey = keyof typeof ZOOMS;
const ZOOM_LABEL: Record<ZoomKey, string> = { week: 'أسبوع', month: 'شهر', year: 'سنة' };

function cut(name: string, n = 14): string {
    const t = `${name || ''}`.replace(/\s+/g, ' ').trim();
    if (!t) return 'بند بدون اسم';
    return t.length > n ? `${t.slice(0, n)}…` : t;
}

export function GanttMobile({ schedule, project, view, todayIndex }: Props) {
    const [zoom, setZoom] = useState<ZoomKey>('month');
    const [scrollTop, setScrollTop] = useState(0);
    const [scrollLeft, setScrollLeft] = useState(0);
    const [boxH, setBoxH] = useState(420);
    const [selId, setSelId] = useState<string | null>(null);
    const boxRef = useRef<HTMLDivElement>(null);
    const dayW = ZOOMS[zoom];
    const items = schedule.items;
    const total = Math.max(1, schedule.total);
    const trackW = Math.ceil((total + 1) * dayW);
    const weekend = (project.weekend && project.weekend.length ? project.weekend : [5, 6]) as number[];

    const colors = useMemo(() => phaseColorOf(schedule), [schedule]);
    const byId = useMemo(() => new Map(items.map((x) => [x.id, x] as [string, Computed])), [items]);
    const cal = useMemo(() => (view && view.dates.length ? view.dates : workdayCalendar(project.start, weekend, total)), [project.start, weekend.join(','), total, view]);
    const succs = useMemo(() => {
        const map = new Map<string, Computed[]>();
        items.forEach((it) => (it.preds || []).forEach((p) => {
            const list = map.get(p.id) || [];
            list.push(it);
            map.set(p.id, list);
        }));
        return map;
    }, [items]);

    useEffect(() => {
        const el = boxRef.current;
        if (!el) return undefined;
        const read = () => setBoxH(el.clientHeight || 420);
        read();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(read) : null;
        if (ro) ro.observe(el);
        window.addEventListener('resize', read);
        return () => { if (ro) ro.disconnect(); window.removeEventListener('resize', read); };
    }, []);

    // أول ما يفتح: نودّي السكرول على «النهاردة» (أو أول الجدول لو مفيش)
    useEffect(() => {
        const el = boxRef.current;
        if (!el) return;
        const at = todayIndex > 0 ? todayIndex : 0;
        el.scrollLeft = Math.max(0, at * dayW - 90);
        setScrollLeft(el.scrollLeft);
    }, [zoom, dayW, todayIndex]);

    if (!items.length) return <div className="gm-empty">مفيش بنود في الجدول لسه. ضيف بنود الأول.</div>;

    const first = Math.max(0, Math.floor(scrollTop / ROW_H) - 6);
    const last = Math.min(items.length, first + Math.ceil(boxH / ROW_H) + 12);
    const topPad = first * ROW_H;
    const botPad = Math.max(0, (items.length - last) * ROW_H);

    // علامات المحور الزمني
    const ticks: { idx: number; label: string }[] = [];
    for (let i = 0; i < cal.length; i += 1) {
        const d = new Date(`${cal[i]}T00:00:00Z`);
        if (i === 0) { ticks.push({ idx: i, label: zoom === 'year' ? `${d.getUTCFullYear()}` : `${d.getUTCDate()}/${d.getUTCMonth() + 1}` }); continue; }
        const prev = new Date(`${cal[i - 1]}T00:00:00Z`);
        if (zoom === 'week') { if (i % 7 === 0) ticks.push({ idx: i, label: `${d.getUTCDate()}/${d.getUTCMonth() + 1}` }); }
        else if (zoom === 'month') { if (d.getUTCMonth() !== prev.getUTCMonth()) ticks.push({ idx: i, label: `${MONTH_SHORT[d.getUTCMonth()]}${d.getUTCMonth() === 0 ? ` ${d.getUTCFullYear()}` : ''}` }); }
        else if (d.getUTCFullYear() !== prev.getUTCFullYear()) ticks.push({ idx: i, label: `${d.getUTCFullYear()}` });
    }

    const sel = selId ? byId.get(selId) || null : null;
    const dateOf = (i: number) => { if (view && cal.length) return fmtDate(new Date(cal[Math.max(0, Math.min(i, cal.length - 1))] + 'T00:00:00Z')); const d = dateFor(project.start, i, weekend); return d ? fmtDate(d) : '—'; };
    const endOf = (it: Computed) => dateOf(it.es + Math.max(1, it.dur) - 1);

    return (
        <div className="gm-root" dir="ltr">
            <div className="gm-zooms" dir="rtl">
                <span className="gm-count">{items.length} بند</span>
                {(Object.keys(ZOOMS) as ZoomKey[]).map((k) => (
                    <button key={k} type="button" className={`boq-pill${zoom === k ? ' is-on' : ''}`} onClick={() => setZoom(k)}>{ZOOM_LABEL[k]}</button>
                ))}
            </div>
            <div className="gm-head">
                <div className="gm-head-name" dir="rtl">البند</div>
                <div className="gm-head-track">
                    <div className="gm-head-inner" style={{ width: trackW, transform: `translateX(${-scrollLeft}px)` }}>
                        {ticks.map((t) => <span key={t.idx} className="gm-tick" style={{ left: t.idx * dayW }}>{t.label}</span>)}
                    </div>
                </div>
            </div>
            <div
                className="gm-box"
                ref={boxRef}
                onScroll={(e) => { setScrollTop(e.currentTarget.scrollTop); setScrollLeft(e.currentTarget.scrollLeft); }}
            >
                <div style={{ height: topPad }} />
                {items.slice(first, last).map((it) => (
                    <div key={it.id} className={`gm-row${selId === it.id ? ' is-sel' : ''}`} style={{ height: ROW_H }} onClick={() => setSelId(it.id)}>
                        <div className="gm-name" dir="rtl" title={it.name}>{cut(it.name)}</div>
                        <div className="gm-track" style={{ width: trackW }}>
                            <div
                                className={`gm-bar${it.critical ? ' is-crit' : ''}`}
                                style={{ left: it.es * dayW, width: Math.max(4, (view ? Math.max(1, it.ef - it.es) : Math.max(1, it.dur)) * dayW), background: colors.get(it.id) || '#2563eb' }}
                            />
                            {todayIndex >= 0 ? <i className="gm-today" style={{ left: todayIndex * dayW }} /> : null}
                        </div>
                    </div>
                ))}
                <div style={{ height: botPad }} />
            </div>
            {sel ? (
                <div className="gm-sheet-back" onClick={() => setSelId(null)}>
                    <div className="gm-sheet" dir="rtl" role="dialog" aria-label="تفاصيل البند" onClick={(e) => e.stopPropagation()}>
                        <div className="gm-sheet-head">
                            <b>{sel.name || 'بند بدون اسم'}</b>
                            <button type="button" className="boq-x" aria-label="اقفل" onClick={() => setSelId(null)}>×</button>
                        </div>
                        <div className="gm-sheet-grid">
                            <span>البداية</span><b>{dateOf(sel.es)}</b>
                            <span>النهاية</span><b>{endOf(sel)}</b>
                            <span>المدة</span><b>{sel.dur} يوم عمل</b>
                            {sel.code ? <><span>الكود</span><b dir="ltr">{sel.code}</b></> : null}
                            <span>سوابق</span><b>{(sel.preds || []).length ? (sel.preds || []).map((p) => byId.get(p.id)?.name || p.id).slice(0, 4).join('، ') : 'مفيش'}</b>
                            <span>لواحق</span><b>{(succs.get(sel.id) || []).length ? (succs.get(sel.id) || []).slice(0, 4).map((x) => x.name).join('، ') : 'مفيش'}</b>
                            {sel.critical ? <><span>المسار</span><b className="gm-crit">حرج</b></> : null}
                        </div>
                    </div>
                </div>
            ) : null}
        </div>
    );
}
