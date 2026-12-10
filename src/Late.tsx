import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Project, Schedule } from './boq';
import { LATE_DELAYS, lateCase, lateOptions, defaultLateItem, type LateBar } from './latedata';
import { readPalette } from './Film';

const W = 1280;
const H = 720;
const FONT = '"IBM Plex Sans Arabic", system-ui, "Segoe UI", sans-serif';
const F = (n: number) => Math.round(n).toLocaleString('ar-EG', { useGrouping: false });
/** ٥ في الخط ده بتتقرأ صفر (دايرة) — نكتب الأيام كلام في العنوان والحكم */
const WORDS: Record<number, string> = { 1: 'يوم واحد', 2: 'يومين', 3: 'ثلاثة أيام', 4: 'أربعة أيام', 5: 'خمسة أيام', 6: 'ستة أيام', 7: 'سبعة أيام', 8: 'ثمانية أيام', 9: 'تسعة أيام', 10: 'عشرة أيام', 20: 'عشرين يوم' };
const daysWord = (n: number) => WORDS[Math.round(n)] || `${F(n)} يوم عمل`;
const arDigits = (t: string) => t.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);

/** نفس الصفوف في اللوحاتين، وفيها آخر بند بينتهي عند نهاية المشروع عشان الخط يلمس البار */
const rowSet = (before: LateBar[], after: LateBar[], bTotal: number, aTotal: number, cap = 10): LateBar[] => {
    const chosen: LateBar[] = [];
    const add = (b?: LateBar) => { if (b && chosen.length < cap && !chosen.some((x) => x.id === b.id)) chosen.push(b); };
    const crit = (arr: LateBar[]) => { const c = arr.filter((b) => b.critical || b.isItem); return c.length ? c : arr.slice(); };
    const tail = (arr: LateBar[], total: number) => crit(arr).slice().sort((a, b) => (b.ef - a.ef) || (b.es - a.es)).find((b) => b.ef >= total - 0.5) || crit(arr).slice().sort((a, b) => b.ef - a.ef)[0];
    add(before.find((b) => b.isItem) || after.find((b) => b.isItem));
    add(tail(before, bTotal));
    add(tail(after, aTotal));
    const pool = crit(before).slice().sort((a, b) => (a.es - b.es) || (a.ef - b.ef));
    const step = Math.max(1, Math.floor(pool.length / Math.max(1, cap)));
    for (let i = 0; i < pool.length; i += step) add(pool[i]);
    pool.forEach(add);
    return chosen.sort((a, b) => (a.es - b.es) || (a.ef - b.ef));
};

