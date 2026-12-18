import React, { useEffect, useRef, useState } from 'react';
import { arBand, arDay, arRel, TERM_TIP, dateBefore, dateFor, fmtDate, MONTH_SHORT, ganttGroups, phaseColorOf, shortName, wbsOf, workdayCalendar, wouldCycle, type Computed, type LinkType, type Project, type Schedule } from './boq'
import { procurePlan } from './readiness';;
import { useLocalState } from './ui';

import type { CalView } from './calplan';

interface Props {
    /** محور أيام تقويمية للمشاريع المستوردة من بريمافيرا */
    view?: CalView | null;
    schedule: Schedule;
    project: Project;
    openId: string | null;
    zoom: 'week' | 'day' | 'month' | 'fit' | 'quarter';
    /** ملاءمة المسار لعرض الحاوية (للطباعة): كل المشروع في العرض المتاح بدل سكرول */
    fit?: boolean;
    todayIndex: number;
    onPick: (id: string) => void;
    onPin: (id: string, pin: number) => void;
    onDuration: (id: string, days: number) => void;
    onStretch?: (id: string, es: number, days: number) => void;
    onMilestone?: (id: string) => void;
    linkMode?: boolean;
    selected?: string[];
    onToggle?: (id: string) => void;
    onLink?: (from: string, to: string, type?: LinkType) => void;
    /** نفس أكشن «ثبّت الخطة الحالية كخط أساس» في الإعدادات — بيتنادى من كارت المقارنة */
    onFreezeBaseline?: () => void;
    /** أفعال التولبار: حفظ الخطة، إعادة حساب CPM، فتح التحليل */
    onSave?: () => void;
    onRecompute?: () => void;
    onAnalysis?: () => void;
    saving?: boolean;
    /** تعديل علاقة موجودة (النوع/الفارق) من قائمة كليك اليمين على السهم */
    onEditLink?: (to: string, from: string, patch: { type?: LinkType; lag?: number }) => void;
    /** مسح علاقة من قائمة كليك اليمين */
    onDeleteLink?: (to: string, from: string) => void;
}

const DAY_PX = 26;
const MONTH_YEAR_FMT = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const MONTH_ONLY_FMT = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'long', timeZone: 'UTC' });

function pct(value: number, total: number): number {
    if (total <= 0) return 0;
    return Math.max(0, Math.min(100, (value / total) * 100));
}

/** مقبض سحب على الحد بين عمودين في صف عناوين الجانت (منطقة لمس 6px، ومؤشر col-resize) */
function ColGrip({ k, col, onDown, onMove, onUp, onFit }: {
    k: string;
    col: number;
    onDown: (event: React.PointerEvent<HTMLSpanElement>, key: string) => void;
    onMove: (event: React.PointerEvent<HTMLSpanElement>) => void;
    onUp: (commit: boolean) => void;
    onFit: (event: React.MouseEvent<HTMLSpanElement>, key: string) => void;
}) {
    return <span
        style={{ gridColumn: col }}
        className={`boq-colgrip is-grip-${k}`}
        role="separator"
        aria-orientation="vertical"
        aria-label={`عرض عمود ${k}`}
        title="اسحب الحد لتغيير عرض العمود، ودوس مرتين يظبط على أطول قيمة فيه"
        onPointerDown={(event) => onDown(event, k)}
        onPointerMove={onMove}
        onPointerUp={() => onUp(true)}
        onPointerCancel={() => onUp(false)}
        onDoubleClick={(event) => onFit(event, k)}
    />;
}

