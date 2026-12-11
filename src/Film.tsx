import React, { useEffect, useMemo, useRef, useState } from 'react';
import { dateFor } from './boq';
import type { Project, Schedule } from './boq';
import { activeAr, daysAr, filmPlan, filmScene, itemsAr, momentAt, remainingAr } from './filmdata';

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
    // اختيار البنود: فاضي = كل البنود. الاختيار بيغيّر الأرقام كمان، مش الصورة بس.
    // الاختيار بيفضل محفوظ على الجهاز: تحديث الصفحة ما يرجّعوش لكل البنود
    const pickKey = `gadwal.film.pick:${(project.name || '').slice(0, 80)}:${project.start || ''}`;
    const [picked, setPicked] = useState<string[]>(() => {
        try {
            const raw = localStorage.getItem(pickKey);
            const a = raw ? JSON.parse(raw) : [];
            return Array.isArray(a) ? a.filter((x) => typeof x === 'string') : [];
        } catch {
            return [];
        }
    });
    // لو المشروع اتغير أو بنود اتشالت، الاختيار القديم ما يفضلش عالق
    useEffect(() => {
        const live = new Set((schedule.items || []).map((i) => i.id));
        setPicked((prev) => {
            const next = prev.filter((x) => live.has(x));
            return next.length === prev.length ? prev : next;
        });
    }, [schedule]);
    useEffect(() => {
        try {
            if (picked.length) localStorage.setItem(pickKey, JSON.stringify(picked));
            else localStorage.removeItem(pickKey);
        } catch { /* متصفح مقفول التخزين: الاختيار يشتغل للجلسة بس */ }
    }, [picked, pickKey]);
    const [q, setQ] = useState('');
    const ids = picked.length ? picked : undefined;
    const pickList = useMemo(() => (schedule.items || []).slice().sort((a, b) => (a.es || 0) - (b.es || 0)), [schedule]);
    const pickShown = useMemo(() => {
        const t = q.trim();
        if (!t) return pickList;
        return pickList.filter((i) => `${i.code || ''} ${i.name || ''}`.includes(t));
    }, [pickList, q]);
    const totalItems = (schedule.items || []).length;
    const plan = useMemo(() => filmPlan(schedule, project, ids), [schedule, project, picked]);
    const sceneRows = useMemo(() => filmScene(schedule, project, ids).rows.length, [schedule, project, picked]);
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

    // الفيلم بيتحرك بعدد فريمات ثابت، مش بساعة الحائط: نفس الخطة = نفس الفيلم بالظبط، كل مرة
    const frameRef = useRef(0);
    const timerRef = useRef<number>(0);
    const recTrackRef = useRef<CanvasCaptureMediaStreamTrack | null>(null);
    const FPS = 30;
    const INTRO_FRAMES = Math.round(2.4 * FPS);
    const HOLD_FRAMES = Math.round(2.6 * FPS);

    const frames = useMemo(() => {
        const body = FPS * 12;
        const out: number[] = [];
        for (let i = 0; i < INTRO_FRAMES; i += 1) out.push(0);
        const step = Math.max(0.0001, (plan.total - 1) / body);
        const targets = plan.moments.map((m) => m.day).sort((a, b) => a - b);
        let day = 0;
        let mi = 0;
        for (let i = 0; i < body; i += 1) {
            out.push(Math.min(plan.total - 1, day));
            const at = targets[mi];
            if (at !== undefined && day >= at - step / 2) {
                for (let k = 0; k < HOLD_FRAMES; k += 1) out.push(Math.min(plan.total - 1, at));
                mi += 1;
                if (at > day) day = at;
            }
            day += step;
        }
        for (let k = 0; k < FPS; k += 1) out.push(plan.total - 1);
        return out;
    }, [plan.total, plan.moments, FPS, INTRO_FRAMES, HOLD_FRAMES]);

    const draw = (d: number, f: number) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const scene = filmScene(schedule, project, ids);
        const total = Math.max(1, scene.total);
        // اختيار بند واحد: الكاميرا تقرب على باره هو — مش المشروع كله في فريم فاضي
        const single = scene.rows.length === 1 ? scene.rows[0] : null;
        const padD = single ? Math.max(0.5, (single.ef - single.es) * 0.12) : 0;
        // مونتاج: كارت بداية، انتقال، وجولة الكاميرا على البند اللي الكلام عنه، وكارت نهاية
        const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
        const outroDays = Math.max(6, total * 0.13);
        const fadeDays = Math.max(2, total * 0.045);
        // كارت البداية بيقف زمن حقيقي (مش أيام) عشان يتقرأ، وبعدين يطلع بسرعة
        const introA = f < INTRO_FRAMES - 15 ? 1 : f < INTRO_FRAMES ? clamp01((INTRO_FRAMES - f) / 15) : 0;
        const outroA = clamp01((d - (total - outroDays)) / fadeDays);
        const mWin = Math.max(2, Math.round(total / 40));
        const camMoment = momentAt(plan.moments, d, mWin);
        // البند اللي اللحظة بتتكلم عنه: بالمعرّف نفسه (مش بالاسم) — الكاميرا والتعليق لازم يقفوا على نفس الصف
        const camRow = camMoment
            ? (camMoment.id ? scene.rows.find((r) => r.id === camMoment.id) || null : null) ||
              scene.rows.filter((r) => r.es <= camMoment.day && r.ef >= camMoment.day).sort((a, b) => b.dur - a.dur)[0]
            : null;
        const camT = camRow && camMoment ? clamp01(1 - Math.abs(d - camMoment.day) / (mWin * 2.2)) : 0;
        const ease = camT * camT * (3 - 2 * camT);
        const camPad = camRow ? Math.max(1, (camRow.ef - camRow.es) * 0.45) : 0;
        const fullStart = 0;
        const fullEnd = total;
        const zoomStart = camRow ? Math.max(0, camRow.es - camPad) : fullStart;
        const zoomEnd = camRow ? Math.min(total, camRow.ef + camPad) : fullEnd;
        const domStart = single ? Math.max(0, single.es - padD) : fullStart + (zoomStart - fullStart) * ease;
        const domEnd = single ? Math.max(domStart + 1, single.ef + padD) : Math.max(domStart + 1, fullEnd + (zoomEnd - fullEnd) * ease);
        // الشهور المعروضة = اللي بتتقاطع مع المدى الظاهر (كاميرا أو اختيار)، عشان مفيش لافتتين فوق بعض
        const monthsShown = scene.months.filter((m) => m.endDay >= domStart && m.startDay <= domEnd);
        const fmtD = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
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
        const xOf = (day: number) => tlLeft + ((Math.min(domEnd, Math.max(domStart, day)) - domStart) / (domEnd - domStart)) * tlW;
        const rowsTop = 176;
        const rowsBottom = 556;
        // عدد مجموعات الأقسام: لكل مجموعة سطر عنوان بعرض كامل فوقها
        // عنوان القسم بيتكتب بس لما القسم يكون مجموعة (صفين أو أكتر) — صف لوحده مش محتاج عنوان بعرض الشاشة
        const groupSizes = new Map<string, number>();
        scene.rows.forEach((r) => { if (r.sec) groupSizes.set(r.sec, (groupSizes.get(r.sec) || 0) + 1); });
        const groupCount = Array.from(groupSizes.values()).filter((n) => n >= 2).length;
        const headH = 17;
        // صفوف قليلة = صفوف أتخن، عشان اختيار بند واحد أو عشرة يبقى مقروء مش شريط رفيع في فراغ
        const rowCap = scene.rows.length <= 4 ? 64 : scene.rows.length <= 8 ? 44 : 28;
        const rowH = Math.min(rowCap, Math.max(12, (rowsBottom - rowsTop - groupCount * headH) / Math.max(1, scene.rows.length)));

        ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);

        ctx.textAlign = 'right';
        ctx.fillStyle = C.ink; ctx.font = `700 32px ${FONT}`;
        ctx.fillText(name || 'المشروع', W - padX, 54);
        ctx.fillStyle = C.muted; ctx.font = `500 18px ${FONT}`;
        ctx.fillText(`${itemsAr(plan.bars.length)} · ${F(total)} يوم عمل · بينتهي ${scene.finishLabel}`, W - padX, 86);

        // شرائط رأسية خفيفة جدًا للشهور + خطوط المحور (مش مساحة ممتلئة)
        const colW = tlW / Math.max(1, monthsShown.length);
        monthsShown.forEach((m, i) => {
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
        monthsShown.forEach((m, i) => {
            const cx = xOf(m.startDay) + colW / 2;
            if (!(colW >= 56 || i % 2 === 0)) return;
            if (cx < tlLeft + 24 || cx > tlRight - 24) return;
            ctx.font = `600 13px ${FONT}`;
            ctx.fillText(m.label, cx, 158);
            if (m.year !== lastYear) { ctx.font = `500 11px ${FONT}`; ctx.fillText(m.year, cx, 172); lastYear = m.year; }
        });

        // ألوان الأقسام (عمود لوحده على اليمين، شريط لونه زي الموك أب)
        const secColors = new Map<string, string>();
        scene.rows.forEach((r) => { if (r.sec && !secColors.has(r.sec)) secColors.set(r.sec, SEC_COLORS[secColors.size % SEC_COLORS.length]); });

        let prevSec = '';
        // بند واحد: الصف في نص المساحة بدل ما يلزق فوق
        let cursor = single ? rowsTop + Math.max(0, (rowsBottom - rowsTop - rowH) / 2) : rowsTop;
        // مفيش بند شغال دلوقتي؟ نضيء أقرب بند جاي عشان الفريم يبقى ليه نقطة تركيز
        const activeNow = plan.bars.filter((r) => r.es <= d && r.ef >= d).length;
        // مفيش بند شغال؟ نضيء البند اللي الكارت بيتكلم عنه، وإلا اللي جاي بعده
        const distTo = (r: { es: number; ef: number }) => (r.es > d ? r.es - d : r.ef < d ? d - r.ef : 0);
        const nearestRow = scene.rows.slice().sort((a, b) => distTo(a) - distTo(b))[0] || null;
        const nextRow = scene.rows.filter((r) => r.es >= d).sort((a, b) => a.es - b.es)[0] || null;
        // البند اللي الكارت بيتكلم عنه: بنلاقيه من نص اللحظة نفسها (اسم البند موجود فيه)
        const momentRow = camMoment && camMoment.id ? scene.rows.find((r) => r.id === camMoment.id) || null : null;
        // لحظة مش بتسمّي بند (أزحم شهر): مفيش حلقة على صف واحد، عشان الفيلم ما يشاورش على بند مالوش علاقة بالكلام
        const focusRow = momentRow || (camMoment ? null : camRow || (activeNow === 0 ? nearestRow : null));
        // لحظة أزحم شهر: الشهر نفسه هو المرجع — كل صف شغال فيه بينوّر، عشان الرقم في الكارت يتطابق مع اللي على الشاشة
        const camMonth = camMoment && !focusRow ? camMoment.span || scene.months.find((m) => camMoment.day >= m.startDay && camMoment.day <= m.endDay) || null : null;
        const drawnSec = new Set<string>();
        let litCount = 0;
        scene.rows.forEach((row) => {
            if (row.sec && !drawnSec.has(row.sec) && (groupSizes.get(row.sec) || 0) >= 2) {
                drawnSec.add(row.sec);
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
            const isFocus = focusRow === row;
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
            // الاسم — الصف اللي اللحظة بتتكلم عنه بينوّر هو كمان، مش الشريط بس
            const isRunning = camMonth ? row.es <= camMonth.endDay && row.ef >= camMonth.startDay : false;
            if (isFocus || isRunning) litCount += 1;
            ctx.textAlign = 'right'; ctx.fillStyle = isFocus || isRunning ? C.accent : C.ink; ctx.font = `${isFocus ? 700 : isRunning ? 700 : 600} ${rowH >= 26 ? 14 : 12}px ${FONT}`;
            ctx.fillText(fitText(ctx, row.name, nameW - 10), nameRight, y + rowH / 2 + 5);
            // الشريط
            ctx.save(); ctx.globalAlpha = row.critical ? 0.55 : 0.72;
            ctx.fillStyle = row.critical ? C.danger : C.bar;
            ctx.fillRect(bx1, by, bx2 - bx1, barH);
            ctx.restore();
            if (isFocus) {
                ctx.save(); ctx.strokeStyle = C.accent; ctx.lineWidth = 3;
                ctx.strokeRect(bx1 - 4, by - 4, bx2 - bx1 + 8, barH + 8); ctx.restore();
            }
            const filledTo = isFocus ? bx2 : Math.min(bx2, Math.max(bx1, xOf(d)));
            if (filledTo > bx1) {
                ctx.fillStyle = row.critical ? C.danger : C.bar;
                ctx.fillRect(bx1, by, filledTo - bx1, barH);
            }
            if (row.delay !== null && rowH >= 18) {
                ctx.textAlign = 'left'; ctx.fillStyle = C.danger; ctx.font = `700 12px ${FONT}`;
                ctx.fillText(`اتأخر ${F(row.delay)} يوم`, bx2 + 8, by + barH - 2);
            }
        });

        // تدقيق الإطار: الصفوف المرسومة = الصفوف المنوّرة = الرقم في الكارت، والحلقة على البند المسمّى
        const auditMoment = momentAt(plan.moments, d, Math.max(2, Math.round(total / 40)));
        const auditSpan = auditMoment && !auditMoment.id ? auditMoment.span || scene.months.find((m) => auditMoment.day >= m.startDay && auditMoment.day <= m.endDay) || null : null;
        const auditNum = auditSpan ? scene.rows.filter((r) => r.es <= auditSpan.endDay && r.ef >= auditSpan.startDay).length : null;
        const audit = { frame: f, day: d, drawn: scene.rows.length, lit: litCount, captionNum: auditNum, ringId: focusRow ? focusRow.id : null, momentId: auditMoment ? auditMoment.id || null : null, momentTitle: auditMoment ? auditMoment.title : null };
        (window as unknown as { __filmAudit?: unknown }).__filmAudit = audit;
        // سجل الفريمات: بيثبت إن نفس الخطة بتطلع نفس التسلسل، فريم بفريم
        const wlog = window as unknown as { __filmLog?: unknown[] };
        if (Array.isArray(wlog.__filmLog)) wlog.__filmLog.push(audit);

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
        if (single) {
            // نفس مصدر الهيدر: es و ef-1، والمدة = ef - es
            const d1 = dateFor(project.start, single.es, project.weekend || [5, 6]);
            const d2 = dateFor(project.start, Math.max(single.es, single.ef - 1), project.weekend || [5, 6]);
            ctx.fillStyle = C.ink; ctx.font = `700 24px ${FONT}`;
            ctx.fillText(`«${single.name}» لوحده`, W - padX - 22, boxY + 40);
            ctx.fillStyle = C.ink; ctx.font = `500 19px ${FONT}`;
            ctx.fillText(`${daysAr(single.ef - single.es)}، من ${fmtD(d1)} لـ${fmtD(d2)}`, W - padX - 22, boxY + 76);
        } else if (moment) {
            ctx.fillStyle = moment.tone === 'warn' ? C.accent : C.bar; ctx.font = `700 22px ${FONT}`;
            ctx.fillText(moment.title, W - padX - 22, boxY + 34);
            // البند باسمه وكوده، على سطرين لو محتاج: نفس شكل القايمة والمختار
            if (moment.name) {
                const head = `${moment.code ? `${moment.code} · ` : ''}«${moment.name}»`;
                ctx.fillStyle = C.ink; ctx.font = `600 17px ${FONT}`;
                const maxW = W - padX * 2 - 44;
                if (ctx.measureText(head).width <= maxW) ctx.fillText(head, W - padX - 22, boxY + 60);
                else {
                    // سطرين: بنقسم عند أقرب مسافة في النص
                    const words = head.split(' ');
                    let a = '';
                    let b = '';
                    words.forEach((wd) => { if (ctx.measureText(`${a} ${wd}`).width <= maxW && !b) a = `${a} ${wd}`.trim(); else b = `${b} ${wd}`.trim(); });
                    ctx.fillText(a, W - padX - 22, boxY + 58);
                    ctx.fillText(b, W - padX - 22, boxY + 80);
                }
                ctx.fillStyle = C.muted; ctx.font = `500 16px ${FONT}`;
                ctx.fillText(moment.line, W - padX - 22, boxY + 96);
                ctx.fillStyle = C.ink; ctx.font = `500 18px ${FONT}`;
            } else {
                // الرقم من الخطة (كام بند شغال خلال الشهر وأكتر يوم فيه) — الصفوف بتوضّحه، مش بتعرّفه
                // والجملة كاملة لازم تظهر: لو مش داخلة في سطر، بنلفّها على سطرين بدل ما تتقص
                const maxW = W - padX * 2 - 44;
                if (ctx.measureText(moment.line).width <= maxW) ctx.fillText(moment.line, W - padX - 22, boxY + 74);
                else {
                    const words = moment.line.split(' ');
                    let a = '';
                    let b = '';
                    words.forEach((wd) => { if (!b && ctx.measureText(`${a} ${wd}`.trim()).width <= maxW) a = `${a} ${wd}`.trim(); else b = `${b} ${wd}`.trim(); });
                    ctx.fillText(a, W - padX - 22, boxY + 62);
                    ctx.fillText(b, W - padX - 22, boxY + 86);
                }
            }
        } else {
            // الكابشن العادي: عدّاد البنود الشغالة + الباقي. الشهر على المحور نفسه، فمش بنكرره هنا كل ٠٫٩ ثانية
            const monthTag = monthNow ? `${monthNow.label} ${monthNow.year} · ` : '';
            const running = active > 0 ? `${monthTag}${activeAr(active)} في نفس الوقت` : (focusRow ? `مفيش بند شغال في اليوم ده — اللي بعده: «${fitText(ctx, focusRow.name, W * 0.45)}»` : 'مفيش بند شغال في اليوم ده');
            ctx.fillStyle = C.ink; ctx.font = `600 20px ${FONT}`;
            ctx.fillText(running, W - padX - 22, boxY + 40);
            ctx.fillStyle = C.muted; ctx.font = `500 18px ${FONT}`;
            ctx.fillText(remainingAr(Math.max(0, total - d)), W - padX - 22, boxY + 74);
        }
        // علامة الإصدار: بتتطبع جوه الفريم نفسه عشان الصورة تثبت أي بيلد اترسم
        if (stamp) {
            ctx.textAlign = 'left'; ctx.fillStyle = C.muted; ctx.font = `600 11px ${FONT}`;
            ctx.fillText(`build ${stamp}`, padX, H - 30);
        }
        // شريحة القسم اللي بيتكلم عنه دلوقتي — بتتغير مع تقدّم الفيلم
        if (outroA < 0.9) {
            // شريحة القسم = قسم البند المضيء نفسه (مش آخر صف بدأ)، وموجودة من أول فريم في الجدول
            const startedRows = scene.rows.filter((r) => r.sec && r.es <= d);
            const runningRows = startedRows.filter((r) => r.ef >= d);
            // قسم البند اللي بيتعرض: المضيء، وإلا أطول بند شغال دلوقتي، وإلا آخر بند بدأ
            const secRow = (focusRow && focusRow.sec ? focusRow
                : (runningRows.slice().sort((a, b) => b.dur - a.dur)[0] || startedRows.slice().sort((a, b) => b.es - a.es)[0])) || null;
            if (secRow && secRow.sec) {
                const col = secColors.get(secRow.sec) || C.muted;
                const label = secRow.sec;
                ctx.font = `700 15px ${FONT}`;
                const lw = ctx.measureText(label).width + 34;
                ctx.save(); ctx.globalAlpha = 0.95; ctx.fillStyle = col;
                ctx.beginPath();
                const cx = padX + lw, cy = 104;
                ctx.moveTo(cx - 8, cy - 20); ctx.lineTo(cx, cy - 20); ctx.lineTo(cx, cy + 12); ctx.lineTo(cx - 8, cy + 12);
                ctx.arcTo(cx - lw, cy + 12, cx - lw, cy - 20, 10); ctx.arcTo(cx - lw, cy - 20, cx, cy - 20, 10);
                ctx.closePath(); ctx.fill(); ctx.restore();
                ctx.fillStyle = C.bg; ctx.textAlign = 'right'; ctx.font = `700 15px ${FONT}`;
                ctx.fillText(label, cx - 14, cy + 4);
            }
        }

        // كارت البداية
        if (introA > 0) {
            ctx.save();
            ctx.translate(0, H * (1 - introA));
            ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
            // العدّادات بتطلع مع الفريمات، مش مع الوقت الحقيقي
            const pIn = clamp01(f / Math.max(1, INTRO_FRAMES - 12));
            ctx.textAlign = 'center'; ctx.fillStyle = C.muted; ctx.font = `600 22px ${FONT}`;
            ctx.fillText('فيلم المشروع', W / 2, 190);
            ctx.fillStyle = C.ink; ctx.font = `700 62px ${FONT}`;
            ctx.fillText(name || 'المشروع', W / 2, 268);
            ctx.fillStyle = C.muted; ctx.font = `500 24px ${FONT}`;
            const sD = dateFor(project.start, 0, project.weekend || [5, 6]);
            const eD = dateFor(project.start, Math.max(0, total - 1), project.weekend || [5, 6]);
            ctx.fillText(picked.length ? `من ${fmtD(sD)} لـ${fmtD(eD)} — على البنود المختارة` : `من ${fmtD(sD)} لـ${fmtD(eD)}`, W / 2, 320);
            const allShown = scene.rows.length === plan.bars.length;
            const startN = plan.bars.length;
            const nums: [string, number][] = [[itemsAr(Math.round(startN * pIn)), picked.length ? (allShown ? 'بند في الفيلم' : 'بند مختار') : 'بند في المشروع'], [`${F(Math.round(total * pIn))}`, 'يوم عمل'], [plan.criticalCount ? `${F(Math.round(plan.criticalCount * pIn))}` : '—', plan.criticalCount ? 'على المسار الحرج' : 'مش على المسار الحرج']];
            nums.forEach(([big, small], i) => {
                const cx = W / 2 + (1 - i) * 330;
                ctx.fillStyle = C.ink; ctx.font = `700 54px ${FONT}`;
                ctx.fillText(big, cx, 470);
                ctx.fillStyle = C.muted; ctx.font = `500 18px ${FONT}`;
                ctx.fillText(small, cx, 502);
            });
            ctx.fillStyle = C.accent; ctx.fillRect(W / 2 - 260 * pIn, 560, 520 * pIn, 6);
            ctx.restore();
        }

        // كارت النهاية
        if (outroA > 0) {
            ctx.save();
            ctx.translate(0, -H * (1 - outroA));
            ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
            ctx.textAlign = 'center'; ctx.fillStyle = C.muted; ctx.font = `600 22px ${FONT}`;
            ctx.fillText('الخلاصة', W / 2, 190);
            ctx.fillStyle = C.ink; ctx.font = `700 56px ${FONT}`;
            ctx.fillText(picked.length ? `${F(total)} يوم عمل لآخر بند مختار` : `${F(total)} يوم عمل`, W / 2, 280);
            ctx.fillStyle = C.muted; ctx.font = `500 26px ${FONT}`;
            ctx.fillText(picked.length ? `بينتهي ${scene.finishLabel} — آخر بند مختار` : `بينتهي ${scene.finishLabel}`, W / 2, 330);
            const shownN = scene.rows.length;
            const shownLabel = shownN === plan.bars.length ? itemsAr(shownN) : `${F(shownN)} من ${F(plan.bars.length)} بند`;
            const nums2: [string, string][] = [[shownLabel, 'بند في الفيلم'], [plan.criticalCount ? `${F(plan.criticalCount)}` : '—', plan.criticalCount ? 'على المسار الحرج' : 'مش على المسار الحرج'], [`${F(plan.maxConcurrent)}`, 'في أزحم شهر']];
            nums2.forEach(([big, small], i) => {
                const cx = W / 2 + (1 - i) * 330;
                ctx.fillStyle = C.ink; ctx.font = `700 46px ${FONT}`;
                ctx.fillText(big, cx, 470);
                ctx.fillStyle = C.muted; ctx.font = `500 18px ${FONT}`;
                ctx.fillText(small, cx, 502);
            });
            ctx.restore();
        }

        ctx.fillStyle = C.line; ctx.fillRect(padX, H - 22, W - padX * 2, 6);
        ctx.fillStyle = C.bar; ctx.fillRect(padX, H - 22, ((W - padX * 2) * d) / total, 6);
    };

    useEffect(() => {
        draw(day, frameRef.current);
        // تصوير: كل فريم بيترسم بيتبعت للسجل مرة واحدة بالظبط — الفيديو بيطلع بنفس الفريمات
        const tr = recTrackRef.current;
        if (tr) { try { tr.requestFrame(); } catch { /* المتصفح مش بيدعم requestFrame: بنسيب التسجيل الحي */ } }
    }, [day, plan, palette, schedule, project, picked]);

    useEffect(() => {
        if (!playing) return;
        let f = Math.max(0, Math.min(frames.length - 1, frameRef.current));
        // توقيت مطلق مش تراكمي: كل فريم ليه موعده من بداية التشغيل، فالتأخير ما يتراكمش
        const t0 = performance.now();
        const tick = () => {
            f += 1;
            if (f >= frames.length - 1) {
                frameRef.current = frames.length - 1;
                setDay(frames[frames.length - 1]);
                setPlaying(false);
                return;
            }
            frameRef.current = f;
            setDay(frames[f]);
            const target = t0 + (f * 1000) / FPS;
            timerRef.current = window.setTimeout(tick, Math.max(0, target - performance.now()));
        };
        timerRef.current = window.setTimeout(tick, 1000 / FPS);
        return () => window.clearTimeout(timerRef.current);
    }, [playing, frames]);

    // أول استخدام = المحاولة الوحيدة المجانية للحساب (البوابة في صفحة «سلاحك السري»)
    const firstUse = () => {
        if (startedRef.current) return;
        startedRef.current = true;
        if (onStart) onStart();
    };
    const play = () => { firstUse(); frameRef.current = 0; if (day >= plan.total - 1) setDay(0); setPlaying(true); };
    const stop = () => { setPlaying(false); };

    const send = async () => {
        const canvas = canvasRef.current;
        if (!canvas || !canRecord) return;
        firstUse();
        setNote('');
        frameRef.current = 0; setRecording(true); setDay(0); setPlaying(true);
        // تصوير فريم بفريم: بنطلب فريم من الكانفس بنفسنا، فالترتيب والمدة مش معتمدين على سرعة الجهاز
        const stream = canvas.captureStream(0);
        const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
        recTrackRef.current = track && typeof track.requestFrame === 'function' ? track : null;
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
            recTrackRef.current = null;
            setRecording(false);
            setNote(`اتنزّل الفيديو (${Math.round(blob.size / 1024)} كيلوبايت) — جاهز يتبعت للعميل على واتساب.`);
        };
        rec.start();
        // مدة التسجيل = طول جدول الفريمات نفسه (٣٠ فريم/ثانية)، مش رقم ثابت بالثانية
        const ms = Math.round((frames.length / FPS) * 1000) + 400;
        window.setTimeout(() => { try { rec.stop(); } catch (e) { void e; setRecording(false); } }, ms);
    };

    return <div className="boq-film">
        <div className="boq-tools">
            <button type="button" className="boq-btn is-primary" onClick={() => (playing ? stop() : play())} disabled={recording}>{playing ? 'وقف' : 'شغّل الفيلم'}</button>
            <button type="button" className="boq-btn" onClick={() => void send()} disabled={!canRecord || recording}>{recording ? 'بيسجّل…' : 'ابعته للعميل'}</button>
            <input type="range" min={0} max={Math.max(0, plan.total - 1)} step={1} value={Math.round(day)} aria-label="اليوم" onChange={(e) => { firstUse(); frameRef.current = INTRO_FRAMES; setPlaying(false); setDay(Number(e.target.value)); }} className="boq-film-range" />
        </div>
        <details className="boq-filmpick">
            <summary>البنود اللي تظهر في الفيلم — {picked.length ? `${picked.length} بند مختار من ${totalItems}` : `كل البنود (${totalItems})`}</summary>
            <div className="boq-filmpick-acts">
                <button type="button" className="boq-btn" onClick={() => setPicked([])}>كل البنود</button>
                <button type="button" className="boq-btn" onClick={() => setPicked(pickList.filter((i) => i.critical).map((i) => i.id))}>المسار الحرج بس</button>
            </div>
            <input type="search" className="boq-input boq-filmpick-q" value={q} placeholder="دوّر بالكود أو الاسم…" aria-label="بحث في بنود الفيلم" onChange={(e) => setQ(e.target.value)} />
            <div className="boq-filmpick-list">
                {pickShown.length === 0 ? <p className="boq-filmpick-empty">مفيش بند بالاسم أو الكود ده.</p> : null}
                {pickShown.map((i) => <label key={i.id} className="boq-filmpick-row">
                    <input type="checkbox" checked={picked.includes(i.id)} onChange={(e) => setPicked((prev) => e.target.checked ? [...prev, i.id] : prev.filter((x) => x !== i.id))} />
                    <span className="boq-filmpick-nm">{i.name}</span>
                    {i.code ? <span className="boq-filmpick-cd">{`\u2066${i.code}\u2069`}</span> : null}
                </label>)}
            </div>
        </details>
        <canvas ref={canvasRef} width={W} height={H} className="boq-film-canvas" />
        <p className="boq-muted">بيترسم من بيانات جدولك نفسه: {itemsAr(plan.bars.length)}، {F(plan.criticalCount)} على المسار الحرج، وأزحم شهر فيه {itemsAr(plan.maxConcurrent)}. فيه {itemsAr(plan.moments.length)} لحظات خطر بتظهر في التعليق.{picked.length ? ` الأرقام دي على ${itemsAr(picked.length)} اللي اخترتهم من أصل ${itemsAr((schedule.items || []).length)}، والفيلم بيعرض ${itemsAr(sceneRows)} صف.` : ''} الفيديو بيترسم على جهازك — مفيش أي بيانات بتطلع بره المتصفح.</p>
        {!canRecord ? <p className="boq-note is-warn">متصفحك مش بيدعم التسجيل — تقدر تشغّل الفيلم وتصوّر الشاشة.</p> : null}
        {note ? <p className="boq-note is-ok" role="status">{note}</p> : null}
    </div>;
}
