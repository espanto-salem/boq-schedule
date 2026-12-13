import React, { useEffect, useMemo, useRef, useState } from 'react';
import { dateFor, fmtDate, MONTH_SHORT, phaseColorOf, workdayCalendar, type Computed, type Project, type Schedule, arBand } from './boq';

// جانت الموبايل المبسّط: عمود اسم ضيق على الشمال + بارات على خط زمني أفقي.
// البنود بترسم بنافذة (virtualization) عشان 4000 بند تفضل سريعة على الموبايل.

import type { CalView } from './calplan';

interface Props {
    view?: CalView | null;
    schedule: Schedule;
    project: Project;
    todayIndex: number;
    /** وضع تعديل العلاقات: الضغط على الصف بيحدد البند بدل ما يفتح تفاصيله */
    linkMode?: boolean;
    selected?: string[];
    onToggle?: (id: string) => void;
    /** تغيير نوع العرض (جانت / شبكة AON) من تولبار الموبايل نفسه */
    onView?: (v: 'gantt' | 'net') => void;
}

const ROW_H = 60;
const NAME_W = 136;
// «ملاءمة» هي الافتراضي: عرض اليوم بيتحسب من عرض الشاشة وعدد أيام المشروع، فكل الشهور بتبان من غير سكرول
const ZOOMS = { fit: 0, week: 22, month: 7, year: 2.6 } as const;
type ZoomKey = keyof typeof ZOOMS;
const ZOOM_LABEL: Record<ZoomKey, string> = { fit: 'ملاءمة', week: 'أسبوع', month: 'شهر', year: 'سنة' };
const CRIT = '#d62836';

function cut(name: string, n = 14): string {
    const t = `${name || ''}`.replace(/\s+/g, ' ').trim();
    if (!t) return 'بند بدون اسم';
    return t.length > n ? `${t.slice(0, n)}…` : t;
}

