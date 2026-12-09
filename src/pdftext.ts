// تصدير PDF بنص حقيقي (قابل للتحديد والبحث) بخط IBM Plex Sans Arabic، من غير صور.
import { durLabel, dateFor, ganttGroups, phaseColorOf, shortName, wbsOf, TRADE_LABEL, type Computed, type Project } from './boq';
import { costOf, itemPlanned, itemStatus, money } from './analysis';
import type { Ctx, SectionId } from './exporter';
import regularUrl from './fonts/plex-arabic-regular.ttf';
import boldUrl from './fonts/plex-arabic-bold.ttf';

const W = 297; const H = 210; const MX = 12; const TOP = 24; const BOT = 192;
const INK = '#1f2a44'; const MUTE = '#5f6a80'; const RED = '#d62839'; const BLUE = '#5c76ad'; const LINE = '#d9dde6';

export const dmy = (iso: string): string => { const p = iso.split('-'); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso; };
const iso = (d: Date) => `${d.getUTCFullYear()}-${`${d.getUTCMonth() + 1}`.padStart(2, '0')}-${`${d.getUTCDate()}`.padStart(2, '0')}`;

import logoPdf from './assets/logo-pdf.png';

async function b64(url: string): Promise<string> {
    const buf = new Uint8Array(await (await fetch(url)).arrayBuffer());
    let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(s);
}

type Pdf = any;

// طبقة النص: jsPDF بيخزّن في خريطة ToUnicode أشكال العرض (U+FE8x) اللي بيرسمها،
// فالبحث جوه الـPDF والنسخ بيطلعوا حروف مش منطقية. بنخلّي الخريطة ترجّع الحروف الأساسية (NFKC)،
// واللّيجاتشر (لام-ألف) بترتيب بصري عشان القارئ يعيد ترتيبه لنص منطقي صح.
const fixToUnicode = (data: string): string => data.replace(/<([0-9a-fA-F]{4})><([0-9a-fA-F]{4})>/g, (all, gid: string, dst: string) => {
    const cp = parseInt(dst, 16);
    if (cp < 0xfe70 || cp > 0xfeff) return all;
    const base = Array.from(String.fromCharCode(cp).normalize('NFKC')).reverse();
    return `<${gid}><${base.map((ch) => (ch.codePointAt(0) || 0).toString(16).padStart(4, '0')).join('')}>`;
});
let textLayerOn = false;
const installTextLayer = (jsPDF: any) => {
    const api = jsPDF && jsPDF.API;
    if (textLayerOn || !api || typeof api.processDataByFilters !== 'function') return;
    textLayerOn = true;
    const orig = api.processDataByFilters;
    api.processDataByFilters = function (data: any, filters: any) {
        // خريطة الـToUnicode بتتكتب مرة واحدة لكل خط؛ بنصلّحها قبل ما تتخزن (وبنسيبها من غير ضغط، حجمها صغير)
        if (typeof data === 'string' && data.indexOf('beginbfchar') >= 0) return orig.call(this, fixToUnicode(data), []);
        return orig.call(this, data, filters);
    };
};
const statusOf = (item: Computed, c: Ctx) => itemStatus(itemPlanned(item, c.an.statusIdx), item.progress).text;
const srcLabel = (item: Computed) => (!item.rate ? '-' : item.rateSrc === 'ai' ? 'تقديري (تلقائي)' : item.rateSrc === 'file' ? 'من الملف' : 'مُدخل');

function fit(pdf: Pdf, text: string, w: number): string {
    let t = `${text}`;
    if (pdf.getTextWidth(t) <= w) return t;
    while (t.length > 1 && pdf.getTextWidth(t + '…') > w) t = t.slice(0, -1);
    return t + '…';
}

