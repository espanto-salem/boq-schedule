import React, { useEffect, useRef, useState } from 'react';
import { dateFor, fmtDate, wouldCycle, type Computed, type Project, type Schedule } from './boq';

interface Props {
    schedule: Schedule;
    project: Project;
    openId: string | null;
    onPick: (id: string) => void;
    linkMode?: boolean;
    selected?: string[];
    onToggle?: (id: string) => void;
    onLink?: (from: string, to: string) => void;
}

const NODE_W = 172;
const NODE_H = 96;
const GAP_X = 54;
const GAP_Y = 16;
const PAD = 10;

export function Network({ schedule, project, openId, onPick, linkMode, selected, onToggle, onLink }: Props) {
    const [scale, setScale] = useState(1);
    const [full, setFull] = useState(false);
    const [critOnly, setCritOnly] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const netRef = useRef<HTMLDivElement>(null);
    const wrapRef = useRef<HTMLDivElement>(null);
    const dragRef = useRef<{ from: string; startX: number; startY: number; moved: boolean } | null>(null);
    const onLinkRef = useRef(onLink);
    // D26: نفس فحص الحلقة المستخدم في واجهة الربط — بنعلّم المربعات اللي مش هينفع الربط عليها
    const projRef = useRef(project);
    projRef.current = project;
    const [blockMsg, setBlockMsg] = useState('');
    const onToggleRef = useRef(onToggle);
    onLinkRef.current = onLink;
    onToggleRef.current = onToggle;
    const [linkDrag, setLinkDrag] = useState<{ from: string; over: string | null; px: number; py: number } | null>(null);
    const sel = new Set(selected || []);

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

    // فلتر المسار الحرج: بيخلي الشبكة بالبنود الحرجة بس — والمستويات بتتحسب من جديد على الظاهر
    const shown = (critOnly ? schedule.items.filter((item) => item.critical) : schedule.items).filter((item) => !item.id.startsWith('__'));
    const byId = new Map(shown.map((item) => [item.id, item] as [string, Computed]));
    const level = new Map<string, number>();
    const ordered = shown.slice().sort((a, b) => a.es - b.es || a.code.localeCompare(b.code));
    ordered.forEach((item) => {
        const levels = (item.preds || []).filter((pred) => { const st = (pred as { status?: string }).status; return st !== 'suggested' && st !== 'rejected' && !pred.id.startsWith('__'); }).map((pred) => level.get(pred.id)).filter((value): value is number => value !== undefined);
        level.set(item.id, levels.length ? Math.max(...levels) + 1 : 0);
    });

    const columns = new Map<number, Computed[]>();
    ordered.forEach((item) => {
        const column = level.get(item.id) || 0;
        const list = columns.get(column) || [];
        list.push(item);
        columns.set(column, list);
    });
    const columnKeys = Array.from(columns.keys()).sort((a, b) => a - b);
    const maxLevel = columnKeys.length ? columnKeys[columnKeys.length - 1] : 0;
    const maxRows = Math.max(1, ...columnKeys.map((key) => (columns.get(key) || []).length));

    const width = PAD * 2 + (maxLevel + 1) * NODE_W + maxLevel * GAP_X;
    const height = PAD * 2 + maxRows * NODE_H + (maxRows - 1) * GAP_Y;
    // الكانفس بيتوسّع لو العقد أطول من المقاس النظري — قبل كده آخر صف كان بيتقطع من حد الكانفس
    const [fit, setFit] = useState({ w: 0, h: 0 });
    useEffect(() => {
        const el = netRef.current;
        if (!el) return;
        const run = () => {
            let maxR = 0;
            let maxB = 0;
            el.querySelectorAll<HTMLElement>('.boq-node').forEach((node) => {
                const right = node.offsetLeft + node.offsetWidth;
                const bottom = node.offsetTop + node.offsetHeight;
                if (right > maxR) maxR = right;
                if (bottom > maxB) maxB = bottom;
            });
            if (!maxR && !maxB) return;
            const next = { w: Math.ceil(maxR + PAD), h: Math.ceil(maxB + PAD) };
            setFit((prev) => (prev.w === next.w && prev.h === next.h ? prev : next));
        };
        run();
        const timer = window.setTimeout(run, 180);
        return () => window.clearTimeout(timer);
    }, [width, height, scale, critOnly]);
    const canvasW = Math.max(width, fit.w);
    const canvasH = Math.max(height, fit.h);
    // F07: «ملاءمة الشاشة» — الشبكة كلها تبان جوه الإطار، مش مقطوعة من الجنب
    const manualRef = useRef(false);
    // في الفتح الأول بنرفع الأرضية لـ0.55 عشان أسماء العقد تبان مقروءة (0.36 كانت بتخليها شريط رمادي)
    const fitToScreen = (readable = true) => {
        const wrap = wrapRef.current;
        if (!wrap) return;
        const w = Math.max(160, wrap.clientWidth - 6);
        const h = Math.max(160, wrap.clientHeight - 6);
        const byW = w / Math.max(1, canvasW);
        const byH = h / Math.max(1, canvasH);
        const z = Math.min(1, byW, byH > 0 ? byH : byW);
        setScale(Math.max(readable ? 0.55 : 0.02, Math.floor(z * 100) / 100));
        wrap.scrollTop = 0;
        wrap.scrollLeft = 0;
    };
    useEffect(() => {
        if (manualRef.current) return;
        fitToScreen(true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [critOnly, full, canvasW, canvasH]);
    // الملاءمة بتعيد الحساب لما الكونتينر يتغير مقاسه (تصغير/تكبير النافذة أو شاشة تانية)
    useEffect(() => {
        const wrap = wrapRef.current;
        if (!wrap || typeof ResizeObserver === 'undefined') return undefined;
        let timer = 0;
        const ro = new ResizeObserver(() => {
            if (manualRef.current) return;
            window.clearTimeout(timer);
            timer = window.setTimeout(() => fitToScreen(), 120);
        });
        ro.observe(wrap);
        return () => { window.clearTimeout(timer); ro.disconnect(); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canvasW, canvasH]);

    const position = new Map<string, { x: number; y: number }>();
    columnKeys.forEach((key) => {
        (columns.get(key) || []).forEach((item, rowIndex) => {
            position.set(item.id, { x: PAD + key * (NODE_W + GAP_X), y: PAD + rowIndex * (NODE_H + GAP_Y) });
        });
    });

    const edges: { from: { x: number; y: number }; to: { x: number; y: number }; hot: boolean; suggested: boolean; type: string; lag: number; fromName: string; toName: string }[] = [];
    let hiddenEdges = 0;
    shown.forEach((item) => {
        const to = position.get(item.id);
        if (!to) return;
        (item.preds || []).forEach((pred) => {
            if ((pred as { status?: string }).status === 'rejected' || pred.id.startsWith('__')) return;
            const from = position.get(pred.id);
            const source = byId.get(pred.id);
            if (!from || !source) { hiddenEdges += 1; return; }
            edges.push({
                from: { x: from.x + NODE_W, y: from.y + NODE_H / 2 },
                to: { x: to.x, y: to.y + NODE_H / 2 },
                hot: source.critical && item.critical,
                suggested: (pred as { status?: string }).status === 'suggested',
                type: pred.type || 'FS', lag: pred.lag || 0,
                fromName: source.code || source.name, toName: item.code || item.name,
            });
        });
    });

    // إحداثيات داخل الشبكة (بالبكسل غير المكبّر) من نقطة على الشاشة
    const netPoint = (clientX: number, clientY: number): { x: number; y: number } => {
        const el = netRef.current;
        if (!el) return { x: 0, y: 0 };
        const rect = el.getBoundingClientRect();
        return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale };
    };
    const nodeAt = (clientX: number, clientY: number): string | null => {
        const el = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
        const hit = el && el.closest ? (el.closest('[data-node-id]') as HTMLElement | null) : null;
        return hit ? hit.getAttribute('data-node-id') : null;
    };

    // تتبع السحب على مستوى النافذة (مش على المربع نفسه): بيشتغل مع اللمس الحقيقي حتى لو المتصفح ما عملش pointer capture
    useEffect(() => {
        if (!linkMode) return undefined;
        const autoScroll = (clientX: number, clientY: number) => {
            const wrap = wrapRef.current;
            if (wrap) {
                const r = wrap.getBoundingClientRect();
                const M = 40; const V = 16;
                if (clientX > r.right - M) wrap.scrollLeft += V;
                else if (clientX < r.left + M) wrap.scrollLeft -= V;
                if (wrap.scrollHeight > wrap.clientHeight) {
                    if (clientY > r.bottom - M) wrap.scrollTop += V;
                    else if (clientY < r.top + M) wrap.scrollTop -= V;
                }
            }
            const root = rootRef.current;
            if (root && root.classList.contains('is-full')) {
                if (clientY > window.innerHeight - 70) root.scrollTop += 16;
                else if (clientY < 70) root.scrollTop -= 16;
            } else if (clientY > window.innerHeight - 70) window.scrollBy(0, 14);
            else if (clientY < 70) window.scrollBy(0, -14);
        };
        const move = (event: PointerEvent) => {
            const d = dragRef.current;
            if (!d) return;
            if (!d.moved && Math.hypot(event.clientX - d.startX, event.clientY - d.startY) < 9) return;
            d.moved = true;
            const pt = netPoint(event.clientX, event.clientY);
            const over = nodeAt(event.clientX, event.clientY);
            setLinkDrag({ from: d.from, over: over && over !== d.from ? over : null, px: pt.x, py: pt.y });
            autoScroll(event.clientX, event.clientY);
        };
        const up = (event: PointerEvent) => {
            const d = dragRef.current;
            if (!d) return;
            dragRef.current = null;
            const wasMoved = d.moved;
            const from = d.from;
            setLinkDrag((cur) => {
                if (cur) {
                    const over = nodeAt(event.clientX, event.clientY);
                    if (over && over !== from && onLinkRef.current) {
                        if (wouldCycle(projRef.current.items, from, over)) {
                            const nm = (id: string) => { const it = projRef.current.items.find((x) => x.id === id); return it ? (it.code || it.name) : '؟'; };
                            setBlockMsg(`مش هينفع: «${nm(over)}» أصلاً سابق لـ «${nm(from)}»، فالربط ده بيعمل حلقة مقفولة.`);
                        } else { setBlockMsg(''); onLinkRef.current(from, over); }
                    }
                } else if (!wasMoved && onToggleRef.current) onToggleRef.current(from);
                return null;
            });
        };
        const cancel = () => { dragRef.current = null; setLinkDrag(null); };
        window.addEventListener('pointermove', move, { passive: true });
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', cancel);
        return () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', cancel);
            dragRef.current = null;
            setLinkDrag(null);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [linkMode, scale]);

    // D26: المربعات اللي مش هينفع الربط عليها (هتعمل حلقة) بتتعلم على طول أثناء السحب
    const blocked = new Set<string>(linkDrag ? project.items.filter((it) => wouldCycle(project.items, linkDrag.from, it.id)).map((it) => it.id) : []);
    const dragFrom = linkDrag ? position.get(linkDrag.from) : undefined;
    const dragSpot = linkDrag && dragFrom ? { x: linkDrag.px - NODE_W / 2, y: linkDrag.py - NODE_H / 2 } : null;

    return <div ref={rootRef} className={`boq-netroot${full ? ' is-full' : ''}${linkMode ? ' is-linkmode' : ''}`}>
        <div className="boq-gtools">
            <button type="button" className="boq-gtool" aria-label="تكبير الشبكة" title="تكبير الشبكة" onClick={() => { manualRef.current = true; setScale((z) => Math.min(3, Math.round((z + 0.25) * 100) / 100)); }}>تكبير +</button>
            <button type="button" className="boq-gtool" aria-label="تصغير الشبكة" title="تصغير الشبكة" onClick={() => { manualRef.current = true; setScale((z) => Math.max(0.4, Math.round((z - 0.25) * 100) / 100)); }}>تصغير −</button>
            <span className="boq-gzoom">مقياس ×{scale.toFixed(2).replace(/\.00$/, '')}</span>
            <button type="button" className="boq-gtool" onClick={() => { manualRef.current = false; fitToScreen(false); }}>ملاءمة الشاشة</button>
            <button type="button" className="boq-gtool" onClick={() => { manualRef.current = true; setScale(1); }}>المقياس الأصلي</button>
            <button type="button" className={`boq-gtool${full ? ' is-on' : ''}`} aria-pressed={full} onClick={toggleFull}>{full ? 'إغلاق ملء الشاشة' : 'ملء الشاشة'}</button>
            <button type="button" className={`boq-gtool${critOnly ? ' is-on' : ''}`} aria-pressed={critOnly} onClick={() => setCritOnly(!critOnly)}>المسار الحرج بس (CP)</button>
        </div>
        {critOnly ? <p className="boq-hint" role="status">معروض {shown.length} بند حرج من {schedule.items.filter((i) => !i.id.startsWith('__')).length} · {hiddenEdges} علاقة لبنود غير حرجة مخفية بالفلتر · ترتيب الأعمدة للعرض بس، الحساب ما اتغيرش.</p> : null}
        <div ref={wrapRef} className="boq-net-wrap" dir="ltr">
            <div style={{ width: Math.ceil(canvasW * scale), height: Math.ceil(canvasH * scale), position: 'relative' }}>
                <div ref={netRef} className={`boq-net${linkDrag ? ' is-linking' : ''}`} style={{ width: canvasW, height: canvasH, transform: `scale(${scale})`, transformOrigin: 'top left' }} dir="ltr">
                    <svg className="boq-net-edges" width={canvasW} height={canvasH} aria-hidden="true">
                        <defs>
                            <marker id="boq-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                                <path d="M0,0 L8,4 L0,8 z" fill="rgba(77,53,51,0.45)" />
                            </marker>
                            <marker id="boq-arrow-hot" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                                <path d="M0,0 L8,4 L0,8 z" fill="rgba(237,49,62,0.7)" />
                            </marker>
                            <marker id="boq-arrow-new" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
                                <path d="M0,0 L8,4 L0,8 z" fill="rgba(22,135,84,0.9)" />
                            </marker>
                        </defs>
                        {edges.map((edge, index) => {
                            const midX = (edge.from.x + edge.to.x) / 2;
                            const label = edge.type !== 'FS' || edge.lag !== 0 ? `${edge.type}${edge.lag ? (edge.lag > 0 ? `+${edge.lag}` : `${edge.lag}`) : ''}` : '';
                            return <g key={index}>
                            <title>{`${edge.fromName} ← ${edge.toName} · ${edge.type}${edge.lag ? (edge.lag > 0 ? `+${edge.lag}` : `${edge.lag}`) : ''}${edge.suggested ? ' · مقترح مش شغّال' : ''}`}</title>
                            <polyline
                                points={`${edge.from.x},${edge.from.y} ${midX},${edge.from.y} ${midX},${edge.to.y} ${edge.to.x - 2},${edge.to.y}`}
                                fill="none"
                                stroke={edge.hot ? 'rgba(237,49,62,0.55)' : 'rgba(77,53,51,0.28)'}
                                strokeWidth={1.2}
                                strokeDasharray={edge.suggested ? '5 5' : undefined}
                                opacity={edge.suggested ? 0.55 : 1}
                                markerEnd={edge.hot ? 'url(#boq-arrow-hot)' : 'url(#boq-arrow)'}
                            />
                            {label ? <text x={midX} y={(edge.from.y + edge.to.y) / 2 - 3} textAnchor="middle" fontSize="10" fill="rgba(77,53,51,0.85)" style={{ paintOrder: 'stroke', stroke: 'rgba(255,255,255,0.85)', strokeWidth: 3 }}>{label}</text> : null}
                            </g>;
                        })}
                        {linkDrag && dragFrom ? <polyline
                            points={`${dragFrom.x + NODE_W},${dragFrom.y + NODE_H / 2} ${(dragFrom.x + NODE_W + linkDrag.px) / 2},${dragFrom.y + NODE_H / 2} ${(dragFrom.x + NODE_W + linkDrag.px) / 2},${linkDrag.py} ${linkDrag.px - 2},${linkDrag.py}`}
                            fill="none"
                            stroke="rgba(22,135,84,0.9)"
                            strokeWidth={2}
                            strokeDasharray="6 4"
                            markerEnd="url(#boq-arrow-new)"
                        /> : null}
                    </svg>
                    {shown.map((item) => {
                        const spot = position.get(item.id);
                        if (!spot) return null;
                        const start = dateFor(project.start, item.es, project.weekend);
                        const end = dateFor(project.start, Math.max(item.es, item.ef - 1), project.weekend);
                        const lifted = linkDrag && linkDrag.from === item.id && dragSpot;
                        return <button
                            key={item.id}
                            type="button"
                            dir="rtl"
                            data-node-id={item.id}
                            className={`boq-node${blocked.has(item.id) ? ' is-blocked' : ''}${item.critical ? ' is-critical' : ''}${item.id === openId ? ' is-open' : ''}${sel.has(item.id) ? ' is-sel' : ''}${linkDrag && linkDrag.over === item.id ? ' is-target' : ''}${lifted ? ' is-lift' : ''}`}
                            style={lifted && dragSpot
                                ? { left: dragSpot.x, top: dragSpot.y, width: NODE_W, height: NODE_H, zIndex: 30 }
                                : { left: spot.x, top: spot.y, width: NODE_W, height: NODE_H }}
                            onPointerDown={(event) => {
                                if (!linkMode) return;
                                event.preventDefault();
                                dragRef.current = { from: item.id, startX: event.clientX, startY: event.clientY, moved: false };
                            }}
                            onClick={() => { if (!linkMode) onPick(item.id); }}
                            title={`${item.name} — ${item.dur} يوم · سماحية ${item.tf}`}
                        >
                            <span className="boq-node-top"><b>{item.code}</b><em>{item.dur} يوم</em></span>
                            <span className="boq-node-foot">{fmtDate(start)} → {fmtDate(end)}</span>
                            <span className="boq-node-name" title={item.name}>{item.name}</span>
                        </button>;
                    })}
                </div>
            </div>
        </div>
        <p className={`boq-hint${blockMsg ? ' is-err' : ''}`}>{blockMsg ? blockMsg : linkMode
            ? (linkDrag
                ? (linkDrag.over ? `سيبه هنا: «${(byId.get(linkDrag.from) || {}).code}» هيبقى سابق لـ «${(byId.get(linkDrag.over) || {}).code}».` : 'سيب المربع على البند اللي هيشتغل بعده عشان يتربطوا.')
                : 'تعديل العلاقات: اسحب أي مربع وافلته على مربع تاني — الأول يبقى سابق للتاني. ولو ضغطت على مربعات من غير سحب بتتحدد وتقدر تربطها مرة واحدة من اللوحة اللي فوق.')
            : 'كل مربع بند، والأسهم هي العلاقات المنطقية. الأحمر على المسار الحرج، والمتقطع مقترح مش شغّال لحد الاعتماد، والسهم من غير تسمية = FS من غير فارق، والتسمية على السهم نوع العلاقة وفارقها. اضغط على أي بند تعدّله.'}</p>
    </div>;
}
