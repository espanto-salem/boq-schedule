import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Project, Schedule } from './boq';
import { activeAr, filmPlan, itemsAr, momentAt, remainingAr } from './filmdata';

const W = 1280;
const H = 720;
const FONT = '"IBM Plex Sans Arabic", system-ui, "Segoe UI", sans-serif';
// نمط أرقام واحد للفيلم كله: عربي-هندي من غير فواصل آلاف (بند، أيام، تواريخ، سنوات)
const F = (n: number) => Math.round(n).toLocaleString('ar-EG', { useGrouping: false });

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

export function Film({ project, schedule, name, onStart }: { project: Project; schedule: Schedule; name: string; onStart?: () => void }) {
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
    const canRecord = typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
    const palette = useMemo(() => readPalette(), [themeTag]);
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
        const total = plan.total;
        const padX = 64;
        const top = 132;
        const rowsTop = top + 54;
        const rowsH = 330;
        const xOf = (dayIdx: number) => padX + (Math.min(total, Math.max(0, dayIdx)) / total) * (W - padX * 2);

        ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
        // رأس
        ctx.fillStyle = C.ink; ctx.font = `700 34px ${FONT}`; ctx.textAlign = 'right';
        ctx.fillText(name || 'المشروع', W - padX, 62);
        ctx.fillStyle = C.muted; ctx.font = `500 20px ${FONT}`;
        ctx.fillText(`${itemsAr(plan.bars.length)} · ${F(total)} يوم عمل · بينتهي ${plan.finishLabel}`, W - padX, 94);

        // أعمدة الشهور: المشروع بيتبني شهر ورا شهر — الطول بعدد البنود الشغالة في الشهر
        const colW = (W - padX * 2) / Math.max(1, plan.months.length);
        const baseY = rowsTop + rowsH;
        const maxActive = Math.max(1, ...plan.months.map((m) => m.active));
        const riskDays = plan.moments.map((m) => m.day);
        plan.months.forEach((m, i) => {
            const x = padX + i * colW;
            const fullH = (m.active / maxActive) * rowsH;
            const monthMid = (m.startDay + m.endDay) / 2;
            // الهيكل الكامل باهت (نفس لون العمود بشفافية)، والجزء اللي اتبني لحد اليوم الحالي بلونه
            ctx.save();
            ctx.globalAlpha = 0.22;
            ctx.fillStyle = C.bar;
            ctx.fillRect(x + colW * 0.12, baseY - fullH, colW * 0.76, fullH);
            ctx.restore();
            if (monthMid > d) return;
            const isRisk = riskDays.some((rd) => rd >= m.startDay && rd <= m.endDay);
            ctx.fillStyle = isRisk ? C.accent : C.bar;
            ctx.fillRect(x + colW * 0.12, baseY - fullH, colW * 0.76, fullH);
            if (colW > 40) { ctx.fillStyle = C.muted; ctx.font = `600 13px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(F(m.active), x + colW / 2, baseY - fullH - 8); }
        });
        // خط الأساس + أسماء الشهور: «ديسمبر 2026» لو المسافة تسمح، واسم الشهر لوحده لو ضيقة (والسنة تحت أول شهر في كل سنة)
        ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(padX, baseY + 0.5); ctx.lineTo(W - padX, baseY + 0.5); ctx.stroke();
        ctx.textAlign = 'center';
        let lastShownYear = '';
        plan.months.forEach((m, i) => {
            const cx = padX + i * colW + colW / 2;
            // مسافة واسعة: «ديسمبر 2026» كاملة. مسافة ضيقة: اسم الشهر لوحده بالتناوب، والسنة مرة واحدة تحت أول شهر في كل سنة
            if (colW >= 104) {
                ctx.fillStyle = C.muted; ctx.font = `600 14px ${FONT}`;
                ctx.fillText(`${m.label} ${m.year}`, cx, baseY + 24);
                lastShownYear = m.year;
                return;
            }
            if (colW >= 56 || i % 2 === 0) {
                ctx.fillStyle = C.muted; ctx.font = `600 13px ${FONT}`;
                ctx.fillText(m.label, cx, baseY + 22);
                if (m.year !== lastShownYear) { ctx.font = `500 11px ${FONT}`; ctx.fillText(m.year, cx, baseY + 38); lastShownYear = m.year; }
            }
        });

        // خط اليوم الحالي
        const px = xOf(d);
        ctx.strokeStyle = C.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, top - 8); ctx.lineTo(px, baseY + 8); ctx.stroke();
        ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(px, top - 8, 5, 0, Math.PI * 2); ctx.fill();

        // التعليق
        const active = plan.bars.filter((b) => b.es <= d && b.ef >= d).length;
        const moment = momentAt(plan.moments, d, Math.max(2, Math.round(total / 40)));
        const monthNow = plan.months.find((m) => d >= m.startDay && d <= m.endDay);
        const boxY = 566;
        ctx.fillStyle = C.card; ctx.strokeStyle = C.line; ctx.lineWidth = 1;
        const rr = 18;
        ctx.beginPath(); ctx.moveTo(padX + rr, boxY); ctx.arcTo(W - padX, boxY, W - padX, boxY + 104, rr); ctx.arcTo(W - padX, boxY + 104, padX, boxY + 104, rr); ctx.arcTo(padX, boxY + 104, padX, boxY, rr); ctx.arcTo(padX, boxY, W - padX, boxY, rr); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.textAlign = 'right';
        if (moment) {
            ctx.fillStyle = moment.tone === 'warn' ? C.accent : C.bar; ctx.font = `700 24px ${FONT}`;
            ctx.fillText(moment.title, W - padX - 24, boxY + 42);
            ctx.fillStyle = C.ink; ctx.font = `500 20px ${FONT}`;
            ctx.fillText(moment.line, W - padX - 24, boxY + 78);
        } else {
            ctx.fillStyle = C.muted; ctx.font = `600 22px ${FONT}`;
            ctx.fillText(monthNow ? `بنبني: ${monthNow.label} ${monthNow.year}` : 'بنبني المشروع', W - padX - 24, boxY + 44);
            ctx.fillStyle = C.ink; ctx.font = `500 20px ${FONT}`;
            ctx.fillText(`${activeAr(active)} في نفس الوقت · ${remainingAr(Math.max(0, total - d))}`, W - padX - 24, boxY + 80);
        }
        // شريط التقدم
        ctx.fillStyle = C.line; ctx.fillRect(padX, H - 44, W - padX * 2, 6);
        ctx.fillStyle = C.bar; ctx.fillRect(padX, H - 44, ((W - padX * 2) * d) / total, 6);
    };

    useEffect(() => { draw(day); }, [day, plan, palette]);

    useEffect(() => {
        if (!playing) return;
        let last = performance.now();
        const step = (now: number) => {
            const dt = now - last; last = now;
            setDay((prev) => {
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
        window.setTimeout(() => { try { rec.stop(); } catch (e) { void e; setRecording(false); } }, 12500);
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