// تاريخ مختصر يوم/شهر للأرقام اللي بتتقرا في الصف
const dmyOf = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
export function GanttMobile({ schedule, project, view, todayIndex, linkMode, selected, onToggle, onView }: Props) {
    const dmy = (i: number) => dmyOf(dateFor(project.start, Math.max(0, i), project.weekend));
    const [zoom, setZoom] = useState<ZoomKey>('fit');
    const [scrollTop, setScrollTop] = useState(0);
    const [scrollLeft, setScrollLeft] = useState(0);
    const [boxH, setBoxH] = useState(420);
    const [boxW, setBoxW] = useState(360);
    const [nameW, setNameW] = useState(() => (typeof window !== 'undefined' && window.innerWidth <= 430 ? 104 : 152));
    const [selId, setSelId] = useState<string | null>(null);
    // صف مفتوح بالكامل: الاسم كامل والأرقام كلها، والقفل تاني بنفس السهم. عمود الاسم ما بيعرضش
    const [openId, setOpenId] = useState<string | null>(null);
    const [fullNames, setFullNames] = useState<boolean>(() => { try { return window.localStorage.getItem('boq.gantt.fullnames.v1') === '1'; } catch { return false; } });
    const [viewOpen, setViewOpen] = useState(false);
    const boxRef = useRef<HTMLDivElement>(null);
    // سحب المحتوى نفسه بيحرّك الجانت أفقيًا (ماوس ولمس) — التمرير الأصلي مش مضمون على كل المتصفحات
    const dragRef = useRef<{ x: number; sl: number; moved: boolean } | null>(null);
    const skipClickRef = useRef(false);
    const [dragging, setDragging] = useState(false);
    const onDragDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const el = boxRef.current;
        if (!el) return;
        dragRef.current = { x: e.clientX, sl: el.scrollLeft, moved: false };
        if (e.pointerType === 'mouse') { try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { void err; } }
    };
    const onDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const d = dragRef.current; const el = boxRef.current;
        if (!d || !el) return;
        const dx = e.clientX - d.x;
        if (!d.moved && Math.abs(dx) > 6) { d.moved = true; setDragging(true); }
        if (!d.moved) return;
        el.scrollLeft = d.sl - dx;
        setScrollLeft(el.scrollLeft);
        if (e.pointerType !== 'mouse') e.preventDefault();
    };
    const onDragEnd = () => {
        if (dragRef.current && dragRef.current.moved) skipClickRef.current = true;
        dragRef.current = null;
        setDragging(false);
    };
    const items = schedule.items;
    const total = Math.max(1, schedule.total);
    // في وضع الملاءمة: كل أيام المشروع بالظبط في عرض الشريط المتاح
    const trackView = Math.max(120, boxW - nameW - 2);
    // «ملاءمة»: لو الشريط الكامل بيدخل في الصندوق بيوم معقول، بنملّي الصندوق بيه (مفيش سحب ولا شهر مقطوع).
    // لو المشروع أطول من كده، بنكبر اليوم لحد ما الشهر يبان (~40px) ونسيب السحب الأفقي.
    const fitDayW = trackView / (total + 1);
    // ملاءمة بحد أدنى 4px/يوم: الشريط كله بيدخل لما المشروع قصير، ولو طويل بنكبر لحد ما الشرايط تبقى قابلة للمس ويظهر السحب الأفقي
    const dayW = zoom === 'fit' ? Math.max(1.6, fitDayW) : ZOOMS[zoom];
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
        const read = () => {
            setBoxH(el.clientHeight || 420);
            setBoxW(el.clientWidth || 360);
            const nm = el.querySelector('.gm-name') as HTMLElement | null;
            if (nm && nm.offsetWidth) setNameW(nm.offsetWidth);
        };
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
        const maxSL = Math.max(0, el.scrollWidth - el.clientWidth);
        // «ملاءمة» بتفتح من أول الجدول (scrollLeft 0)؛ باقي الزوم بيتودّي على النهاردة في حدود الشريط
        el.scrollLeft = zoom === 'fit' ? 0 : Math.min(maxSL, Math.max(0, at * dayW - 90));
        setScrollLeft(el.scrollLeft);
    }, [zoom, dayW, todayIndex]);

    if (!items.length) return <div className="gm-empty">مفيش بنود في الجدول لسه. ضيف بنود الأول.</div>;

    // الافتراضي افتراضي (صفوف بارتفاع ثابت) بيخلي الرسم سريع؛ أول ما صف يتفتح بنرسم الكل
    // لأن ارتفاع الصفوف بيبقى متفاوت وساعتها حسابات الـ virtual بتغلط
    const virt = openId === null;
    const first = virt ? Math.max(0, Math.floor(scrollTop / ROW_H) - 6) : 0;
    const last = virt ? Math.min(items.length, first + Math.ceil(boxH / ROW_H) + 12) : items.length;
    const topPad = virt ? first * ROW_H : 0;
    const botPad = virt ? Math.max(0, (items.length - last) * ROW_H) : 0;

    // علامات المحور الزمني
    const ticks: { idx: number; label: string }[] = [];
    for (let i = 0; i < cal.length; i += 1) {
        const d = new Date(`${cal[i]}T00:00:00Z`);
        if (i === 0) { ticks.push({ idx: i, label: zoom === 'year' ? `${d.getUTCFullYear()}` : `${d.getUTCDate()}/${d.getUTCMonth() + 1}` }); continue; }
        const prev = new Date(`${cal[i - 1]}T00:00:00Z`);
        if (zoom === 'week') { if (i % 7 === 0) ticks.push({ idx: i, label: `${d.getUTCDate()}/${d.getUTCMonth() + 1}` }); }
        else if (zoom === 'month' || zoom === 'fit') { if (d.getUTCMonth() !== prev.getUTCMonth()) ticks.push({ idx: i, label: `${MONTH_SHORT[d.getUTCMonth()]}${d.getUTCMonth() === 0 ? ` ${d.getUTCFullYear()}` : ''}` }); }
        else if (d.getUTCFullYear() !== prev.getUTCFullYear()) ticks.push({ idx: i, label: `${d.getUTCFullYear()}` });
    }

    // العناوين: اسم الشهر بس (السنة في سطر المدى فوق)، وبتتوزع على صفّين بمسافة محسوبة
    // من عرض الاسم نفسه — فمفيش اسمين متلاصقين مهما ضاق العرض
    const shownTicks: { idx: number; label: string; row: number }[] = [];
    const estW = (txt: string) => txt.length * 5.9 + 6;
    let lastRight = -999;
    ticks.forEach((t) => {
        const x = t.idx * dayW;
        const label = t.idx === 0 ? t.label : MONTH_SHORT[new Date(`${cal[t.idx]}T00:00:00Z`).getUTCMonth()];
        const w = estW(label);
        // سطر واحد مرتب: لو الشهر هيتلاصق مع اللي قبله بنسيبه (بدل ما نبادل بين سطرين)
        if (x - lastRight < 6) return;
        lastRight = x + w;
        shownTicks.push({ idx: t.idx, label, row: 0 });
    });
    const rangeTxt = cal.length ? `من ${fmtDate(new Date(`${cal[0]}T00:00:00Z`))} إلى ${fmtDate(new Date(`${cal[cal.length - 1]}T00:00:00Z`))}` : '';
    const monthLines = ticks.filter((t, i) => i > 0).map((t) => t.idx);
    const sel = selId ? byId.get(selId) || null : null;
    const dateOf = (i: number) => { if (view && cal.length) return fmtDate(new Date(cal[Math.max(0, Math.min(i, cal.length - 1))] + 'T00:00:00Z')); const d = dateFor(project.start, i, weekend); return d ? fmtDate(d) : '—'; };
    const endOf = (it: Computed) => dateOf(it.es + Math.max(1, it.dur) - 1);

    return (
        <div className={`gm-root${fullNames ? ' is-fullnames' : ''}`} dir="ltr">
            <div className="gm-zooms" dir="rtl">
                <span className="gm-count">{arBand(schedule.itemCount || items.length)}</span>
                <button type="button" className={`boq-pill gm-namesbtn${fullNames ? ' is-on' : ''}`} aria-label="أسماء كاملة" aria-pressed={fullNames} title="أسماء كاملة: كل اسم بند يبان كامل من غير قص" onClick={() => { const next = !fullNames; setFullNames(next); try { window.localStorage.setItem('boq.gantt.fullnames.v1', next ? '1' : '0'); } catch { /* التخزين مقفول */ } }}>⇕ أسماء كاملة</button>
                <button type="button" className={`boq-pill gm-viewbtn${viewOpen ? ' is-on' : ''}`} aria-label="نوع العرض والدليل" aria-expanded={viewOpen} title="نوع العرض: جانت / شبكة AON + دليل الألوان" onClick={() => setViewOpen(!viewOpen)}>▤ عرض</button>
                {(Object.keys(ZOOMS) as ZoomKey[]).map((k) => (
                    <button key={k} type="button" className={`boq-pill${zoom === k ? ' is-on' : ''}`} onClick={() => setZoom(k)}>{ZOOM_LABEL[k]}</button>
                ))}
                {/* موبايل: المقياس select واحد بارتفاع 44 بدل أربع پيلات — مواصفة 390 */}
                <select className="boq-input gm-zoomsel" aria-label="مقياس الجدول" value={zoom} onChange={(e) => setZoom(e.target.value as ZoomKey)}>
                    {(Object.keys(ZOOMS) as ZoomKey[]).map((k) => <option key={k} value={k}>{ZOOM_LABEL[k]}</option>)}
                </select>
            </div>
            <div className="gm-legend" dir="rtl"><i className="gm-key is-crit" />المسار الحرج <i className="gm-key is-norm" />بند عادي <span className="gm-legend-hint">{rangeTxt}</span></div>
            {viewOpen ? <div className="gm-viewpop" role="menu" aria-label="نوع العرض والدليل" dir="rtl">
                <div className="gm-viewpop-row">
                    <button type="button" role="menuitemradio" aria-checked={!view || view === 'gantt'} className={`boq-pill${!view || view === 'gantt' ? ' is-on' : ''}`} onClick={() => { onView?.('gantt'); setViewOpen(false); }}>جانت</button>
                    <button type="button" role="menuitemradio" aria-checked={view === 'net'} className={`boq-pill${view === 'net' ? ' is-on' : ''}`} onClick={() => { onView?.('net'); setViewOpen(false); }}>شبكة AON</button>
                </div>
                <div className="gm-viewpop-legend"><i className="gm-key is-crit" />المسار الحرج <i className="gm-key is-norm" />بند عادي <span className="gm-legend-hint">{rangeTxt}</span></div>
            </div> : null}
            {trackW > trackView + 1 && <p className="boq-ghint" dir="rtl">اسحب الجدول بالعرض علشان تشوف باقي المدة.</p>}
            {linkMode ? <div className="gm-linkhint" role="status">{selected?.length ? `عدد البنود المختارة: ${selected.length} — اضغط بند تاني عشان تربطهم` : 'اضغط على البند عشان تحدده، وبعدين بند تاني'}</div> : null}
            <div className="gm-head">
                <div className="gm-head-name" dir="rtl">البند</div>
                <div className="gm-head-track">
                    <div className="gm-head-inner" style={{ width: trackW, transform: `translateX(${-scrollLeft}px)` }}>
                        {monthLines.map((idx) => <i key={`m${idx}`} className="gm-mline" style={{ left: idx * dayW }} />)}
                        {shownTicks.map((t) => { const x = t.idx * dayW - scrollLeft; const w = estW(t.label); return { t, x, w }; })
                            .filter((o) => o.x + o.w > 4 && o.x + o.w <= trackView - 2)
                            .map((o) => <span key={o.t.idx} className={`gm-tick is-r${o.t.row}`} style={{ left: Math.min(Math.max(o.t.idx * dayW, scrollLeft + 2), Math.max(0, trackW - o.w)) }}>{o.t.label}</span>)}
                    </div>
                </div>
            </div>
            <div
                className={`gm-box${dragging ? ' is-dragging' : ''}`}
                ref={boxRef}
                onScroll={(e) => { setScrollTop(e.currentTarget.scrollTop); setScrollLeft(e.currentTarget.scrollLeft); }}
                onPointerDown={onDragDown}
                onPointerMove={onDragMove}
                onPointerUp={onDragEnd}
                onPointerCancel={onDragEnd}
                onPointerLeave={onDragEnd}
            >
                <div style={{ height: topPad }} />
                {items.slice(first, last).map((it) => (
                    <div key={it.id} className={`gm-row${selId === it.id ? ' is-sel' : ''}${openId === it.id ? ' is-open' : ''}${linkMode && selected?.includes(it.id) ? ' is-picked' : ''}`} style={openId === it.id || fullNames ? undefined : { height: ROW_H }} onClick={() => { if (skipClickRef.current) { skipClickRef.current = false; return; } setSelId(it.id); }}>
                        <div className="gm-name" dir="rtl" title={it.name}>
                            {linkMode && onToggle ? <button type="button" className={`gm-pick${selected?.includes(it.id) ? ' is-on' : ''}`} aria-pressed={!!selected?.includes(it.id)} aria-label={selected?.includes(it.id) ? 'شيل البند من الاختيار' : 'اختار البند للربط'} onClick={(e) => { e.stopPropagation(); onToggle(it.id); }}>{selected?.includes(it.id) ? '✓' : ''}</button> : null}
                            <span className="gm-name-t">{it.name || 'بند بدون اسم'}</span>
                            {/* المدة والبداية/النهاية في الصف: الزيارة الميدانية تقرا الرقم من غير ما تفتح البند */}
                            <span className="gm-meta"><bdi>{it.dur} يوم</bdi> · <bdi dir="ltr">{dmy(it.es)} → {dmy(Math.max(it.es, it.ef - 1))}</bdi></span>
                            {openId === it.id ? <span className="gm-more">النهاية {endOf(it)}{it.critical ? ' · مسار حرج' : ''}</span> : null}
                            {/* عمود الاسم 3 سطور بالقصد؛ الطريق للاسم الكامل لازم يبقى ظاهر ومقاسه 44 */}
                            {openId === it.id ? <button type="button" className="gm-fullname" onClick={(e) => { e.stopPropagation(); setSelId(it.id); }}>اقرأ الاسم كامل</button> : null}
                            {/* سهم صغير: بيفتح الصف كامل (اسم كامل + أرقام) وبيقفله تاني — من غير ما يوسّع العمود */}
                            {openId === it.id ? <button type="button" className="gm-chev gm-chev-top" aria-label="اقفل تفاصيل الصف" onClick={(e) => { e.stopPropagation(); setOpenId(null); }}>▴</button> : null}
                            <button type="button" className="gm-chev" aria-expanded={openId === it.id} aria-label={openId === it.id ? 'اقفل تفاصيل الصف' : 'افتح تفاصيل الصف'} onClick={(e) => { e.stopPropagation(); setOpenId(openId === it.id ? null : it.id); }}>{openId === it.id ? '▴' : '▾'}</button>
                        </div>
                        <div className="gm-track" style={{ width: trackW }}>
                            {monthLines.map((idx) => <i key={`m${idx}`} className="gm-mline" style={{ left: idx * dayW }} />)}
                            <div
                                className={`gm-bar${it.critical ? ' is-crit' : ''}`}
                                style={{ left: it.es * dayW, width: Math.max(3, (view ? Math.max(1, it.ef - it.es) : Math.max(1, it.dur)) * dayW), background: it.critical ? CRIT : (colors.get(it.id) || '#2563eb') }}
                            />
                            {todayIndex >= 0 && todayIndex <= total ? <i className="gm-today" style={{ left: todayIndex * dayW }} /> : null}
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
