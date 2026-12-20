import React, { useEffect, useMemo, useRef, useState } from 'react';
import { dateFor, fmtDate, MONTH_SHORT, phaseColorOf, workdayCalendar, wouldCycle, type Computed, type LinkType, type Project, type Schedule, arBand, arRel } from './boq';

// جانت الموبايل المبسّط: عمود اسم ضيق على الشمال + بارات على خط زمني أفقي.
// البنود بترسم بنافذة (virtualization) عشان 4000 بند تفضل سريعة على الموبايل.

import type { CalView } from './calplan';

// إشارة إن صف أزرار الأسهم فيه محتوى مخفي على الشمال (RTL): تلاشي على الحافة، وبيتشال لما توصل لآخر الصف
function useScrollMore() {
    const ref = useRef<HTMLDivElement | null>(null);
    const [more, setMore] = useState(false);
    const [back, setBack] = useState(false);
    const sync = () => {
        const el = ref.current;
        if (!el) return;
        setMore(el.scrollWidth - Math.abs(el.scrollLeft) - el.clientWidth > 2);
        setBack(Math.abs(el.scrollLeft) > 2);
    };
    useEffect(() => {
        sync();
        const on = () => sync();
        window.addEventListener('resize', on);
        const t = window.setTimeout(sync, 300);
        return () => { window.removeEventListener('resize', on); window.clearTimeout(t); };
    }, []);
    return { ref, more, back, sync };
}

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
    /** رسم العلاقات بالإيد على الموبايل */
    onLink?: (from: string, to: string, type?: LinkType) => void;
    onEditLink?: (to: string, from: string, patch: { type?: LinkType; lag?: number; fromType?: LinkType }) => void;
    onDeleteLink?: (to: string, from: string, type?: LinkType) => void;
    /** أفعال الخطة: حفظ، إعادة حساب CPM، تحليل */
    /** تحويل البند لمعلم / إلغاء المعلم — نفس سلوك الديسكتوب */
    onMilestone?: (id: string) => void;
    onSave?: () => void;
    onRecompute?: () => void;
    onAnalysis?: () => void;
    saving?: boolean;
}

const ROW_H = 60;
const NAME_W = 136;
// «ملاءمة» هي الافتراضي: عرض اليوم بيتحسب من عرض الشاشة وعدد أيام المشروع، فكل الشهور بتبان من غير سكرول
const ZOOMS = { fit: 0, week: 22, month: 7, year: 2.6 } as const;
type ZoomKey = keyof typeof ZOOMS;
const ZOOM_LABEL: Record<ZoomKey, string> = { fit: 'ملاءمة', week: 'أسبوع', month: 'شهر', year: 'سنة' };
const CRIT = '#E8792B';

function cut(name: string, n = 14): string {
    const t = `${name || ''}`.replace(/\s+/g, ' ').trim();
    if (!t) return 'بند بدون اسم';
    return t.length > n ? `${t.slice(0, n)}…` : t;
}

