import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Project, Schedule } from './boq';
import { activeAr, filmPlan, filmScene, itemsAr, momentAt, remainingAr } from './filmdata';

const W = 1280;
const H = 720;
const FONT = '"IBM Plex Sans Arabic", system-ui, "Segoe UI", sans-serif';
// نمط أرقام واحد للفيلم كله: عربي-هندي من غير فواصل آلاف (بند، أيام، تواريخ، سنوات)
const F = (n: number) => Math.round(n).toLocaleString('en-US', { useGrouping: false });
/** قص عند مسافة بمقاس العرض الحقيقي — القطع في نص كلمة مرفوض */
const fitText = (ctx: CanvasRenderingContext2D, text: string, maxW: number) => {
    if (ctx.measureText(text).width <= maxW) return text;
    const words = text.split(/\s+/);
    const keep = words.slice();
    while (keep.length > 1 && ctx.measureText(`${keep.join(' ')}…`).width > maxW) keep.pop();
    let out = `${keep.join(' ')}…`;
    if (ctx.measureText(out).width > maxW) {
        let one = keep[0] || text;
        while (one.length > 1 && ctx.measureText(`${one}…`).width > maxW) one = one.slice(0, -1);
        out = `${one}…`;
    }
    return out;
};
// ألوان أقسام المشروع في العمود الجانبي
const SEC_COLORS = ['#4a90d9', '#9b7ede', '#f2a93b', '#3faf7a', '#e0709a', '#38b6c9', '#8d6e63', '#7c9a3f', '#d96459', '#5c6bc0'];

/** ألوان الفيلم من ثيم التطبيق نفسه (نفس متغيرات CSS) — الكانفس بيتقلب غامق/فاتح مع التطبيق */
export interface Palette { bg: string; card: string; ink: string; muted: string; line: string; bar: string; accent: string; danger: string; dark: boolean }
const lum = (hex: string) => {
    const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
    if (!m) return 1;
    const n = parseInt(m[1], 16);
    return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};
export function readPalette(): Palette {
    if (typeof window === 'undefined' || typeof getComputedStyle !== 'function') {
        return { bg: '#e9f4ee', card: '#ffffff', ink: '#1c232d', muted: '#485668', line: '#dfe9e2', bar: '#10437A', accent: '#F48E34', danger: '#B42318', dark: false };
    }
    const cs = getComputedStyle(document.documentElement);
    const v = (name: string, fallback: string) => (cs.getPropertyValue(name) || '').trim() || fallback;
    const bg = v('--ds-page', '#f7f4ec');
    const dark = lum(bg) < 0.45;
    return {
        bg,
        card: v('--ds-bg1', dark ? '#062B58' : '#ffffff'),
        ink: v('--ds-ink', dark ? '#F2F6FB' : '#1c232d'),
        muted: v('--ds-ink-3', dark ? '#8EA5BF' : '#485668'),
        line: v('--ds-hairline', dark ? '#10437A' : '#dfe9e2'),
        bar: v('--ds-blue', dark ? '#A8BCD4' : '#10437A'),
        // برتقالي التطبيق: ٥٠٠ في الفاتح، وبرتقالي الوضع الغامق في الغامق (نفس تدرّج زر CTA)
        accent: dark ? v('--gdw-orange-dark-500', '#FFA53C') : v('--gdw-orange-500', '#F48E34'),
        danger: v('--ds-red', dark ? '#FF9D94' : '#B42318'),
        dark,
    };
}

