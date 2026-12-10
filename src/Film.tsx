import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Project, Schedule } from './boq';
import { filmPlan, momentAt } from './filmdata';

// ألوان من لغة التطبيق نفسها (كروت فاتحة، تركواز، برتقالي للتنبيه)
const C = {
    bg: '#f7f4ec', card: '#ffffff', ink: '#1f2a2e', muted: '#6b7c7a', line: '#e6e0d3',
    teal: '#175e57', tealSoft: '#8fc0b6', accent: '#e8873a', danger: '#c0392b', ok: '#2f8f7b',
};
const W = 1280;
const H = 720;

const arNum = (n: number) => n.toLocaleString('ar-EG');

export function Film({ project, schedule, name }: { project: Project; schedule: Schedule; name: string }) {
    const plan = useMemo(() => filmPlan(schedule, project), [schedule, project]);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [day, setDay] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [recording, setRecording] = useState(false);
    const [note, setNote] = useState('');
    const rafRef = useRef(0);
    const recRef = useRef<MediaRecorder | null>(null);
    const canRecord = typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;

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
        ctx.fillStyle = C.ink; ctx.font = '700 34px system-ui, "Segoe UI", sans-serif'; ctx.textAlign = 'right';
        ctx.fillText(name || 'المشروع', W - padX, 62);
        ctx.fillStyle = C.muted; ctx.font = '500 20px system-ui, "Segoe UI", sans-serif';
        ctx.fillText(`${arNum(plan.bars.length)} بند · ${arNum(total)} يوم عمل · بينتهي ${plan.finishLabel}`, W - padX, 94);

        // أعمدة الشهور: المشروع بيتبني شهر ورا شهر — الطول بعدد البنود الشغالة في الشهر
        const colW = (W - padX * 2) / Math.max(1, plan.months.length);
        const baseY = rowsTop + rowsH;
        const maxActive = Math.max(1, ...plan.months.map((m) => m.active));
        const riskDays = plan.moments.map((m) => m.day);
        plan.months.forEach((m, i) => {
            const x = padX + i * colW;
            const fullH = (m.active / maxActive) * rowsH;
            const monthMid = (m.startDay + m.endDay) / 2;
            // الهيكل الكامل باهت، والجزء اللي اتبني لحد اليوم الحالي بلونه
            ctx.fillStyle = '#eee7d8';
            ctx.fillRect(x + colW * 0.12, baseY - fullH, colW * 0.76, fullH);
            if (monthMid > d) return;
            const isRisk = riskDays.some((rd) => rd >= m.startDay && rd <= m.endDay);
            ctx.fillStyle = isRisk ? C.accent : C.teal;
            ctx.fillRect(x + colW * 0.12, baseY - fullH, colW * 0.76, fullH);
            if (colW > 40) { ctx.fillStyle = C.muted; ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(m.active), x + colW / 2, baseY - fullH - 8); }
        });
        // خط الأساس + أسماء الشهور
        ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(padX, baseY + 0.5); ctx.lineTo(W - padX, baseY + 0.5); ctx.stroke();
        ctx.fillStyle = C.muted; ctx.font = '600 14px system-ui, sans-serif'; ctx.textAlign = 'center';
        plan.months.forEach((m, i) => { if (colW > 54 || i % 2 === 0) ctx.fillText(m.label, padX + i * colW + colW / 2, baseY + 24); });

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
            ctx.fillStyle = moment.tone === 'warn' ? C.accent : C.teal; ctx.font = '700 24px system-ui, sans-serif';
            ctx.fillText(moment.title, W - padX - 24, boxY + 42);
            ctx.fillStyle = C.ink; ctx.font = '500 20px system-ui, sans-serif';
            ctx.fillText(moment.line, W - padX - 24, boxY + 78);
        } else {
            ctx.fillStyle = C.muted; ctx.font = '600 22px system-ui, sans-serif';
            ctx.fillText(monthNow ? `بنبني: ${monthNow.label}` : 'بنبني المشروع', W - padX - 24, boxY + 44);
            ctx.fillStyle = C.ink; ctx.font = '500 20px system-ui, sans-serif';
            ctx.fillText(`${arNum(active)} بند شغالين في نفس الوقت · فاضل ${arNum(Math.round(Math.max(0, total - d)))} يوم عمل`, W - padX - 24, boxY + 80);
        }
        // شريط التقدم
        ctx.fillStyle = C.line; ctx.fillRect(padX, H - 44, W - padX * 2, 6);
        ctx.fillStyle = C.teal; ctx.fillRect(padX, H - 44, ((W - padX * 2) * d) / total, 6);
    };

    useEffect(() => { draw(day); }, [day, plan]);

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

    const play = () => { if (day >= plan.total - 1) setDay(0); setPlaying(true); };
    const stop = () => setPlaying(false);

    const send = async () => {
        const canvas = canvasRef.current;
        if (!canvas || !canRecord) return;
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

    const active = plan.bars.filter((b) => b.es <= day && b.ef >= day).length;
    return <div className="boq-film">
        <div className="boq-tools">
            <button type="button" className="boq-btn is-primary" onClick={() => (playing ? stop() : play())} disabled={recording}>{playing ? 'وقف' : 'شغّل الفيلم'}</button>
            <button type="button" className="boq-btn" onClick={() => void send()} disabled={!canRecord || recording}>{recording ? 'بيسجّل…' : 'ابعته للعميل'}</button>
            <input type="range" min={0} max={Math.max(0, plan.total - 1)} step={1} value={Math.round(day)} aria-label="اليوم" onChange={(e) => { setPlaying(false); setDay(Number(e.target.value)); }} className="boq-film-range" />
        </div>
        <canvas ref={canvasRef} width={W} height={H} className="boq-film-canvas" />
        <p className="boq-muted">بيترسم من بيانات جدولك نفسه: {arNum(plan.bars.length)} بند، {arNum(plan.criticalCount)} على المسار الحرج، وأزحم شهر فيه {arNum(plan.maxConcurrent)} بند. فيه {arNum(plan.moments.length)} لحظة خطر بتظهر في التعليق. الفيديو بيترسم على جهازك — مفيش أي بيانات بتطلع بره المتصفح.</p>
        {!canRecord ? <p className="boq-note is-warn">متصفحك مش بيدعم التسجيل — تقدر تشغّل الفيلم وتصوّر الشاشة.</p> : null}
        {note ? <p className="boq-note is-ok" role="status">{note}</p> : null}
    </div>;
}