// تاريخ مختصر يوم/شهر للأرقام اللي بتتقرا في الصف
const dmyOf = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
export function GanttMobile({ schedule, project, view, todayIndex, linkMode, selected, onToggle, onView, onLink, onEditLink, onDeleteLink, onMilestone, onSave, onRecompute, onAnalysis, saving }: Props) {
    const { ref: arrRef, more: arrMore, back: arrBack, sync: syncArr } = useScrollMore();
    // إخفاء من الجدول (مش حذف): البند بيفضل في البنود وبيختفي من الرسم بس — زي الديسكتوب
    const [hidden, setHidden] = useState<string[]>([]);
    const dmy = (i: number) => dmyOf(dateFor(project.start, Math.max(0, i), project.weekend));
    // تحت 480 «ملاءمة» مش قادرة ترسم المشروع (سقف 1.6px/يوم)، فالافتراضي «شهر» واختيار المستخدم بيتحفظ
    const [zoom, setZoom] = useState<ZoomKey>(() => {
        try { const v = window.localStorage.getItem('boq.gantt.zoom.v1'); if (v && (v in ZOOMS)) return v as ZoomKey; } catch { /* التخزين مقفول */ }
        return (typeof window !== 'undefined' && window.innerWidth < 480) ? 'month' : 'fit';
    });
    const [scrollTop, setScrollTop] = useState(0);
    const [legendOpen, setLegendOpen] = useState(false);
    const [scrollLeft, setScrollLeft] = useState(0);
    const [boxH, setBoxH] = useState(420);
    const [boxW, setBoxW] = useState(360);
    const [nameW, setNameW] = useState(() => (typeof window !== 'undefined' && window.innerWidth <= 430 ? 88 : 152));
    const [winW, setWinW] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1440));
    const [selId, setSelId] = useState<string | null>(null);
    // الشيت (تفاصيل البند) بقى طبقة منفصلة عن الاختيار: الاختيار بيفضل بعد ما تقفل الشيت
    // عشان أسهم البند المختار تفضل ظاهرة على الجانت
    const [sheetOpen, setSheetOpen] = useState(false);
    // صف مفتوح بالكامل: الاسم كامل والأرقام كلها، والقفل تاني بنفس السهم. عمود الاسم ما بيعرضش
    const [openId, setOpenId] = useState<string | null>(null);
    const [fullNames, setFullNames] = useState<boolean>(() => { try { return window.localStorage.getItem('boq.gantt.fullnames.v1') === '1'; } catch { return false; } });
    const [viewOpen, setViewOpen] = useState(false);
    // أسهم العلاقات: الافتراضي «علاقات البند المختار بس»، وزرار «كل الأسهم» بيفتح اللي في الشاشة بسقف
    const [allArrows, setAllArrows] = useState(true); // زي سطح المكتب: كل الأسهم افتراضيًا، والسقف معلن في نص العداد
    const boxRef = useRef<HTMLDivElement>(null);
    // رسم العلاقات بالإيد على الموبايل: ضغطة مطوّلة على الشريط تبدأ الرسم من أقرب طرف
    const [drawMode, setDrawMode] = useState(false);
    const [draw, setDraw] = useState<{ from: string; side: 's' | 'e'; x0: number; y0: number; x1: number; y1: number; bad: string | null; over: string | null } | null>(null);
    const [menu, setMenu] = useState<{ from: string; to: string; type?: LinkType; x: number; y: number } | null>(null);
    const holdRef = useRef<number | null>(null);
    const nmOf = (id: string): string => { const it = project.items.find((x) => x.id === id); return it ? (it.code || it.name) : '؟'; };
    const typeOf = (a: 's' | 'e', b: 's' | 'e'): LinkType => (a === 'e' ? (b === 's' ? 'FS' : 'FF') : (b === 's' ? 'SS' : 'SF'));
    const sideName = (k: 's' | 'e'): string => (k === 's' ? 'بداية' : 'انتهاء');
    const arrowMsRef = useRef(0);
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
    // صفوف الجدول = بنود المقايسة بس. معلَما «بداية/تسليم المشروع» بيولّدهم compute للشبكة (ids تبدأ بـ__)،
    // وعمرهم ما كانوا بنود من عند المستخدم — الديسكتوب بيستثنيهم من الصفوف، والموبايل كان بيعرضهم كصفين زيادة.
    const items = schedule.items.filter((it) => !String(it.id).startsWith('__') && !hidden.includes(it.id));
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
            setWinW(window.innerWidth);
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
        // على «سنة» العلامة عند تغيّر السنة هي سنة (2027) مش اسم شهر — الشهر هنا بيوهم بعمود شهري
        const label = t.idx === 0 || zoom === 'year' ? t.label : MONTH_SHORT[new Date(`${cal[t.idx]}T00:00:00Z`).getUTCMonth()];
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

    // ===== أسهم العلاقات (موبايل) =====
    // الرسم بيغطي الصفوف المرسومة بس (نافذة الـvirtualization)، فالتكلفة ثابتة مهما كبر المشروع.
    // المحور LTR زي البارات: x بيكبر مع الوقت، فالأسهم بتمشي من الشمال لليمين.
    const ARROW_CAP = 60;
    const winItems = items.slice(first, last);
    // الأسهم لصفوف الشاشة بس (±2 صف) — السهم اللي رايح لصف بره الشاشة بيرسم خط طويل ملهوش لازمة
    const visFirst = Math.max(first, Math.floor(scrollTop / ROW_H) - 2);
    const visLast = Math.min(last, Math.ceil((scrollTop + boxH) / ROW_H) + 2);
    const rowOf = new Map<string, number>();
    winItems.forEach((it, i) => rowOf.set(it.id, i));
    const barStart = (it: Computed) => nameW + it.es * dayW;
    const barEnd = (it: Computed) => nameW + it.es * dayW + Math.max(3, (view ? Math.max(1, it.ef - it.es) : Math.max(1, it.dur)) * dayW);
    const yOf = (it: Computed) => (rowOf.get(it.id) as number) * ROW_H + ROW_H / 2;
    const arrowT0 = typeof performance !== 'undefined' ? performance.now() : 0;
    let relTotal = 0; let relSuggested = 0; let relMissing = 0; let relOff = 0; let relCap = 0; let relHiddenPred = 0;
    const arrows: { pts: [number, number][]; head: 'up' | 'down'; hot: boolean; drive: boolean; from: string; to: string; type: LinkType }[] = [];
    {
        type Cand = { to: Computed; from: Computed; type: string; ctrl: number; hot: boolean };
        const cand: Cand[] = [];
        items.forEach((to) => {
            (to.preds || []).forEach((pr) => {
                if ((pr as { status?: string }).status === 'suggested') { relSuggested += 1; return; }
                if ((pr as { status?: string }).status === 'rejected') return;
                if (pr.id.startsWith('__') || to.id.startsWith('__')) return;
                relTotal += 1;
                const from = byId.get(pr.id);
                if (!from) { if (hidden.includes(pr.id)) relHiddenPred += 1; else relMissing += 1; return; }
                const tRow = rowOf.get(to.id); const fRow = rowOf.get(pr.id);
                if (tRow === undefined || fRow === undefined) { relOff += 1; return; }
                const tAbs = first + tRow; const fAbs = first + fRow;
                if (tAbs < visFirst || tAbs >= visLast || fAbs < visFirst || fAbs >= visLast) { relOff += 1; return; }
                const pick = allArrows || (!!selId && (to.id === selId || pr.id === selId));
                if (!pick) return;
                const lt = pr.type || 'FS';
                cand.push({ to, from, type: lt, ctrl: (lt === 'FS' ? from.ef : lt === 'SS' ? from.es : lt === 'FF' ? from.ef - to.dur : from.es - to.dur) + (pr.lag || 0), hot: !!(from.critical && to.critical) });
            });
        });
        const best = new Map<string, number>();
        cand.forEach((c) => { const cur = best.get(c.to.id); if (cur === undefined || c.ctrl > cur) best.set(c.to.id, c.ctrl); });
        // الأهم الأول (حرج، وبعدين السهم المحرّك) عشان السقف ما يقطعش أهم العلاقات
        cand.sort((a, b) => (Number(b.hot) - Number(a.hot))
            || (Number(Math.abs((best.get(b.to.id) as number) - b.ctrl) < 0.001) - Number(Math.abs((best.get(a.to.id) as number) - a.ctrl) < 0.001))
            || (a.to.es - b.to.es));
        if (cand.length > ARROW_CAP) relCap = cand.length - ARROW_CAP;
        const lanes = new Map<number, number>();
        (virt ? cand.slice(0, ARROW_CAP) : []).forEach((c) => {
            const x1 = c.type === 'SS' || c.type === 'SF' ? barStart(c.from) : barEnd(c.from);
            const x2 = c.type === 'FF' || c.type === 'SF' ? barEnd(c.to) : barStart(c.to);
            const y1 = yOf(c.from); const y2 = yOf(c.to);
            const up = y2 < y1;
            const k = Math.round(x2 / 8);
            const n = lanes.get(k) || 0; lanes.set(k, n + 1);
            const fan = Math.max(-3, Math.min(3, n)) * 1.4;
            const cy = (up ? y1 - ROW_H * 0.34 : y1 + ROW_H * 0.34) + fan;
            const ye = y2 + (up ? 7 : -7);
            arrows.push({ head: up ? 'up' : 'down', hot: c.hot, drive: Math.abs((best.get(c.to.id) as number) - c.ctrl) < 0.001, pts: [[x1, y1], [x1, cy], [x2, cy], [x2, ye]], from: c.from.id, to: c.to.id, type: c.type as LinkType });
        });
    }
    arrowMsRef.current = typeof performance !== 'undefined' ? performance.now() - arrowT0 : 0;
    if (typeof window !== 'undefined') (window as unknown as { __gmArrowMs?: number }).__gmArrowMs = arrowMsRef.current;
    const relDrawn = arrows.length;
    const relHidden = Math.max(0, relTotal - relDrawn);
    const hiddenWhy = [relOff ? 'طرف بره الشاشة' : '', relCap ? `سقف ${ARROW_CAP}` : '', relHiddenPred ? 'سابق مخفي' : '', relMissing ? 'سابق مش موجود' : ''].filter(Boolean).join(' · ');
    const arrowText = !virt
        ? `${arRel(relTotal)} شغّالة · الأسهم مقفولة وانت فاتح صف (اقفل الصف ترجع)`
        : (!allArrows && !selId)
            ? `${arRel(relTotal)} شغّالة · اختار بند تشوف علاقاته${relSuggested ? ` · ${arRel(relSuggested)} مقترح` : ''}`
            : `${arRel(relTotal)} شغّالة · ${arRel(relDrawn)} ظاهرة${relHidden ? ` · ${arRel(relHidden)} مش مرسومة${hiddenWhy ? ` (${hiddenWhy})` : ''}` : ''}${relSuggested ? ` · ${arRel(relSuggested)} مقترح` : ''}`;

    const narrow = winW < 480;
    const zoomKeys = (Object.keys(ZOOMS) as ZoomKey[]).filter((k) => !(narrow && k === 'fit'));
    return (
        <div className={`gm-root${fullNames ? ' is-fullnames' : ''}`} dir="ltr">
            <details className="gm-adv" onToggle={() => { window.setTimeout(syncArr, 60); }}>
            <summary className="gm-adv-sum">خيارات متقدمة (المقياس، العرض، العلاقات، حفظ الخطة)</summary>
            <div className={`gm-toolrow${arrMore ? ' is-more' : ''}${arrBack ? ' is-back' : ''}`} ref={arrRef} onScroll={syncArr}>
            <div className="gm-zooms" dir="rtl" title="اسحب الجدول بالعرض علشان تشوف باقي المدة">
                <span className="gm-count">{arBand(schedule.itemCount || items.length)}</span>
                <button type="button" className={`boq-pill gm-namesbtn${fullNames ? ' is-on' : ''}`} aria-label="أسماء كاملة" aria-pressed={fullNames} title="أسماء كاملة: كل اسم بند يبان كامل من غير قص" onClick={() => { const next = !fullNames; setFullNames(next); try { window.localStorage.setItem('boq.gantt.fullnames.v1', next ? '1' : '0'); } catch { /* التخزين مقفول */ } }}>⇕ أسماء كاملة</button>
                <button type="button" className={`boq-pill gm-viewbtn${viewOpen ? ' is-on' : ''}`} aria-label="نوع العرض والدليل" aria-expanded={viewOpen} title="نوع العرض: جانت / شبكة AON + دليل الألوان" onClick={() => setViewOpen(!viewOpen)}>▤ عرض</button>
                {zoomKeys.map((k) => (
                    <button key={k} type="button" className={`boq-pill${zoom === k ? ' is-on' : ''}`} onClick={() => { setZoom(k); try { window.localStorage.setItem('boq.gantt.zoom.v1', k); } catch { /* التخزين مقفول */ } }}>{ZOOM_LABEL[k]}</button>
                ))}
            </div>
            <div className="gm-legend" dir="rtl"><i className="gm-key is-crit" />حرج<i className="gm-key is-norm" />عادي<i className="gm-key is-done" />خلص<i className="gm-key is-run" />جاري<button type="button" className="gm-legendq" aria-expanded={legendOpen} aria-label="شرح الألوان" onClick={() => setLegendOpen(!legendOpen)}>؟</button>{legendOpen ? <span className="gm-legend-hint">البرتقالي = على المسار الحرج · لون الشريط = الحالة من الإنجاز المسجل · {rangeTxt}</span> : null}</div>
            <div className="gm-arrowbar" dir="rtl">
                <button type="button" className={`boq-pill gm-allarr${allArrows ? ' is-on' : ''}`} aria-pressed={allArrows} title="كل الأسهم: يعرض علاقات كل البنود اللي في الشاشة" onClick={() => setAllArrows(!allArrows)}>كل الأسهم</button>
                <button type="button" className={`boq-pill${drawMode ? ' is-on' : ''}`} aria-pressed={drawMode} title="ارسم علاقة: اضغط مطوّل على شريط بند واسحب لشريط بند تاني" onClick={() => { setDrawMode(!drawMode); setDraw(null); }}>✎ ارسم علاقة</button>
                <span className="gm-arrcount">{arrowText}</span>{hidden.length ? <button type="button" className="boq-pill" onClick={() => setHidden([])}>إظهار المخفي ({hidden.length})</button> : null}
            </div>
            </div>
            {viewOpen ? <div className="gm-viewpop" role="menu" aria-label="نوع العرض والدليل" dir="rtl">
                <div className="gm-viewpop-row">
                    <button type="button" role="menuitemradio" aria-checked={!view || view === 'gantt'} className={`boq-pill${!view || view === 'gantt' ? ' is-on' : ''}`} onClick={() => { onView?.('gantt'); setViewOpen(false); }}>جانت</button>
                    <button type="button" role="menuitemradio" aria-checked={view === 'net'} className={`boq-pill${view === 'net' ? ' is-on' : ''}`} onClick={() => { onView?.('net'); setViewOpen(false); }}>شبكة AON</button>
                </div>
                <div className="gm-viewpop-legend"><i className="gm-key is-crit" />المسار الحرج <i className="gm-key is-norm" />بند عادي <span className="gm-legend-hint">{rangeTxt}</span></div>
            </div> : null}
            {drawMode ? <div className="gm-linkhint" role="status">وضع الرسم شغّال: اضغط مطوّل (نص ثانية) على أي شريط — هتلاقي نقطتين، بداية على الشمال ونهاية على اليمين — واسحب لنقطة في بند تاني. نوع العلاقة بيتحدد من الطرفين.</div> : null}
            {linkMode ? <div className="gm-linkhint" role="status">{selected?.length ? `عدد البنود المختارة: ${selected.length} — اضغط بند تاني عشان تربطهم` : 'اضغط على البند عشان تحدده، وبعدين بند تاني'}</div> : null}
            <div className="gm-planbar" role="toolbar" aria-label="أدوات الخطة">
                <div className="gm-zoomgroup" role="group" aria-label="مقياس الزمن">
                {zoomKeys.map((k) => (
                    <button key={k} type="button" className={`boq-pill${zoom === k ? ' is-on' : ''}`} onClick={() => { setZoom(k); try { window.localStorage.setItem('boq.gantt.zoom.v1', k); } catch { /* التخزين مقفول */ } }}>{ZOOM_LABEL[k]}</button>
                ))}
                </div>
                <div className="gm-actions" role="group" aria-label="إجراءات الخطة">
                {onSave ? <button type="button" className="gm-planbtn is-primary" disabled={!!saving} onClick={onSave}>{saving ? 'بيتحفظ…' : 'حفظ الخطة'}</button> : null}
                {onRecompute ? <button type="button" className="gm-planbtn" onClick={onRecompute}>إعادة حساب CPM</button> : null}
                {onAnalysis ? <button type="button" className="gm-planbtn" onClick={onAnalysis}>تحليل</button> : null}
                </div>
            </div>
            </details>
            <div className="gm-head">
                <div className="gm-head-name" dir="rtl">البند</div>
                <div className="gm-head-track">
                    <div className="gm-head-inner" style={{ width: trackW, transform: `translateX(${-scrollLeft}px)` }}>
                        {monthLines.map((idx) => <i key={`m${idx}`} className="gm-mline" style={{ left: idx * dayW }} />)}
                        {shownTicks.map((t) => { const x = t.idx * dayW - scrollLeft; const w = estW(t.label); return { t, x, w }; })
                            .filter((o) => o.x + o.w > 4 && o.x < trackView - 8)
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
                {draw ? <svg className="gm-draw" width={nameW + trackW} height={winItems.length * ROW_H} style={{ top: topPad, left: 0, position: 'absolute', pointerEvents: 'none', zIndex: 6 }} aria-hidden="true">
                    <line x1={draw.x0} y1={draw.y0} x2={draw.x1} y2={draw.y1} stroke={draw.bad ? '#FF6B6B' : '#2DD4BF'} strokeWidth={2.5} strokeDasharray={draw.bad ? '7 5' : undefined} strokeLinecap="round" />
                    <circle cx={draw.x0} cy={draw.y0} r={5} fill={draw.bad ? '#FF6B6B' : '#2DD4BF'} />
                    <circle cx={draw.x1} cy={draw.y1} r={5} fill={draw.bad ? '#FF6B6B' : '#2DD4BF'} />
                </svg> : null}
                {virt && arrows.length ? (
                    <svg className="gm-arrows" aria-hidden="true" width={nameW + trackW} height={winItems.length * ROW_H} viewBox={`0 0 ${nameW + trackW} ${winItems.length * ROW_H}`} style={{ top: topPad }}>
                        {arrows.map((a, i) => {
                            const last = a.pts[a.pts.length - 1];
                            const head = a.head === 'up'
                                ? `${last[0]},${last[1]} ${last[0] - 4},${last[1] + 7} ${last[0] + 4},${last[1] + 7}`
                                : `${last[0]},${last[1]} ${last[0] - 4},${last[1] - 7} ${last[0] + 4},${last[1] - 7}`;
                            return (
                                <g key={`${a.pts[0][0]}-${i}`} className={`gm-arrow${a.hot ? ' is-hot' : ''}${a.drive ? ' is-drive' : ''}`}>
                                    <polyline
                                        points={a.pts.map((q) => `${Math.round(q[0])},${Math.round(q[1])}`).join(' ')}
                                        stroke="transparent"
                                        strokeWidth={16}
                                        fill="none"
                                        style={{ pointerEvents: drawMode ? 'none' : 'stroke' }}
                                        onPointerDown={(e) => {
                                            if (!onEditLink && !onDeleteLink) return;
                                            e.stopPropagation();
                                            const x = e.clientX; const y = e.clientY; const from = a.from; const to = a.to; const aType = a.type;
                                            if (holdRef.current) window.clearTimeout(holdRef.current);
                                            holdRef.current = window.setTimeout(() => { holdRef.current = null; setMenu({ from, to, type: aType, x, y }); }, 350);
                                        }}
                                        onPointerUp={() => { if (holdRef.current) { window.clearTimeout(holdRef.current); holdRef.current = null; } }}
                                        onContextMenu={(e) => { if (!onEditLink && !onDeleteLink) return; e.preventDefault(); setMenu({ from: a.from, to: a.to, type: a.type, x: e.clientX, y: e.clientY }); }}
                                    />
                                    <polyline points={a.pts.map((q) => `${Math.round(q[0])},${Math.round(q[1])}`).join(' ')} style={{ pointerEvents: 'none' }} />
                                    <polygon points={head} style={{ pointerEvents: 'none' }} />
                                </g>
                            );
                        })}
                    </svg>
                ) : null}
                {items.slice(first, last).map((it) => (
                    <div key={it.id} data-row-id={it.id} className={`gm-row${selId === it.id ? ' is-sel' : ''}${openId === it.id ? ' is-open' : ''}${linkMode && selected?.includes(it.id) ? ' is-picked' : ''}`} style={openId === it.id || fullNames ? undefined : { height: ROW_H }} onClick={() => { if (skipClickRef.current) { skipClickRef.current = false; return; } setSelId(it.id); setSheetOpen(true); }}>
                        <div className="gm-name" dir="rtl" title={it.name}>
                            {linkMode && onToggle ? <button type="button" className={`gm-pick${selected?.includes(it.id) ? ' is-on' : ''}`} aria-pressed={!!selected?.includes(it.id)} aria-label={selected?.includes(it.id) ? 'شيل البند من الاختيار' : 'اختار البند للربط'} onClick={(e) => { e.stopPropagation(); onToggle(it.id); }}>{selected?.includes(it.id) ? '✓' : ''}</button> : null}
                            <span className="gm-name-t">{it.name || 'بند بدون اسم'}</span>
                            {/* المدة والبداية/النهاية في الصف: الزيارة الميدانية تقرا الرقم من غير ما تفتح البند */}
                            <span className="gm-meta"><bdi>{it.dur} يوم</bdi> · <bdi dir="ltr">{dmy(it.es)} → {dmy(Math.max(it.es, it.ef - 1))}</bdi></span>
                            {openId === it.id ? <span className="gm-more">النهاية {endOf(it)}{it.critical ? ' · مسار حرج' : ''}</span> : null}
                            {/* عمود الاسم 3 سطور بالقصد؛ الطريق للاسم الكامل لازم يبقى ظاهر ومقاسه 44 */}
                            {openId === it.id ? <button type="button" className="gm-fullname" onClick={(e) => { e.stopPropagation(); setSelId(it.id); setSheetOpen(true); }}>اقرأ الاسم كامل</button> : null}
                            {/* سهم صغير: بيفتح الصف كامل (اسم كامل + أرقام) وبيقفله تاني — من غير ما يوسّع العمود */}
                            {openId === it.id ? <button type="button" className="gm-chev gm-chev-top" aria-label="اقفل تفاصيل الصف" onClick={(e) => { e.stopPropagation(); setOpenId(null); }}>▴</button> : null}
                            <button type="button" className="gm-chev" aria-expanded={openId === it.id} aria-label={openId === it.id ? 'اقفل تفاصيل الصف' : 'افتح تفاصيل الصف'} onClick={(e) => { e.stopPropagation(); setOpenId(openId === it.id ? null : it.id); }}>{openId === it.id ? '▴' : '▾'}</button>
                        </div>
                        <div
                            className="gm-track"
                            style={{ width: trackW, touchAction: drawMode ? 'none' : undefined }}
                            onPointerDown={(e) => {
                                if (!drawMode) return;
                                e.stopPropagation();
                                const bar = e.currentTarget.querySelector('.gm-bar') as HTMLElement | null;
                                const r = bar ? bar.getBoundingClientRect() : e.currentTarget.getBoundingClientRect();
                                const side: 's' | 'e' = e.clientX < r.left + r.width / 2 ? 's' : 'e';
                                const bx = boxRef.current ? boxRef.current.getBoundingClientRect() : ({ left: 0, top: 0 } as DOMRect);
                                const sl = boxRef.current ? boxRef.current.scrollLeft : 0;
                                const st = boxRef.current ? boxRef.current.scrollTop : 0;
                                const id = it.id; const cx = e.clientX; const cy = e.clientY;
                                if (holdRef.current) window.clearTimeout(holdRef.current);
                                holdRef.current = window.setTimeout(() => {
                                    holdRef.current = null;
                                    setDraw({ from: id, side, x0: cx - bx.left + sl, y0: cy - bx.top + st, x1: cx - bx.left + sl, y1: cy - bx.top + st, bad: null, over: null });
                                }, 350);
                            }}
                            onPointerMove={(e) => {
                                if (holdRef.current) { window.clearTimeout(holdRef.current); holdRef.current = null; }
                                if (!drawMode || !draw) return;
                                e.stopPropagation();
                                const bx = boxRef.current ? boxRef.current.getBoundingClientRect() : ({ left: 0, top: 0 } as DOMRect);
                                const sl = boxRef.current ? boxRef.current.scrollLeft : 0;
                                const st = boxRef.current ? boxRef.current.scrollTop : 0;
                                const el2 = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
                                const rowEl = el2 && el2.closest ? (el2.closest('[data-row-id]') as HTMLElement | null) : null;
                                const over = rowEl ? rowEl.getAttribute('data-row-id') : null;
                                const overId = over && over !== draw.from ? over : null;
                                let bad: string | null = null;
                                if (overId) {
                                    const t = project.items.find((x) => x.id === overId);
                                    if (t && (t.preds || []).some((pr) => pr.id === draw.from)) bad = 'فيه علاقة أصلاً';
                                    else if (wouldCycle(project.items, draw.from, overId)) bad = 'هتعمل حلقة مقفولة';
                                }
                                setDraw({ ...draw, x1: e.clientX - bx.left + sl, y1: e.clientY - bx.top + st, bad, over: overId });
                            }}
                            onPointerUp={(e) => {
                                if (holdRef.current) { window.clearTimeout(holdRef.current); holdRef.current = null; }
                                if (!drawMode || !draw) return;
                                e.stopPropagation();
                                const el2 = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
                                const rowEl = el2 && el2.closest ? (el2.closest('[data-row-id]') as HTMLElement | null) : null;
                                const over = rowEl ? rowEl.getAttribute('data-row-id') : null;
                                const d = draw; setDraw(null);
                                if (!over || over === d.from || !onLink) return;
                                const barEl = rowEl ? (rowEl.querySelector('.gm-bar') as HTMLElement | null) : null;
                                let side2: 's' | 'e' = 's';
                                if (barEl) { const r2 = barEl.getBoundingClientRect(); side2 = e.clientX < r2.left + r2.width / 2 ? 's' : 'e'; }
                                const t = project.items.find((x) => x.id === over);
                                if (t && (t.preds || []).some((pr) => pr.id === d.from)) return;
                                if (wouldCycle(project.items, d.from, over)) return;
                                onLink(d.from, over, typeOf(d.side, side2));
                                setSheetOpen(false);
                                setSelId(over);
                            }}
                            onPointerCancel={() => { if (holdRef.current) { window.clearTimeout(holdRef.current); holdRef.current = null; } setDraw(null); }}
                        >
                            {monthLines.map((idx) => <i key={`m${idx}`} className="gm-mline" style={{ left: idx * dayW }} />)}
                            <div
                                className={`gm-bar${(it.progress || 0) >= 100 ? ' is-done' : (it.progress || 0) > 0 ? ' is-run' : ''}${it.critical ? ' is-crit' : ''}`}
                                style={{ left: it.es * dayW, width: Math.max(3, (view ? Math.max(1, it.ef - it.es) : Math.max(1, it.dur)) * dayW), touchAction: drawMode ? 'none' : undefined }}
                            />
                            {todayIndex >= 0 && todayIndex <= total ? <i className="gm-today" style={{ left: todayIndex * dayW }} /> : null}
                        </div>
                    </div>
                ))}
                <div style={{ height: botPad }} />
            </div>
            {menu ? (() => {
                const succ = project.items.find((x) => x.id === menu.to);
                const pred = succ ? (succ.preds || []).find((p) => p.id === menu.from && (!menu.type || p.type === menu.type)) : undefined;
                const cur = (pred?.type || 'FS') as LinkType;
                const lag = Number(pred?.lag || 0);
                const close = () => setMenu(null);
                const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
                const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
                const W = Math.min(300, vw - 16);
                const H = 268;
                const left = Math.min(Math.max(8, menu.x - W / 2), vw - W - 8);
                const top = Math.min(Math.max(8, menu.y - H / 2), vh - H - 8);
                const pill = (on: boolean): React.CSSProperties => ({ minHeight: 48, borderRadius: 10, fontWeight: 700, fontSize: 14, border: `1px solid ${on ? '#2DD4BF' : '#1E3A52'}`, background: on ? '#2DD4BF' : '#0B1A2B', color: on ? '#06121F' : '#E6F1FF' });
                const act: React.CSSProperties = { minHeight: 48, borderRadius: 10, border: '1px solid #1E3A52', background: '#0B1A2B', color: '#E6F1FF', fontWeight: 600 };
                return <div className="gm-linkmenu" role="dialog" aria-label="تعديل العلاقة" dir="rtl" style={{ position: 'fixed', left, top, width: W, boxSizing: 'border-box', zIndex: 80, background: '#0F2136', border: '1px solid rgba(122,168,255,.3)', borderRadius: 14, padding: 12, boxShadow: '0 12px 32px rgba(0,0,0,.5)' }}>
                    <div style={{ fontSize: 12.5, color: '#9FB6D0', marginBottom: 8 }}>{`${nmOf(menu.from)} ← ${nmOf(menu.to)}`}</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, marginBottom: 10 }}>
                        {(['FS', 'SS', 'FF', 'SF'] as LinkType[]).map((t) => <button key={t} type="button" aria-pressed={cur === t} style={pill(cur === t)} onClick={() => { onEditLink && onEditLink(menu.to, menu.from, { type: t, fromType: menu.type }); close(); }}>{t}</button>)}
                    </div>
                    <label style={{ display: 'block', fontSize: 12, color: '#9FB6D0', marginBottom: 10 }}>
                        <span style={{ display: 'block', marginBottom: 4 }}>فارق (يوم)</span>
                        <input type="number" defaultValue={lag} min={-365} max={365} step={1}
                            style={{ width: '100%', boxSizing: 'border-box', height: 48, background: '#0B1A2B', border: '1px solid #1E3A52', borderRadius: 10, color: '#E6F1FF', textAlign: 'end', padding: '0 12px', fontSize: 14, outline: 'none' }}
                            onKeyDown={(e) => { if (e.key !== 'Enter') return; const v = Number((e.currentTarget as HTMLInputElement).value); if (!Number.isFinite(v)) return; onEditLink && onEditLink(menu.to, menu.from, { lag: v, fromType: menu.type }); close(); }} />
                    </label>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button type="button" style={{ ...act, flex: '1 1 0', borderColor: '#FF6B6B', color: '#FFD9DE' }} onClick={() => { onDeleteLink && onDeleteLink(menu.to, menu.from, menu.type); close(); }}>امسح</button>
                        <button type="button" style={{ ...act, flex: '1 1 0' }} onClick={close}>إلغاء</button>
                    </div>
                </div>;
            })() : null}
            {sel && sheetOpen ? (
                <div className="gm-sheet-back" onClick={() => setSheetOpen(false)}>
                    <div className="gm-sheet" dir="rtl" role="dialog" aria-label="تفاصيل البند" onClick={(e) => e.stopPropagation()}>
                        <div className="gm-sheet-head">
                            <b>{sel.name || 'بند بدون اسم'}</b>
                            <button type="button" className="boq-x" aria-label="اقفل" onClick={() => setSheetOpen(false)}>×</button>
                        </div>
                        <div className="gm-sheet-grid">
                            <span>البداية</span><b>{dateOf(sel.es)}</b>
                            <span>النهاية</span><b>{endOf(sel)}</b>
                            <span>المدة</span><b>{sel.dur} يوم عمل</b>
                            {sel.code ? <><span>الكود</span><b dir="ltr">{sel.code}</b></> : null}
                            <span>سوابق</span><b>{(() => { const ps = (sel.preds || []).filter((p) => !p.id.startsWith('__')); return ps.length ? ps.slice(0, 4).map((p) => `${byId.get(p.id)?.code ? byId.get(p.id)?.code + ' · ' : ''}${byId.get(p.id)?.name || 'بند مش موجود'} (${p.type}${p.status === 'suggested' ? ' · مقترح مش شغّال' : p.status === 'rejected' ? ' · مرفوض' : ''})`).join('، ') + (ps.length > 4 ? `، و${ps.length - 4} غيرهم` : '') : 'مفيش'; })()}</b>
                            <span>لواحق</span><b>{(succs.get(sel.id) || []).length ? (succs.get(sel.id) || []).slice(0, 4).map((x) => `${x.code ? x.code + ' · ' : ''}${x.name}`).join('، ') + ((succs.get(sel.id) || []).length > 4 ? `، و${(succs.get(sel.id) || []).length - 4} غيرهم` : '') : 'مفيش'}</b>
                            {sel.critical ? <><span>المسار</span><b className="gm-crit">حرج</b></> : null}
                        </div>
                        <div className="gm-sheet-acts">
                            {onMilestone ? <button type="button" className="gm-act-btn gm-act-mile" aria-label={sel.milestone ? 'إلغاء المعلم' : 'تحويل البند لمعلم'} onClick={() => onMilestone(sel.id)}>{sel.milestone ? 'إلغاء المعلم' : 'تحويل البند لمعلم'}</button> : null}
                            <button type="button" className="gm-act-btn gm-act-hide" aria-label="إخفاء من الجدول (مش حذف — البند بيفضل في البنود)" onClick={() => { setHidden((list) => list.concat([sel.id])); setSheetOpen(false); }}>إخفاء من الجدول</button>
                        </div>
                    </div>
                </div>
            ) : null}
        </div>
    );
}