export function Film({ project, schedule, name, onStart, stamp }: { project: Project; schedule: Schedule; name: string; onStart?: () => void; stamp?: string }) {
    const plan = useMemo(() => filmPlan(schedule, project), [schedule, project]);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [day, setDay] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [recording, setRecording] = useState(false);
    const [note, setNote] = useState('');
    const [themeTag, setThemeTag] = useState('');
    const rafRef = useRef(0);
    const startedRef = useRef(false);
    const recRef = useRef<MediaRecorder | null>(null);
    const holdRef = useRef<{ key: number; until: number } | null>(null);
    const canRecord = typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
    const palette = useMemo(() => readPalette(), [themeTag]);
    // خطّاف تشخيص: لحظات الخطر بأيامها (بيستخدمه فحص الإثبات)
    useEffect(() => { (window as any).__filmMoments = plan.moments; }, [plan]);
    const C = palette;

    // الفيلم بيتبع ثيم التطبيق لحظة بلحظة (غامق/فاتح) — نفس اللي المستخدم شايفه حواليه
    useEffect(() => {
        const read = () => setThemeTag(document.documentElement.getAttribute('data-boq-theme') || '');
        read();
        if (typeof MutationObserver === 'undefined') return;
        const mo = new MutationObserver(read);
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-boq-theme'] });
        return () => mo.disconnect();
    }, []);

    const draw = (d: number) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const scene = filmScene(schedule, project);
        const total = Math.max(1, scene.total);
        const padX = 56;
        const secW = 22;
        const secX = W - padX - secW;
        const codeRight = secX - 8;
        const codeW = 54;
        const nameRight = codeRight - codeW;
        const nameW = 250;
        const tlLeft = padX;
        const tlRight = nameRight - nameW;
        const tlW = Math.max(200, tlRight - tlLeft);
        const xOf = (day: number) => tlLeft + (Math.min(total, Math.max(0, day)) / total) * tlW;
        const rowsTop = 176;
        const rowsBottom = 556;
        // عدد مجموعات الأقسام: لكل مجموعة سطر عنوان بعرض كامل فوقها
        // عنوان القسم بيتكتب بس لما القسم يكون مجموعة (صفين أو أكتر) — صف لوحده مش محتاج عنوان بعرض الشاشة
        const groupSizes = new Map<string, number>();
        scene.rows.forEach((r) => { if (r.sec) groupSizes.set(r.sec, (groupSizes.get(r.sec) || 0) + 1); });
        const groupCount = Array.from(groupSizes.values()).filter((n) => n >= 2).length;
        const headH = 17;
        const rowH = Math.min(28, Math.max(12, (rowsBottom - rowsTop - groupCount * headH) / Math.max(1, scene.rows.length)));

        ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);

        ctx.textAlign = 'right';
        ctx.fillStyle = C.ink; ctx.font = `700 32px ${FONT}`;
        ctx.fillText(name || 'المشروع', W - padX, 54);
        ctx.fillStyle = C.muted; ctx.font = `500 18px ${FONT}`;
        ctx.fillText(`${itemsAr(plan.bars.length)} · ${F(total)} يوم عمل · بينتهي ${scene.finishLabel}`, W - padX, 86);

        // شرائط رأسية خفيفة جدًا للشهور + خطوط المحور (مش مساحة ممتلئة)
        const colW = tlW / Math.max(1, scene.months.length);
        scene.months.forEach((m, i) => {
            const x = xOf(m.startDay);
            if (i % 2 === 0) {
                ctx.save(); ctx.globalAlpha = 0.05; ctx.fillStyle = C.bar;
                ctx.fillRect(x, rowsTop - 6, Math.max(1, xOf(m.endDay + 1) - x), rowsBottom - rowsTop + 6);
                ctx.restore();
            }
            ctx.strokeStyle = C.line; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(x + 0.5, 148); ctx.lineTo(x + 0.5, rowsBottom + 6); ctx.stroke();
        });

        ctx.textAlign = 'center'; ctx.fillStyle = C.muted;
        let lastYear = '';
        scene.months.forEach((m, i) => {
            const cx = xOf(m.startDay) + colW / 2;
            if (!(colW >= 56 || i % 2 === 0)) return;
            ctx.font = `600 13px ${FONT}`;
            ctx.fillText(m.label, cx, 158);
            if (m.year !== lastYear) { ctx.font = `500 11px ${FONT}`; ctx.fillText(m.year, cx, 172); lastYear = m.year; }
        });

        // ألوان الأقسام (عمود لوحده على اليمين، شريط لونه زي الموك أب)
        const secColors = new Map<string, string>();
        scene.rows.forEach((r) => { if (r.sec && !secColors.has(r.sec)) secColors.set(r.sec, SEC_COLORS[secColors.size % SEC_COLORS.length]); });

        let prevSec = '';
        let cursor = rowsTop;
        scene.rows.forEach((row) => {
            if (row.sec && row.sec !== prevSec && (groupSizes.get(row.sec) || 0) >= 2) {
                // عنوان القسم: مرة واحدة، بعرض كامل، بلون القسم — والشريط اللوني مجرد علامة على اليمين
                const col = secColors.get(row.sec) || C.muted;
                // الشريط على مساحة الجانت بس (شمال عمود الأسماء) — عشان ميجيش فوق اسم أي بند
                ctx.save(); ctx.globalAlpha = 0.92; ctx.fillStyle = col;
                ctx.fillRect(tlLeft, cursor + 2, tlRight - tlLeft, headH - 4);
                ctx.restore();
                ctx.textAlign = 'right'; ctx.fillStyle = C.bg; ctx.font = `700 12px ${FONT}`;
                ctx.fillText(row.sec, tlRight - 10, cursor + headH - 5);
                prevSec = row.sec;
                cursor += headH;
            }
            const y = cursor;
            cursor += rowH;
            const barH = Math.max(4, rowH - 9);
            const by = y + 4;
            const bx1 = xOf(row.es);
            const bx2 = Math.max(bx1 + 3, xOf(row.ef));
            // علامة القسم: شريط لوني رفيع على اليمين
            if (row.sec) {
                ctx.fillStyle = secColors.get(row.sec) || C.muted;
                ctx.fillRect(secX + secW - 6, y + 1, 6, rowH - 2);
            }
            // الكود في عمود لوحده
            if (row.code) {
                ctx.textAlign = 'right'; ctx.fillStyle = C.muted; ctx.font = `600 11px ${FONT}`;
                ctx.fillText(`\u2066${row.code.slice(0, 10)}\u2069`, codeRight, y + rowH / 2 + 4);
            }
            // الاسم
            ctx.textAlign = 'right'; ctx.fillStyle = C.ink; ctx.font = `600 ${rowH >= 26 ? 14 : 12}px ${FONT}`;
            ctx.fillText(fitText(ctx, row.name, nameW - 10), nameRight, y + rowH / 2 + 5);
            // الشريط
            ctx.save(); ctx.globalAlpha = row.critical ? 0.55 : 0.72;
            ctx.fillStyle = row.critical ? C.danger : C.bar;
            ctx.fillRect(bx1, by, bx2 - bx1, barH);
            ctx.restore();
            const filledTo = Math.min(bx2, Math.max(bx1, xOf(d)));
            if (filledTo > bx1) {
                ctx.fillStyle = row.critical ? C.danger : C.bar;
                ctx.fillRect(bx1, by, filledTo - bx1, barH);
            }
            if (row.delay !== null && rowH >= 18) {
                ctx.textAlign = 'left'; ctx.fillStyle = C.danger; ctx.font = `700 12px ${FONT}`;
                ctx.fillText(`اتأخر ${F(row.delay)} يوم`, bx2 + 8, by + barH - 2);
            }
        });

        const px = xOf(d);
        ctx.strokeStyle = C.accent; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, 148); ctx.lineTo(px, rowsBottom + 6); ctx.stroke();
        ctx.fillStyle = C.accent;
        ctx.beginPath(); ctx.moveTo(px - 6, 140); ctx.lineTo(px + 6, 140); ctx.lineTo(px, 150); ctx.closePath(); ctx.fill();

        const active = plan.bars.filter((r) => r.es <= d && r.ef >= d).length;
        const moment = momentAt(plan.moments, d, Math.max(2, Math.round(total / 40)));
        const monthNow = scene.months.find((m) => d >= m.startDay && d <= m.endDay) || scene.months.slice().sort((a, b) => Math.abs(a.startDay - d) - Math.abs(b.startDay - d))[0];
        const boxY = 576;
        ctx.fillStyle = C.card; ctx.strokeStyle = C.line; ctx.lineWidth = 1;
        const rr = 18;
        ctx.beginPath(); ctx.moveTo(padX + rr, boxY); ctx.arcTo(W - padX, boxY, W - padX, boxY + 100, rr); ctx.arcTo(W - padX, boxY + 100, padX, boxY + 100, rr); ctx.arcTo(padX, boxY + 100, padX, boxY, rr); ctx.arcTo(padX, boxY, W - padX, boxY, rr); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.textAlign = 'right';
        if (moment) {
            ctx.fillStyle = moment.tone === 'warn' ? C.accent : C.bar; ctx.font = `700 22px ${FONT}`;
            ctx.fillText(moment.title, W - padX - 22, boxY + 40);
            ctx.fillStyle = C.ink; ctx.font = `500 18px ${FONT}`;
            ctx.fillText(moment.line, W - padX - 22, boxY + 74);
        } else {
            ctx.fillStyle = C.muted; ctx.font = `600 20px ${FONT}`;
            ctx.fillText(monthNow ? `بنبني: ${monthNow.label} ${monthNow.year}` : 'بنبني المشروع', W - padX - 22, boxY + 40);
            ctx.fillStyle = C.ink; ctx.font = `500 18px ${FONT}`;
            const running = active > 0 ? `${activeAr(active)} في نفس الوقت` : 'مفيش بند شغال الشهر ده';
            ctx.fillText(`${running} · ${remainingAr(Math.max(0, total - d))}`, W - padX - 22, boxY + 74);
        }
        // مفيش خط أساس: بنقولها في الكابشن بدل ما نسيب تاج التأخير فاضي
        if (!scene.hasBaseline) {
            ctx.textAlign = 'left'; ctx.fillStyle = C.muted; ctx.font = `600 12px ${FONT}`;
            ctx.fillText('مالوش أساس للمقارنة — مفيش خط أساس محفوظ للمشروع', padX + 22, boxY + 78);
        }
        // علامة الإصدار: بتتطبع جوه الفريم نفسه عشان الصورة تثبت أي بيلد اترسم
        if (stamp) {
            ctx.textAlign = 'left'; ctx.fillStyle = C.muted; ctx.font = `600 11px ${FONT}`;
            ctx.fillText(`build ${stamp}`, padX, H - 30);
        }
        ctx.fillStyle = C.line; ctx.fillRect(padX, H - 22, W - padX * 2, 6);
        ctx.fillStyle = C.bar; ctx.fillRect(padX, H - 22, ((W - padX * 2) * d) / total, 6);
    };

    useEffect(() => { draw(day); }, [day, plan, palette, schedule, project]);

    useEffect(() => {
        if (!playing) return;
        let last = performance.now();
        const step = (now: number) => {
            const dt = now - last; last = now;
            setDay((prev) => {
                // كل لحظة خطر بتقف على الشاشة ٢٫٦ ثانية — مش بتعدّي في لمحة
                const hold = momentAt(plan.moments, prev, Math.max(2, Math.round(plan.total / 40)));
                if (hold) {
                    if (!holdRef.current || holdRef.current.key !== hold.day) { holdRef.current = { key: hold.day, until: now + 2600 }; return prev; }
                    if (now < holdRef.current.until) return prev;
                }
                const next = prev + (dt * plan.total) / 12000;
                if (next >= plan.total - 1) { setPlaying(false); return plan.total - 1; }
                return next;
            });
            rafRef.current = requestAnimationFrame(step);
        };
        rafRef.current = requestAnimationFrame(step);
        return () => cancelAnimationFrame(rafRef.current);
    }, [playing, plan.total]);

    // أول استخدام = المحاولة الوحيدة المجانية للحساب (البوابة في صفحة «سلاحك السري»)
    const firstUse = () => {
        if (startedRef.current) return;
        startedRef.current = true;
        if (onStart) onStart();
    };
    const play = () => { firstUse(); if (day >= plan.total - 1) setDay(0); setPlaying(true); };
    const stop = () => setPlaying(false);

    const send = async () => {
        const canvas = canvasRef.current;
        if (!canvas || !canRecord) return;
        firstUse();
        setNote('');
        setRecording(true); setDay(0); setPlaying(true);
        const stream = canvas.captureStream(30);
        const mime = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
        const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
        recRef.current = rec;
        const chunks: BlobPart[] = [];
        rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
        rec.onstop = () => {
            const blob = new Blob(chunks, { type: mime || 'video/webm' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const ext = (mime || '').includes('mp4') ? 'mp4' : 'webm';
            a.href = url; a.download = `film-${(name || 'project').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 40) || 'project'}.${ext}`;
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 4000);
            setRecording(false);
            setNote(`اتنزّل الفيديو (${Math.round(blob.size / 1024)} كيلوبايت) — جاهز يتبعت للعميل على واتساب.`);
        };
        rec.start();
        window.setTimeout(() => { try { rec.stop(); } catch (e) { void e; setRecording(false); } }, 26000);
    };

    return <div className="boq-film">
        <div className="boq-tools">
            <button type="button" className="boq-btn is-primary" onClick={() => (playing ? stop() : play())} disabled={recording}>{playing ? 'وقف' : 'شغّل الفيلم'}</button>
            <button type="button" className="boq-btn" onClick={() => void send()} disabled={!canRecord || recording}>{recording ? 'بيسجّل…' : 'ابعته للعميل'}</button>
            <input type="range" min={0} max={Math.max(0, plan.total - 1)} step={1} value={Math.round(day)} aria-label="اليوم" onChange={(e) => { firstUse(); setPlaying(false); setDay(Number(e.target.value)); }} className="boq-film-range" />
        </div>
        <canvas ref={canvasRef} width={W} height={H} className="boq-film-canvas" />
        <p className="boq-muted">بيترسم من بيانات جدولك نفسه: {itemsAr(plan.bars.length)}، {F(plan.criticalCount)} على المسار الحرج، وأزحم شهر فيه {itemsAr(plan.maxConcurrent)}. فيه {itemsAr(plan.moments.length)} لحظة خطر بتظهر في التعليق. الفيديو بيترسم على جهازك — مفيش أي بيانات بتطلع بره المتصفح.</p>
        {!canRecord ? <p className="boq-note is-warn">متصفحك مش بيدعم التسجيل — تقدر تشغّل الفيلم وتصوّر الشاشة.</p> : null}
        {note ? <p className="boq-note is-ok" role="status">{note}</p> : null}
    </div>;
}