export function Late({ project, schedule, name, stamp }: { project: Project; schedule: Schedule; name: string; stamp?: string }) {
    const options = useMemo(() => lateOptions(schedule), [schedule]);
    const [itemId, setItemId] = useState(() => defaultLateItem(schedule));
    const [delay, setDelay] = useState(5);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [themeTag, setThemeTag] = useState('');
    const palette = useMemo(() => readPalette(), [themeTag]);
    const C = palette;
    const result = useMemo(() => lateCase(project, schedule, itemId, delay), [project, schedule, itemId, delay]);

    useEffect(() => {
        const read = () => setThemeTag(document.documentElement.getAttribute('data-boq-theme') || '');
        read();
        if (typeof MutationObserver === 'undefined') return;
        const mo = new MutationObserver(read);
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-boq-theme'] });
        return () => mo.disconnect();
    }, []);

    const verdictText = () => {
        if (!result) return '';
        if (result.cycle) return 'التأخير ده بيعمل حلقة في الجدول — مش هينفع يتحسب.';
        if (result.shift === 0) return `المشروع مش بيتأثر: عند «${result.name}» فلوت ${daysWord(result.float)}، فالتأخير ده بيغطيه الفلوت والمشروع لسه بينتهي ${result.baseFinish}.`;
        const absorbed = result.delay - result.shift;
        return `المشروع بيتأخر ${daysWord(result.shift)} — بينتهي ${result.afterFinish} بدل ${result.baseFinish}${absorbed > 0 ? ` (اتغطى ${daysWord(absorbed)} من الفلوت)` : ''}.`;
    };

    const draw = () => {
        const canvas = canvasRef.current;
        if (!canvas || !result) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const padX = 64;
        const labelW = 300;
        const tlLeft = padX;
        const tlRight = W - padX - labelW;
        const span = Math.max(result.baseTotal, result.afterTotal, 1);
        const axis = Math.round(span + Math.max(6, span * 0.05));
        const xOf = (day: number) => tlLeft + (Math.min(axis, Math.max(0, day)) / axis) * (tlRight - tlLeft);

        ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
        ctx.textAlign = 'right';
        ctx.fillStyle = C.ink; ctx.font = `700 30px ${FONT}`;
        ctx.fillText(name || 'المشروع', W - padX, 48);
        ctx.fillStyle = C.muted; ctx.font = `500 17px ${FONT}`;
        ctx.fillText(`لو «${result.name}» اتأخر ${daysWord(result.delay)} — الجدول قبل وبعد`, W - padX, 78);
        // الحكم في الفريم نفسه
        ctx.textAlign = 'right';
        ctx.fillStyle = result.shift > 0 ? C.accent : C.ink;
        ctx.font = `700 19px ${FONT}`;
        ctx.fillText(verdictText(), W - padX, 112);

        const rows = rowSet(result.baseBars, result.afterBars, result.baseTotal, result.afterTotal);

        const strip = (title: string, total: number, finish: string, top: number) => {
            ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = C.line;
            ctx.fillRect(tlLeft, top, (W - padX) - tlLeft, 34); ctx.restore();
            ctx.textAlign = 'right'; ctx.fillStyle = C.ink; ctx.font = `700 22px ${FONT}`;
            ctx.fillText(title, W - padX - 16, top + 24);
            ctx.textAlign = 'left'; ctx.fillStyle = C.muted; ctx.font = `600 15px ${FONT}`;
            ctx.fillText(`${F(total)} يوم عمل · بينتهي ${finish}`, tlLeft + 16, top + 23);
        };

        const panel = (bars: LateBar[], total: number, finish: string, title: string, top: number, height: number) => {
            const byId = new Map(bars.map((b) => [b.id, b]));
            const rowH = Math.min(30, height / Math.max(1, rows.length));
            const barH = Math.max(8, Math.min(16, rowH - 10));
            strip(title, total, finish, top - 44);
            rows.forEach((row, i) => {
                const bar = byId.get(row.id) || row;
                const y = top + i * rowH;
                const bx1 = xOf(bar.es);
                const bx2 = Math.max(bx1 + 4, xOf(bar.ef));
                ctx.fillStyle = C.ink; ctx.font = `600 13px ${FONT}`; ctx.textAlign = 'right';
                const label = bar.name.length > 32 ? `${bar.name.slice(0, 31)}…` : bar.name;
                ctx.fillText(label, W - padX, y + barH + 1);
                ctx.save(); ctx.globalAlpha = bar.isItem ? 1 : 0.8;
                ctx.fillStyle = bar.isItem ? C.accent : C.danger;
                ctx.fillRect(bx1, y + 4, bx2 - bx1, barH);
                ctx.restore();
            });
            const fx = xOf(total);
            ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(fx, top); ctx.lineTo(fx, top + height); ctx.stroke();
            ctx.strokeStyle = C.line; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(tlLeft, top + height + 4.5); ctx.lineTo(tlRight, top + height + 4.5); ctx.stroke();
        };

        panel(result.baseBars, result.baseTotal, result.baseFinish, 'قبل', 196, 186);
        panel(result.afterBars, result.afterTotal, result.afterFinish, 'بعد', 444, 186);

        // نفس النقطة بالظبط: خط نهاية المشروع القديم على لوحة «بعد»
        if (result.shift > 0) {
            const baseX = xOf(result.baseTotal);
            ctx.save(); ctx.setLineDash([7, 6]); ctx.strokeStyle = C.accent; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(baseX, 444); ctx.lineTo(baseX, 630); ctx.stroke(); ctx.restore();
            ctx.fillStyle = C.accent; ctx.font = `600 13px ${FONT}`; ctx.textAlign = 'center';
            ctx.fillText('نهاية المشروع قبل التأخير', Math.min(W - padX - 60, Math.max(tlLeft + 70, baseX)), 646);
        }
        // مفتاح الألوان
        const legend: [string, string][] = [['البند اللي اتأخر', C.accent], ['بنود المسار الحرج', C.danger]];
        let lx = W - padX;
        ctx.textAlign = 'right';
        legend.forEach(([label, color]) => {
            ctx.font = `500 14px ${FONT}`;
            const wLabel = ctx.measureText(label).width;
            ctx.fillStyle = color; ctx.fillRect(lx - 13, 680, 11, 11);
            ctx.fillStyle = C.muted; ctx.fillText(label, lx - 20, 691);
            lx -= wLabel + 46;
        });
        ctx.textAlign = 'left'; ctx.fillStyle = C.muted; ctx.font = `500 13px ${FONT}`;
        ctx.fillText(`مقياس واحد للوحتين: ${F(axis)} يوم عمل من بداية المشروع`, padX, 691);
        if (stamp) { ctx.font = `600 11px ${FONT}`; ctx.fillText(`build ${stamp}`, padX, 708); }
    };

    useEffect(() => { draw(); }, [result, palette]);

    return <div className="boq-late">
        <div className="boq-tools">
            <label className="boq-field">
                <span>البند</span>
                <select className="boq-input" value={itemId} onChange={(e) => setItemId(e.target.value)}>
                    {options.map((opt) => <option key={opt.id} value={opt.id}>{opt.label}</option>)}
                </select>
            </label>
            <div className="boq-latedelays" role="group" aria-label="التأخير بأيام العمل">
                {LATE_DELAYS.map((d) => <button key={d} type="button" className={`boq-btn${d === delay ? ' is-primary' : ''}`} onClick={() => setDelay(d)}>{daysWord(d)}</button>)}
            </div>
        </div>
        <canvas ref={canvasRef} width={W} height={H} className="boq-film-canvas" />
        <p className="boq-muted">الحساب بنفس محرك الجدول: البند المختار بيبدأ بعد {daysWord(delay)} من بدايته، وكل الجدول بيتحسب تاني من الأول — مفيش تخمين ولا تقدير.</p>
    </div>;
}