export function Gantt({ schedule, project, view, openId, zoom, fit, todayIndex, onPick, onPin, onDuration, onStretch, onMilestone, linkMode, selected, onToggle, onLink, onFreezeBaseline, onEditLink, onDeleteLink, onSave, onRecompute, onAnalysis, saving }: Props) {
    const [durMsg, setDurMsg] = useState<{ id: string; text: string } | null>(null);
    useEffect(() => { if (!durMsg) return; const t = window.setTimeout(() => setDurMsg(null), 7000); return () => window.clearTimeout(t); }, [durMsg]);
    const [collapsed, setCollapsed] = useState<string[]>([]);
    const [hidden, setHidden] = useState<string[]>([]);
    const rootRef = useRef<HTMLDivElement>(null);
    const [full, setFull] = useState(false);
    // وضع أسماء البنود: تلقائي (كامل لو داخل، وإلا مختصر) · كامل · مختصر — اختيار المستخدم بيتحفظ
    const [nameMode, setNameMode] = useState<'auto' | 'full' | 'short'>(() => {
        try {
            const saved = window.localStorage.getItem('boq.gantt.namemode.v1');
            if (saved === 'full' || saved === 'short' || saved === 'auto') return saved;
            return window.localStorage.getItem('boq.gantt.fullnames.v1') === '1' ? 'full' : 'auto';
        } catch { return 'auto'; }
    });
    const setMode = (m: 'auto' | 'full' | 'short') => { setNameMode(m); try { window.localStorage.setItem('boq.gantt.namemode.v1', m); } catch { /* التخزين مقفول */ } };
    const projKey = String((project && ((project as { id?: string }).id || (project as { name?: string }).name)) || 'default');
    const [gNameRaw] = useLocalState(`boq.gcols.${projKey}.name.v1`, 0);
    const [gNameManual, setGNameManual] = useLocalState(`boq.gcols.${projKey}.manual`, false);
    const [gcolsRaw, setGcolsSaved] = useLocalState(`boq.gcols.${projKey}.v1`, {});
    const [gcolsLive, setGcolsLive] = useState<Record<string, number> | null>(null);
    const savedCols = (gcolsRaw && typeof gcolsRaw === 'object' ? gcolsRaw : {}) as Record<string, number>;
    const gcols: Record<string, number> = { ...savedCols, ...(gcolsLive || {}) };
    useEffect(() => {
        try {
            const raw = window.localStorage.getItem(`boq.gcols.${projKey}.v1`);
            setGcolsSaved(raw ? JSON.parse(raw) : {});
        } catch (e) { void e; setGcolsSaved({}); }
        setGcolsLive(null);
    }, [projKey]);
    const nameCap = Math.max(400, Math.min(1500, Math.round((typeof window !== 'undefined' ? window.innerWidth : 1280) * 0.95)));
    const gNameSavedW = typeof gNameRaw === 'number' ? Math.max(0, Math.min(nameCap, gNameRaw)) : 0;
    const gNameW = Math.max(0, Math.min(nameCap, gcols.name || gNameSavedW || 0));
    const colStyle = (() => {
        const style: Record<string, string> = {};
        {
            const nameW = Math.min(500, Math.max(260, gNameW > 0 ? gNameW : 340));
            style['--boq-name'] = (typeof window !== 'undefined' && window.innerWidth >= 1024 && !gNameManual) ? '320px' : `${nameW + 316}px`;
        }
        ['code', 'dur', 'st', 'en', 'tf'].forEach((key) => { const w = gcols[key]; if (typeof w === 'number' && w > 0) style[`--boq-${key}`] = `${w}px`; });
        return style as React.CSSProperties;
    })();
    // أعمدة جدول الأنشطة: سحب الحد بين عمودين يغيّر عرض العمود، ودبل كليك يظبطه على أطول قيمة فيه
    const colDrag = useRef<{ key: string; x: number; dir: number; cellW: number; labelW: number; nameW: number; off: number; minBox: number; maxBox: number } | null>(null);
    const colFrame = useRef(0);
    const colNext = useRef<Record<string, number>>({});
    const colCommit = (next: Record<string, number>) => { setGcolsSaved({ ...savedCols, ...next }); setGcolsLive(null); if (typeof next.name === 'number') setGNameManual(true); };
    const colOffset = (el: HTMLElement) => {
        const cs = getComputedStyle(el);
        const num = (v: string) => parseFloat(v) || 0;
        return Math.round(num(cs.paddingInlineStart) + num(cs.paddingInlineEnd) + num(cs.borderInlineStartWidth) + num(cs.borderInlineEndWidth));
    };
    const colWidest = (key: string) => {
        const sel = key === 'name' ? '.boq-gbody .boq-gname' : key === 'code' ? '.boq-gbody .boq-gcode' : key === 'dur' ? '.boq-gbody .boq-gdur' : `.boq-gbody .boq-gcol.is-${key}`;
        const cells = Array.from(document.querySelectorAll(sel)) as HTMLElement[];
        if (!cells.length) return 0;
        const probe = document.createElement('span');
        probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;left:-9999px;top:0';
        document.body.appendChild(probe);
        let widest = 0;
        cells.forEach((el) => {
            const cs = getComputedStyle(el);
            probe.style.font = cs.font;
            probe.style.letterSpacing = cs.letterSpacing;
            probe.textContent = (el instanceof HTMLInputElement ? el.value : el.textContent || '').trim();
            widest = Math.max(widest, probe.getBoundingClientRect().width);
        });
        probe.remove();
        return Math.ceil(widest);
    };
    const colDown = (event: React.PointerEvent<HTMLSpanElement>, key: string) => {
        event.preventDefault(); event.stopPropagation();
        const grip = event.currentTarget;
        const cell = grip.previousElementSibling as HTMLElement | null;
        const label = grip.closest('.boq-glabel') as HTMLElement | null;
        if (!cell || !label) return;
        const nameEl = label.querySelector('.boq-gname') as HTMLElement | null;
        const cellW = Math.round(cell.getBoundingClientRect().width);
        const labelW = Math.round(label.getBoundingClientRect().width);
        const nameW = nameEl ? Math.round(nameEl.getBoundingClientRect().width) : 0;
        const off = colOffset(cell);
        // أعمدة العناوين بتترتب من اليمين للشمال جوه حاوية ltr: سحب الحد لليسار بيوسّع العمود
        const dir = -1;
        colDrag.current = { key, x: event.clientX, dir, cellW, labelW, nameW, off, minBox: 60, maxBox: key === 'name' ? 0 : Math.min(900, cellW + Math.max(0, nameW - 120)) };
        colNext.current = { ...gcols };
        try { grip.setPointerCapture(event.pointerId); } catch (e) { void e; }
    };
    const colMove = (event: React.PointerEvent<HTMLSpanElement>) => {
        const drag = colDrag.current;
        if (!drag) return;
        const dx = (event.clientX - drag.x) * drag.dir;
        const next: Record<string, number> = { ...colNext.current };
        if (drag.key === 'name') {
            const rest = drag.labelW - drag.nameW;
            next.name = Math.round(Math.min(500, Math.max(260, drag.labelW + dx)));
        } else {
            const box = Math.round(Math.max(drag.minBox, Math.min(drag.maxBox, drag.cellW + dx)));
            next[drag.key] = Math.max(24, box - drag.off);
            next.name = Math.round(Math.min(500, Math.max(260, drag.labelW + (box - drag.cellW))));
        }
        colNext.current = next;
        if (!colFrame.current) colFrame.current = window.requestAnimationFrame(() => { colFrame.current = 0; setGcolsLive({ ...colNext.current }); });
    };
    // اختيار الأعمدة: أي عمود في جدول الأنشطة يتشال، والمسار والبارات والسهام تفضل على تواريخها
    const [colsOpen, setColsOpen] = useState(false);
    const COL_ITEMS: { k: string; label: string; note: string }[] = [
        { k: 'wbs', label: '#', note: 'رقم البند' },
        { k: 'code', label: 'الكود', note: 'كود البند (WBS Code)' },
        { k: 'dur', label: 'المدة', note: 'مدة البند بالأيام' },
        { k: 'st', label: 'البداية', note: 'البداية المبكرة (Early Start)' },
        { k: 'en', label: 'النهاية', note: 'النهاية المبكرة (Early Finish)' },
        { k: 'tf', label: 'الفائض', note: 'الفائض الكلي (Total Float)' },
        { k: 'prog', label: 'الإنجاز %', note: 'نسبة الإنجاز المسجلة على البند' },
        { k: 'act', label: 'أدوات الصف', note: '◆ معلم و × إخفاء' },
    ];
    const toggleCol = (k: string) => {
        const hiddenNow = hideCols.includes(k);
        if (!hiddenNow && hideCols.length >= COL_ITEMS.length - 1) return; // لازم يفضل عمود واحد على الأقل
        // مش بنغيّر عرض عمود الاسم بنفسنا: عمود الاسم بيمد نفسه مكان العمود اللي اتشال،
        // فحدّ المسار مايتحركش والبارات والأسهم تفضل على تواريخها، وعرض السحب اللي ظبطه المستخدم يفضل زي ما هو
        setHideCols(hiddenNow ? hideCols.filter((x) => x !== k) : hideCols.concat(k));
    };
    const colUp = (commit: boolean) => {
        if (!colDrag.current) return;
        colDrag.current = null;
        if (colFrame.current) { window.cancelAnimationFrame(colFrame.current); colFrame.current = 0; setGcolsLive({ ...colNext.current }); }
        const next: Record<string, number> = {};
        ['code', 'dur', 'st', 'en', 'tf', 'name'].forEach((k) => { const v = colNext.current[k]; if (typeof v === 'number' && v > 0) next[k] = v; });
        if (commit) colCommit(next); else setGcolsLive(null);
    };
    const colFit = (event: React.MouseEvent<HTMLSpanElement>, key: string) => {
        event.preventDefault(); event.stopPropagation();
        const grip = event.currentTarget;
        const cell = grip.previousElementSibling as HTMLElement | null;
        const label = grip.closest('.boq-glabel') as HTMLElement | null;
        if (!cell || !label) return;
        const widest = colWidest(key);
        if (!widest) return;
        const labelW = Math.round(label.getBoundingClientRect().width);
        const nameEl = label.querySelector('.boq-gname') as HTMLElement | null;
        const nameW = nameEl ? Math.round(nameEl.getBoundingClientRect().width) : 0;
        const off = colOffset(cell);
        const next: Record<string, number> = { ...savedCols };
        if (key === 'name') {
            next.name = Math.round((labelW - nameW) + Math.max(120, Math.min(500, widest + 12)));
        } else {
            const box = Math.max(60, Math.min(900, widest + 14 + off));
            const delta = box - Math.round(cell.getBoundingClientRect().width);
            next[key] = Math.max(24, box - off);
            next.name = Math.round(labelW + delta);
        }
        colCommit(next);
    };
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
        window.setTimeout(() => { try { window.dispatchEvent(new Event('resize')); } catch (e) { void e; } }, 60);
    };
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && full) { toggleFull(); } };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });
    const [critOnly, setCritOnly] = useState(false);
    const [showMonths, setShowMonths] = useState(true);
    const [showDates, setShowDates] = useState(true);
    // على الشاشات الضيقة بنبدأ مخفيين «الكود» و«الفائض» عشان الاسم يبقى مقروء — ويرجعوا من زرار «الأعمدة» عادي
    // افتراضياً: الكود/الوحدة/المدة/الفائض مقفولين، والإنجاز % ظاهر
    const [hideColsRaw, setHideCols] = useLocalState(`boq.gchide.${projKey}.v1`, ['code', 'unit', 'tf']);
    const hideCols: string[] = Array.isArray(hideColsRaw) ? (hideColsRaw as string[]) : [];
    const showCode = !hideCols.includes('code');
    // عرض عمود الاسم: بيتظبط لوحده على أطول اسم لحد 480px، إلا لو المستخدم سحب العمود بنفسه
    const nameSig = project.items.map((it) => it.name.length).join(',');
    useEffect(() => {
        if (gNameManual) return;
        let timer = 0;
        const run = () => {
            const widest = colWidest('name');
            const head = document.querySelector('.boq-ghead .boq-glabel') as HTMLElement | null;
            const nameEl = document.querySelector('.boq-glabel.is-item .boq-gname') as HTMLElement | null;
            const sc = document.querySelector('.boq-gscroll') as HTMLElement | null;
            if (!widest || !head || !nameEl) return;
            const labelW = Math.round(head.getBoundingClientRect().width);
            const nameCell = head.querySelector('.boq-gname') as HTMLElement | null;
            const cellW = Math.round(nameEl.getBoundingClientRect().width);
            const fixedW = Math.round([...head.children].filter((c) => c !== nameCell).reduce((a, c) => a + Math.max(0, (c as HTMLElement).getBoundingClientRect().width), 0));
            const bw = sc ? sc.clientWidth : (typeof window !== 'undefined' ? window.innerWidth : 900);
            // سقف: عمود الاسم مياكلش المسار — محور الأيام يفضل 320px على الشاشات الواسعة و200px على الضيقة
            const vw = typeof window !== 'undefined' ? window.innerWidth : bw;
            const minAxis = Math.max(vw >= 1100 ? 320 : 200, Math.round(bw * 0.60));
            const capMax = Math.min(424, Math.max(260, Math.round(bw * 0.40)));
            const cap = Math.min(capMax, Math.max(320, bw - minAxis));
            // الاسم بيلتف، فمش لازم عمود الاسم يشيل أطول اسم على سطر واحد — سقفه 300px والمحور ياخد الباقي
            const need = Math.min(300, widest) + fixedW + 6;
            const target = vw >= 1100 ? 340 : 260;
            if (Math.abs(target - labelW) < 3) return;
            setGcolsSaved({ ...savedCols, name: Math.max(260, target) });
        };
        const kick = () => { window.clearTimeout(timer); timer = window.setTimeout(run, 80); };
        kick();
        window.addEventListener('resize', kick);
        return () => { window.clearTimeout(timer); window.removeEventListener('resize', kick); };
    }, [nameSig, gNameManual, showCode, hideCols.join(','), gcolsRaw]);

    // مصدر واحد لعرض الأعمدة: خلايا الهيدر بتاخد عرضها من خلية الصف المقابلة بعد الرسم
    useEffect(() => {
        const align = () => {
            const head = document.querySelector('.boq-ghead .boq-glabel') as HTMLElement | null;
            const row = document.querySelector('.boq-glabel.is-item') as HTMLElement | null;
            if (!head || !row) return;
            const pick = (el: HTMLElement) => [...el.children].filter((c) => !((c as HTMLElement).className || '').includes('colgrip')) as HTMLElement[];
            const rk = pick(row);
            const hk = pick(head);
            const n = Math.min(rk.length, hk.length);
            for (let i = 0; i < n; i += 1) {
                if (hk[i].classList.contains('boq-gact-h')) break;
                const w = Math.round(rk[i].getBoundingClientRect().width);
                if (w > 0 && hk[i].dataset.w !== String(w)) {
                    hk[i].dataset.w = String(w);
                    hk[i].style.flex = `0 0 ${w}px`;
                    hk[i].style.width = `${w}px`;
                }
            }
        };
        const timer = window.setTimeout(align, 120);
        window.addEventListener('resize', align);
        return () => { window.clearTimeout(timer); window.removeEventListener('resize', align); };
    });

    // ارتفاع الصفوف مش ثابت (الاسم بيلتف)، فالأسهم بتتحسب من مكان كل صف الفعلي مش من رقم ثابت
    const linksRef = useRef<SVGSVGElement | null>(null);
    const [rowGeom, setRowGeom] = useState<{ rows: { top: number; h: number }[]; total: number }>({ rows: [], total: 0 });
    useEffect(() => {
        const measure = () => {
            const body = document.querySelector('.boq-gbody') as HTMLElement | null;
            if (!body) return;
            const bt = body.getBoundingClientRect().top;
            const kids = [...body.children].filter((c) => !!(c as HTMLElement).classList && (c as HTMLElement).classList.contains('boq-glabel')) as HTMLElement[];
            const next = kids.map((k) => { const r = k.getBoundingClientRect(); return { top: Math.round(r.top - bt), h: Math.round(r.height) }; });
            const total = Math.round(body.getBoundingClientRect().height);
            body.setAttribute('data-rg', `${total}/${next.length}/${next[0] ? next[0].h : 0}`);
            setRowGeom((prev) => {
                if (prev.total === total && prev.rows.length === next.length && prev.rows.every((r, i) => r.top === next[i].top && r.h === next[i].h)) return prev;
                return { rows: next, total };
            });
        };
        const timer = window.setTimeout(measure, 120);
        const timer2 = window.setTimeout(measure, 900);
        window.addEventListener('resize', measure);
        let ro: ResizeObserver | null = null;
        const body = document.querySelector('.boq-gbody') as HTMLElement | null;
        if (body && typeof ResizeObserver !== 'undefined') {
            ro = new ResizeObserver(() => measure());
            ro.observe(body);
        }
        return () => { window.clearTimeout(timer); window.clearTimeout(timer2); window.removeEventListener('resize', measure); if (ro) ro.disconnect(); };
    });
    const yPx = (v: number) => {
        const i = Math.floor(v);
        const g = rowGeom.rows[i];
        if (!g) return v * rowPx;
        return g.top + (v - i) * g.h;
    };

    // الأسهم بتترسم من هندسة الصفوف الحقيقية وقت الرسم (مفيش أرقام محسوبة مقدماً)
    useEffect(() => {
        let raf = 0;
        const paint = () => {
            const svg = linksRef.current;
            if (!svg) return;
            const body = svg.parentElement as HTMLElement | null;
            if (!body) return;
            const bb = body.getBoundingClientRect();
            const w = Math.max(1, Math.round(svg.clientWidth || bb.width));
            const labels = [...body.children].filter((c) => !!(c as HTMLElement).classList && (c as HTMLElement).classList.contains('boq-glabel')) as HTMLElement[];
            const rects = labels.map((l) => { const r = l.getBoundingClientRect(); return { top: r.top - bb.top, h: r.height }; });
            const py = (v: number) => {
                const i = Math.floor(v);
                const g = rects[i];
                return g ? g.top + (v - i) * g.h : v * 26;
            };
            svg.setAttribute('viewBox', `0 0 ${w} ${Math.max(1, Math.round(bb.height))}`);
            const yAt = (i: number, frac: number) => { const g = rects[i]; return g ? g.top + frac * g.h : py(i + frac); };
            svg.querySelectorAll('polyline[data-arrow]').forEach((pl) => {
                try {
                    const a = JSON.parse(pl.getAttribute('data-arrow') || '{}') as { x1: number; x2: number; i1: number; i2: number; ov: [number, number][] | null };
                    const x1p = (a.x1 / 100) * w;
                    const x2p = (a.x2 / 100) * w;
                    const yTop = yAt(a.i1, 0.72);
                    const yMid = yAt(a.i2, 0.5);
                    const route = a.ov && a.ov.length ? a.ov.map((pt) => `${(pt[0] / 100) * w},${py(pt[1])}`) : [`${x1p},${yTop}`, `${x1p},${yMid}`, `${x2p},${yMid}`];
                    pl.setAttribute('points', route.join(' '));
                } catch (e) { void e; }
            });
            svg.querySelectorAll('polygon[data-head]').forEach((pg) => {
                try {
                    const h = JSON.parse(pg.getAttribute('data-head') || '{}') as { x2: number; i2: number; ov: number };
                    const x2p = (h.x2 / 100) * w;
                    const y2p = yAt(h.i2, 0.5);
                    pg.setAttribute('points', h.ov
                        ? `${x2p},${y2p + 1} ${x2p - 4},${y2p - 6} ${x2p + 4},${y2p - 6}`
                        : `${x2p},${y2p} ${x2p - 7},${y2p - 3.5} ${x2p - 7},${y2p + 3.5}`);
                } catch (e) { void e; }
            });
        };
        const kick = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { paint(); raf = requestAnimationFrame(paint); }); };
        kick();
        const t1 = window.setTimeout(kick, 250);
        const t2 = window.setTimeout(kick, 1000);
        const t3 = window.setTimeout(kick, 2500);
        const root = rootRef.current;
        let mo: MutationObserver | null = null;
        let ro: ResizeObserver | null = null;
        if (root && typeof MutationObserver !== 'undefined') { mo = new MutationObserver(kick); mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] }); }
        if (root && typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(kick); ro.observe(root); }
        if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) { document.fonts.ready.then(kick).catch(() => undefined); }
        window.addEventListener('resize', kick);
        return () => { cancelAnimationFrame(raf); window.clearTimeout(t1); window.clearTimeout(t2); window.clearTimeout(t3); if (mo) mo.disconnect(); if (ro) ro.disconnect(); window.removeEventListener('resize', kick); };
    }, []);

    const [showDeps, setShowDeps] = useState(true);
    const [allArrowsRaw, setAllArrowsRaw] = useState<boolean | null>(null);
    // معالم البنود (نقطة التوريد الحرجة، المعلم، وخط الـFree Float) مخفية افتراضيًا — زر «معالم الجدول» بيظهرها
    const [showMarksRaw, setShowMarksRaw] = useLocalState('boq.gmarks.v1', false);
    const showMarks = showMarksRaw === true;
    const [showBaseRaw, setShowBaseRaw] = useLocalState('boq.gbase.v1', false);
    const baselinePlan = project.baselinePlan;
    const showBase = showBaseRaw === true && !!baselinePlan;
    const [linkColorRaw, setLinkColorRaw] = useLocalState('boq.glink.color.v1', 'auto');
    const [linkWidthRaw, setLinkWidthRaw] = useLocalState('boq.glink.width.v1', 1.8);

    const [linkHotRaw, setLinkHotRaw] = useLocalState('boq.glink.hot.v1', false);
    const [themeTag, setThemeTag] = useState('');
    useEffect(() => {
        const read = () => setThemeTag(document.documentElement.getAttribute('data-boq-theme') || '');
        read();
        if (typeof MutationObserver === 'undefined') return;
        const mo = new MutationObserver(read);
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-boq-theme'] });
        return () => mo.disconnect();
    }, []);
    // الافتراضي أسود واضح (وأبيض على الثيمات الغامقة عشان يبان) — والمستخدم يقدر يغيّر اللون والسماكة
    const darkTheme = ['dark', 'onyx', 'eng', 'blue', 'earth'].indexOf(themeTag) !== -1;
    const linkColor = typeof linkColorRaw === 'string' && linkColorRaw !== 'auto' ? linkColorRaw : darkTheme ? '#f2f4f7' : '#111827';
    const linkW = typeof linkWidthRaw === 'number' ? Math.max(1, Math.min(6, linkWidthRaw)) : 1.1;
    // أقل من 1024: الافتراضي «أسهم البند المحدد بس» — كل الأسهم بتكوّم خطوط على التابلت
    const [linkFocusRaw, setLinkFocusRaw] = useLocalState('boq.glink.focus.v1', typeof window !== 'undefined' && window.innerWidth < 1024);
    const linkFocus = linkFocusRaw === true;
    const linkHot = linkHotRaw === true;
    const [linkDrag, setLinkDrag] = useState<{ from: string; over: string | null } | null>(null);
    // رسم العلاقات بالإيد: تظهر نقطتي بداية/نهاية على الشريط اللي تحت الماوس، والسحب من نقطة يحدد نوع العلاقة
    const [drawMode, setDrawMode] = useState(false);
    const [barHover, setBarHover] = useState<string | null>(null);
    const [draw, setDraw] = useState<{ from: string; side: 's' | 'e'; x0: number; y0: number; x1: number; y1: number; over: string | null; overSide: 's' | 'e' | null; bad: string | null } | null>(null);
    const [arrowMenu, setArrowMenu] = useState<{ from: string; to: string; x: number; y: number } | null>(null);
    const [undoLog, setUndoLog] = useState<{ kind: 'add' | 'del'; from: string; to: string; type: LinkType; lag: number }[]>([]);
    const drawLayerRef = useRef<HTMLDivElement>(null);
    const holdRef = useRef<number | null>(null);
    // D26: نفس فحص الحلقة المستخدم في واجهة الربط — البنود اللي الربط عليها هيعمل حلقة بتتعلم وبتتمنع
    const [blockMsg, setBlockMsg] = useState('');
    // نتيجة آخر محاولة ربط بالسحب: نجاح أو سبب الفشل (بدل ما الرسالة القديمة تفضل زي ما هي)
    const [linkNote, setLinkNote] = useState<{ text: string; err: boolean } | null>(null);
    const blocked = new Set<string>(linkDrag ? project.items.filter((it) => wouldCycle(project.items, linkDrag.from, it.id)).map((it) => it.id) : []);
    const [rowPx, setRowPx] = useState(30);
    const sel = new Set(selected || []);
    const focusId = openId || (sel.size === 1 ? Array.from(sel)[0] : null);
    const rowAt = (x: number, y: number): string | null => {
        const el = document.elementFromPoint(x, y) as HTMLElement | null;
        const hit = el && el.closest ? (el.closest('[data-row-id]') as HTMLElement | null) : null;
        return hit ? hit.getAttribute('data-row-id') : null;
    };
    const nmOf = (id: string): string => { const it = project.items.find((x) => x.id === id); return it ? (it.code || it.name) : '؟'; };
    const barSideAt = (rowId: string, clientX: number): 's' | 'e' => {
        const bar = rootRef.current ? (rootRef.current.querySelector(`.boq-gtrack[data-row-id="${rowId}"] .boq-bar`) as HTMLElement | null) : null;
        if (!bar) return 's';
        const r = bar.getBoundingClientRect();
        return clientX < r.left + r.width / 2 ? 's' : 'e';
    };
    const linkTypeOf = (a: 's' | 'e', b: 's' | 'e'): LinkType => (a === 'e' ? (b === 's' ? 'FS' : 'FF') : (b === 's' ? 'SS' : 'SF'));
    const sideName = (k: 's' | 'e'): string => (k === 's' ? 'بداية' : 'انتهاء');
    const localPoint = (clientX: number, clientY: number) => {
        const r = drawLayerRef.current ? drawLayerRef.current.getBoundingClientRect() : null;
        return { x: clientX - (r ? r.left : 0), y: clientY - (r ? r.top : 0) };
    };
    const startDraw = (id: string, side: 's' | 'e', clientX: number, clientY: number) => {
        const p = localPoint(clientX, clientY);
        setBlockMsg(''); setLinkNote(null);
        setDraw({ from: id, side, x0: p.x, y0: p.y, x1: p.x, y1: p.y, over: null, overSide: null, bad: null });
    };
    const moveDraw = (clientX: number, clientY: number) => {
        setDraw((d) => {
            if (!d) return d;
            const p = localPoint(clientX, clientY);
            const over = rowAt(clientX, clientY);
            const overId = over && over !== d.from ? over : null;
            let bad: string | null = null;
            if (overId) {
                const target = project.items.find((x) => x.id === overId);
                if (target && (target.preds || []).some((pr) => pr.id === d.from)) bad = 'فيه علاقة أصلاً بين البندين';
                else if (wouldCycle(project.items, d.from, overId)) bad = 'الربط ده بيعمل حلقة مقفولة';
            }
            return { ...d, x1: p.x, y1: p.y, over: overId, overSide: overId ? barSideAt(overId, clientX) : null, bad };
        });
    };
    const finishDraw = (id: string, side: 's' | 'e', clientX: number, clientY: number) => {
        setDraw(null);
        const over = rowAt(clientX, clientY);
        if (!over || over === id) { setBlockMsg(''); setLinkNote({ text: 'ما اتربطتش: سيبت الخط في مكان فاضي أو على نفس البند. اسحب من نقطة بداية/نهاية بند لنقطة في بند تاني.', err: true }); return; }
        const side2 = barSideAt(over, clientX);
        const type = linkTypeOf(side, side2);
        const target = project.items.find((x) => x.id === over);
        if (target && (target.preds || []).some((pr) => pr.id === id)) { setLinkNote({ text: `مش هينفع: فيه علاقة أصلاً بين «${nmOf(id)}» و«${nmOf(over)}». عدّلها بكليك يمين على السهم.`, err: true }); return; }
        if (wouldCycle(project.items, id, over)) { setLinkNote({ text: `مش هينفع: «${nmOf(over)}» أصلاً سابق لـ «${nmOf(id)}»، فالربط ده بيعمل حلقة مقفولة.`, err: true }); return; }
        if (!onLink) return;
        onLink(id, over, type);
        setUndoLog((l) => l.concat([{ kind: 'add' as const, from: id, to: over, type, lag: 0 }]).slice(-20));
        setLinkNote({ text: `اتضافت: ${sideName(side)} ${nmOf(id)} ← ${sideName(side2)} ${nmOf(over)} (${type}) — التواريخ اتحدّثت.`, err: false });
    };
    const undoLink = () => {
        const last = undoLog[undoLog.length - 1];
        if (!last) return;
        setUndoLog((l) => l.slice(0, -1));
        if (last.kind === 'add') { onDeleteLink && onDeleteLink(last.to, last.from); setLinkNote({ text: `اتشالت العلاقة اللي لسه متضافه: ${nmOf(last.from)} ← ${nmOf(last.to)}.`, err: false }); }
        else if (onLink) { onLink(last.from, last.to, last.type); setLinkNote({ text: `رجّعت العلاقة اللي اتشالت: ${nmOf(last.from)} ← ${nmOf(last.to)}.`, err: false }); }
    };

    const total = Math.max(1, schedule.total);
    const dayMode = zoom === 'day';
    const monthMode = zoom === 'month';
    const quarterMode = zoom === 'quarter';
    // هوامش زمنية قبل بداية المشروع وبعد نهايته، عشان الرسم ميتقطعش عند الطرفين — نسبة من المدة بحد أدنى وأقصى
    // هامش بداية صغير (يومين-4 أيام) — كان بيوصل أسبوعين فراغ قبل بداية المشروع على المشاريع الطويلة
    const padB = Math.max(2, Math.min(4, Math.round(total * 0.02)));
    // هامش النهاية أوسع من البداية عشان آخر بند يبان كامل ومفيش «قطع» عند حرف التشارت
    const padA = padB + Math.max(6, Math.round(total * 0.04));
    const span = total + padB + padA;
    // موضع يوم الشغل i على المسار بعد إزاحة هامش البداية
    const X = (i: number) => pct(i + padB, span);
    // تاريخ أي مؤشر على المسار — يدعم المؤشرات السالبة (أيام هامش البداية) بالمشي لورا من أول يوم شغل
    const holKey = (project.holidays || []).join(',') + '|' + JSON.stringify(project.holidayPack || null);
    const cal = React.useMemo(() => (view && view.dates.length ? view.dates : workdayCalendar(project.start, project.weekend, Math.max(1, total + 1))), [project.start, project.weekend, total, holKey, view]);
    const dateAt = (i: number): Date => {
        if (i >= 0) {
            const iso = cal[Math.min(i, cal.length - 1)] || cal[cal.length - 1];
            return new Date(iso + 'T00:00:00Z');
        }
        const cursor = new Date(cal[0] + 'T00:00:00Z');
        if (view) { cursor.setUTCDate(cursor.getUTCDate() + i); return cursor; }
        let counted = 0;
        let guard = 0;
        while (counted > i && guard < 2000) {
            cursor.setUTCDate(cursor.getUTCDate() - 1);
            if (project.weekend.indexOf(cursor.getUTCDay()) === -1) counted -= 1;
            guard += 1;
        }
        return cursor;
    };
    const scrollRef = useRef<HTMLDivElement>(null);
    const nameRef = useRef<HTMLDivElement>(null);
    const headNameRef = useRef<HTMLSpanElement>(null);
    const [nameCellW, setNameCellW] = useState(0);
    // قياس نص فعلي (canvas measureText) مش تخمين عدد حروف
    // القياس لازم يكون بخط الخلية اللي بتتعرض فعلًا (خط صفوف البنود)، مش بخط رأس العمود — الخطين مش نفس الحجم،
    // فكان القياس بيطلع أصغر من الرسم الحقيقي وبيسيب قطع 4 بكسل في 768.
    const textW = (text: string): number => {
        try {
            const body = rootRef.current ? (rootRef.current.querySelector('.boq-gbody .boq-glabel.is-item .boq-gname') as HTMLElement | null) : null;
            const el = body || headNameRef.current;
            const cs = el ? getComputedStyle(el) : null;
            const font = cs ? `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}` : '12px system-ui';
            const cv = (textW as unknown as { cv?: HTMLCanvasElement }).cv || ((textW as unknown as { cv?: HTMLCanvasElement }).cv = document.createElement('canvas'));
            const ctx = cv.getContext('2d');
            if (!ctx) return text.length * 7;
            ctx.font = font;
            return ctx.measureText(text).width;
        } catch { return text.length * 7; }
    };
    // عرض خلية الاسم بيتحسب من نفس أرقام التخطيط (عرض الليبل ناقص باقي الأعمدة) — مش من قياس عنصر ممكن يبقى مش هو
    const nameCellPxRef = useRef(0);
    const nameFits = (text: string): boolean => nameCellPxRef.current > 0 && textW(text) <= nameCellPxRef.current - 34;
    // قص عند حد كلمة لحد ما النص يدخل فعليًا — ده اللي يضمن صفر قطع في أي عرض
    const fitTo = (text: string, w: number): string => {
        if (w <= 0) return text;
        if (textW(text) <= w) return text;
        let t = text;
        while (t.length > 4 && textW(`${t}…`) > w) t = t.slice(0, -1);
        const sp = t.lastIndexOf(' ');
        const base = (sp > 4 ? t.slice(0, sp) : t).replace(/[\s\-–—:،,]+$/, '');
        return `${base}…`;
    };
    const labelFor = (it: { name: string; shortLabel?: string }): string => {
        const short = it.shortLabel || shortName(it.name, '', false, 0);
        if (nameMode === 'full') return it.name;
        const w = Math.max(40, nameCellPxRef.current - 34);
        if (nameMode === 'short') return fitTo(short, w);
        if (nameFits(it.name)) return it.name;
        return fitTo(short, w);
    };
    const [boxW, setBoxW] = useState(0);
    const cardsRef = useRef<HTMLDivElement>(null);
    const [cardsW, setCardsW] = useState(0);
    const [namePx, setNamePx] = useState(0);
    useEffect(() => {
        const el = cardsRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return;
        const ro = new ResizeObserver(() => setCardsW(el.clientWidth));
        ro.observe(el);
        setCardsW(el.clientWidth);
        return () => ro.disconnect();
    }, []);
    useEffect(() => {
        const measure = () => {
            if (scrollRef.current) setBoxW(scrollRef.current.clientWidth);
            if (nameRef.current) setNamePx(Math.round(nameRef.current.getBoundingClientRect().width));
            if (rootRef.current) {
                const cssRow = parseFloat(getComputedStyle(rootRef.current).getPropertyValue('--boq-row'));
                if (cssRow > 0) setRowPx(cssRow);
            }
        };
        measure();
        const ro = new ResizeObserver(measure);
        if (scrollRef.current) ro.observe(scrollRef.current);
        if (nameRef.current) ro.observe(nameRef.current);
        // عرض خلية الاسم الفعلي في صفوف الجسم (مش عرض صندوق الرأس) — ده اللي النص بيتعرض جواه
        const bodyName = rootRef.current ? ((rootRef.current.querySelector('.boq-gbody .boq-glabel.is-item .boq-gname') || rootRef.current.querySelector('.boq-gbody .boq-gname')) as HTMLElement | null) : null;
        const cellEl = bodyName || headNameRef.current;
        if (cellEl) { setNameCellW(Math.round(cellEl.getBoundingClientRect().width)); ro.observe(cellEl); }
        return () => ro.disconnect();
    }, []);
    const byId = new Map(schedule.items.map((item) => [item.id, item] as [string, Computed]));
    const [drag, setDrag] = useState<{ id: string; label: string } | null>(null);
    const [scale, setScale] = useState(1);
    const dragRef = useRef<{ id: string; mode: 'move' | 'resize'; startX: number; pxPerDay: number; es0: number; dur0: number } | null>(null);

    // التقسيم في الجانت = نفس تقسيم شيتات ملف الإكسل (item.sec)، والترتيب بأقرب بداية، وترقيم WBS ولون لكل مرحلة
    // مفيش بنود من عندنا: بنود المقايسة بس — أي معلَم مولّد (__start / __finish) مبيتعرضش كصف ولا بيتعدّ
    const ownItems = schedule.items.filter((it) => !String(it.id).startsWith('__'));
    const groups = ganttGroups({ ...schedule, items: ownItems }).map((group) => ({ trade: group.key, rows: group.items }));
    const wbs = wbsOf(schedule);
    const phaseColor = phaseColorOf(schedule);

    type Row = { kind: 'group'; trade: string; label: string; count: number; shown: number } | { kind: 'item'; item: Computed };
    const rows: Row[] = [];
    groups.forEach((group) => {
        const visible = group.rows.filter((item) => !hidden.includes(item.id) && (!critOnly || item.critical));
        const open = !collapsed.includes(group.trade);
        rows.push({ kind: 'group', trade: group.trade, label: group.trade, count: group.rows.length, shown: visible.length });
        if (open) visible.forEach((item) => rows.push({ kind: 'item', item }));
    });

    const index = new Map<string, number>();
    rows.forEach((row, position) => {
        if (row.kind === 'item') index.set(row.item.id, position);
    });


    const step = dayMode
        ? total <= 150 ? 5 : total <= 400 ? 10 : total <= 1200 ? 30 : 60
        : monthMode
            ? total <= 90 ? 30 : total <= 400 ? 60 : total <= 1200 ? 120 : 365
            : total <= 30 ? 5 : total <= 80 ? 10 : total <= 160 ? 20 : total <= 400 ? 30 : total <= 900 ? 60 : total <= 2000 ? 120 : 365;
    const rawTicks: number[] = [];
    for (let day = -padB; day <= total + padA; day += step) rawTicks.push(day);
    if (rawTicks[rawTicks.length - 1] !== total + padA) rawTicks.push(total + padA);
    const minGap = typeof window !== "undefined" && window.innerWidth < 500 ? 28 : 7;
    const px = (day: number) => pct(Math.max(0, Math.min(day + padB, span)), span);
    const ticks = rawTicks.filter((day, index) => index === 0 || index === rawTicks.length - 1 || (Math.abs(px(day) - px(rawTicks[index - 1])) >= minGap && Math.abs(px(rawTicks[index + 1]) - px(day)) >= minGap));

    const TOP_ROWS = 0; // مفيش صفوف من عندنا: الشبكة والجدول = بنود المقايسة بس، بترتيب المستخدم
    const noRows = schedule.items.length === 0;
    const MILE_ROWS = 0;
    // بداية ونهاية شريط كل صف بند على المسار — بتتحسب مرة وتتستخدم في تمرير الأسهم من غير ما تعدي على أي شريط
    const rowSpanX = new Map<number, { a: number; b: number }>();
    rows.forEach((row, position) => {
        if (row.kind === 'item') rowSpanX.set(position, { a: X(row.item.es), b: X(row.item.ef) });
    });
    // أسهم العلاقات: كل علاقة بين بندين ظاهرين بتترسم، والباقي بيتحسب عشان نقول للمستخدم كام علاقة مش مرسومة وليه
    type GArrow = { from: string; to: string; x1: number; y1: number; x2: number; y2: number; hot: boolean; drive: boolean; ctrl: number; fan: number; pts: [number, number][]; overlap: boolean };
    const links: GArrow[] = [];
    let relTotal = 0;
    let relHidden = 0;
    let relMissing = 0;
    // المقترحات المعلّقة مش علاقات معتمدة: بتتعدّ لوحدها عشان الرقم ما يخلطش الاتنين
    let relSuggested = 0;
    schedule.items.forEach((item) => {
        (item.preds || []).forEach((pred) => {
            if ((pred as { status?: string }).status === 'suggested') { relSuggested += 1; return; }
            relTotal += 1;
            const source = byId.get(pred.id);
            if (!source) { relMissing += 1; return; }
            // أسهم المعالم بتترسم زي أي علاقة (المعلَم نقطة على تاريخه) — الصفوف المولّدة __ مش في الفهرس أصلًا
            const from = index.get(pred.id);
            const to = index.get(item.id);
            if (from === undefined || to === undefined) { relHidden += 1; return; }
            const lt = pred.type || 'FS';
            links.push({
                from: pred.id,
                to: item.id,
                x1: source.milestone ? X(source.es) : lt === 'SS' || lt === 'SF' ? X(source.es) : X(source.ef),
                y1: from + TOP_ROWS + 0.5,
                x2: item.milestone ? X(item.es) : lt === 'FF' || lt === 'SF' ? X(item.ef) : X(item.es),
                y2: to + TOP_ROWS + 0.5,
                hot: source.critical && item.critical,
                drive: false,
                ctrl: (lt === 'FS' ? source.ef : lt === 'SS' ? source.es : lt === 'FF' ? source.ef - item.dur : source.es - item.dur) + (pred.lag || 0),
                fan: 0,
                pts: [],
                // اللاحق بيبدأ قبل ما السابق يخلص (تداخل)؟ ساعتها بس بنستخدم الراوتر اللي بيلف حوالين الأشرطة
                overlap: (lt === 'FS' || lt === 'FF') ? item.es < source.ef - 0.01 : item.es < source.es - 0.01,
            });
        });
    });

    // السهم «المحرّك»: العلاقة اللي فعلاً بتحدد بداية البند التالي (أبعد تاريخ تحكم) — بتترسم غامق،
    // والباقي بيرسم خفيف للسياق. كده العين بتمشي على سلسلة واحدة واضحة بدل شبكة خطوط متلخبطة
    {
        const best = new Map<string, number>();
        links.forEach((l) => {
            const cur = best.get(l.to);
            if (cur === undefined || l.ctrl > cur) best.set(l.to, l.ctrl);
        });
        links.forEach((l) => { l.drive = Math.abs((best.get(l.to) as number) - l.ctrl) < 0.001; });
    }
    // تباعد الأسهم المتجمعة على نفس العمود الزمني عشان مترسمش فوق بعضها
    {
        const bucketOf = links.map((l) => Math.round(l.x2 * 2) / 2);
        const counts = new Map<number, number>();
        bucketOf.forEach((k) => counts.set(k, (counts.get(k) || 0) + 1));
        const seen = new Map<number, number>();
        links.forEach((l, i) => {
            const k = bucketOf[i];
            const n = counts.get(k) || 1;
            if (n < 2) return;
            const idx = seen.get(k) || 0;
            seen.set(k, idx + 1);
            l.fan = Math.max(-3, Math.min(3, idx - (n - 1) / 2)) * 1.2;
        });
    }
    // لو المستخدم مخبّي الأسهم وعمل رابطة جديدة، نرجّع الأسهم تظهر بدل ما يقول «اتعمل رابط» ومفيش حاجة بتتغير
    const linkCountRef = useRef<number | null>(null);
    useEffect(() => {
        const count = links.length;
        if (linkCountRef.current === null) { linkCountRef.current = count; return; }
        if (count > linkCountRef.current) setShowDeps(true);
        linkCountRef.current = count;
    }, [links.length]);
    // مسار السهم: يطلع من حرف شريط السابق لفوق (في الممر بين الصفوف)، يمشي أفقي، ينزل في أقرب ممر فاضي،
    // وبعدين يدخل على أول/آخر شريط التالي من فوقه — عشان مفيش خط يعدي على جسم أي نشاط.
    // الممرات بتتوزّع: كل سهم بياخد أقرب نقطة فاضية له مع جزاء على الازدحام، بدل ما كل الخطوط تتكدس على اليمين
    // الممر بوحدات الصفوف (مش بكسل): الشريط ارتفاعه 15px في صف 30px، فالممر فوق الشريط بحوالي 0.33 صف
    const corridor = 0.38;
    const usedLanes = new Map<number, number>();
    const spanRows: { y: number; a: number; b: number }[] = [];
    rowSpanX.forEach((spanX, position) => spanRows.push({ y: position + TOP_ROWS + 0.5, a: spanX.a, b: spanX.b }));
    spanRows.sort((p, q) => p.y - q.y);
    // أول فهرس y بتاعه أكبر من أو يساوي القيمة (spanRows مرتبة بالـ y) علشان نتفادى المرور على كل الصفوف
    const lowerIdx = (y: number): number => { let lo = 0; let hi = spanRows.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (spanRows[mid].y < y) lo = mid + 1; else hi = mid; } return lo; };
    const laneGrid: number[] = [];
    for (let x = 0.25; x <= 99.75; x += 0.25) laneGrid.push(x);
    const clampX = (x: number) => Math.max(0.3, Math.min(99.7, x));
    const freeScore = (x: number, lo: number, hi: number): number => {
        // كام صف بيمر عليه العمود الرأسي عند x بين الصفين lo و hi (0 = ممر نضيف)
        let hits = 0;
        for (let k = lowerIdx(lo + 0.01); k < spanRows.length; k += 1) {
            const sp = spanRows[k];
            if (sp.y >= hi - 0.01) break;
            // العمود الرأسي بيمشي في الممر فوق الصفوف: صف المصدر وأبعد صف هدف مش بيتقاطعوا معاه، فمنحسبهمش
            if (sp.y <= lo + 0.01) continue;
            if (x > sp.a - 0.2 && x < sp.b + 0.2) hits += 1;
        }
        return hits;
    };
    // تجميع الأسهم حسب مصدرها: كل الأسهم الخارجة من نفس البند بتاخد عمود رأسي واحد (ترنك) بيتفرّع على الصفوف.
    // من غير التجميع ده، كل سهم بيدور على ممر لوحده فتطلع «غابة» أعمدة جنب بعض في أول المشروع.
    const laneGroups = new Map<string, { x1: number; y1: number; lo: number; hi: number; members: GArrow[] }>();
    links.forEach((l) => {
        // الأسهم القصيرة (الهدف قريب من المصدر) بتاخد ممر لوحدها قريب؛ التجميع في ممر واحد للبعيدة بس
        const key = `${l.x1.toFixed(2)}|${l.y1.toFixed(2)}${Math.abs(l.y2 - l.y1) <= 4 ? `|${l.to}` : ''}`;
        const lo = Math.min(l.y1, l.y2);
        const hi = Math.max(l.y1, l.y2);
        const g = laneGroups.get(key);
        if (g) { g.lo = Math.min(g.lo, lo); g.hi = Math.max(g.hi, hi); g.members.push(l); }
        else laneGroups.set(key, { x1: l.x1, y1: l.y1, lo, hi, members: [l] });
    });
    // الأولوية للأسهم المحرّكة: بتحجز ممراتها النضيفة الأول، والباقي (الفواتح) ياخد اللي يفضل.
    // في المشاريع الكبيرة (مئات العلاقات) ده اللي بيخلي السلسلة الحاكمة واضحة والنظر ما يتوهش
    const laneOrder = [...laneGroups.values()].sort((a, b) => {
        const ad = a.members.some((m) => m.drive) ? 0 : 1;
        const bd = b.members.some((m) => m.drive) ? 0 : 1;
        return ad - bd;
    });
    laneOrder.forEach((g) => {
        const stub = Math.min(2.5, Math.abs(g.members[0].x2 - g.x1) / 2 + 0.6);
        const ideal = clampX(g.x1 + stub);
        let best = -1;
        let bestScore = Infinity;
        for (let i = 0; i < laneGrid.length; i += 1) {
            const x = laneGrid[i];
            const hits = freeScore(x, g.lo, g.hi);
            const crowd = usedLanes.get(x) || 0;
            // تقاطع مع شريط = تكلفة كبيرة، بس مش منع تام: لو مفيش ممر نضيف نختار الأقل تقاطعاً بدل ما نرجّع لكل سهم ممر لوحده
            // الممر النضيف (صفر تقاطع مع أي شريط) بيكسب دايمًا لو موجود؛ التقاطع عقوبة كبيرة جدًا
            const score = Math.abs(x - ideal) + hits * 200 + crowd * 2.5;
            if (score < bestScore) { bestScore = score; best = x; }
        }
        const lane = best >= 0 ? best : ideal;
        usedLanes.set(lane, (usedLanes.get(lane) || 0) + 1);
        g.members.forEach((l) => {
            l.pts = [[l.x1, l.y1], [l.x1, l.y1 - corridor], [lane, l.y1 - corridor], [lane, l.y2 - corridor], [l.x2, l.y2 - corridor], [l.x2, l.y2]];
        });
    });

    // ممرات متدرجة: لو لسه فيه سهم عموده الرأسي بيعدي على شريط (مفيش ممر نضيف على طول المسافة)،
    // السهم ينزل درجة درجة: أفقي في ممر الصف، رأسي في عمود فاضي، لحد ما يوصل — عشان صفر تعدّي على أي شريط
    const rowCount = Math.max(1, rows.length);
    const rowIndexAt = (y: number) => Math.max(0, Math.min(rowCount - 1, Math.round(y - TOP_ROWS - 0.5)));
    // مهم: spanRows مش مفهرسة بترتيب الصفوف (بتتخطى صفوف الأقسام والمعالم)، فالمقارنة بالـ y مش بالفهرس
    const colFree = (x: number, r0: number, r1: number): boolean => {
        const y0 = Math.min(r0, r1) + TOP_ROWS + 0.5;
        const y1 = Math.max(r0, r1) + TOP_ROWS + 0.5;
        for (let k = lowerIdx(y0 - 0.01); k < spanRows.length; k += 1) {
            const sp = spanRows[k];
            if (sp.y > y1 + 0.01) break;
            if (sp.y < y0 - 0.01) continue;
            if (x > sp.a - 0.2 && x < sp.b + 0.2) return false;
        }
        return true;
    };
    const colStep = 0.25;
    const cols = Math.round(100 / colStep) + 1;
    const staircase = (l: GArrow): [number, number][] | null => {
        const rs = rowIndexAt(l.y1);
        const rt = rowIndexAt(l.y2);
        const cs = Math.max(1, Math.min(cols - 2, Math.round(clampX(l.x1) / colStep)));
        const ct = Math.max(1, Math.min(cols - 2, Math.round(clampX(l.x2) / colStep)));
        const keyOf = (r: number, c: number) => r * cols + c;
        const prev = new Map<number, number>();
        const start = keyOf(rs, cs);
        const goal = keyOf(rt, ct);
        prev.set(start, -1);
        let queue: number[] = [start];
        let guard = 0;
        while (queue.length && !prev.has(goal) && guard < 300000) {
            const next: number[] = [];
            for (const cur of queue) {
                guard += 1;
                const r = Math.floor(cur / cols);
                const c = cur - r * cols;
                const moves: number[] = [];
                if (r > 0) moves.push(keyOf(r - 1, c));
                if (r < rowCount - 1) moves.push(keyOf(r + 1, c));
                if (c > 1) moves.push(keyOf(r, c - 1));
                if (c < cols - 2) moves.push(keyOf(r, c + 1));
                for (const nk of moves) {
                    if (prev.has(nk)) continue;
                    const nr = Math.floor(nk / cols);
                    const nc = nk - nr * cols;
                    if (nr !== r && !colFree(nc * colStep, r, nr)) continue;
                    prev.set(nk, cur);
                    next.push(nk);
                }
            }
            queue = next;
        }
        if (!prev.has(goal)) return null;
        const path: { r: number; c: number }[] = [];
        let cur = goal;
        let hops = 0;
        while (cur !== -1 && hops < 5000) {
            const r = Math.floor(cur / cols);
            path.push({ r, c: cur - r * cols });
            cur = prev.get(cur) as number;
            hops += 1;
        }
        path.reverse();
        const raw: [number, number][] = [[l.x1, l.y1], [l.x1, l.y1 - corridor]];
        path.forEach((p) => raw.push([p.c * colStep, p.r + TOP_ROWS + 0.5 - corridor]));
        raw.push([l.x2, l.y2 - corridor], [l.x2, l.y2]);
        const out: [number, number][] = [];
        raw.forEach((pt) => {
            const last = out[out.length - 1];
            const before = out[out.length - 2];
            if (last && before && ((Math.abs(before[0] - last[0]) < 0.01 && Math.abs(last[0] - pt[0]) < 0.01) || (Math.abs(before[1] - last[1]) < 0.01 && Math.abs(last[1] - pt[1]) < 0.01))) out[out.length - 1] = pt;
            else out.push(pt);
        });
        return out;
    };
    // ضبط نهائي للممرات: بدل ما نقرر «العمود فاضي ولا لأ» من فحص واحد، بنعدّ التقاطعات الحقيقية
    // (العمود الرأسي + الخطين الأفقيين) لكل ممر بديل حوالين الممر الحالي، ونختار الأقل تقاطعات.
    // ده اللي بيخلي الأسهم المحرّكة صفر لمس على شكل أي نشاط على بيانات المشاريع الكبيرة.
    const spanAtY = (y: number) => {
        for (let k = lowerIdx(y - 0.0100001); k < spanRows.length; k += 1) { if (spanRows[k].y - y >= 0.01) break; if (Math.abs(spanRows[k].y - y) < 0.01) return spanRows[k]; }
        return null;
    };
    const crossCount = (pts: [number, number][]): number => {
        let n = 0;
        for (let i = 0; i < pts.length - 1; i += 1) {
            const ax = pts[i][0];
            const ay = pts[i][1];
            const bx = pts[i + 1][0];
            const by = pts[i + 1][1];
            if (Math.abs(ax - bx) < 0.01) {
                const lo = Math.min(ay, by) + corridor;
                const hi = Math.max(ay, by) + corridor;
                for (let k = lowerIdx(lo + 0.01); k < spanRows.length; k += 1) {
                    const sp = spanRows[k];
                    if (sp.y >= hi - 0.01) break;
                    // العمود الرأسي بيمشي فوق الصفوف: صف أول القطعة وآخرها مش بيتقاطعوا معاه
                    if (sp.y <= lo + 0.01) continue;
                    if (ax > sp.a - 0.8 && ax < sp.b + 0.8) n += 1;
                }
            } else {
                const sp = spanAtY(Math.min(ay, by) + corridor);
                if (sp && Math.max(Math.min(ax, bx), sp.a - 0.8) < Math.min(Math.max(ax, bx), sp.b + 0.8)) n += 1;
            }
        }
        return n;
    };
    links.forEach((l) => {
        if (!l.pts.length) return;
        const lane0 = l.pts[2][0];
        const build = (lane: number): [number, number][] => [[l.x1, l.y1], [l.x1, l.y1 - corridor], [lane, l.y1 - corridor], [lane, l.y2 - corridor], [l.x2, l.y2 - corridor], [l.x2, l.y2]];
        let bestPts = l.pts;
        let bestScore = crossCount(l.pts) * 100;
        for (let d = 1; d <= 20; d += 1) {
            for (const cand of [lane0 + d * 0.25, lane0 - d * 0.25]) {
                if (cand <= 0.4 || cand >= 99.6) continue;
                const pts2 = build(cand);
                const sc = crossCount(pts2) * 100 + d;
                if (sc < bestScore) { bestScore = sc; bestPts = pts2; }
            }
        }
        // لو لسه فيه تقاطع، ندوّر على أقرب عمود نضيف في شبكة الممرات كلها (مش حوالين الممر بس).
        // العمود اللي بعد آخر شريط دايمًا نضيف، فالأسهم المحرّكة بتوصل لصفر لمس على أي بيانات.
        if (bestScore > 0) {
            for (let i = 0; i < laneGrid.length; i += 1) {
                const cand = laneGrid[i];
                if (Math.abs(cand - lane0) <= 5) continue;
                const pts2 = build(cand);
                const sc = crossCount(pts2) * 100 + Math.abs(cand - lane0) * 0.05;
                if (sc < bestScore) { bestScore = sc; bestPts = pts2; }
            }
        }
        l.pts = bestPts;
    });

    // سحب الشريط الزمني نفسه لتحريكه (pan) — بالماوس بس، واللمس بيستخدم التمرير الطبيعي
    const panRef = useRef<{ x: number; y: number; sl: number; st: number; on: boolean } | null>(null);
    const panDown = (event: React.PointerEvent<HTMLDivElement>) => {
        if (event.pointerType !== 'mouse') return;
        const t = event.target as HTMLElement;
        if (t.closest('button, input, select, a, .boq-bar, .boq-grip, .boq-coldrag')) return;
        panRef.current = { x: event.clientX, y: event.clientY, sl: event.currentTarget.scrollLeft, st: event.currentTarget.scrollTop, on: false };
    };
    const panMove = (event: React.PointerEvent<HTMLDivElement>) => {
        const p = panRef.current;
        if (!p) return;
        const dx = event.clientX - p.x;
        const dy = event.clientY - p.y;
        if (!p.on && Math.hypot(dx, dy) < 5) return;
        if (!p.on) {
            p.on = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            event.currentTarget.classList.add('is-pan');
        }
        event.currentTarget.scrollLeft = p.sl - dx;
        event.currentTarget.scrollTop = p.st - dy;
    };
    const panEnd = (event: React.PointerEvent<HTMLDivElement>) => {
        const p = panRef.current;
        panRef.current = null;
        if (!p || !p.on) return;
        const el = event.currentTarget;
        el.classList.remove('is-pan');
        try { el.releasePointerCapture(event.pointerId); } catch (error) { void error; }
        // ابتلاع الضغطة اللي بعد السحب عشان صف تحت المؤشر ميتفتحش بالغلط
        const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
        el.addEventListener('click', swallow, { capture: true, once: true });
        window.setTimeout(() => el.removeEventListener('click', swallow, { capture: true }), 50);
    };

    const beginDrag = (event: React.PointerEvent<HTMLSpanElement>, item: Computed, mode: 'move' | 'resize' | 'stretch') => {
        // مقياس البكسل لكل يوم لازم يتحسب من عرض المسار كله، مش من عرض الشريط — وإلا حساسية السحب تختلف حسب طول البند
        const track = (event.currentTarget as HTMLElement).closest('.boq-gtrack') as HTMLElement | null;
        if (!track) return;
        const rect = track.getBoundingClientRect();
        event.stopPropagation();
        event.preventDefault();
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        dragRef.current = { id: item.id, mode, startX: event.clientX, pxPerDay: rect.width / span, es0: item.es, dur0: item.dur };
        setDrag({ id: item.id, label: `${item.code}: ${arDay(item.dur)}` });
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
            const label = `${item.code}: يبدأ ${dstr(next)} · ${arDay(item.dur)}`;
            setDrag({ id: current.id, label });
        } else if (current.mode === 'stretch' && onStretch) {
            // سحب الطرف الشمال: بداية البند بتتحرك والنهاية ثابتة، فالمدة بتتعدل بالعكس
            const delta = Math.min(current.dur0 - 1, Math.max(-current.es0, days));
            onStretch(current.id, current.es0 + delta, current.dur0 - delta);
            setDrag({ id: current.id, label: `${item.code}: يبدأ ${dstr(Math.max(0, current.es0 + delta))} · ${current.dur0 - delta} يوم` });
        } else if (current.mode === 'resize') {
            const next = Math.max(1, current.dur0 + days);
            onDuration(current.id, next);
            setDrag({ id: current.id, label: `${item.code}: ${arDay(next)}` });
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

    // عرض مسار الرسم: يملأ الحاوية أو يكبر بالمقياس — كل ضغطة تكبير/تصغير بتأثر فورا
    const availPx = Math.max(160, boxW - namePx);
    const fitPx = Math.max(200, availPx);
    const needPx = fit && boxW > 0 ? fitPx : Math.max(span * (dayMode ? DAY_PX : monthMode ? 2.2 : quarterMode ? 1.1 : 7), boxW > 0 ? fitPx : 0);
    const scaledPx = Math.round(needPx * scale);
    // لو المسار بيدخل في المساحة المتاحة أصلًا، التكبير مايخلّيش الجدول يطلع سكرول أفقي على 1440
    const rawTrack = Math.max(160, scale === 1 && boxW > 0 && needPx <= availPx && scaledPx > availPx ? availPx : scaledPx);
    // الشارت أولوية: مايقلّش عن 45% من عرض الحاوية، واللّابل هو اللي بيسكرول لو الأعمدة كتير
    const minChartPx = boxW > 0 ? Math.round(boxW * 0.45) : 0;
    const trackPx = Math.max(rawTrack, minChartPx);
    const END_PAD = 96;
    // الشارت أولوية: عمود الأعمدة ماياخدش أكتر من 55% من الحاوية، والاسم هو اللي بيقصّر
    // مصدر واحد للأعمدة: قايمة واحدة بيستخدمها الرأس وصفوف الجسم، وعمود بيتشال بيتشال من الاتنين.
    const colOn = (k: string) => !hideCols.includes(k);
    // على الشاشات الواسعة عمود الاسم لازم ياخد مساحته (كان بيتكبس لـ140px لأن الليبل محدود بـ55% من الصندوق)
    const WIDE = typeof window !== 'undefined' && window.innerWidth >= 1024;
    const COL_W: Record<string, string> = { wbs: '36px', prog: '52px', code: 'var(--boq-code, 26px)', name: fit ? 'minmax(240px, 1fr)' : (WIDE ? 'minmax(0, 1fr)' : 'minmax(160px, 1fr)'), unit: '56px', dur: 'var(--boq-dur, 60px)', st: 'var(--boq-st, 74px)', en: 'var(--boq-en, 74px)', tf: 'var(--boq-tf, 44px)', act: '22px', act2: '22px' };
    const COL_PX: Record<string, number> = { wbs: 28, prog: 52, code: 26, name: fit ? 190 : (WIDE ? 160 : 150), unit: 56, dur: 60, st: 74, en: 74, tf: 44, act: 22, act2: 22 };
    // ta3mir parity: عمود الأنشطة = الاسم + نسبة الإنجاز بس، على الشاشات الواسعة
    const PARITY = WIDE;
    const wantedCols: string[] = PARITY ? ['wbs', 'name', 'dur'] : ['wbs', ...(showCode ? ['code'] : []), 'name', ...(colOn('unit') ? ['unit'] : []), ...(colOn('dur') ? ['dur'] : []), ...(colOn('st') ? ['st'] : []), ...(colOn('en') ? ['en'] : []), ...(colOn('tf') ? ['tf'] : []), ...(colOn('prog') ? ['prog'] : []), ...(colOn('act') ? ['act', 'act2'] : [])];
    const labCap = boxW > 0 ? Math.round(boxW * (fit ? 0.66 : (WIDE ? 0.78 : 0.55))) : 0;
    const sumPx = (list: string[]) => list.reduce((total, key) => total + (COL_PX[key] || 0), 0);
    // الرسم أولوية: لو اللابل مش قادر يستوعب أعمدته، بنشيل الأقل فايدة بالترتيب (الفائض ثم النهاية ثم البداية)
    let labCols = wantedCols.slice();
    // على الشاشات الضيقة الأولوية لاسم البند: نشيل كود البند ورقمه والوحدة قبل ما نضغط الاسم
    if (!WIDE) labCols = labCols.filter((k) => k !== 'code' && k !== 'wbs' && k !== 'unit');
    for (const drop of ['tf', 'prog', 'en', 'st']) {
        if (labCap > 0 && sumPx(labCols) > labCap) labCols = labCols.filter((key) => key !== drop);
    }
    const colVis = (k: string) => labCols.includes(k);
    const colIdx = (k: string) => labCols.indexOf(k) + 1;
    const labGrid = labCols.map((key) => COL_W[key]).join(' ');
    const labMin = sumPx(labCols);
    const labPx = labCap > 0 ? Math.max(Math.min(namePx > 0 ? namePx : labMin, labCap), labMin) : 0;
    // عرض خلية الاسم = عرض الليبل ناقص باقي الأعمدة (بعد ما labPx بيتحسب)
    const nameCellPx = Math.max(120, (labPx > 0 ? labPx : labMin) - (sumPx(labCols) - (COL_PX['name'] || 0)));
    nameCellPxRef.current = nameCellPx;
    const labCss = labPx > 0 ? `${labPx}px` : 'var(--boq-name)';

    const monthSegs: { label: string; from: number; to: number }[] = [];
    let monthKey = -1;
    for (let day = -padB; day < total + padA; day += 1) {
        const d = dateAt(day);
        const key = d.getUTCFullYear() * 12 + d.getUTCMonth();
        const last = monthSegs[monthSegs.length - 1];
        if (last && key === monthKey) last.to = day + 1;
        else { monthKey = key; monthSegs.push({ label: MONTH_YEAR_FMT.format(d), from: day, to: day + 1 }); }
    }
    const firstWork = ((Math.max(...project.weekend) + 1) % 7);
    const rulerSegs: { label: string; from: number; to: number; key?: number }[] = [];
    let lastMonthKey = -1; let weekNo = 0;
    for (let day = -padB; day < total + padA; day += 1) {
        const d = dateAt(day);
        // مفيش خلايا محور بعد نهاية المشروع (كانت آخر الخلايا بتتكرر بنفس تاريخ النهاية)
        if (day >= total) continue;
        if (dayMode) { rulerSegs.push({ label: String(d.getUTCDate()), from: day, to: day + 1 }); continue; }
        if (monthMode) {
            const last = rulerSegs[rulerSegs.length - 1];
            const key = d.getUTCFullYear() * 12 + d.getUTCMonth();
            if (last && last.key === key) last.to = day + 1;
            else rulerSegs.push({ key, label: MONTH_ONLY_FMT.format(d), from: day, to: day + 1 });
            continue;
        }
        const last = rulerSegs[rulerSegs.length - 1];
        if (day === -padB || d.getUTCDay() === firstWork) {
            if (last) last.to = day;
            // المرجع: أسابيع W1..W4 جوّه كل شهر
            const mk = d.getUTCFullYear() * 12 + d.getUTCMonth();
            if (mk !== lastMonthKey) { lastMonthKey = mk; weekNo = 0; }
            weekNo += 1;
            rulerSegs.push({ label: `W${weekNo}`, from: day, to: total + padA });
        }
    }
    if (rulerSegs.length > 0) rulerSegs[rulerSegs.length - 1].to = total + padA;
    const yearSegs: { label: string; from: number; to: number }[] = [];
    monthSegs.forEach((m) => {
        const label = m.label.replace(/^\S+\s*/, '');
        const last = yearSegs[yearSegs.length - 1];
        if (last && last.label === label) last.to = m.to; else yearSegs.push({ label, from: m.from, to: m.to });
    });
    const axis = (
        <div className="boq-axiswrap">
            {false && showMonths && !monthMode ? <div className="boq-years">
                {yearSegs.map((y) => <span key={'y' + y.from} className="boq-year" style={{ left: `${X(y.from)}%`, width: `${pct(y.to - y.from, span)}%` }}>{y.label}</span>)}
            </div> : null}
            {showMonths && !monthMode ? <div className="boq-months">
                {monthSegs.map((m) => {
                    const px = trackPx * (pct(m.to - m.from, span) / 100);
                    // اسم الشهر كامل دايمًا — بنقص السنة أو الخط لما الخلية تضيق، ومنقصّش الكلمة نفسها
                    const name = MONTH_SHORT[dateAt(m.from).getUTCMonth()] || m.label;
                    const tier = px >= 92 ? 3 : px >= 50 ? 2 : px >= 34 ? 1 : 0;
                    const shortLabel = tier === 3 ? m.label : tier >= 1 ? name : String(dateAt(m.from).getUTCMonth() + 1);
                    return <span key={m.label + m.from} className="boq-month" title={m.label} style={{ left: `${X(m.from)}%`, width: `${pct(m.to - m.from, span)}%`, ...(tier === 1 ? { fontSize: 11 } : null) }}>{shortLabel}</span>;
                })}
            </div> : null}
            {showMonths && monthMode ? <div className="boq-months">
                {yearSegs.map((m) => { const px = trackPx * (pct(m.to - m.from, span) / 100); return <span key={m.label + m.from} className="boq-month" title={m.label} style={{ left: `${X(m.from)}%`, width: `${pct(m.to - m.from, span)}%` }}>{px >= 34 ? m.label : ''}</span>; })}
            </div> : null}
            <div className="boq-axis boq-ruler">
                {rulerSegs.map((g) => <span key={g.from} className={`boq-rcell${dayMode ? ' is-day' : ''}`} style={{ left: `${X(g.from)}%`, width: `${pct(g.to - g.from, span)}%` }}>{g.label}</span>)}
            </div>
        </div>
    );
    // عرض الشريط: على محور الأيام التقويمية بنستخدم طول البند بالأيام التقويمية (ef - es) عشان يطابق التواريخ المكتوبة
    const barDays = (it: { dur: number; es: number; ef: number }) => (view ? Math.max(1, it.ef - it.es) : it.dur);
    const dstr = (workIndex: number) => (workIndex < 0 ? fmtDate(dateBefore(project, workIndex)) : view && cal.length ? fmtDate(new Date(cal[Math.max(0, Math.min(workIndex, cal.length - 1))] + 'T00:00:00Z')) : fmtDate(dateFor(project.start, Math.max(0, Math.min(workIndex, total - 1)), project.weekend)));
    const dstrT = (workIndex: number) => (tight ? dstr(workIndex).slice(0, 5) : dstr(workIndex));

    const allTrades = groups.map((group) => group.trade as string);
    const [arrowsOpen, setArrowsOpen] = useState(false);
    const [openPanel, setOpenPanel] = useState<string | null>(null);
    const [mview, setMview] = useState<'list' | 'chart'>('list');
    const [listCrit, setListCrit] = useState(true);
    const [listShown, setListShown] = useState(30);
    // كل الأسهم ظاهرة افتراضيًا. «الحرج بس» وضع اختياري صريح مش هو الافتراضي
    const allArrows = allArrowsRaw === null ? true : allArrowsRaw;
    // أقل من 1024 الأسهم بتتكوّم فوق بعضها: الافتراضي «الحرج بس»، والباقي يظهر من لوحة «الأسهم» أو عند تحديد بند
    // الافتراضي «الحرج بس» على كل العروض؛ «كل الأسهم» اختيار من لوحة الأسهم
    const [critArrowsOnly, setCritArrowsOnly] = useState<boolean>(true);

    // على الموبايل كل الأسهم بتتحول لكومة مش مقروءة: بنعرض أسهم بند واحد بس اللي المستخدم يختاره
    const narrow = boxW > 0 && boxW < 620 && (typeof window === 'undefined' || window.innerWidth < 700);
    // تابليت/موبايل: عمود التاريخ بياخد صيغة أقصر (يوم/شهر) عشان الهيدر والصفوف يبقوا بنفس العرض
    const tight = boxW > 0 && boxW < 760;
    // على الموبايل: كل الأسهم مسموحة لو عددها قليل، وإلا بند واحد بالاختيار
    const showAll = allArrows && (!narrow || relTotal <= 25);
    const listMode = narrow;
    const listItems = listMode ? [...schedule.items].filter((it) => !listCrit || it.critical).sort((a, b) => a.es - b.es) : [];
    const listView = listMode ? <div className="boq-glist">
        <div className="boq-tgroup" role="group" aria-label="فلتر القائمة">
            <button type="button" className={`boq-gtool${listCrit ? ' is-on' : ''}`} aria-pressed={listCrit} onClick={() => { setListCrit(true); setListShown(30); }}>المسار الحرج</button>
            <button type="button" className={`boq-gtool${!listCrit ? ' is-on' : ''}`} aria-pressed={!listCrit} onClick={() => { setListCrit(false); setListShown(30); }}>كل البنود</button>
            <button type="button" className={`boq-gtool is-wide${nameMode !== 'auto' ? ' is-on' : ''}`} aria-label="أسماء البنود" aria-pressed={nameMode !== 'auto'} title="أسماء البنود: تلقائي (كامل لو داخل، وإلا مختصر) ← كامل ← مختصر" onClick={() => setMode(nameMode === 'auto' ? 'full' : nameMode === 'full' ? 'short' : 'auto')}>⇕ <span className="boq-icobtn-lbl">{nameMode === 'full' ? 'كامل' : nameMode === 'short' ? 'مختصر' : 'تلقائي'}</span></button>
        </div>
        <p className="boq-ghint">مرتبة بتاريخ البداية. اضغط على بند يفتح تفاصيله. الرسم الزمني الكامل بيظهر على الشاشة الأعرض.</p>
        {listItems.slice(0, listShown).map((it) => <button type="button" key={it.id} className={`boq-glrow${it.critical ? ' is-crit' : ''}${openId === it.id ? ' is-open' : ''}`} onClick={() => onPick(it.id)}>
            <b className="boq-glname">{it.code ? `${it.code} · ` : ''}{it.name}</b>
            <span className="boq-gldates">{dstr(it.es)} ← {dstr(it.ef - 1)} · {arDay(it.dur)}</span>
        </button>)}
        {listItems.length === 0 ? <p className="boq-ghint">مفيش بنود تتعرض هنا.</p> : null}
        {listItems.length > listShown ? <div className="boq-morerows"><button type="button" className="boq-btn" onClick={() => setListShown((n) => n + 30)}>عرض المزيد ({listItems.length - listShown} فاضل)</button></div> : null}
    </div> : null;
    const viewToggle = false ? <div className="boq-tgroup boq-gviewtog" role="group" aria-label="شكل الجدول الزمني">
        <button type="button" className={`boq-gtool${mview === 'list' ? ' is-on' : ''}`} aria-pressed={mview === 'list'} onClick={() => setMview('list')}>قائمة المهام</button>
        <button type="button" className={`boq-gtool${mview === 'chart' ? ' is-on' : ''}`} aria-pressed={mview === 'chart'} onClick={() => setMview('chart')}>الرسم الزمني</button>
    </div> : null;

    return <div ref={rootRef} data-namew={Math.round(nameCellPx)} className={`boq-gantt${full ? ' is-full' : ''}${linkHot ? ' is-arrowhot' : ''}${nameMode === 'full' ? ' is-fullnames' : ''}${hideCols.filter((k) => !(PARITY && k === 'dur')).map((k) => ` is-h-${k}`).join('')}`} style={Object.keys(colStyle).length ? colStyle : undefined}>
        {durMsg ? <div role="alert" className="boq-gdurmsg" style={{ position: 'fixed', insetInline: 'auto', left: 16, bottom: 16, zIndex: 60, background: '#7a1f2b', color: '#fff', padding: '10px 14px', borderRadius: 10, fontSize: 13, maxWidth: 320, boxShadow: '0 6px 20px rgba(0,0,0,.25)' }}>
            {durMsg.text}
            <button type="button" onClick={() => setDurMsg(null)} style={{ marginInlineStart: 10, background: 'transparent', border: '1px solid rgba(255,255,255,.5)', color: '#fff', borderRadius: 6, padding: '2px 8px', cursor: 'pointer' }}>تم</button>
        </div> : null}
        <div className="boq-gheadline" style={{ display: WIDE ? 'none' : 'flex', alignItems: 'flex-start', gap: 12, margin: '0 0 8px', flexWrap: 'wrap' }}>
            <div style={{ minWidth: 0, flex: '1 1 260px' }}>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: 'var(--ds-ink)' }}>التخطيط المتقدم للمشروع</h2>
                <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--ds-ink-3)' }}>إدارة الجدول الزمني (Gantt) وتحليل المسار الحرج (CPM) — بالعربي، ومن الموبايل.</p>
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flex: '0 0 auto' }}>
                <span style={{ fontSize: 11.5, color: 'var(--ds-ink-3)' }}>المشروع:</span>
                <b style={{ fontSize: 12.5, color: 'var(--ds-ink)' }}>{String((project as { name?: string }).name || 'بدون اسم')}</b>
            </div>
        </div>
        {viewToggle}{listMode ? listView : <>
        <details className="boq-gadv" data-gantt-adv="1">
        <summary className="boq-gadv-sum">خيارات متقدمة (CPM، الخط الأساس، الموارد، المعالم)</summary>
        {(() => {
            // أرقام حقيقية من الجدول المحسوب (CPM) — مفيش رقم مُقدَّر
            const real = schedule.items.filter((it) => !it.milestone);
            // فرق حقيقي: «مفيش إدخال خالص» ≠ «إدخال بقيمة صفر»
            const anyProgress = real.some((it) => it.progress !== null && it.progress !== undefined);
            const done = real.length ? Math.round(real.reduce((c, it) => c + Math.min(100, Math.max(0, Number(it.progress) || 0)) * Math.max(1, it.dur), 0) / real.reduce((c, it) => c + Math.max(1, it.dur), 0)) : 0;
            const doneTxt = anyProgress ? `${done}%` : 'غير مسجّل';
            const doneSub = anyProgress ? 'مرجّحة بمدة البنود' : 'مفيش نسبة منفّذة مسجّلة على أي بند';
            const maxFloat = schedule.items.length ? Math.max(...schedule.items.map((it) => it.tf || 0)) : 0;
            // البنود بتاعت المستخدم بس — أي معلَم مولّد من التطبيق مبيتعدّش
            const ownItems = schedule.items.filter((it) => !String(it.id).startsWith('__'));
            const miles = ownItems.filter((it) => it.milestone || it.dur === 0).length;
            const card = (label: string, value: string, sub: string, accent: string, icon: string, iconBg: string) => (
                <div key={label} className="boq-gkpi" style={{ background: 'var(--boq-gcard-bg)', border: '1px solid var(--boq-gcard-line)', borderRadius: 14, padding: '10px 12px', minWidth: 0, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <span aria-hidden="true" style={{ flex: 'none', width: 34, height: 34, borderRadius: 10, display: 'grid', placeItems: 'center', background: `linear-gradient(150deg, ${iconBg}, rgba(10,20,38,.85))`, border: `1px solid ${iconBg}66`, fontSize: 16, color: '#fff' }}>{icon}</span>
                    <span style={{ minWidth: 0 }}>
                        <span style={{ display: 'block', fontSize: 11, color: 'var(--ds-ink-3)' }}>{label}</span>
                        <span style={{ display: 'block', fontSize: 19, fontWeight: 700, color: accent, marginTop: 2 }}>{value}</span>
                        <span style={{ display: 'block', fontSize: 10.5, color: 'var(--ds-ink-3)' }}>{sub}</span>
                    </span>
                </div>
            );
            // parity: على الديسكتوب نفس القيم في سطر شيبس مضغوط بدل 4 كروت بارتفاع 120px
            if (WIDE) return <div className="boq-gsum-inline" role="group" aria-label="ملخص المشروع">
                <span className="boq-gsum-chip">المدة <b>{arDay(schedule.total)}</b></span>
                <span className="boq-gsum-chip">الإنجاز <b>{doneTxt}</b></span>
                <span className="boq-gsum-chip">أطول مسار حر <b>{arDay(maxFloat)}</b></span>
                <span className="boq-gsum-chip">المعالم <b>{miles}</b></span>
            </div>;
            return <div className="boq-gkpis" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, margin: '2px 0 8px' }} role="group" aria-label="ملخص المشروع">
                {card('مدة المشروع', `${arDay(schedule.total)}`, 'من أول بند لآخر بند', 'var(--boq-gkpi-1)', '⏳', '#7A5CFF')}
                {card('نسبة الإنجاز', doneTxt, doneSub, 'var(--boq-gkpi-2)', '◎', '#2F7BE5')}
                {card('أطول مسار حر', `${arDay(maxFloat)}`, 'أكبر TF لبند من حساب CPM (مش فرق تواريخ)', 'var(--boq-gkpi-3)', '↔', '#E8792B')}
                {card('عدد المعالم', `${miles}`, `من ${ownItems.length} نشاط`, 'var(--boq-gkpi-4)', '◆', '#38B6C4')}
            </div>;
        })()}
        {(() => {
            // سويتشات حقيقية: كل واحد مربوط بحالة موجودة فعلًا في الجانت
            const sw = (label: string, on: boolean, set: () => void, tone: string) => (
                <button key={label} type="button" role="switch" aria-checked={on} onClick={set} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'transparent', border: 0, padding: '2px 0', cursor: 'pointer', color: 'var(--ds-ink-2)', fontSize: 11.5 }}>
                    <span style={{ width: 34, height: 18, borderRadius: 999, background: on ? tone : 'rgba(120,140,170,.35)', position: 'relative', transition: 'background .15s', flex: 'none' }}>
                        <span style={{ position: 'absolute', top: 2, insetInlineStart: on ? 18 : 2, width: 14, height: 14, borderRadius: 999, background: '#fff', transition: 'inset-inline-start .15s' }} />
                    </span>
                    {label}
                </button>
            );
            return <div className="boq-gswitches" style={{ display: WIDE ? 'inline-flex' : 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', background: 'var(--boq-gchip-bg)', border: '1px solid var(--boq-gcard-line)', borderRadius: 12, padding: WIDE ? '4px 10px' : '8px 12px', margin: WIDE ? '0 0 6px' : '0 0 8px' }} role="group" aria-label="مفاتيح العرض">
                <span style={{ fontSize: 11, color: 'var(--ds-ink-3)' }}>مفاتيح العرض</span>
                {sw('المسار الحرج', !critArrowsOnly, () => setCritArrowsOnly(!critArrowsOnly), '#f59042')}
                {sw('الخط الأساس', showBase, () => setShowBaseRaw(!showBase), '#7c5cff')}
                {sw('أسهم البند المحدد', linkFocus, () => setLinkFocusRaw(!linkFocus), '#2fa9a0')}
            </div>;
        })()}
        <div className="boq-gtools" role="toolbar" aria-label="أدوات الجانت">
            <div className="boq-tgroup">
                <button type="button" className="boq-icobtn" aria-label="تكبير المقياس" title="تكبير المقياس" onClick={() => setScale((z) => Math.min(6, Math.round((z + 0.25) * 100) / 100))}>＋</button>
                <button type="button" className="boq-icobtn" aria-label="تصغير المقياس" title="تصغير المقياس" onClick={() => setScale((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))}>－</button>
                <span className="boq-gzoom" title={`المقياس الحالي ×${scale.toFixed(2).replace(/\.00$/, '')}`}>×{scale.toFixed(2).replace(/\.00$/, '')}</span>
            </div>
            <div className="boq-tgroup">
                <button type="button" className={`boq-icobtn${openPanel === 'view' ? ' is-on' : ''}`} aria-label="العرض" aria-expanded={openPanel === 'view'} title="العرض: المقياس، شريط الشهور، تواريخ الأشرطة" onClick={() => setOpenPanel(openPanel === 'view' ? null : 'view')}>▤</button>
                {openPanel === 'view' ? <div className="boq-panel" role="menu" aria-label="العرض">
                    <button type="button" role="menuitem" onClick={() => { setScale(1); setOpenPanel(null); }}>المقياس الأصلي</button>
                    <button type="button" role="menuitem" className={showMonths ? 'is-on' : ''} aria-pressed={showMonths} onClick={() => setShowMonths(!showMonths)}>{showMonths ? '✓ ' : ''}شريط الشهور</button>
                    <button type="button" role="menuitem" className={showDates ? 'is-on' : ''} aria-pressed={showDates} onClick={() => setShowDates(!showDates)}>{showDates ? '✓ ' : ''}تواريخ الأشرطة</button>
                </div> : null}
            </div>
            <div className="boq-tgroup">
                <button type="button" className={`boq-icobtn${openPanel === 'arrows' ? ' is-on' : ''}`} aria-label="الأسهم" aria-expanded={openPanel === 'arrows'} title="الأسهم: إظهار العلاقات، كل الأسهم، الحرج بس، اللون" onClick={() => setOpenPanel(openPanel === 'arrows' ? null : 'arrows')}>↗</button>
                {openPanel === 'arrows' ? <div className="boq-panel" role="menu" aria-label="الأسهم">
                    <button type="button" role="menuitem" aria-pressed={showDeps} className={showDeps ? 'is-on' : ''} onClick={() => setShowDeps(!showDeps)}>{showDeps ? '✓ ' : ''}أسهم العلاقات</button>
                    <button type="button" role="menuitem" aria-pressed={allArrows && !critArrowsOnly} className={allArrows && !critArrowsOnly ? 'is-on' : ''} onClick={() => { setAllArrowsRaw(true); setCritArrowsOnly(false); }}>{allArrows && !critArrowsOnly ? '✓ ' : ''}كل الأسهم</button>
                    <button type="button" role="menuitem" aria-pressed={critArrowsOnly} className={critArrowsOnly ? 'is-on' : ''} onClick={() => setCritArrowsOnly(!critArrowsOnly)}>{critArrowsOnly ? '✓ ' : ''}الحرج بس</button>
                    <button type="button" role="menuitem" aria-pressed={linkHot} className={linkHot ? 'is-on' : ''} onClick={() => setLinkHotRaw(!linkHot)}>{linkHot ? '✓ ' : ''}ميّز الحرج بلون</button>
                    <button type="button" role="menuitem" aria-pressed={linkFocus} className={linkFocus ? 'is-on' : ''} onClick={() => setLinkFocusRaw(!linkFocus)}>{linkFocus ? '✓ ' : ''}أسهم البند المحدد بس</button>
                    <button type="button" role="menuitem" aria-pressed={drawMode} className={drawMode ? 'is-on' : ''} onClick={() => { setDrawMode(!drawMode); setDraw(null); setOpenPanel(null); }}>{drawMode ? '✓ ' : ''}ارسم علاقة بالإيد</button>
                    <button type="button" role="menuitem" onClick={undoLink} disabled={!undoLog.length}>{`تراجع عن آخر علاقة${undoLog.length ? '' : ' (مفيش)'}`}</button>
                    <span className="boq-panel-h">لون الأسهم</span>
                    <div className="boq-panel-row">
                        {[['#111827', 'أسود'], ['#6b7280', 'رمادي'], ['#1d4ed8', 'أزرق'], ['#b91c1c', 'أحمر']].map((pair) => (
                            <button key={pair[0]} type="button" className={`boq-swatch${linkColor === pair[0] ? ' is-on' : ''}`} aria-label={`لون الأسهم ${pair[1]}`} title={`لون الأسهم: ${pair[1]}`} onClick={() => setLinkColorRaw(pair[0])} style={{ background: pair[0] }} />
                        ))}
                        <input type="color" value={linkColor} onChange={(event) => setLinkColorRaw(event.target.value)} aria-label="لون مخصص للأسهم" title="لون مخصص للأسهم" />
                    </div>
                </div> : null}
            </div>
            <div className="boq-tgroup">
                <button type="button" className={`boq-icobtn is-wide${drawMode ? ' is-on' : ''}`} aria-label="ارسم علاقة" aria-pressed={drawMode} title="ارسم علاقة: اسحب من نقطة بداية أو نهاية شريط بند لنقطة في بند تاني — نوع العلاقة بيتحدد من الطرفين" onClick={() => { setDrawMode(!drawMode); setDraw(null); setBlockMsg(''); setLinkNote(drawMode ? null : { text: 'وضع الرسم شغّال: قرّب من أي شريط هتلاقي نقطتين — بداية (على الشمال) ونهاية (على اليمين). اسحب من نقطة لنقطة في بند تاني.', err: false }); }}>✎ <span className="boq-icobtn-lbl">ارسم علاقة</span></button>
                {undoLog.length ? <button type="button" className="boq-icobtn" aria-label="تراجع عن آخر علاقة" title="تراجع عن آخر علاقة اتضافت أو اتشالت" onClick={undoLink}>↺</button> : null}
            </div>
            <div className="boq-tgroup">
                <button type="button" className={`boq-icobtn${openPanel === 'cols' ? ' is-on' : ''}`} aria-label="الأعمدة" aria-expanded={openPanel === 'cols'} title="الأعمدة: إظهار/إخفاء أعمدة الجدول" onClick={() => setOpenPanel(openPanel === 'cols' ? null : 'cols')}>☰</button>
                {openPanel === 'cols' ? <div className="boq-panel" role="menu" aria-label="الأعمدة">
                    <span className="boq-panel-h">أعمدة جدول الأنشطة</span>
                    {COL_ITEMS.map((c) => (
                        <label key={c.k} className="boq-panel-row" title={c.note}>
                            <input type="checkbox" checked={!hideCols.includes(c.k)} onChange={() => toggleCol(c.k)} />
                            <span>{c.label}</span>
                        </label>
                    ))}
                </div> : null}
            </div>
            <div className="boq-tgroup">
                <button type="button" className={`boq-icobtn${openPanel === 'table' ? ' is-on' : ''}`} aria-label="الجدول" aria-expanded={openPanel === 'table'} title="الجدول: المعالم، المسار الحرج، طي وفتح الأقسام" onClick={() => setOpenPanel(openPanel === 'table' ? null : 'table')}>▦</button>
                {openPanel === 'table' ? <div className="boq-panel" role="menu" aria-label="الجدول">
                    <button type="button" role="menuitem" aria-pressed={showMarks} className={showMarks ? 'is-on' : ''} onClick={() => setShowMarksRaw(!showMarks)}>{showMarks ? '✓ ' : ''}معالم الجدول</button>
                    <button type="button" role="menuitem" aria-pressed={critOnly} className={critOnly ? 'is-on' : ''} onClick={() => setCritOnly(!critOnly)}>{critOnly ? '✓ ' : ''}المسار الحرج بس</button>
                    {baselinePlan ? <button type="button" role="menuitem" aria-pressed={showBase} className={showBase ? 'is-on' : ''} onClick={() => setShowBaseRaw(!showBase)}>{showBase ? '✓ ' : ''}خط الأساس</button> : null}
                    <button type="button" role="menuitem" onClick={() => { setCollapsed(allTrades); setOpenPanel(null); }}>طي الكل</button>
                    <button type="button" role="menuitem" onClick={() => { setCollapsed([]); setOpenPanel(null); }}>فتح الكل</button>
                </div> : null}
            </div>
            <div className="boq-tgroup">
                <button type="button" className={`boq-icobtn is-wide${nameMode !== 'auto' ? ' is-on' : ''}`} aria-label="أسماء البنود" aria-pressed={nameMode !== 'auto'} title="أسماء البنود: تلقائي (كامل لو داخل، وإلا مختصر) ← كامل ← مختصر" onClick={() => setMode(nameMode === 'auto' ? 'full' : nameMode === 'full' ? 'short' : 'auto')}>⇕ <span className="boq-icobtn-lbl">{nameMode === 'full' ? 'كامل' : nameMode === 'short' ? 'مختصر' : 'تلقائي'}</span></button>
                <button type="button" className={`boq-icobtn${full ? ' is-on' : ''}`} aria-label="ملء الشاشة" aria-pressed={full} title="ملء الشاشة" onClick={toggleFull}>⛶</button>
            </div>
        </div>
        {narrow && showDeps && relTotal > 0 ? <div className="boq-gpick-row"><span>أسهم بند:</span><select className="boq-gtool is-pick" aria-label="أسهم بند معيّن" title="على الموبايل: اختار بند تشوف أسهمه هو بس" value={focusId || ''} onChange={(event) => {
                    const id = event.target.value;
                    if (!id) { setLinkFocusRaw(false); return; }
                    onPick(id); setLinkFocusRaw(true);
                    const row = rows.find((entry) => entry.kind === 'item' && entry.item.id === id);
                    if (row && row.kind === 'item' && scrollRef.current) {
                        const left = Math.round((trackPx * X(row.item.es || 0)) / 100);
                        scrollRef.current.scrollLeft = Math.max(0, left - 40);
                    }
                }}>
                    <option value="">أسهم بند…</option>
                    {rows.filter((entry) => entry.kind === 'item').map((entry) => entry.kind === 'item' ? <option key={entry.item.id} value={entry.item.id}>{entry.item.code ? `${entry.item.code} ` : ''}{entry.item.name.slice(0, 38)}</option> : null)}
                </select></div> : null}
        {boxW > 0 && (narrow || trackPx + labCap > boxW + 1) ? <div className="boq-gpan-note" dir="rtl">
            <p className="boq-ghint">الجدول مكمل برّه الشاشة. اسحب بالعرض أو استخدم الأزرار.</p>
            <button type="button" className="boq-btn is-quiet" onClick={() => { const el = scrollRef.current; if (el) el.scrollBy({ left: -Math.max(120, el.clientWidth - namePx - 32) }); }}>← فترة أقدم</button>
            <button type="button" className="boq-btn is-quiet" onClick={() => { const el = scrollRef.current; if (el) el.scrollBy({ left: Math.max(120, el.clientWidth - namePx - 32) }); }}>فترة أحدث →</button>
        </div> : null}
        <div className="boq-gplanbar" role="toolbar" aria-label="أدوات الخطة">
            {onSave ? <button type="button" className="boq-gplanbtn is-primary" disabled={!!saving} onClick={onSave}>{saving ? 'بيتحفظ…' : 'حفظ الخطة'}</button> : null}
            {onRecompute ? <button type="button" className="boq-gplanbtn" onClick={onRecompute}>إعادة حساب CPM</button> : null}
            {onFreezeBaseline ? <button type="button" className="boq-gplanbtn" onClick={onFreezeBaseline}>{baselinePlan ? 'تحديث الخط الأساس' : 'تثبيت الخط الأساس'}</button> : null}
            {onAnalysis ? <button type="button" className="boq-gplanbtn" onClick={onAnalysis}>تحليل</button> : null}
            <button type="button" className={`boq-gplanbtn${critOnly ? ' is-on' : ''}`} aria-pressed={critOnly} onClick={() => setCritOnly(!critOnly)}>{critOnly ? 'كل الأنشطة' : 'الحرج بس'}</button>
            {drawMode ? <span className="boq-gplanhint">وضع الرسم شغّال — اسحب من نقطة بداية/نهاية لبند تاني</span> : null}
        </div>
        {WIDE ? <div className="boq-legend is-parity">
            <span><i className="boq-key is-normal" />نشاط</span>
            <span title={TERM_TIP.CP}><i className="boq-key is-critical" />المسار الحرج</span>
            <span title="الخطة الأصلية وقت تثبيت خط الأساس"><i className="boq-key is-base" />خط الأساس</span>
        </div> : null}
        </details>
        <div className={`boq-gchartrow${drawMode ? ' is-drawmode' : ''}`}>
        <div ref={drawLayerRef} className="boq-gdrawlayer" aria-hidden="true">
            {draw ? <svg width="100%" height="100%" style={{ display: 'block' }}>
                <line x1={draw.x0} y1={draw.y0} x2={draw.x1} y2={draw.y1} stroke={draw.bad ? '#FF6B6B' : '#2DD4BF'} strokeWidth={2} strokeDasharray={draw.bad ? '6 4' : undefined} strokeLinecap="round" />
                <circle cx={draw.x0} cy={draw.y0} r={4.5} fill={draw.bad ? '#FF6B6B' : '#2DD4BF'} />
                <circle cx={draw.x1} cy={draw.y1} r={4.5} fill={draw.bad ? '#FF6B6B' : '#2DD4BF'} />
                {draw.bad ? <g>
                    <rect x={Math.max(4, draw.x1 - 120)} y={draw.y1 + 10} width={240} height={24} rx={6} fill="#2A0E14" stroke="#FF6B6B" />
                    <text x={Math.max(4, draw.x1 - 120) + 120} y={draw.y1 + 26} textAnchor="middle" fontSize={11} fill="#FFD9DE">{draw.bad}</text>
                </g> : null}
            </svg> : null}
        </div>
        <div ref={scrollRef} className={`boq-gscroll${dayMode ? ' is-day' : ''}`} dir="ltr" onPointerDown={panDown} onPointerMove={panMove} onPointerUp={panEnd} onPointerCancel={panEnd}>
            <div className="boq-ginner" style={{ width: `calc(${labCss} + ${trackPx}px)` }}>
                <div className="boq-ghead" style={{ gridTemplateColumns: `${labCss} ${trackPx}px`, width: `calc(${labCss} + ${trackPx + END_PAD}px)` }}>
                    <div ref={nameRef} className="boq-glabel is-head" style={{ gridTemplateColumns: labGrid }}>
                        {colVis('wbs') ? <span className="boq-gnum is-wbs" style={{ gridColumn: colIdx('wbs') }} title="رقم البند التسلسلي (WBS)">#</span> : null}
                        {showCode && colVis('code') ? <React.Fragment><span className="boq-gcode" style={{ gridColumn: colIdx('code') }}>الكود</span><ColGrip k="code" col={colIdx('code')} onDown={colDown} onMove={colMove} onUp={colUp} onFit={colFit} /></React.Fragment> : null}
                        <span ref={headNameRef} className="boq-gname" style={{ gridColumn: colIdx('name') }}>البند</span>
                        <ColGrip k="name" col={colIdx('name')} onDown={colDown} onMove={colMove} onUp={colUp} onFit={colFit} />
                        {colVis('unit') ? <span className="boq-gunit-h" style={{ gridColumn: colIdx('unit') }} title="وحدة القياس">الوحدة</span> : null}
                        <span className="boq-gdur-h" style={{ gridColumn: colIdx('dur'), justifyContent: 'center', width: 'auto' }}>المدة</span>
                        <ColGrip k="dur" col={colIdx('dur')} onDown={colDown} onMove={colMove} onUp={colUp} onFit={colFit} />
                        {colVis('st') ? <React.Fragment><span className="boq-gcol is-st" style={{ gridColumn: colIdx('st') }}>البداية</span><ColGrip k="st" col={colIdx('st')} onDown={colDown} onMove={colMove} onUp={colUp} onFit={colFit} /></React.Fragment> : null}
                        {colVis('en') ? <React.Fragment><span className="boq-gcol is-en" style={{ gridColumn: colIdx('en') }}>النهاية</span><ColGrip k="en" col={colIdx('en')} onDown={colDown} onMove={colMove} onUp={colUp} onFit={colFit} /></React.Fragment> : null}
                        {colVis('prog') ? <React.Fragment><span className="boq-gcol is-prog" style={{ gridColumn: colIdx('prog') }}>الإنجاز %</span><ColGrip k="prog" col={colIdx('prog')} onDown={colDown} onMove={colMove} onUp={colUp} onFit={colFit} /></React.Fragment> : null}
                        {colVis('tf') ? <React.Fragment><span className="boq-gcol is-tf" style={{ gridColumn: colIdx('tf') }}>الفائض</span><ColGrip k="tf" col={colIdx('tf')} onDown={colDown} onMove={colMove} onUp={colUp} onFit={colFit} /></React.Fragment> : null}
                        {colVis('act') ? <span className="boq-gact-h" style={{ gridColumn: colIdx('act') }} title="تحويل البند لمعلم ◆">◆</span> : null}
                        {colVis('act2') ? <span className="boq-gact-h" style={{ gridColumn: colIdx('act2') }} title="إخفاء من الجدول ×">×</span> : null}
                    </div>
                    {axis}
                </div>
                <div className="boq-gbody" style={{ gridTemplateColumns: `${labCss} ${trackPx}px`, width: `calc(${labCss} + ${trackPx}px)`, gridAutoRows: 'minmax(var(--boq-row, 30px), auto)' }}>
                    {noRows ? <>
                        <div className="boq-glabel"><span className="boq-gname">مفيش بنود</span></div>
                        <div className="boq-gtrack"><span className="boq-gnote">ضيف بنود الأول عشان يترسم الجانت.</span></div>
                    </> : <>
                    </>}
                    {rows.map((row, position) => row.kind === 'group'
                        ? <React.Fragment key={`g-${row.trade}`}>
                            <div className="boq-glabel is-group is-click" role="button" tabIndex={0} aria-expanded={!collapsed.includes(row.trade)} onClick={() => setCollapsed((list) => (list.includes(row.trade) ? list.filter((x) => x !== row.trade) : list.concat([row.trade])))} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setCollapsed((list) => (list.includes(row.trade) ? list.filter((x) => x !== row.trade) : list.concat([row.trade]))); } }}><span className="boq-gchev">{collapsed.includes(row.trade) ? '▸' : '▾'}</span><span className="boq-gchip" style={{ background: phaseColor.get(`g:${row.trade}`) }} /><span className="boq-gnum is-wbs">{wbs.get(`g:${row.trade}`)}</span><span className="boq-gname">{row.label} ({row.shown === row.count ? row.count : `${row.shown}/${row.count}`})</span></div>
                            <div className="boq-gtrack is-group">{(() => {
                                const own = (groups.find((g) => g.trade === row.trade)?.rows || []).filter((it) => !it.milestone && !hidden.includes(it.id));
                                if (!own.length) return null;
                                const from = Math.min(...own.map((it) => it.es));
                                const to = Math.max(...own.map((it) => it.ef));
                                return <span className="boq-grollup" title={`ملخص المجموعة: ${dstr(from)} ← ${dstr(to - 1)} (${Math.round(to - from)} يوم)`} style={{ left: `${X(from)}%`, width: `${Math.max(pct(to - from, span), 0.9)}%` }} />;
                            })()}</div>
                        </React.Fragment>
                        : <React.Fragment key={row.item.id}>
                            <div
                                data-row-id={row.item.id}
                                style={{ gridTemplateColumns: labGrid }}
                                className={`boq-glabel is-item${row.item.id === openId ? ' is-open' : ''}${sel.has(row.item.id) ? ' is-sel' : ''}${linkDrag && linkDrag.over === row.item.id ? ' is-target' : ''}`}
                                onClick={() => (linkMode && onToggle ? onToggle(row.item.id) : onPick(row.item.id))}
                                title={`${row.item.code} · ${row.item.name}\nالمدة ${arDay(row.item.dur)} | البداية ${dstr(row.item.es)} | النهاية ${dstr(row.item.ef - 1)} | أخر بداية ${dstr(row.item.ls)} | أخر نهاية ${dstr(row.item.lf - 1)} | السماحية ${row.item.tf} | الحرة ${row.item.ff}`}
                            >
                                {colVis('wbs') ? <span className="boq-gnum is-wbs" style={{ gridColumn: colIdx('wbs') }}>{wbs.get(row.item.id)}</span> : null}
                                {showCode && colVis('code') ? <span className="boq-gcode" style={{ gridColumn: colIdx('code') }}>{row.item.code}</span> : null}
                                <span className="boq-gname" style={{ gridColumn: colIdx('name') }} title={row.item.name} aria-label={row.item.name} tabIndex={0}>{labelFor(row.item)}{row.item.milestone && nameFits(row.item.name) ? <span className="boq-msmark" title="معلَم من التطبيق، مش بند مقايسة — نهاية المشروع/مرحلة"> · نهاية المشروع</span> : null}</span>{colVis('unit') ? <span className="boq-gunit" style={{ gridColumn: colIdx('unit') }}>{row.item.unit || ''}</span> : null}
                                <span className="boq-gdurcell" style={{ gridColumn: colIdx('dur') }}><input
                                    key={`${row.item.id}:${row.item.dur}`}
                                    className="boq-gdur"
                                    type="number"
                                    min={0}
                                    max={3650}
                                    defaultValue={row.item.dur}
                                    title="المدة بالأيام: عدّلها واضغط Enter وكل الجدول هيتحدث فورًا (0 = معلم)"
                                    aria-label={`مدة البند ${row.item.code} بالأيام`}
                                    onClick={(event) => event.stopPropagation()}
                                    onPointerDown={(event) => event.stopPropagation()}
                                    onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
                                    onBlur={(event) => {
                                        // D9: مفيش تصليح خفي — أي قيمة غلط بترجع للقديمة مع رسالة واضحة
                                        const raw = String(event.currentTarget.value).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x6F0)).trim();
                                        const reject = (text: string) => { setDurMsg({ id: row.item.id, text }); event.currentTarget.value = `${row.item.dur}`; };
                                        if (raw === '') { event.currentTarget.value = `${row.item.dur}`; return; }
                                        if (!/^\d+$/.test(raw)) return reject('المدة لازم تكون رقم صحيح من 0 لـ3650. رجّعنا القيمة القديمة.');
                                        const next = Number(raw);
                                        if (next > 3650) return reject('أقصى مدة 3650 يوم. رجّعنا القيمة القديمة.');
                                        setDurMsg(null);
                                        if (next === 0) {
                                            if (!row.item.milestone && onMilestone) onMilestone(row.item.id);
                                            else event.currentTarget.value = `${row.item.dur}`;
                                            return;
                                        }
                                        if (next !== row.item.dur) onDuration(row.item.id, next); else event.currentTarget.value = `${row.item.dur}`;
                                    }}
                                /><i aria-hidden="true">يوم</i></span>
                                {colVis('st') ? <span className="boq-gcol is-st" style={{ gridColumn: colIdx('st') }} title={`البداية المبكرة: ${dstr(row.item.es)}`}>{dstrT(row.item.es)}</span> : null}
                                {colVis('en') ? <span className="boq-gcol is-en" style={{ gridColumn: colIdx('en') }} title={`النهاية المبكرة: ${dstr(row.item.ef - 1)}`}>{dstrT(row.item.ef - 1)}</span> : null}
                                {colVis('prog') ? <span className="boq-gcol is-prog" style={{ gridColumn: colIdx('prog') }} title={`نسبة الإنجاز المسجلة: ${row.item.progress || 0}%`}>{(row.item.progress || 0) > 0 ? `${row.item.progress}%` : '—'}</span> : null}
                                {colVis('tf') ? <span className={`boq-gcol is-tf${row.item.tf > 0 ? '' : ' is-zero'}`} style={{ gridColumn: colIdx('tf') }} title={`الفائض الكلي (Total Float): ${row.item.tf} يوم`}>{row.item.tf}</span> : null}
                                {onMilestone && (colVis('act') || PARITY) ? <button type="button" style={{ gridColumn: colIdx('act') }} className={`boq-gms${PARITY ? ' is-overlay' : ''}${row.item.milestone ? ' is-on' : ''}`} aria-label={row.item.milestone ? 'إلغاء المعلم' : 'تحويل البند لمعلم'} title={row.item.milestone ? 'إلغاء المعلم (يرجع شريط عادي)' : 'تحويل البند لمعلم ◆ (معيّن أخضر على تاريخ بدايته)'} onClick={(event) => { event.stopPropagation(); onMilestone(row.item.id); }}>◆</button> : null}
                                {colVis('act2') || PARITY ? <button type="button" style={{ gridColumn: colIdx('act2') }} className={`boq-ghide${PARITY ? ' is-overlay' : ''}`} aria-label="إخفاء من الجدول (مش حذف — البند بيفضل في البنود)" title="إخفاء من الجدول (مش حذف — البند بيفضل في البنود)" onClick={(event) => { event.stopPropagation(); setHidden((list) => list.concat([row.item.id])); }}>×</button> : null}
                            </div>
                            <div
                                data-row-id={row.item.id}
                                className={`boq-gtrack${blocked.has(row.item.id) ? ' is-blocked' : ''}${sel.has(row.item.id) ? ' is-sel' : ''}${linkDrag && linkDrag.over === row.item.id ? ' is-target' : ''}`}
                                onClick={() => (linkMode && onToggle ? onToggle(row.item.id) : onPick(row.item.id))}
                                style={{ backgroundSize: `${pct(step, span)}% 100%`, backgroundPositionX: `${X(-padB)}%` }}
                            >
                                {showDates ? <span className="boq-gdates" style={X(row.item.ef) > 65 ? { right: `${Math.max(0, 100 - X(row.item.es))}%`, left: 'auto' } : { left: `${X(row.item.ef)}%`, right: 'auto' }}>{row.item.ef - 1 === row.item.es ? dstr(row.item.es) : <>{dstr(row.item.es)} ← {dstr(row.item.ef - 1)}</>}</span> : null}
                                {row.item.milestone ? <span className={`boq-mile is-user${row.item.critical ? ' is-crit' : ''}`} style={{ left: `${X(row.item.es)}%` }} title={`${row.item.code} · معلم — ${dstr(row.item.es)}`} /> : null}
                                {showMarks && !row.item.milestone ? (() => { const plan = procurePlan(row.item); if (!plan) return null; const late = plan.submit < todayIndex; return <span className={`boq-procure${late ? ' is-late' : ''}`} style={{ left: `${X(Math.max(0, plan.submit))}%` }} title={`${row.item.code} · خامة حرجة: ${plan.material}\nآخر تقديم للاعتماد: ${dstr(Math.max(0, plan.submit))}${late ? ' (فات — اتحرك فورًا)' : ''}\nالتوريد للموقع: ${dstr(Math.max(0, plan.supply))}`} />; })() : null}
                                {showMarks && !row.item.milestone && row.item.ff > 0 && <span
                                    className="boq-float"
                                    title={`سماحية حرة: ${arDay(row.item.ff)} — يقدر يتأخرها من غير ما يأثر على بداية اللي بعده`}
                                    style={{ left: `${X(row.item.ef)}%`, width: `${Math.max(pct(row.item.ff, span), 0.3)}%` }}
                                />}
                                {showBase && !view && !row.item.milestone && baselinePlan && baselinePlan.items[row.item.id] ? <span className="boq-basebar" title={`الخطة الأصلية: ${dstr(baselinePlan.items[row.item.id].es)} ← ${dstr(baselinePlan.items[row.item.id].ef - 1)}`} style={{ left: `${X(baselinePlan.items[row.item.id].es)}%`, width: `${Math.max(pct(baselinePlan.items[row.item.id].dur, span), 0.9)}%` }} /> : null}
                                {!row.item.milestone && (row.item.progress || 0) > 0 ? <span
                                    className={`boq-gprog${row.item.critical ? ' is-critical' : ' is-normal'}`}
                                    style={{ left: `${X(row.item.es)}%`, width: `${Math.max(pct(barDays(row.item) * Math.min(100, row.item.progress || 0) / 100, span), 0.4)}%` }}
                                    title={`التقدم: ${row.item.progress || 0}%`}
                                /> : null}
                                {!row.item.milestone && <span
                                    className={`boq-bar${row.item.critical ? ' is-critical' : ' is-normal'}${(row.item.progress || 0) >= 100 ? ' is-done' : (row.item.progress || 0) > 0 ? ' is-run' : ''}${row.item.id === openId ? ' is-open' : ''}${row.item.pin > 0 ? ' is-pinned' : ''}`}
                                    style={{ left: `${X(row.item.es)}%`, width: `max(${Math.max(pct(barDays(row.item), span), 0.9)}%, 10px)`, ...(row.item.critical ? {} : { background: phaseColor.get(row.item.id) }) }}
                                    onPointerEnter={() => { if (drawMode) setBarHover(row.item.id); }}
                                    onPointerLeave={() => { if (drawMode) setBarHover((h) => (h === row.item.id ? null : h)); }}
                                    onPointerDown={(event) => {
                                        if (drawMode) {
                                            event.stopPropagation(); event.preventDefault();
                                            if (event.pointerType === 'touch') {
                                                // لمس: ضغطة مطوّلة (~350ms) بتفتح الرسم من أقرب طرف، والسحب العادي بيفضل تحريك للجدول
                                                const side = barSideAt(row.item.id, event.clientX);
                                                const id = row.item.id;
                                                const x = event.clientX; const y = event.clientY;
                                                if (holdRef.current) window.clearTimeout(holdRef.current);
                                                holdRef.current = window.setTimeout(() => { holdRef.current = null; startDraw(id, side, x, y); }, 350);
                                                return;
                                            }
                                            const side = barSideAt(row.item.id, event.clientX);
                                            (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
                                            startDraw(row.item.id, side, event.clientX, event.clientY);
                                            return;
                                        }
                                        if (!linkMode) return beginDrag(event, row.item, 'move');
                                        event.stopPropagation(); event.preventDefault();
                                        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
                                        setLinkDrag({ from: row.item.id, over: null });
                                    }}
                                    onPointerMove={(event) => {
                                        if (holdRef.current) { window.clearTimeout(holdRef.current); holdRef.current = null; }
                                        if (drawMode) { if (draw) moveDraw(event.clientX, event.clientY); return; }
                                        if (linkMode) { if (linkDrag) { const over = rowAt(event.clientX, event.clientY); setLinkDrag({ from: linkDrag.from, over: over && over !== linkDrag.from ? over : null }); } return; }
                                        moveDrag(event);
                                    }}
                                    onPointerUp={(event) => {
                                        if (holdRef.current) { window.clearTimeout(holdRef.current); holdRef.current = null; }
                                        if (drawMode) { if (draw) finishDraw(draw.from, draw.side, event.clientX, event.clientY); return; }
                                        if (linkMode) {
                                            const d = linkDrag; setLinkDrag(null);
                                            if (!d) return;
                                            const over = rowAt(event.clientX, event.clientY);
                                            const nm = (id: string) => { const it = project.items.find((x) => x.id === id); return it ? (it.code || it.name) : '؟'; };
                                            if (over && over !== d.from && onLink) {
                                                if (wouldCycle(project.items, d.from, over)) {
                                                    setLinkNote(null);
                                                    setBlockMsg(`مش هينفع: «${nm(over)}» أصلاً سابق لـ «${nm(d.from)}»، فالربط ده بيعمل حلقة مقفولة.`);
                                                } else {
                                                    setBlockMsg('');
                                                    setLinkNote({ text: `اتربط: «${nm(over)}» بعد «${nm(d.from)}» — التواريخ اتحدّثت.`, err: false });
                                                    onLink(d.from, over);
                                                }
                                            } else if (!over || over === d.from) {
                                                setBlockMsg('');
                                                setLinkNote({ text: 'ما اتربطش: سيبت الشريط في مكان فاضي. جرّب تسيبه على شريط البند اللي هيبدأ بعده.', err: true });
                                                onToggle && onToggle(d.from);
                                            }
                                            return;
                                        }
                                        endDrag(event);
                                    }}
                                    onClick={(event) => { if (linkMode) event.stopPropagation(); }}
                                    onPointerCancel={(event) => { if (holdRef.current) { window.clearTimeout(holdRef.current); holdRef.current = null; } if (drawMode) { setDraw(null); return; } if (linkMode) setLinkDrag(null); else endDrag(event); }}
                                    onDoubleClick={(event) => { event.stopPropagation(); if (row.item.pin > 0) onPin(row.item.id, 0); }}
                                    title={`${row.item.code} · ${dstr(row.item.es)} ← ${dstr(row.item.ef - 1)} · ${arDay(row.item.dur)}${row.item.critical ? ' · على المسار الحرج' : row.item.tf > 0 ? ` · سماحية كلية ${arDay(row.item.tf)}` : ''}${(row.item.progress || 0) > 0 ? ` · إنجاز ${row.item.progress}%` : ''} · اسحب لتغيير البداية`}
                                >
                                    {pct(row.item.dur, span) >= 6 ? <em>{row.item.dur}</em> : null}
                                    {onStretch ? <span
                                        className="boq-grip is-start"
                                        onPointerDown={(event) => { if (!linkMode) beginDrag(event, row.item, 'stretch'); }}
                                        title="اسحب لتغيير بداية البند ومدته (النهاية ثابتة)"
                                    /> : null}
                                    <span
                                        className="boq-grip"
                                        onPointerDown={(event) => { if (!linkMode) beginDrag(event, row.item, 'resize'); }}
                                        title="اسحب لتغيير المدة"
                                    />
                                    {drawMode && (barHover === row.item.id || draw?.from === row.item.id) ? <>
                                        <span
                                            className={`boq-lnk-h is-s${draw?.from === row.item.id && draw.side === 's' ? ' is-on' : ''}`}
                                            role="button"
                                            aria-label="اسحب من هنا لربط بداية بند تاني"
                                            title="نقطة بداية البند — اسحب منها لبداية بند (SS) أو نهايته (SF)"
                                            onPointerDown={(event) => { event.stopPropagation(); event.preventDefault(); (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); startDraw(row.item.id, 's', event.clientX, event.clientY); }}
                                            onPointerMove={(event) => { if (draw) moveDraw(event.clientX, event.clientY); }}
                                            onPointerUp={(event) => { event.stopPropagation(); finishDraw(row.item.id, 's', event.clientX, event.clientY); }}
                                            onPointerCancel={() => setDraw(null)}
                                        />
                                        <span
                                            className={`boq-lnk-h is-e${draw?.from === row.item.id && draw.side === 'e' ? ' is-on' : ''}`}
                                            role="button"
                                            aria-label="اسحب من هنا لربط نهاية بند تاني"
                                            title="نقطة نهاية البند — اسحب منها لبداية بند (FS) أو نهايته (FF)"
                                            onPointerDown={(event) => { event.stopPropagation(); event.preventDefault(); (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); startDraw(row.item.id, 'e', event.clientX, event.clientY); }}
                                            onPointerMove={(event) => { if (draw) moveDraw(event.clientX, event.clientY); }}
                                            onPointerUp={(event) => { event.stopPropagation(); finishDraw(row.item.id, 'e', event.clientX, event.clientY); }}
                                            onPointerCancel={() => setDraw(null)}
                                        />
                                    </> : null}
                                </span>}
                                {!row.item.milestone && pct(row.item.dur, span) < 6
                                    ? <span className="boq-gdays" style={{ left: `${X(row.item.ef)}%` }}>{row.item.dur}</span>
                                    : null}
                            </div>
                        </React.Fragment>)}
                    {todayIndex >= 0 && todayIndex <= total && <span
                        className="boq-today"
                        style={{ left: `${Math.round(trackPx * X(todayIndex) / 100)}px` }}
                        title="النهارده"
                    />}
                    {showDeps && <svg ref={linksRef} className="boq-links" style={{ position: 'absolute', top: 0, insetInlineStart: 0, width: `${Math.max(1, trackPx)}px`, height: `${Math.max(1, rowGeom.total || (rows.length + MILE_ROWS) * rowPx)}px` }} viewBox={`0 0 ${Math.max(1, trackPx)} ${Math.max(1, rowGeom.total || (rows.length + MILE_ROWS) * rowPx)}`} preserveAspectRatio="none" aria-hidden="true">
                        {links.map((link, position) => {
                            const near = focusId ? (link.from === focusId || link.to === focusId) : true;
                            if ((linkFocus || narrow) && focusId && !near) return null;
                            if (!showAll && !(link.drive && link.hot) && !(focusId && near)) return null;
                            if (critArrowsOnly && !link.hot) return null;
                            const w = Math.max(1, trackPx);
                            const x2 = (link.x2 / 100) * w;
                            const y2 = yPx(link.y2);
                            const isCrit = link.hot;
                            // خط واضح (≥3:1 على خلفية الصف): #7DD3FC، الحرج أقوى شوية، والسهم بيرجع من نفس اللون
                            // لون الأسهم من اختيار المستخدم فعلًا، والحرج برتقالي لما «ميّز الحرج بلون» شغّال، والمحرّك أتقل
                            const stroke = isCrit && linkHot ? '#E8792B' : linkColor;
                            const strokeW = link.drive ? 2.2 : 1.4;
                            // كوع P6 من 3 مقاطع: من نهاية شريط السابق → نزول لمنتصف صف اللاحق → أفقي لبدايته
                            const route: [number, number][] = link.overlap ? link.pts : [[link.x1, link.y1 + 0.22], [link.x1, link.y2], [link.x2, link.y2]];
                            const pts = route.map((p) => `${(p[0] / 100) * w},${yPx(p[1])}`).join(' ');
                            const tipX = (link.x2 / 100) * w;
                            const prevX = (link.overlap ? link.pts[link.pts.length - 1][0] : link.x1) / 100 * w;
                            const dirX = tipX >= prevX ? 1 : -1;
                            const tipY = yPx(link.y2);
                            const head = `${tipX},${tipY} ${tipX - dirX * 6.5},${tipY - 3.6} ${tipX - dirX * 6.5},${tipY + 3.6}`;
                            const baseOpacity = focusId && !near ? 0.12 : link.drive ? 1 : 0.55;
                            return <g key={position} opacity={baseOpacity}>
                                <polyline
                                    points={pts}
                                    fill="none"
                                    stroke="transparent"
                                    strokeWidth={9}
                                    style={{ pointerEvents: drawMode ? 'none' : 'stroke', cursor: 'context-menu' }}
                                    onContextMenu={(event) => { if (!onEditLink && !onDeleteLink) return; event.preventDefault(); event.stopPropagation(); setArrowMenu({ from: link.from, to: link.to, x: event.clientX, y: event.clientY }); }}
                                />
                                <polyline
                                    points={pts}
                                    data-arrow={JSON.stringify({ x1: link.x1, x2: link.x2, i1: Math.floor(link.y1), i2: Math.floor(link.y2), ov: link.overlap ? link.pts : null })}
                                    fill="none"
                                    stroke={stroke}
                                    strokeWidth={strokeW}
                                    strokeLinejoin="round"
                                    strokeLinecap="round"
                                    vectorEffect="non-scaling-stroke"
                                    style={{ pointerEvents: 'stroke', cursor: 'context-menu' }}
                                    onContextMenu={(event) => { if (!onEditLink && !onDeleteLink) return; event.preventDefault(); event.stopPropagation(); setArrowMenu({ from: link.from, to: link.to, x: event.clientX, y: event.clientY }); }}
                                />
                                <polygon data-head={JSON.stringify({ x2: link.x2, i2: Math.floor(link.y2), ov: link.overlap ? 1 : 0 })} points={head} fill={stroke} />
                            </g>;
                        })}
                    </svg>}
                </div>
            </div>
        </div>
        <div className="boq-gvzoom" role="group" aria-label="تكبير المقياس">
            <button type="button" className="boq-icobtn" aria-label="تكبير المقياس" title="تكبير المقياس" onClick={() => setScale((z) => Math.min(6, Math.round((z + 0.25) * 100) / 100))}>＋</button>
            <span className="boq-gvzoom-v" title={`المقياس الحالي ×${scale.toFixed(2).replace(/\.00$/, '')}`}>×{scale.toFixed(2).replace(/\.00$/, '')}</span>
            <button type="button" className="boq-icobtn" aria-label="تصغير المقياس" title="تصغير المقياس" onClick={() => setScale((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))}>－</button>
        </div>
        </div>
        {(() => {
            const real = schedule.items.filter((it) => !it.milestone);
            const crit = schedule.items.filter((it) => it.critical && !it.milestone);
            const maxTf = schedule.items.length ? Math.max(...schedule.items.map((it) => it.tf || 0)) : 0;
            const minFf = schedule.items.length ? Math.min(...schedule.items.map((it) => it.ff || 0)) : 0;
            const miles = schedule.items.filter((it) => !String(it.id).startsWith('__') && (it.milestone || it.dur === 0)).slice(0, 7);
            const base = baselinePlan;
            const baseVals = base && base.items ? Object.values(base.items) : [];
            const baseDur = base ? (Number(base.total) || baseVals.reduce((c, it) => Math.max(c, Number(it.ef) || 0), 0)) : 0;
            const arPaths = (n: number): string => (n === 1 ? 'مسار واحد' : n === 2 ? 'مسارين' : n <= 10 ? `${n} مسارات` : `${n.toLocaleString('en-US')} مسار`);
            const capNum = Number((project as { capacity?: number }).capacity) || 0;

            // ١) المسار الحرج المحرّك: من آخر بند حرج نرجع لسابق حرج بيحدد بدايته — كله من حسابات CPM نفسها
            const critMap = new Map(crit.map((it) => [it.id, it] as const));
            let tail: Computed | null = null;
            for (const it of crit) if (!tail || it.ef > tail.ef || (it.ef === tail.ef && it.dur > tail.dur)) tail = it;
            const chain: Computed[] = [];
            const seenChain = new Set<string>();
            let walk: Computed | null = tail;
            while (walk && !seenChain.has(walk.id)) {
                seenChain.add(walk.id);
                chain.unshift(walk);
                const at = walk.es;
                const prev = (walk.preds || []).map((p) => critMap.get(p.id)).filter((x): x is Computed => !!x && x.ef <= at).sort((a, b) => b.ef - a.ef)[0];
                walk = prev || null;
            }
            // مدة المسار = من بداية أول بند على المسار لآخر يوم فيه (مش مجموع المدد — فيه فراغات من اللاج/العلاقات غير FS)
            const chainDur = chain.length ? chain[chain.length - 1].ef - chain[0].es : schedule.total;

            // ٢) عدّ المسارات من شبكة العلاقات نفسها (مش تخمين): مسارات الشبكة + المسارات الحرجة (كل روابطها محرّكة)
            const ids = new Set(real.map((it) => it.id));
            const next = new Map<string, string[]>();
            const indeg = new Map<string, number>();
            real.forEach((it) => { next.set(it.id, []); indeg.set(it.id, 0); });
            real.forEach((it) => (it.preds || []).forEach((p) => {
                if (ids.has(p.id) && p.id !== it.id) {
                    (next.get(p.id) as string[]).push(it.id);
                    indeg.set(it.id, (indeg.get(it.id) || 0) + 1);
                }
            }));
            const order: string[] = real.filter((it) => (indeg.get(it.id) || 0) === 0).map((it) => it.id);
            const deg = new Map(indeg);
            for (let i = 0; i < order.length; i += 1) {
                const v = order[i];
                (next.get(v) || []).forEach((w) => { const d = (deg.get(w) || 0) - 1; deg.set(w, d); if (d === 0) order.push(w); });
            }
            const acyclic = order.length === real.length;
            const CAP = 1000000;
            const cnt = new Map<string, number>();
            order.forEach((v) => cnt.set(v, (indeg.get(v) || 0) === 0 ? 1 : 0));
            order.forEach((v) => { const c = cnt.get(v) || 0; (next.get(v) || []).forEach((w) => cnt.set(w, Math.min(CAP, (cnt.get(w) || 0) + c))); });
            const totalPaths = real.filter((it) => (next.get(it.id) || []).length === 0).reduce((c, it) => Math.min(CAP, c + (cnt.get(it.id) || 0)), 0);
            const cNext = new Map<string, string[]>();
            const cIn = new Map<string, number>();
            crit.forEach((it) => { cNext.set(it.id, []); cIn.set(it.id, 0); });
            crit.forEach((it) => (it.preds || []).forEach((p) => { const src = critMap.get(p.id); if (src && src.ef === it.es) { (cNext.get(src.id) as string[]).push(it.id); cIn.set(it.id, (cIn.get(it.id) || 0) + 1); } }));
            const cOrder: string[] = crit.filter((it) => (cIn.get(it.id) || 0) === 0).map((it) => it.id);
            const cDeg = new Map(cIn);
            for (let i = 0; i < cOrder.length; i += 1) {
                const v = cOrder[i];
                (cNext.get(v) || []).forEach((w) => { const d = (cDeg.get(w) || 0) - 1; cDeg.set(w, d); if (d === 0) cOrder.push(w); });
            }
            const cCnt = new Map<string, number>();
            cOrder.forEach((v) => cCnt.set(v, (cIn.get(v) || 0) === 0 ? 1 : 0));
            cOrder.forEach((v) => { const c = cCnt.get(v) || 0; (cNext.get(v) || []).forEach((w) => cCnt.set(w, Math.min(999, (cCnt.get(w) || 0) + c))); });
            const critPaths = crit.filter((it) => (cNext.get(it.id) || []).length === 0).reduce((c, it) => Math.min(999, c + (cCnt.get(it.id) || 0)), 0);

            // ٣) الأطقم: مجموع أطقم البنود الشغّالة كل يوم (من حقل «عدد الأطقم» في كل بند)
            const span = Math.max(1, total);
            const perDay: number[] = new Array(span).fill(0);
            real.forEach((it) => { const c = Math.max(0, Number(it.crew) || 0); if (!c) return; for (let d = Math.max(0, it.es); d < Math.min(span, it.ef); d += 1) perDay[d] += c; });
            const peak = perDay.reduce((m, v) => Math.max(m, v), 0);
            const avg = perDay.reduce((a, b) => a + b, 0) / span;
            const overCap = capNum > 0 ? perDay.filter((v) => v > capNum).length : 0;
            const BARS = 26;
            const hist = Array.from({ length: BARS }, (_, i) => {
                const a = Math.floor((i * span) / BARS);
                const b = Math.max(a + 1, Math.floor(((i + 1) * span) / BARS));
                let sum = 0;
                for (let d = a; d < b && d < span; d += 1) sum += perDay[d];
                return sum / Math.max(1, b - a);
            });
            const histMax = hist.reduce((m, v) => Math.max(m, v), 0);

            // شبكة المسار الحرج: S ← بنود المسار (أول ٣ وآخر ٣ لو طويل) ← F
            const wbsOf = (it: Computed): string => String(wbs.get(it.id) || it.code || it.id.slice(0, 4));
            // نفس التتابع بالظبط للعقد وللشيبس تحتهم — مفيش قايمتين مختلفتين
            type Flow = { t: string; full: string };
            const mid: Flow[] = [];
            if (chain.length <= 4) chain.forEach((it) => mid.push({ t: wbsOf(it), full: `${wbsOf(it)} · ${(it.shortLabel || it.name).slice(0, 60)}` }));
            else {
                const shown = [chain[0], chain[chain.length - 2], chain[chain.length - 1]];
                mid.push({ t: wbsOf(shown[0]), full: `${wbsOf(shown[0])} · ${(shown[0].shortLabel || shown[0].name).slice(0, 60)}` });
                mid.push({ t: `+${arBand(chain.length - 3)} مختصر`, full: `${arBand(chain.length - 3)} مختصرين من المسار المحرّك كله (${arBand(chain.length)}) — دي علامة اختصار مش عقدة واحدة` });
                mid.push({ t: wbsOf(shown[1]), full: `${wbsOf(shown[1])} · ${(shown[1].shortLabel || shown[1].name).slice(0, 60)}` });
                mid.push({ t: wbsOf(shown[2]), full: `${wbsOf(shown[2])} · ${(shown[2].shortLabel || shown[2].name).slice(0, 60)}` });
            }
            const flow: Flow[] = [{ t: 'S', full: 'بداية المشروع' }, ...mid, { t: 'F', full: 'نهاية المشروع' }];
            const pathLine = chain.length ? (chain.length <= 4 ? chain.map((it) => it.code || it.id.slice(0, 4)).join(' ← ') : `${chain[0].code || chain[0].id.slice(0, 4)} ← +${chain.length - 3} مختصر (المسار المحرّك كله ${chain.length}) ← ${chain[chain.length - 2].code || chain[chain.length - 2].id.slice(0, 4)} ← ${chain[chain.length - 1].code || chain[chain.length - 1].id.slice(0, 4)}`) : '—';

            const card = (title: string, body: React.ReactNode) => (
                <div key={title} className="boq-gcard" style={{ background: 'var(--boq-gcard-bg)', border: '1px solid var(--boq-gcard-line)', borderRadius: 14, padding: '10px 12px', minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ds-ink)', marginBottom: 6 }}>{title}</div>
                    {body}
                </div>
            );
            const box = (title: string, rows: { k: string; v: string; tip?: string; one?: boolean }[], extra?: React.ReactNode) => card(title, <>
                {extra}
                {rows.map((r) => <div key={r.k} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11.5, padding: '3px 0', borderTop: '1px solid rgba(122,168,255,.10)' }}>
                    <span style={{ color: 'var(--ds-ink-3)' }} title={r.tip}>{r.k}</span><b title={r.tip || undefined} style={{ color: 'var(--ds-ink)', textAlign: 'end', overflowWrap: 'anywhere', minWidth: 0 }}>{r.v}</b>
                </div>)}
            </>);
            // كارت عريض (على 768 بيمتد على العمودين) = صف واحد؛ كارت ضيق (خمسة في صف) = الاسم على سطرين
            const wideCard = cardsW > 0 && cardsW < 800;
            return <div ref={cardsRef} className="boq-gcards" style={{ marginTop: 10 }} role="group" aria-label="تحليل الجدول">
                {box('شبكة المسار الحرج', [
                    { k: 'مدة المسار الحرج', v: arDay(chainDur), tip: 'من بداية أول بند على المسار لآخر يوم فيه — لازم يساوي مدة المشروع' },
                    { k: 'بنود المسار المحرّك', v: `${chain.length} من ${real.length}` },
                    { k: 'الانتهاء المتوقع', v: fmtDate(dateFor(project.start, Math.max(0, total - 1), project.weekend)) },
                    { k: 'أطول مسار حر (TF)', v: arDay(maxTf), tip: 'أكبر هامش كلي في المشروع — البند اللي يقدر يتأخر بالقدار ده من غير ما يحرّك النهاية' },
                ], <>
                    <svg viewBox="0 0 176 34" style={{ width: '100%', height: 34, display: 'block', marginBottom: 2 }} role="img" aria-label={`شبكة المسار الحرج: ${pathLine}`}>
                        {(() => {
                            const gap = 3;
                            const widths = flow.map((nd) => (nd.t.startsWith('+') ? 42 : 22));
                            const totalW = widths.reduce((a, b) => a + b, 0) + gap * (flow.length - 1);
                            const scale = totalW > 172 ? 172 / totalW : 1;
                            let cursor = 3;
                            return flow.map((nd, i) => {
                                const w = widths[i] * scale;
                                const x = cursor;
                                cursor += w + gap * scale;
                                const isEnd = nd.t === 'S' || nd.t === 'F';
                                const isSkip = nd.t.startsWith('+');
                                const stroke = isSkip ? 'rgba(170,220,255,.5)' : isEnd ? 'rgba(170,220,255,.7)' : 'rgba(255,140,120,.85)';
                                return <g key={`${nd.t}-${i}`}>
                                    {i > 0 ? <line x1={x - gap * scale} y1={17} x2={x} y2={17} stroke="rgba(170,220,255,.55)" strokeWidth={1} /> : null}
                                    <rect x={x} y={8} width={w} height={18} rx={4} fill={isSkip ? 'transparent' : isEnd ? 'rgba(122,168,255,.22)' : 'rgba(10,22,40,.85)'} stroke={stroke} strokeWidth={1} strokeDasharray={isSkip ? '3 2' : undefined}>
                                        <title>{nd.full}</title>
                                    </rect>
                                    <text x={x + w / 2} y={17} textAnchor="middle" dominantBaseline="middle" fontSize={isSkip ? 7 : 8.5} fill="var(--ds-ink)" direction="ltr" unicodeBidi="isolate">{nd.t}</text>
                                </g>;
                            });
                        })()}
                    </svg>
                </>)}
                {box('تحليل CPM', [
                    { k: 'مدة المشروع (CPM)', v: arDay(schedule.total) },
                    { k: 'مدة المسار الحرج', v: arDay(chainDur) },
                    { k: 'مسارات الشبكة', v: acyclic ? (totalPaths >= CAP ? `أكتر من ${CAP}` : arPaths(totalPaths)) : 'شبكة فيها حلقة', tip: 'عدد المسارات من بدايات الشبكة لآخرها محسوب من العلاقات المعتمدة' },
                    { k: 'مسارات حرجة', v: acyclic ? (critPaths >= 999 ? 'أكتر من 999' : arPaths(critPaths)) : '—', tip: 'المسار الحرج = كل روابطه محرّكة (نهاية السابق = بداية اللاحق) وكل بنوده على المسار الحرج' },
                    { k: 'أقصى هامش كلي (TF)', v: arDay(maxTf) },
                    { k: 'أقل هامش حر (FF)', v: arDay(minFf) },
                ])}
                {!base ? card('مقارنة بالخط الأساس', <>
                    <p style={{ margin: '0 0 8px', fontSize: 11.5, lineHeight: '17px', color: 'var(--ds-ink-3)' }}>مفيش خط أساس مثبّت، فمفيش انحراف بيتحسب. جمّد الخطة الحالية وبعدها أي تعديل هيتقارن بيها.</p>
                    {onFreezeBaseline ? <button type="button" className="boq-gtool" style={{ width: '100%' }} onClick={onFreezeBaseline}>اعمل خط أساس</button> : null}
                    <p style={{ margin: '8px 0 0', fontSize: 10.5, lineHeight: '16px', color: 'var(--ds-ink-3)' }}>هيتحسب هنا: انحراف المدة · الانتهاء المخطط والمتوقع. الانحراف المالي و SPI / CPI في تبويب المتابعة.</p>
                </>) : box('مقارنة بالخط الأساس', [
                    { k: 'مدة الخطة المجمّدة', v: arDay(baseDur) },
                    { k: 'انحراف المدة', v: `${schedule.total - baseDur > 0 ? '+' : ''}${schedule.total - baseDur} يوم` },
                    { k: 'الانتهاء المخطط', v: fmtDate(dateFor(project.start, Math.max(0, baseDur - 1), project.weekend)) },
                    { k: 'الانتهاء المتوقع', v: fmtDate(dateFor(project.start, Math.max(0, total - 1), project.weekend)) },
                ])}
                {box('الموارد (الأطقم)', peak > 0
                    ? [
                        { k: 'أقصى أطقم في يوم', v: `${Math.round(peak * 10) / 10} طقم` },
                        { k: 'متوسط الأطقم اليومي', v: `${Math.round(avg * 10) / 10} طقم` },
                        { k: 'الطاقة اليومية', v: capNum > 0 ? `${capNum} طقم` : 'مش محددة' },
                        { k: capNum > 0 ? 'أيام فوق الطاقة' : 'الاستغلال', v: capNum > 0 ? `${overCap} يوم` : 'محتاج طاقة محددة', tip: capNum > 0 ? 'أيام مجموع الأطقم فيها أكبر من الطاقة اليومية المحددة' : 'الاستغلال % بيتحسب لما تحدد الطاقة اليومية في إعدادات المشروع' },
                    ]
                    : [{ k: 'الحالة', v: 'مفيش أطقم مسجلة على البنود' }], peak > 0 ? (
                        <svg viewBox="0 0 300 40" style={{ width: '100%', height: 40, display: 'block', marginBottom: 2 }} role="img" aria-label={`هيستوجرام الأطقم: أقصى ${Math.round(peak)} طقم في اليوم`}>
                            {hist.map((v, i) => {
                                const h = histMax > 0 ? Math.max(1, (v / histMax) * 34) : 1;
                                const bw = 300 / BARS;
                                return <rect key={i} x={i * bw + 0.6} y={38 - h} width={Math.max(1, bw - 1.4)} height={h} rx={1.5} fill={capNum > 0 && v > capNum ? 'rgba(255,140,120,.85)' : 'rgba(122,168,255,.7)'} />;
                            })}
                            <line x1={0} y1={38} x2={300} y2={38} stroke="rgba(122,168,255,.35)" strokeWidth={1} />
                        </svg>
                    ) : undefined)}
                {card('المعالم الرئيسية', miles.length ? miles.slice(0, 5).map((it) => {
                    const nm = (it.shortLabel || it.name).replace(/\s·\s\S+$/, '');
                    return wideCard
                        ? <div key={it.id} style={{ display: 'flex', alignItems: 'baseline', gap: 8, borderTop: '1px solid rgba(122,168,255,.10)', padding: '5px 0', fontSize: 11.5 }}>
                            <span dir="ltr" style={{ fontWeight: 700, flex: 'none', color: 'var(--ds-ink)' }}>{String(wbs.get(it.id) || '')}</span>
                            <span title={it.name} style={{ flex: '1 1 auto', minWidth: 0, color: 'var(--ds-ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{nm}</span>
                            <span style={{ flex: 'none', fontSize: 10.5, color: 'var(--ds-ink-3)' }}>{dstr(it.es)}</span>
                        </div>
                        : <div key={it.id} style={{ borderTop: '1px solid rgba(122,168,255,.10)', padding: '4px 0' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: 10, color: 'var(--ds-ink-3)' }}>
                                <span dir="ltr" style={{ fontWeight: 700 }}>{String(wbs.get(it.id) || '')}</span>
                                <span>{dstr(it.es)}</span>
                            </div>
                            <div title={it.name} style={{ fontSize: 11.5, lineHeight: '15px', maxHeight: 30, color: 'var(--ds-ink)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{nm}</div>
                        </div>;
                }) : <p style={{ margin: 0, fontSize: 11.5, color: 'var(--ds-ink-3)' }}>مفيش معالم في المشروع ده.</p>)}
            </div>;
        })()}
        {arrowMenu ? (() => {
            const succ = project.items.find((x) => x.id === arrowMenu.to);
            const pred = succ ? (succ.preds || []).find((p) => p.id === arrowMenu.from) : undefined;
            const cur = (pred?.type || 'FS') as LinkType;
            const lag = Number(pred?.lag || 0);
            const close = () => setArrowMenu(null);
            const narrowMenu = typeof window !== 'undefined' && window.innerWidth < 600;
            const pill = (on: boolean) => ({
                flex: '1 1 0', minHeight: 44, minWidth: 0, padding: '8px 0', borderRadius: 8, fontWeight: 700, fontSize: 13,
                border: `1px solid ${on ? '#2DD4BF' : '#1E3A52'}`,
                background: on ? '#2DD4BF' : '#0B1A2B',
                color: on ? '#06121F' : '#E6F1FF',
                cursor: 'pointer',
            });
            const action = { flex: '1 1 0', minHeight: 44, padding: '8px 0', borderRadius: 8, border: '1px solid #1E3A52', background: '#0B1A2B', color: '#E6F1FF', cursor: 'pointer', fontWeight: 600 } as const;
            return <div className="boq-linkmenu" role="dialog" aria-label="تعديل العلاقة" style={{ position: 'fixed', top: Math.max(8, Math.min(window.innerHeight - (narrowMenu ? 300 : 250), arrowMenu.y + 6)), left: Math.min(window.innerWidth - (narrowMenu ? 288 : 268), Math.max(8, arrowMenu.x)), zIndex: 70, background: '#0F2136', border: '1px solid rgba(122,168,255,.3)', borderRadius: 12, padding: 12, width: narrowMenu ? 'min(272px, calc(100vw - 16px))' : 252, boxShadow: '0 10px 30px rgba(0,0,0,.45)', direction: 'rtl' }}>
                <div style={{ fontSize: 12, color: '#9FB6D0', marginBottom: 8 }}>{`${nmOf(arrowMenu.from)} ← ${nmOf(arrowMenu.to)}`}</div>
                <div style={{ display: 'grid', gridTemplateColumns: narrowMenu ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: 6, marginBottom: 10 }}>
                    {(['FS', 'SS', 'FF', 'SF'] as LinkType[]).map((t) => <button key={t} type="button" aria-pressed={cur === t} style={pill(cur === t)} onClick={() => { onEditLink && onEditLink(arrowMenu.to, arrowMenu.from, { type: t }); setUndoLog((l) => l.concat([{ kind: 'del' as const, from: arrowMenu.from, to: arrowMenu.to, type: cur, lag }]).slice(-20)); setLinkNote({ text: `اتغير نوع العلاقة لـ ${t}.`, err: false }); close(); }}>{t}</button>)}
                </div>
                <label style={{ display: 'block', fontSize: 11.5, color: '#9FB6D0', marginBottom: 10 }}>
                    <span style={{ display: 'block', marginBottom: 4 }}>فارق (يوم)</span>
                    <input type="number" defaultValue={lag} min={-365} max={365} step={1}
                        style={{ width: '100%', boxSizing: 'border-box', height: 44, background: '#0B1A2B', border: '1px solid #1E3A52', borderRadius: 8, color: '#E6F1FF', textAlign: 'end', padding: '0 10px', fontSize: 13, outline: 'none' }}
                        onFocus={(event) => { event.currentTarget.style.borderColor = '#2DD4BF'; event.currentTarget.style.boxShadow = '0 0 0 2px rgba(45,212,191,.35)'; }}
                        onBlur={(event) => { event.currentTarget.style.borderColor = '#1E3A52'; event.currentTarget.style.boxShadow = 'none'; }}
                        onKeyDown={(event) => { if (event.key !== 'Enter') return; const v = Number((event.currentTarget as HTMLInputElement).value); if (!Number.isFinite(v)) return; onEditLink && onEditLink(arrowMenu.to, arrowMenu.from, { lag: v }); setLinkNote({ text: `اتغير الفارق لـ ${v} يوم.`, err: false }); close(); }} />
                </label>
                <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" style={{ ...action, borderColor: '#FF6B6B', color: '#FFD9DE' }} onClick={() => { onDeleteLink && onDeleteLink(arrowMenu.to, arrowMenu.from); setUndoLog((l) => l.concat([{ kind: 'del' as const, from: arrowMenu.from, to: arrowMenu.to, type: cur, lag }]).slice(-20)); setLinkNote({ text: `اتشالت العلاقة ${nmOf(arrowMenu.from)} ← ${nmOf(arrowMenu.to)} — تقدر ترجعها بـ«تراجع».`, err: false }); close(); }}>امسح العلاقة</button>
                    <button type="button" style={action} onClick={close}>إلغاء</button>
                </div>
            </div>;
        })() : null}
        {!WIDE ? <div className="boq-legend">
            <span title={TERM_TIP.CP}><i className="boq-key is-critical" />مسار حرج (برتقالي)</span>
            <span title={TERM_TIP.Normal}><i className="boq-key is-normal" />بند عادي</span>
            <span><i className="boq-key is-done" />خلص (100% إنجاز مسجل)</span>
            <span><i className="boq-key is-run" />جاري (إنجاز مسجل)</span>
            <span>البرتقالي = على المسار الحرج دايمًا، وشريط التقدم اللي تحت الشريط بيوري نسبة الإنجاز</span>
            <span title={TERM_TIP.FF}><i className="boq-key is-float" />السماحية الحرة (الفلوت الحر)</span>
            <span><i className="boq-key is-mile" />بداية ونهاية المشروع</span>
            <span title={TERM_TIP.Milestone}><i className="boq-key is-ms" />معلم</span>
            <span><i className="boq-key is-procure" />آخر ميعاد شراء خامة حرجة</span>
            <span>لون لكل مرحلة · الأسهم الغامقة: العلاقة اللي بتحكم بداية البند (المحرّكة)، والفاتحة للسياق — اضغط على أي بند عشان أسهمه تبان لوحدها</span>
            {todayIndex >= 0 && todayIndex <= total ? <span><i className="boq-key is-today" />النهارده</span> : null}
        </div> : null}
        {relTotal > 0 || relSuggested > 0 ? (relHidden + relMissing === 0
            ? <p className="boq-muted" style={{ fontSize: 12, margin: '2px 0 0' }}>{critArrowsOnly ? `وضع «الحرج بس» شغّال: الأسهم الظاهرة علاقات المسار الحرج بس. اضغط «كل الأسهم» (${relTotal} علاقة).` : allArrows ? `كل العلاقات (${relTotal}) مرسومة بأسهم على الجدول — الحرج منها أتقل وأغمق.` : `الأسهم المعروضة هي علاقات المسار الحرج المؤثرة على المدة بس. اضغط بند علشان تشوف كل علاقاته، أو «كل الأسهم» (${relTotal} علاقة).`}</p>
            : <p className="boq-muted" style={{ fontSize: 12, margin: '2px 0 0' }}>
                {`${arRel(relTotal)} معتمدة`}{relSuggested > 0 ? ` · ${relSuggested} مقترح مش مرسوم` : ''}
                {relHidden + relMissing > 0 ? ` · ${relHidden + relMissing} مش مرسومة` : ''}
                {relHidden > 0 ? ` (${relHidden} صفوفها مطوية أو مخفية — اضغط «فتح الكل» أو «إظهار المخفي»)` : ''}
                {relMissing > 0 ? ` (${relMissing} ببند مش موجود في الجدول)` : ''}
            </p>) : null}
        <p className={`boq-hint${blockMsg || linkNote?.err ? ' is-err' : ''}`}>{blockMsg ? blockMsg : linkNote ? linkNote.text : linkMode ? (linkDrag ? 'سيب الماوس/إصبعك على البند اللي هيبدأ بعده عشان تربطهم.' : 'تعديل العلاقات: اسحب من شريط أي بند وسيبه على بند تاني عشان تربطهم (الأول سابق للتاني). أو اضغط على أكتر من بند عشان تحددهم وتربطهم مرة واحدة من اللوحة اللي فوق.') : drag ? drag.label : 'اسحب الشريط عشان تنقله وتغيّر بدايته، واسحب أي طرف من طرفيه عشان تغيّر المدة (الطرف الشمال بيحرك البداية والنهاية ثابتة). الحساب والعلاقات والمسار الحرج بيتحدثوا فورًا وأنت بتسحب.'}</p>
        </>}
    </div>;
}