/** لف نص على عرض معيّن من غير أي قص: بيرجع كل السطور اللي النص محتاجها */
function wrapText(pdf: Pdf, text: string, w: number): string[] {
    const words = `${text}`.split(/\s+/).filter(Boolean);
    const lines: string[] = []; let cur = '';
    words.forEach((word) => {
        const trial = cur ? `${cur} ${word}` : word;
        if (pdf.getTextWidth(mirror(trial)) <= w || !cur) cur = trial;
        else { lines.push(cur); cur = word; }
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
}
// الأقواس بتتلخبط في النص العربي المعكوس، فبنشيلها ونسيب المسافة (القراءة أوضح من قلب الأقواس)
const mirror = (t: string) => (/[\u0600-\u06FF]/.test(t) ? t.replace(/\s*[()]\s*/g, ' ').replace(/\s{2,}/g, ' ').trim() : t);
const rtlParts = (t: string) => `${t}`.split(' · ');
// نص عربي فيه حروف لاتينية (زي «برج AI»): بنقسمه لأجزاء وبنرصها من اليمين لليسار بالترتيب المنطقي، كل جزء لوحده
const mixedRuns = (t: string): string[] => t.split(/([A-Za-z0-9][A-Za-z0-9 .\-_/]*[A-Za-z0-9]|[A-Za-z0-9])/).filter((r) => r.trim() !== '');
// كود البند زي «مد-3» أو «10-1» أو «40-2-1»: بيتطبع بترتيب التخزين من الشمال لليمين.
// jsPDF بيعكس النص العربي فكان الرقم بيطلع الأول («3-مد») والقارئ ممكن يفهمه بند تاني.
const CODE_RE = /^[\u0600-\u06FF]+[-\u2013\u2014][0-9]+([-\u2013\u2014][0-9]+)*$/;
const drawCode = (pdf: Pdf, code: string, x: number, y: number, align: 'right' | 'left' | 'center') => {
    const runs = code.match(/[\u0600-\u06FF]+|[0-9]+|[^0-9\u0600-\u06FF]+/g) || [code];
    const widths = runs.map((r) => pdf.getTextWidth(r));
    const total = widths.reduce((a, b) => a + b, 0);
    let left = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x;
    runs.forEach((r, i) => {
        if (/[\u0600-\u06FF]/.test(r)) pdf.text(r, left + widths[i], y, { align: 'right', lang: 'ar' });
        else pdf.text(r, left, y, { align: 'left' });
        left += widths[i];
    });
};
const T = (pdf: Pdf, text: string, x: number, y: number, align: 'right' | 'left' | 'center' = 'right') => {
    const raw = `${text}`;
    const bare = raw.trim();
    if (CODE_RE.test(bare)) { drawCode(pdf, bare, x, y, align); return; }
    const parts = rtlParts(raw);
    if (parts.length > 1) {
        let right = x;
        for (const part of parts) {
            if (CODE_RE.test(part.trim())) { drawCode(pdf, part.trim(), right, y, 'right'); right -= pdf.getTextWidth(mirror(part)) + pdf.getTextWidth(' · '); continue; }
            pdf.text(mirror(part), right, y, { align: 'right', lang: 'ar' });
            right -= pdf.getTextWidth(mirror(part)) + pdf.getTextWidth(' · ');
        }
        return;
    }
    if (/[\u0600-\u06FF]/.test(raw) && /[A-Za-z]/.test(raw)) {
        const runs = mixedRuns(mirror(raw));
        const gap = pdf.getTextWidth(' ');
        const widths = runs.map((r) => pdf.getTextWidth(r.trim()));
        const total = widths.reduce((a2, b2) => a2 + b2, 0) + gap * (runs.length - 1);
        let right = align === 'right' ? x : align === 'center' ? x + total / 2 : x + total;
        runs.forEach((r, i) => {
            const t = r.trim();
            if (/[\u0600-\u06FF]/.test(t)) pdf.text(t, right, y, { align: 'right', lang: 'ar' });
            else pdf.text(t, right - widths[i], y, { align: 'left' });
            right -= widths[i] + gap;
        });
        return;
    }
    pdf.text(mirror(raw), x, y, { align, lang: 'ar' });
};

/** تقرير PDF مستقل لنتيجة واحدة (زي إجابة من «سلاحك السري») — A4 رأسي، نص حقيقي بالخط العربي، بيتنزّل مباشرة */
export async function exportTextPdf(opts: { title: string; body: string; project: string; filename: string }): Promise<void> {
    const { jsPDF } = await import('jspdf');
    installTextLayer(jsPDF);
    const [rb, bb] = await Promise.all([b64(regularUrl), b64(boldUrl)]);
    const pdf: Pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    pdf.addFileToVFS('plex-r.ttf', rb); pdf.addFont('plex-r.ttf', 'PlexAr', 'normal');
    pdf.addFileToVFS('plex-b.ttf', bb); pdf.addFont('plex-b.ttf', 'PlexAr', 'bold');
    const PW = 210; const PH = 297; const M = 14; const BOTTOM = PH - 14;
    const today = dmy(iso(new Date()));
    const header = () => {
        pdf.setFillColor(31, 42, 68); pdf.rect(0, 0, PW, 16, 'F');
        pdf.setTextColor(255, 255, 255); pdf.setFont('PlexAr', 'bold'); pdf.setFontSize(13);
        T(pdf, fit(pdf, opts.title, 118), PW - M, 10.5);
        pdf.setFont('PlexAr', 'normal'); pdf.setFontSize(9);
        T(pdf, fit(pdf, opts.project, 52), M, 10.5, 'left');
        pdf.text(today, M + 60, 10.5, { align: 'left' });
        pdf.setTextColor(31, 42, 68);
    };
    const wrap = (text: string, w: number): string[] => {
        const words = `${text}`.split(/\s+/).filter(Boolean);
        const lines: string[] = []; let cur = '';
        words.forEach((word) => {
            const trial = cur ? `${cur} ${word}` : word;
            if (pdf.getTextWidth(trial) <= w) cur = trial;
            else { if (cur) lines.push(cur); cur = word; }
        });
        if (cur) lines.push(cur);
        return lines.length ? lines : [''];
    };
    header();
    let y = 26;
    pdf.setFont('PlexAr', 'normal'); pdf.setFontSize(11);
    opts.body.split('\n').forEach((para) => {
        if (!para.trim()) { y += 3; return; }
        wrap(para, PW - 2 * M).forEach((line) => {
            if (y > BOTTOM) { pdf.addPage('a4', 'portrait'); header(); y = 26; pdf.setFont('PlexAr', 'normal'); pdf.setFontSize(11); }
            T(pdf, line, PW - M, y);
            y += 6.4;
        });
        y += 1.6;
    });
    pdf.save(opts.filename);
}

const SEC_TITLE: Record<SectionId, string> = { summary: 'ملخص المشروع', table: 'جدول البنود', gantt: 'جانت', critical: 'المسار الحرج', resources: 'العمالة', scurve: 'منحنى S', prices: 'الأسعار', cashflow: 'التدفق النقدي', progress: 'المتابعة' };

// قرار المنتج 3: المؤكد والتقديري بيتطبعوا جنب بعض دايماً — ممنوع رقم واحد يبان نهائي
function costPairs(project: Project): [string, string][] {
    let conf = 0; let est = 0; let none = 0;
    project.items.forEach((it) => { const v = (it.qty || 0) * (it.rate || 0); if (!(it.rate > 0)) { none += 1; return; } if (it.rateSrc === 'ai') est += v; else conf += v; });
    const label = none > 0 ? `إجمالي البنود المسعّرة (${none} بند من غير سعر)` : 'إجمالي التكلفة';
    if (!est) return [[label, conf > 0 ? `${money(conf)} ج.م` : 'لا يوجد أسعار']];
    return [['التكلفة المؤكدة', `${money(conf)} ج.م`], ['التكلفة التقديرية', `${money(est)} ج.م`], ...(none > 0 ? [[`بنود من غير سعر`, `${none} بند`] as [string, string]] : [])];
}

export async function exportPdfText(c: Ctx, sections: SectionId[], sortedItems: Computed[], progress: (t: string) => void, hasEst: boolean, withCover = false): Promise<{ blob: Blob; pages: number }> {
    const { jsPDF } = await import('jspdf');
    installTextLayer(jsPDF);
    const [rb, bb] = await Promise.all([b64(regularUrl), b64(boldUrl)]);
    let logoData: string | null = null;
    try { logoData = 'data:image/png;base64,' + (await b64(logoPdf)); } catch (e) { void e; logoData = null; }
    const pdf: Pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
    pdf.addFileToVFS('plex-r.ttf', rb); pdf.addFont('plex-r.ttf', 'PlexAr', 'normal');
    pdf.addFileToVFS('plex-b.ttf', bb); pdf.addFont('plex-b.ttf', 'PlexAr', 'bold');
    const { project, schedule, an } = c;
    const items = sortedItems;
    const dOf = (n: number) => dmy(iso(dateFor(project.start, Math.max(0, Math.min(an.total - 1, n)), project.weekend)));
    const sOf = (it: Computed) => dmy(iso(dateFor(project.start, it.es, project.weekend)));
    const eOf = (it: Computed) => dmy(iso(dateFor(project.start, Math.max(it.es, it.ef - 1), project.weekend)));
    const today = dmy(iso(new Date()));
    const heads: string[] = [];
    let first = true;
    const newPage = (title: string) => {
        if (!first) pdf.addPage('a4', 'landscape');
        first = false; heads.push(title);
        const isFirstPage = first;
        pdf.setFillColor(31, 42, 68); pdf.rect(0, 0, W, 16, 'F');
        if (isFirstPage && !withCover && logoData) { try { pdf.addImage(logoData, 'PNG', MX, 3.2, 24, 24 * 332 / 1200); } catch (e) { void e; } }
        pdf.setTextColor(255, 255, 255); pdf.setFont('PlexAr', 'bold'); pdf.setFontSize(14); T(pdf, title, W - MX, 10.5);
        pdf.setFont('PlexAr', 'normal'); pdf.setFontSize(9);
        // اسم المشروع وتاريخ الطباعة في خانتين منفصلتين على الشمال، والعنوان على اليمين، من غير تداخل
        T(pdf, fit(pdf, `${c.name}`, 62), MX, 10.5, 'left');
        pdf.text(today, MX + 70, 10.5, { align: 'left' });
        pdf.setTextColor(31, 42, 68);
    };
    const font = (bold: boolean, size: number, color = INK) => { pdf.setFont('PlexAr', bold ? 'bold' : 'normal'); pdf.setFontSize(size); pdf.setTextColor(color); };
    const rowHOfLines = (n: number) => 3.6 + n * 4.3;
    const stats = (list: [string, string | number, boolean?][], y: number) => {
        const n = list.length; const cols = Math.min(n, 5); const gap = 4; const bw = (W - 2 * MX - gap * (cols - 1)) / cols; let yy = y;
        list.forEach(([label, value, red], i) => {
            const col = i % cols; const row = Math.floor(i / cols); const x = W - MX - col * (bw + gap); yy = y + row * 24;
            pdf.setDrawColor(LINE); pdf.setFillColor(247, 245, 240); pdf.roundedRect(x - bw, yy, bw, 20, 2, 2, 'FD');
            font(false, 9, MUTE); T(pdf, label, x - 3, yy + 7); font(true, 14, red ? RED : INK); T(pdf, `${value}`, x - 3, yy + 16);
        });
        return y + Math.ceil(n / cols) * 24;
    };
    const table = (cols: { h: string; w: number; al?: 'right' | 'center' }[], rows: (string | number)[][], y0: number, crit?: (i: number) => boolean, est?: (i: number) => boolean, wrapCol?: number) => {
        const tw = W - 2 * MX; const sum = cols.reduce((a, b) => a + b.w, 0); const rh = 7.4;
        // عمود البند بيتلف بدل ما يتقص بـ«…» — اسم البند لازم يتقري كامل في التقرير
        const wc = wrapCol == null ? cols.findIndex((c) => c.h === 'البند') : wrapCol;
        const xs: number[] = []; let acc = W - MX; cols.forEach((cl) => { const cw = (cl.w / sum) * tw; xs.push(acc); acc -= cw; });
        const cw = (i: number) => (cols[i].w / sum) * tw;
        pdf.setFillColor(31, 42, 68); pdf.rect(MX, y0, tw, rh, 'F'); font(true, 9, '#ffffff');
        cols.forEach((cl, i) => (cl.al === 'center' ? T(pdf, cl.h, xs[i] - cw(i) / 2, y0 + 5, 'center') : T(pdf, cl.h, xs[i] - 2, y0 + 5)));
        let y = y0 + rh;
        rows.forEach((row, r) => {
            // الخط بيتظبط قبل قياس اللف، وإلا القياس يطلع على خط تاني والسطر يخرج برة العمود
            font(false, 9, INK);
            const lines = wc < 0 ? [] : wrapText(pdf, `${row[wc]}`, cw(wc) - 3);
            const h = lines.length > 1 ? rowHOfLines(lines.length) : rh;
            if (crit && crit(r)) { pdf.setFillColor(251, 227, 229); pdf.rect(MX, y, tw, h, 'F'); } else if (est && est(r)) { pdf.setFillColor(255, 243, 196); pdf.rect(MX, y, tw, h, 'F'); } else if (r % 2) { pdf.setFillColor(247, 245, 240); pdf.rect(MX, y, tw, h, 'F'); }
            font(false, 9, INK);
            row.forEach((cell, i) => {
                if (i === wc) { lines.forEach((ln, li) => T(pdf, ln, xs[i] - 2, y + 5 + li * 4.3)); return; }
                const t = fit(pdf, `${cell}`, cw(i) - 3);
                if (cols[i].al === 'center') T(pdf, t, xs[i] - cw(i) / 2, y + h / 2 + 1.6, 'center'); else T(pdf, t, xs[i] - 2, y + h / 2 + 1.6);
            });
            pdf.setDrawColor(LINE); pdf.line(MX, y + h, W - MX, y + h);
            y += h;
        });
        return y;
    };
    const chunk = <X,>(l: X[], n: number): X[][] => { const o: X[][] = []; for (let i = 0; i < l.length; i += n) o.push(l.slice(i, i + n)); return o.length ? o : [[]]; };
    const note = (text: string, y: number, color = MUTE) => { font(false, 9, color); T(pdf, text, W - MX, y); };
    const bars = (values: number[], y0: number, h: number, color: string, label: string, line?: number[], ticks?: string[]) => {
        const x0 = MX + 14; const x1 = W - MX; const w = x1 - x0; const max = Math.max(1, ...values, ...(line || [0]));
        font(true, 10, INK); T(pdf, label, W - MX, y0 - 2);
        pdf.setDrawColor(LINE); pdf.line(x0, y0 + h, x1, y0 + h); pdf.line(x0, y0, x0, y0 + h);
        font(false, 8, MUTE); T(pdf, money(max), x0 - 1, y0 + 2, 'right'); T(pdf, '0', x0 - 1, y0 + h, 'right');
        const bw = w / values.length; pdf.setFillColor(color);
        values.forEach((v, i) => { const bh = (v / max) * h; pdf.rect(x0 + i * bw + 0.2, y0 + h - bh, Math.max(0.4, bw - 0.4), bh, 'F'); });
        if (ticks) { font(false, 8, MUTE); ticks.forEach((t, k) => T(pdf, t, x0 + (w * k) / Math.max(1, ticks.length - 1), y0 + h + 5, 'center')); }
        if (line) { pdf.setDrawColor(RED); pdf.setLineWidth(0.5); line.forEach((v, i) => { if (i) pdf.line(x0 + (i - 0.5) * bw, y0 + h - (line[i - 1] / max) * h, x0 + (i + 0.5) * bw, y0 + h - (v / max) * h); }); pdf.setLineWidth(0.2); }
    };

    if (sections.includes('summary')) {
        progress('بيكتب ملخص المشروع…');
        newPage('ملخص المشروع');
        const crit = items.filter((it) => it.critical);
        let y = stats([
            ['مدة المشروع', durLabel(schedule), true], ['تاريخ البداية', dmy(project.start)], ['تاريخ الانتهاء', dOf(schedule.total - 1)], ['عدد البنود', schedule.items.length], ['البنود الحرجة', schedule.criticalIds.length, true],
            ['ذروة العمالة', `${an.peakWorkers} عامل`], ...costPairs(project), [`المخطط حتى ${dmy(an.statusDate)}`, `${an.plannedNow.toFixed(1)}%`], ['الفعلي', `${an.actualNow.toFixed(1)}%`],
        ], TOP);
        if (hasEst) { note('بعض الأسعار تقديرية تلقائيًا لسوق مصر ولازم تتراجع قبل الاعتماد.', y + 2, RED); y += 8; }
        if (project.approval) { const ap = project.approval; const wd = new Date(ap.at); const wstr = isNaN(wd.getTime()) ? ap.at : `${String(wd.getDate()).padStart(2, '0')}/${String(wd.getMonth() + 1).padStart(2, '0')}/${wd.getFullYear()}`; font(true, 10, ap.reason ? RED : INK); T(pdf, `${ap.reason ? 'معتمد بتجاوز' : 'معتمد'}: ${ap.by} · ${wstr} · الدرجة ${ap.score}/100${ap.reason ? ` · السبب: ${ap.reason}` : ''}${ap.delayPlan ? ` · قرار التأخير: ${ap.delayPlan}` : ''}`, W - MX, y + 4); y += 8; }
        font(true, 11); T(pdf, 'أهم بنود المسار الحرج', W - MX, y + 6);
        table([{ h: 'الرمز', w: 8 }, { h: 'البند', w: 44 }, { h: 'المدة', w: 8, al: 'center' }, { h: 'البداية', w: 14, al: 'center' }, { h: 'النهاية', w: 14, al: 'center' }], crit.slice(0, 8).map((it) => [it.code, it.name, it.dur, sOf(it), eOf(it)]), y + 9);
    }
    if (sections.includes('table')) {
        const cols = [{ h: 'الرمز', w: 7 }, { h: 'البند', w: 30 }, { h: 'الوحدة', w: 6 }, { h: 'الكمية', w: 8, al: 'center' as const }, { h: 'المدة', w: 6, al: 'center' as const }, { h: 'البداية', w: 11, al: 'center' as const }, { h: 'النهاية', w: 11, al: 'center' as const }, ...['ES', 'EF', 'LS', 'LF', 'TF', 'FF'].map((h) => ({ h, w: 5, al: 'center' as const }))];
        // عمود البند بيلف الاسم كامل، والصفحات بتتقسم بحسب الارتفاع الفعلي مش عدد صفوف ثابت
        const sumW = cols.reduce((a, b) => a + b.w, 0); const nameColW = (cols[1].w / sumW) * (W - 2 * MX);
        font(false, 9, INK);
        const hOf = (it: Computed) => { const n = wrapText(pdf, it.name, nameColW - 3).length; return n > 1 ? rowHOfLines(n) : 7.4; };
        const parts: Computed[][] = []; let cur: Computed[] = []; let yy = TOP + 7.4;
        items.forEach((it) => { const h = hOf(it); if (yy + h > BOT - 2 && cur.length) { parts.push(cur); cur = []; yy = TOP + 7.4; } cur.push(it); yy += h; });
        if (cur.length || !parts.length) parts.push(cur);
        parts.forEach((part, i) => {
            progress('بيكتب الجدول الزمني…'); newPage(`الجدول الزمني التفصيلي (${i + 1}/${parts.length})`);
            table(cols, part.map((it) => [it.code, it.name, it.unit, it.qty, it.dur, sOf(it), eOf(it), it.es, it.ef, it.ls, it.lf, it.tf, it.ff]), TOP, (k) => !!part[k].critical, undefined, 1);
        });
    }
    if (sections.includes('gantt')) {
        // نفس تجميع وترقيم وألوان الجانت في التطبيق: مراحل مرقّمة WBS بلون لكل مرحلة
        const groups2 = ganttGroups(schedule);
        const wbs = wbsOf(schedule);
        const pcol = phaseColorOf(schedule);
        const MS_GREEN = '#2e9e5b';
        // تخطيط الصفحة LTR زي المرجع: أعمدة البيانات على الشمال (البند/المدة/البداية/النهاية) والرسم على اليمين، والزمن من الشمال لليمين — النصوص العربية تفضل مقروءة صح
        const nameW = 74; const durW = 10; const dtW = 17;
        const labelW = nameW + durW + dtW * 2;
        const gx0 = MX + labelW + 2; const gx1 = W - MX; const gw = gx1 - gx0;
        const total = Math.max(1, an.total);
        const xOf = (day: number) => gx0 + (Math.max(0, Math.min(total, day)) / total) * gw;
        // خطوة المحور الزمني: أصغر خطوة نظيفة في حدود عدد العلامات المسموح — العدد بيتبع مقياس العرض المختار في التطبيق (يومي أدق، شهري أوسع)
        const tickCap = c.zoom === 'day' ? 30 : c.zoom === 'month' ? 8 : 15;
        const step = [5, 7, 10, 14, 15, 30, 60, 90].find((s) => Math.ceil(total / s) <= tickCap) || 120;
        const dm = (day: number) => { const d = dateFor(project.start, Math.max(0, Math.min(total - 1, day)), project.weekend); return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`; };
        // لف اسم البند على سطرين بحد أقصى بدل قطعه بعلامة حذف
        const wrapName = (text: string, w: number): string[] => {
            const words = `${text}`.split(/\s+/).filter(Boolean);
            const lines: string[] = []; let cur = '';
            words.forEach((word) => {
                const trial = cur ? `${cur} ${word}` : word;
                if (pdf.getTextWidth(mirror(trial)) <= w || !cur) cur = trial;
                else { lines.push(cur); cur = word; }
            });
            if (cur) lines.push(cur);
            // مفيش قص: الاسم كامل على قد ما يحتاج سطور، وارتفاع الصف بيكبر معاه
            return lines.map((ln) => (pdf.getTextWidth(mirror(ln)) > w ? fit(pdf, ln, w) : ln));
        };
        const rowH = (lines: string[]) => 7.6 + Math.max(0, lines.length - 1) * 3.9;
        const yTop = TOP + 13; const yBot = BOT - 2;
        type GRow = { kind: 'group'; label: string; w: string; color: string } | { kind: 'item'; it: Computed; lines: string[] };
        const allRows: GRow[] = [];
        groups2.forEach((group, gi) => {
            allRows.push({ kind: 'group', label: group.key, w: `${gi + 1}.`, color: pcol.get(`g:${group.key}`) || BLUE });
            group.items.forEach((it) => allRows.push({ kind: 'item', it, lines: wrapName(`${wbs.get(it.id)} · ${it.code} · ${shortName(it.name, it.unit, false, 0)}`, nameW - 2) }));
        });
        const rowHOf = (row: GRow) => (row.kind === 'group' ? 7.2 : rowH(row.lines));
        const pages2: GRow[][] = [];
        let curRows: GRow[] = []; let yy = yTop;
        allRows.forEach((row) => {
            // صف المرحلة مايبقاش آخر صف في الصفحة (لازم بند واحد على الأقل تحته معاه)
            const need = rowHOf(row) + (row.kind === 'group' ? 7.6 : 0);
            if (yy + need > yBot && curRows.length) { pages2.push(curRows); curRows = []; yy = yTop; }
            curRows.push(row); yy += rowHOf(row);
        });
        if (curRows.length || !pages2.length) pages2.push(curRows);
        // مؤشر يوم «النهارده» جوه نطاق المشروع عشان الخط الأحمر المتقطع
        const todayIdx = (() => {
            const now = new Date(); const tUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
            const cursor = dateFor(project.start, 0, project.weekend); let idx = 0; let guard = 0;
            while (guard < 5000) {
                if (Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate()) >= tUtc) break;
                cursor.setUTCDate(cursor.getUTCDate() + 1);
                if (project.weekend.indexOf(cursor.getUTCDay()) === -1) idx += 1;
                guard += 1;
            }
            return Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate()) === tUtc ? idx : -1;
        })();
        pages2.forEach((part, i) => {
            progress('بيرسم جانت…'); newPage(`مخطط جانت (${i + 1}/${pages2.length})`);
            font(true, 8, MUTE);
            T(pdf, 'البند', MX + nameW - 1, TOP + 5);
            T(pdf, 'المدة', MX + nameW + durW / 2, TOP + 5, 'center');
            T(pdf, 'البداية', MX + nameW + durW + dtW / 2, TOP + 5, 'center');
            T(pdf, 'النهاية', MX + nameW + durW + dtW + dtW / 2, TOP + 5, 'center');
            let y = yTop; const yAt: number[] = [];
            part.forEach((row) => { yAt.push(y); y += rowHOf(row); });
            const yEnd = y;
            let zi = 0;
            part.forEach((row, r) => { if (row.kind === 'item' && zi++ % 2) { pdf.setFillColor(247, 245, 240); pdf.rect(MX, yAt[r] - 4.2, W - 2 * MX, rowHOf(row), 'F'); } });
            // حدود الجدول: صف العناوين مفصول بخط من فوق ومن تحت، وخطوط رأسية بين الأعمدة، وأفقية بين الصفوف
            pdf.setDrawColor(INK); pdf.setLineWidth(0.35);
            pdf.line(MX, TOP + 1, W - MX, TOP + 1);
            pdf.line(MX, TOP + 8, W - MX, TOP + 8);
            // فواصل الأعمدة الرأسية واضحة وممتدة من فوق العناوين لآخر صف
            pdf.setLineWidth(0.25); pdf.setDrawColor(MUTE);
            [MX, MX + nameW, MX + nameW + durW, MX + nameW + durW + dtW, gx0].forEach((cx) => pdf.line(cx, TOP + 1, cx, yEnd + 1));
            pdf.setLineWidth(0.2); pdf.setDrawColor(LINE);
            part.forEach((row, r) => { const yb = yAt[r] - 4.2 + rowHOf(row); pdf.line(MX, yb, gx1, yb); });
            pdf.line(MX, yTop - 4.2, gx1, yTop - 4.2);
            font(false, 7, MUTE); pdf.setDrawColor(LINE);
            const axisTicks: { x: number; text: string; align: 'left' | 'center' | 'right' }[] = [];
            for (let d = 0; d <= total; d += step) { const x = xOf(d); pdf.line(x, TOP + 8, x, yEnd + 1); axisTicks.push({ x, text: d === 0 ? dOf(0) : dm(d), align: d === 0 ? 'left' : 'center' }); }
            if (total % step !== 0) { const x = xOf(total); pdf.line(x, TOP + 8, x, yEnd + 1); axisTicks.push({ x, text: dOf(total - 1), align: 'right' }); }
            // عناوين المحور: أول عنوان من حد الرسم (مش متوسّط عليه)، آخر عنوان لجوه، وأي عنوان هيركب اللي بعده بيتشال
            const tickW = axisTicks.map((t) => pdf.getTextWidth(mirror(t.text)));
            const tickL = axisTicks.map((t, i) => (t.align === 'left' ? t.x : t.align === 'right' ? t.x - tickW[i] : t.x - tickW[i] / 2));
            const keepTick = axisTicks.map(() => true);
            let nextLeft = Infinity;
            for (let i = axisTicks.length - 1; i >= 0; i -= 1) {
                if (tickL[i] + tickW[i] > nextLeft - 1) { keepTick[i] = false; continue; }
                nextLeft = tickL[i];
            }
            axisTicks.forEach((t, i) => { if (keepTick[i]) T(pdf, t.text, t.x, TOP + 7, t.align); });
            part.forEach((row, r) => {
                const y0 = yAt[r];
                if (row.kind === 'group') {
                    pdf.setFillColor(238, 240, 245); pdf.rect(MX, y0 - 4.2, W - 2 * MX, 7.2, 'F');
                    pdf.setFillColor(row.color); pdf.rect(MX + 0.6, y0 - 3.2, 2.8, 2.8, 'F');
                    font(true, 9, INK); T(pdf, `${row.w} ${row.label}`, MX + nameW - 1, y0 + 1);
                    return;
                }
                const { it, lines } = row; const rh = rowH(lines);
                font(false, 8.5, INK);
                lines.forEach((ln, li) => T(pdf, ln, MX + nameW - 1, y0 + (lines.length > 1 ? li * 4.4 : 1.4)));
                font(false, 8, MUTE);
                T(pdf, `${it.dur}`, MX + nameW + durW / 2, y0 + 1.4, 'center');
                T(pdf, sOf(it), MX + nameW + durW + dtW / 2, y0 + 1.4, 'center');
                T(pdf, eOf(it), MX + nameW + durW + dtW + dtW / 2, y0 + 1.4, 'center');
                if (it.milestone) {
                    // المعلم بيترسم معيّن أخضر على تاريخ بدايته زي المرجع
                    const cx = xOf(it.es); const cy = y0 - 0.4; const rr = 2.1;
                    pdf.setFillColor(MS_GREEN);
                    pdf.triangle(cx, cy - rr, cx - rr, cy, cx + rr, cy, 'F');
                    pdf.triangle(cx, cy + rr, cx - rr, cy, cx + rr, cy, 'F');
                    return;
                }
                const bxL = xOf(it.es); const bw = Math.max(0.9, (Math.max(1, it.ef - it.es) / total) * gw);
                pdf.setFillColor(it.critical ? RED : (pcol.get(it.id) || BLUE)); pdf.roundedRect(bxL, y0 - 2.6, bw, Math.min(4.6, rh - 3), 1, 1, 'F');
            });
            // خط «اليوم» الأحمر المتقطع لو النهارده جوه مدة المشروع
            if (todayIdx >= 0 && todayIdx <= total) {
                const x = xOf(todayIdx);
                pdf.setDrawColor(RED); pdf.setLineWidth(0.5);
                const dash = (pdf as unknown as { setLineDashPattern?: (p: number[], o: number) => void }).setLineDashPattern;
                if (dash) { dash.call(pdf, [1.4, 1.2], 0); }
                pdf.line(x, TOP + 8, x, yEnd + 1);
                if (dash) { dash.call(pdf, [], 0); }
                pdf.setLineWidth(0.2);
                font(true, 7, RED); T(pdf, 'اليوم', x, yEnd + 3, 'center');
            }
            // أسهم العلاقات بين البنود الظاهرة في نفس الصفحة (FS/SS تدخل يمين الشريط، FF/SF تدخل شماله)
            const rowOf = new Map<string, number>(); part.forEach((row, r) => { if (row.kind === 'item') rowOf.set(row.it.id, r); });
            part.forEach((row) => {
                if (row.kind !== 'item') return;
                const it = row.it;
                const r2 = rowOf.get(it.id);
                if (r2 === undefined) return;
                (it.preds || []).forEach((pred) => {
                    const pr = rowOf.get(pred.id);
                    if (pr === undefined) return;
                    const srcRow = part[pr]; if (srcRow.kind !== 'item') return;
                    const src = srcRow.it;
                    const lt = pred.type || 'FS';
                    const x1 = lt === 'SS' || lt === 'SF' ? xOf(src.es) : xOf(src.ef);
                    const x2 = lt === 'FF' || lt === 'SF' ? xOf(it.ef) : xOf(it.es);
                    // الزمن من الشمال لليمين: FS/SS تدخل الشريط من شماله، FF/SF من يمينه
                    const enterLeft = lt === 'FS' || lt === 'SS';
                    const mid = enterLeft ? x2 - 2.2 : x2 + 2.2;
                    const hot = src.critical && it.critical;
                    const colr = hot ? RED : '#8b96ab';
                    pdf.setDrawColor(colr); pdf.setLineWidth(0.35);
                    pdf.line(x1, yAt[pr] - 0.4, mid, yAt[pr] - 0.4);
                    pdf.line(mid, yAt[pr] - 0.4, mid, yAt[r2] - 0.4);
                    pdf.line(mid, yAt[r2] - 0.4, x2, yAt[r2] - 0.4);
                    pdf.setFillColor(colr);
                    const d = enterLeft ? -1 : 1;
                    pdf.triangle(x2, yAt[r2] - 0.4, x2 + d * 1.8, yAt[r2] - 1.5, x2 + d * 1.8, yAt[r2] + 0.7, 'F');
                });
            });
            pdf.setLineWidth(0.2);
            note('الأحمر: مسار حرج · كل لون: مرحلة من مراحل المشروع · المعيّن الأخضر: معلم · المتقطع الأحمر: اليوم · الأسهم: علاقات التبعية · الأسماء مختصرة والكامل في جدول البنود', yEnd + 6);
        });
    }
    if (sections.includes('critical')) {
        const crit = items.filter((it) => it.critical); const parts = chunk(crit, 19);
        parts.forEach((part, i) => { progress('بيكتب المسار الحرج…'); newPage(`المسار الحرج (${i + 1}/${parts.length})`); table([{ h: 'الرمز', w: 8 }, { h: 'البند', w: 44 }, { h: 'المدة', w: 8, al: 'center' }, { h: 'البداية', w: 14, al: 'center' }, { h: 'النهاية', w: 14, al: 'center' }], part.map((it) => [it.code, it.name, it.dur, sOf(it), eOf(it)]), TOP, () => true); });
    }
    const bucket = Math.max(1, Math.ceil(an.total / 70));
    const bk = (v: number[]) => { const o: number[] = []; for (let i = 0; i < v.length; i += bucket) o.push(Math.max(...v.slice(i, i + bucket))); return o; };
    if (sections.includes('resources')) {
        progress('بيرسم العمالة…'); newPage('العمالة والمعدات');
        let y = stats([['ذروة العمالة', `${an.peakWorkers} عامل`], ['يوم الذروة', dOf(an.peakDay)], ['إجمالي عامل/يوم', money(an.manDays)], ['ذروة المعدات', an.peakEquip]], TOP);
        const rt = [0, 1, 2, 3, 4].map((k) => dOf(Math.round(((bk(an.workers).length - 1) * k) / 4) * bucket));
        bars(bk(an.workers), y + 8, an.peakEquip > 0 ? 50 : 100, BLUE, 'العمالة', undefined, rt);
        if (an.peakEquip > 0) bars(bk(an.equip), y + 76, 50, '#e36d42', 'المعدات', undefined, rt);
    }
    if (sections.includes('scurve')) {
        progress('بيرسم منحنى S…'); newPage('منحنى S');
        const y = stats([[`المخطط حتى ${dmy(an.statusDate)}`, `${an.plannedNow.toFixed(1)}%`], ['الفعلي', `${an.actualNow.toFixed(1)}%`], ['SPI', an.plannedNow > 0 ? an.spi.toFixed(2) : '-'], ['بنود متأخرة', an.late]], TOP);
        const x0 = MX + 14; const w = W - MX - x0; const h = 100; const y0 = y + 8; const n = an.cum.length;
        pdf.setDrawColor(LINE); pdf.line(x0, y0 + h, x0 + w, y0 + h); pdf.line(x0, y0, x0, y0 + h);
        font(false, 8, MUTE); T(pdf, '100%', x0 - 1, y0 + 2); T(pdf, '0%', x0 - 1, y0 + h);
        [0, 1, 2, 3, 4].forEach((k) => { const idx = Math.round(((n - 1) * k) / 4); T(pdf, dOf(idx), x0 + (w * k) / 4, y0 + h + 5, 'center'); });
        pdf.setDrawColor(BLUE); pdf.setLineWidth(0.7);
        for (let i = 1; i < n; i += Math.max(1, Math.floor(n / 150))) { const j = Math.max(0, i - Math.max(1, Math.floor(n / 150))); pdf.line(x0 + (w * j) / (n - 1), y0 + h - (an.cum[j] / 100) * h, x0 + (w * i) / (n - 1), y0 + h - (an.cum[i] / 100) * h); }
        pdf.setLineWidth(0.2);
        note('الوزن بالتكلفة لو فيه أسعار، وإلا بالمدة.', BOT + 6);
    }
    if (sections.includes('prices')) {
        const parts = chunk(items, 19);
        parts.forEach((part, i) => {
            progress('بيكتب الأسعار…'); newPage(`الأسعار وتكلفة البنود (${i + 1}/${parts.length})`);
            const yEnd = table([{ h: 'الرمز', w: 7 }, { h: 'البند', w: 34 }, { h: 'الوحدة', w: 7 }, { h: 'الكمية', w: 9, al: 'center' }, { h: 'سعر الوحدة (ج.م)', w: 13, al: 'center' }, { h: 'الإجمالي (ج.م)', w: 13, al: 'center' }, { h: 'مصدر السعر', w: 16 }],
                part.map((it) => [it.code, it.name, it.unit, it.qty, it.rate ? money(it.rate) : '-', it.rate ? money(costOf(it)) : '-', srcLabel(it)]), TOP, undefined, (k) => part[k].rateSrc === 'ai');
            if (i === parts.length - 1) { const none = c.project.items.filter((it) => !(it.rate > 0)).length; font(true, 11); T(pdf, `${none > 0 ? `إجمالي البنود المسعّرة: ${money(an.totalCost)} ج.م (${none} بند من غير سعر)` : `إجمالي التكلفة: ${money(an.totalCost)} ج.م`}`, W - MX, yEnd + 8); if (hasEst) note('الصفوف الصفراء أسعار تقديرية تلقائيًا لسوق مصر وتحتاج مراجعة.', yEnd + 14, RED); }
        });
    }
    if (sections.includes('cashflow')) {
        progress('بيكتب التدفق النقدي…'); newPage('التدفق النقدي الشهري');
        if (an.totalCost > 0) {
            const noneN = c.project.items.filter((it) => !(it.rate > 0)).length;
            const y = stats([[noneN > 0 ? `إجمالي البنود المسعّرة (${noneN} من غير سعر)` : 'إجمالي التكلفة', `${money(an.totalCost)} ج.م`], ['متوسط الصرف الشهري', money(an.totalCost / Math.max(1, an.months.length))], ['أعلى شهر', money(Math.max(...an.months.map((r) => r.cost)))]], TOP);
            bars(an.months.map((r) => r.cost), y + 8, 100, '#73a89a', 'التدفق (الأحمر: التراكمي)', an.months.map((r) => r.cum), an.months.length > 1 ? [an.months[0].label, an.months[an.months.length - 1].label] : [an.months[0].label]);
            const parts = chunk(an.months, 14);
            parts.forEach((part, i) => { newPage(`جدول التدفق النقدي (${i + 1}/${parts.length})`); table([{ h: 'الشهر', w: 12 }, { h: 'صرف الشهر (ج.م)', w: 14, al: 'center' }, { h: 'التراكمي (ج.م)', w: 14, al: 'center' }, { h: 'نسبة التراكمي', w: 10, al: 'center' }], part.map((r) => [r.label, money(r.cost), money(r.cum), `${Math.round((r.cum / an.totalCost) * 100)}%`]), TOP); });
        } else note('مفيش أسعار في المشروع، فالتدفق النقدي مش متاح.', TOP + 6, RED);
    }
    if (sections.includes('progress')) {
        const parts = chunk(items, 17);
        parts.forEach((part, i) => {
            progress('بيكتب المتابعة…'); newPage(`المتابعة: الفعلي مقابل المخطط (${i + 1}/${parts.length})`);
            let y = TOP; if (i === 0) y = stats([['تاريخ المتابعة', dmy(an.statusDate)], ['المخطط', `${an.plannedNow.toFixed(1)}%`], ['الفعلي', `${an.actualNow.toFixed(1)}%`], ['بنود متأخرة', an.late]], TOP) + 2;
            table([{ h: 'الرمز', w: 8 }, { h: 'البند', w: 40 }, { h: 'المخطط %', w: 10, al: 'center' }, { h: 'الفعلي %', w: 10, al: 'center' }, { h: 'الحالة', w: 12 }], part.map((it) => [it.code, it.name, Math.round(itemPlanned(it, an.statusIdx)), it.progress || 0, statusOf(it, c)]), y, (k) => statusOf(part[k], c).startsWith('متأخر'));
        });
    }
    // غلاف اختياري: افتراضيًا مقفول، فالمخرج الافتراضي ما بيتغيرش حرف
    if (withCover) {
        progress('بيجهّز الغلاف…');
        pdf.insertPage(1); pdf.setPage(1);
        pdf.setFillColor(243, 241, 236); pdf.rect(0, 0, W, H, 'F');
        pdf.setFillColor(31, 42, 68); pdf.rect(0, 0, W, 30, 'F');
        // مساحة الشعار: اسم التطبيق في مربع أبيض على اليمين
        if (logoData) { try { pdf.addImage(logoData, 'PNG', W - MX - 62, 5.5, 62, 62 * 332 / 1200); } catch (e) { void e; } }
        else { pdf.setFillColor(255, 255, 255); pdf.roundedRect(W - MX - 48, 6, 48, 18, 3, 3, 'F'); font(true, 13, INK); T(pdf, 'جدول', W - MX - 24, 14.5, 'center'); }
        font(false, 9, '#ffffff'); T(pdf, `تاريخ التقرير: ${today}`, MX + 55, 17, 'left');
        font(true, 22, INK); T(pdf, 'تقرير المشروع', W / 2, 68, 'center');
        font(true, 15, INK); T(pdf, fit(pdf, c.name, W - 2 * MX), W / 2, 80, 'center');
        const meta = [project.client, project.location].filter(Boolean).join(' · ');
        if (meta) { font(false, 10, MUTE); T(pdf, fit(pdf, meta, W - 2 * MX), W / 2, 89, 'center'); }
        const yc = stats([['مدة المشروع', durLabel(schedule)], ['تاريخ البداية', dmy(project.start)], ['تاريخ الانتهاء', dOf(schedule.total - 1)], ['عدد البنود', schedule.items.length], ...costPairs(project)], 108);
        font(true, 11, INK); T(pdf, 'أقسام التقرير', W - MX, yc + 8);
        font(false, 10, MUTE);
        { let x = W - MX; sections.forEach((s, i) => { const label = SEC_TITLE[s] || s; T(pdf, label, x, yc + 16); x -= pdf.getTextWidth(mirror(label)) + 2.5; if (i < sections.length - 1) { T(pdf, '·', x, yc + 16); x -= pdf.getTextWidth('·') + 2.5; } }); }
        font(false, 8, MUTE); T(pdf, 'اتولّد من تطبيق جدول — كل الحسابات اتعملت على جهازك', W / 2, H - 12, 'center');
        pdf.setTextColor(31, 42, 68);
    }
    // ترقيم الصفحات
    const total = pdf.getNumberOfPages();
    const skip = withCover ? 1 : 0;
    const bodyTotal = total - skip;
    for (let p = skip + 1; p <= total; p += 1) { pdf.setPage(p); font(false, 8, MUTE); T(pdf, 'جدول CPM من المقايسة', W - MX, H - 6); T(pdf, `${p - skip} / ${bodyTotal}`, MX, H - 6, 'left'); }
    pdf.setProperties({ title: `${c.name} - جدول CPM`, subject: 'جدول CPM', creator: 'من المقايسة لجدول زمني CPM' });
    void BOT; void TRADE_LABEL;
    return { blob: pdf.output('blob'), pages: total };
}
