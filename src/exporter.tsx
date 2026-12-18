import React from 'react';
import { effectiveHolidays } from './egHolidays';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { durText, calendarDays, dateFor, fmtISO, fmtDate, fmtFull, fmtShort, MONTH_SHORT, TRADE_LABEL, TRADE_ORDER, type Computed, type Project, type Schedule, durSplit, arBand } from './boq';
import { costOf, itemPlanned, itemStatus, money, workersOf, type Analysis } from './analysis';
import { BarChart, SCurve, type Tick } from './Charts';
import { Gantt } from './Gantt';
import { dynImport, markAppReady } from './dynload';
import { fileBase } from './filename';

export interface Ctx { name: string; project: Project; schedule: Schedule; an: Analysis; zoom?: 'week' | 'day' | 'month' }
export type SectionId = 'summary' | 'table' | 'gantt' | 'critical' | 'resources' | 'scurve' | 'prices' | 'cashflow' | 'progress';
export const SECTIONS: { id: SectionId; label: string; hint: string }[] = [
    { id: 'summary', label: 'ملخص المشروع والمؤشرات', hint: 'المدة والنهاية والمسار الحرج والتكلفة' },
    { id: 'table', label: 'الجدول الزمني التفصيلي (CPM)', hint: 'كل بند بتواريخه وسماحياته' },
    { id: 'gantt', label: 'مخطط جانت', hint: 'الرسم الزمني للبنود' },
    { id: 'critical', label: 'المسار الحرج', hint: 'البنود اللي بتحدد نهاية المشروع' },
    { id: 'resources', label: 'العمالة والمعدات', hint: 'التوزيع اليومي والذروة' },
    { id: 'scurve', label: 'منحنى S', hint: 'التقدم المخطط تراكميًا' },
    { id: 'prices', label: 'الأسعار وتكلفة البنود', hint: 'سعر الوحدة والإجمالي ومصدر السعر' },
    { id: 'cashflow', label: 'التدفق النقدي الشهري', hint: 'الصرف الشهري والتراكمي' },
    { id: 'progress', label: 'المتابعة: الفعلي مقابل المخطط', hint: 'نسب الإنجاز والبنود المتأخرة' },
];

const statusOf = (item: Computed, an: Analysis) => itemStatus(itemPlanned(item, an.statusIdx), item.progress).text;
const srcLabel = (item: Computed) => (!item.rate ? '—' : item.rateSrc === 'ai' ? 'تقديري (تلقائي)' : item.rateSrc === 'db' ? 'من قاعدة الأسعار' : item.rateSrc === 'file' ? 'من الملف' : item.rateSrc === 'manual' ? 'إدخالك أنت' : 'مصدر غير معروف');
// تواريخ التقارير يوم/شهر/سنة زي الشاشة (بدل ISO) عشان المطبوع يطابق اللي شايفه المستخدم بالظبط
const dmyf = (d: Date) => `${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()}`;
// تاريخ «النهارده» في رأس التقرير لازم يكون محلي، مش UTC
const dmyLocal = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
const dmyISO = (s: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? `${Number(m[3])}/${Number(m[2])}/${m[1]}` : s; };
// startOf/endOf بصيغة ISO عشان الإكسل بيحولها لخلايا تاريخ حقيقية بعرض يوم/شهر/سنة؛ والطباعة بتستخدم نسخة النص
const startOf = (item: Computed, c: Ctx) => fmtISO(dateFor(c.project.start, item.es, c.project.weekend));
const endOf = (item: Computed, c: Ctx) => fmtISO(dateFor(c.project.start, Math.max(item.es, item.ef - 1), c.project.weekend));
const startOfP = (item: Computed, c: Ctx) => dmyf(dateFor(c.project.start, item.es, c.project.weekend));
const endOfP = (item: Computed, c: Ctx) => dmyf(dateFor(c.project.start, Math.max(item.es, item.ef - 1), c.project.weekend));
// التقرير على بنود المشروع المخزّنة بس: المعلمان المحسوبان (بداية/تسليم) مش صفوف في الشاشة،
 // فمينفعش يظهروا في الطباعة/الإكسل/الأسعار ويزوّدوا العدد والتكلفة عن اللي شايفه المستخدم.
const sortedItems = (c: Ctx) => { const stored = new Set(c.project.items.map((item) => item.id)); return c.schedule.items.filter((item) => stored.has(item.id)).slice().sort((a, b) => a.es - b.es || a.stage - b.stage); };
const hasEstimates = (c: Ctx) => c.schedule.items.some((item) => (item.rate || 0) > 0 && item.rateSrc !== 'file' && item.rateSrc !== 'manual');

// نفس قاعدة التحليل: أي رقم فعلي مش مسجّل بيتعرض «غير مسجل» — مش صفر
const progressRecorded = (p: Project) => p.items.some((it) => (it.progress || 0) > 0);

function chartData(an: Analysis, project: Project) {
    const bucket = Math.max(1, Math.ceil(an.total / 70));
    const bucketed = (values: number[]) => { const out: number[] = []; for (let i = 0; i < values.length; i += bucket) out.push(Math.max(...values.slice(i, i + bucket))); return out; };
    const slots = Math.max(1, Math.ceil(an.total / bucket));
    const wanted = Math.min(5, slots);
    const dayTicks: Tick[] = [];
    for (let k = 0; k < wanted; k += 1) {
        const i = wanted === 1 ? 0 : Math.round((k * (slots - 1)) / (wanted - 1));
        dayTicks.push({ i, label: MONTH_SHORT[dateFor(project.start, Math.min(an.total - 1, i * bucket), project.weekend).getUTCMonth()] });
    }
    const sTicks: Tick[] = [];
    for (let k = 0; k < wanted; k += 1) {
        const i = wanted === 1 ? 0 : Math.round((k * (an.total - 1)) / (wanted - 1));
        sTicks.push({ i, label: String(dateFor(project.start, Math.min(an.total - 1, i), project.weekend).getUTCDate()) });
    }
    const monthTicks: Tick[] = an.months.map((row, i) => ({ i, label: `${Number(row.key.slice(5))}/${row.key.slice(2, 4)}` }))
        .filter((_, i, all) => all.length <= 8 || i % Math.ceil(all.length / 8) === 0);
    return { bucketed, dayTicks, sTicks, monthTicks, bucket };
}

// ---------- render a React node offscreen to a canvas ----------
async function renderCanvas(node: React.ReactElement, width: number, scale = 2): Promise<HTMLCanvasElement> {
    const html2canvas = (await dynImport(() => import('html2canvas'))).default;
    const host = document.createElement('div');
    host.className = 'boq-print';
    host.setAttribute('dir', 'rtl');
    host.style.cssText = `position:fixed;left:-30000px;top:0;width:${width}px;background:#fff;direction:rtl;`;
    document.body.appendChild(host);
    const root = createRoot(host);
    flushSync(() => root.render(node));
    try { await (document as any).fonts.ready; } catch (e) { /* ignore */ }
    await new Promise((resolve) => setTimeout(resolve, 260));
    const canvas = await html2canvas(host, { scale, backgroundColor: '#ffffff', logging: false, useCORS: true });
    root.unmount();
    host.remove();
    return canvas;
}

function save(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000);
}
const safeName = (name: string) => (name || 'مشروع').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60);
// اسم الملف لاتيني آمن: المتصفحات بتلخبط أسماء عربية في التنزيل، والعميل بيحتاج اسم واضح
// اسم لاتيني من اسم المشروع: العربي كله بيرجع project (المتصفحات بتلخبط الأسماء العربية)
const slugOf = (name: string) => fileBase(name);
const stamp = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// ---------- XLSX ----------
export async function exportXlsx(c: Ctx, sections: SectionId[], progress: (text: string) => void): Promise<{ filename: string; bytes: number }> {
    const mod: any = await dynImport(() => import('exceljs'));
    const ExcelJS = mod.default || mod;
    const wb = new ExcelJS.Workbook();
    wb.creator = 'مقايسة → جدول CPM';
    wb.created = new Date();
    const { schedule, project, an } = c;
    const has = (id: SectionId) => sections.includes(id);
    const NAVY = 'FF1F2A44';
    const view = (extra: object = {}) => [{ rightToLeft: true, showGridLines: false, ...extra }];
    const head = (ws: any, row: number) => {
        const r = ws.getRow(row);
        r.height = 24;
        r.eachCell((cell: any) => {
            cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, name: 'Arial', size: 11 };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
            cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true, readingOrder: 'rtl' };
            cell.border = { bottom: { style: 'thin', color: { argb: 'FFD5D1C6' } } };
        });
    };
    const body = (ws: any, from: number, to: number, opts: { zebra?: boolean } = {}) => {
        for (let r = from; r <= to; r += 1) {
            ws.getRow(r).eachCell({ includeEmpty: true }, (cell: any) => {
                cell.font = { name: 'Arial', size: 10, ...(cell.font || {}) };
                cell.alignment = { vertical: 'middle', readingOrder: 'rtl', horizontal: cell.alignment && cell.alignment.horizontal ? cell.alignment.horizontal : undefined, wrapText: false };
                cell.border = { bottom: { style: 'hair', color: { argb: 'FFD5D1C6' } } };
                if (opts.zebra && r % 2 === 0 && !cell.fill) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF7F5F0' } };
            });
        }
    };
    const title = (ws: any, text: string, cols: number) => {
        ws.mergeCells(1, 1, 1, cols);
        const cell = ws.getCell(1, 1);
        cell.value = text;
        cell.font = { bold: true, size: 14, name: 'Arial', color: { argb: NAVY } };
        cell.alignment = { horizontal: 'right', vertical: 'middle', readingOrder: 'rtl' };
        ws.getRow(1).height = 28;
    };
    const items = sortedItems(c);
    const cd = chartData(an, project);
    const addImage = async (ws: any, node: React.ReactElement, col: number, row: number, width: number) => {
        const canvas = await renderCanvas(node, width, 2);
        const id = wb.addImage({ base64: canvas.toDataURL('image/png'), extension: 'png' });
        ws.addImage(id, { tl: { col, row }, ext: { width, height: Math.round((canvas.height / canvas.width) * width) } });
    };

    if (has('summary')) {
        progress('بيجهّز ورقة الملخص…');
        const ws = wb.addWorksheet('الملخص', { views: view() });
        ws.columns = [{ width: 34 }, { width: 40 }];
        title(ws, `ملخص المشروع: ${c.name}`, 2);
        const rows: [string, string | number][] = [
            ['تاريخ البداية', fmtISO(parseISO(project.start))],
            ['تاريخ الانتهاء', fmtISO(dateFor(project.start, Math.max(0, schedule.total - 1), project.weekend))],
            ['مدة المشروع (يوم)', durSplit(project, schedule).cal],
            ['منها (يوم عمل)', durSplit(project, schedule).work],
            ['عدد البنود', schedule.itemCount ?? items.length],
            ['البنود الحرجة', schedule.criticalIds.length],
            ['ذروة العمالة (عامل)', an.peakWorkers],
            ['إجمالي عامل/يوم', Math.round(an.manDays)],
            [project.items.some((it) => !(it.rate > 0)) ? `إجمالي البنود المسعّرة (ج.م) — ${project.items.filter((it) => !(it.rate > 0)).length} بند من غير سعر` : 'إجمالي التكلفة (ج.م)', Math.round(an.totalCost)],
            [`المخطط حتى ${an.statusDate} (%)`, +an.plannedNow.toFixed(1)],
            ['الفعلي (%)', progressRecorded(project) ? +an.actualNow.toFixed(1) : 'غير مسجل'],
            ['مؤشر الأداء SPI', progressRecorded(project) && an.plannedNow > 0 ? +an.spi.toFixed(2) : '—'],
            ['الإجازات الأسبوعية', project.weekend.map((d) => ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][d]).join(' و ')],
            ['إجازات رسمية مضافة (شاملة التقويم المصري المفعّل)', effectiveHolidays(project).length],
        ];
        rows.forEach((row, i) => { ws.getRow(3 + i).values = row; ws.getCell(3 + i, 1).font = { bold: true, name: 'Arial' }; ws.getCell(3 + i, 2).alignment = { horizontal: 'right' }; });
        body(ws, 3, 2 + rows.length);
        if (hasEstimates(c)) { ws.getCell(4 + rows.length, 1).value = 'تنبيه: بعض الأسعار تقديرية (مش مؤكدة من الملف أو تعديل يدوي) وتحتاج مراجعتك.'; ws.getCell(4 + rows.length, 1).font = { color: { argb: 'FFD62839' }, name: 'Arial', bold: true }; }
    }

    if (has('table')) {
        progress('بيجهّز الجدول التفصيلي…');
        const ws = wb.addWorksheet('الجدول الزمني', { views: view({ state: 'frozen', ySplit: 1, xSplit: 0 }) });
        ws.columns = [{ header: 'الرمز', width: 9 }, { header: 'البند', width: 46 }, { header: 'الوحدة', width: 9 }, { header: 'الكمية', width: 11 }, { header: 'المدة (يوم)', width: 10 }, { header: 'البداية', width: 12 }, { header: 'النهاية', width: 12 }, { header: 'أبكر بداية ES', width: 7 }, { header: 'أبكر نهاية EF', width: 7 }, { header: 'أخر بداية LS', width: 7 }, { header: 'أخر نهاية LF', width: 7 }, { header: 'السماحية الكلية TF', width: 7 }, { header: 'السماحية الحرة (الفلوت الحر) FF', width: 7 }, { header: 'حرج Critical', width: 7 }, { header: 'السوابق', width: 26 }];
        const codeOf = new Map(schedule.items.map((item) => [item.id, item.code || item.name] as [string, string]));
        items.forEach((item) => ws.addRow([item.code, item.name, item.unit, item.qty, item.dur, startOf(item, c), endOf(item, c), item.es, item.ef, item.ls, item.lf, item.tf, item.ff, item.critical ? 'نعم' : 'لا', (item.preds || []).map((p) => `${codeOf.get(p.id) || ''} ${p.type}${p.lag ? `+${p.lag}` : ''}`).join('، ')]));
        head(ws, 1);
        body(ws, 2, items.length + 1, { zebra: true });
        items.forEach((item, i) => { if (item.critical) ws.getRow(i + 2).eachCell((cell: any) => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFBE3E5' } }; }); ws.getCell(i + 2, 4).numFmt = '#,##0.##'; });
        ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 15 } };
    }

    if (has('gantt')) {
        progress('بيرسم جانت في الإكسل…');
        const ws = wb.addWorksheet('جانت', { views: view({ state: 'frozen', ySplit: 2, xSplit: 2 }) });
        const step = Math.max(1, Math.ceil(schedule.total / 120));
        const cols = Math.ceil(schedule.total / step);
        ws.getColumn(1).width = 8; ws.getColumn(2).width = 52;
        ws.getCell(1, 1).value = 'الرمز'; ws.getCell(1, 2).value = 'البند';
        for (let k = 0; k < cols; k += 1) {
            ws.getColumn(3 + k).width = 3.2;
            ws.getCell(1, 3 + k).value = k % Math.max(1, Math.round(10 / step)) === 0 ? fmtDate(dateFor(project.start, Math.min(schedule.total - 1, k * step), project.weekend)) : '';
            ws.getCell(1, 3 + k).alignment = { textRotation: 90, horizontal: 'center', vertical: 'bottom' };
        }
        ws.getRow(1).height = 52;
        ws.getCell(2, 1).value = step > 1 ? `كل خانة = ${step} أيام عمل` : 'كل خانة = يوم عمل';
        head(ws, 1);
        let r = 3;
        TRADE_ORDER.forEach((trade) => {
            const rows = items.filter((item) => item.trade === trade);
            if (!rows.length) return;
            ws.getCell(r, 2).value = TRADE_LABEL[trade];
            for (let k = 1; k <= 2 + cols; k += 1) ws.getCell(r, k).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFEBE3' } };
            ws.getCell(r, 2).font = { bold: true, name: 'Arial' };
            r += 1;
            rows.forEach((item) => {
                ws.getCell(r, 1).value = item.code;
                ws.getCell(r, 2).value = item.name;
                ws.getCell(r, 1).font = { name: 'Arial', size: 9 }; ws.getCell(r, 2).font = { name: 'Arial', size: 10 };
                ws.getCell(r, 2).alignment = { wrapText: true, vertical: 'middle', horizontal: 'right', readingOrder: 'rtl' };
                ws.getCell(r, 1).alignment = { vertical: 'middle', horizontal: 'center' };
                ws.getRow(r).height = 34;
                const from = Math.floor(item.es / step);
                const to = Math.floor(Math.max(item.es, item.ef - 1) / step);
                for (let k = from; k <= to; k += 1) ws.getCell(r, 3 + k).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: item.critical ? 'FFD62839' : 'FF5C76AD' } };
                r += 1;
            });
        });
        ws.getCell(r + 1, 2).value = 'الأحمر = بند على المسار الحرج، الأزرق = بند عادي.';
    }

    if (has('critical')) {
        progress('بيجهّز المسار الحرج…');
        const ws = wb.addWorksheet('المسار الحرج', { views: view({ state: 'frozen', ySplit: 1 }) });
        ws.columns = [{ header: 'الرمز', width: 9 }, { header: 'البند', width: 46 }, { header: 'المدة (يوم)', width: 11 }, { header: 'البداية', width: 12 }, { header: 'النهاية', width: 12 }];
        items.filter((item) => item.critical).forEach((item) => ws.addRow([item.code, item.name, item.dur, startOf(item, c), endOf(item, c)]));
        head(ws, 1);
        body(ws, 2, ws.rowCount, { zebra: true });
    }

    if (has('resources')) {
        progress('بيجهّز العمالة والمعدات…');
        const ws = wb.addWorksheet('العمالة والمعدات', { views: view({ state: 'frozen', ySplit: 1 }) });
        ws.columns = [{ header: 'من يوم', width: 12 }, { header: 'التاريخ', width: 13 }, { header: 'عمالة (ذروة الفترة)', width: 20 }, { header: 'معدات (ذروة الفترة)', width: 20 }];
        const w = cd.bucketed(an.workers); const e = cd.bucketed(an.equip);
        w.forEach((v, i) => ws.addRow([i * cd.bucket + 1, fmtISO(dateFor(project.start, Math.min(an.total - 1, i * cd.bucket), project.weekend)), v, e[i] || 0]));
        head(ws, 1);
        body(ws, 2, ws.rowCount, { zebra: true });
        ws.getCell(1, 6).value = `ذروة العمالة ${an.peakWorkers} عامل · إجمالي ${money(an.manDays)} عامل/يوم`;
        ws.getCell(1, 6).font = { bold: true, name: 'Arial' };
        progress('بيرسم رسم العمالة…');
        await addImage(ws, <div className="boq-xl-chart"><BarChart values={w} ticks={cd.dayTicks} color="#5c76ad" label="العمالة" /></div>, 5, 2, 640);
        if (an.peakEquip > 0) await addImage(ws, <div className="boq-xl-chart"><BarChart values={e} ticks={cd.dayTicks} color="#e36d42" label="المعدات" /></div>, 5, 18, 640);
    }

    if (has('scurve')) {
        progress('بيجهّز منحنى S…');
        const ws = wb.addWorksheet('منحنى S', { views: view({ state: 'frozen', ySplit: 1 }) });
        ws.columns = [{ header: 'يوم العمل', width: 11 }, { header: 'التاريخ', width: 13 }, { header: 'الإنجاز المخطط التراكمي %', width: 26 }];
        if (schedule.cycle) {
            ws.addRow(['—', '—', 'منحنى S متوقف: في الجدول حلقة مقفولة في العلاقات، وأي رقم هنا كاذب — صلّح العلاقات والمنحنى هيرجع']);
            head(ws, 1);
        } else {
            const stepS = Math.max(1, Math.ceil(an.total / 150));
            for (let d = 0; d < an.total; d += stepS) ws.addRow([d + 1, fmtISO(dateFor(project.start, d, project.weekend)), +an.cum[d].toFixed(2)]);
            head(ws, 1);
            body(ws, 2, ws.rowCount, { zebra: true });
            progress('بيرسم منحنى S…');
            await addImage(ws, <div className="boq-xl-chart"><SCurve cum={an.cum} ticks={cd.sTicks} statusIdx={an.statusIdx} actual={an.actualNow} planned={an.plannedNow} hasActual={progressRecorded(project)} /></div>, 4, 1, 640);
        }
    }

    if (has('prices')) {
        progress('بيجهّز الأسعار…');
        const ws = wb.addWorksheet('الأسعار والتكلفة', { views: view({ state: 'frozen', ySplit: 1 }) });
        ws.columns = [{ header: 'الرمز', width: 9 }, { header: 'البند', width: 46 }, { header: 'الوحدة', width: 9 }, { header: 'الكمية', width: 12 }, { header: 'سعر الوحدة (ج.م)', width: 18 }, { header: 'الإجمالي (ج.م)', width: 18 }, { header: 'مصدر السعر', width: 22 }];
        items.forEach((item, i) => ws.addRow([item.code, item.name, item.unit, item.qty, item.rate || 0, { formula: `D${i + 2}*E${i + 2}+${Math.round(item.extraCost || 0)}`, result: Math.round(costOf(item)) }, srcLabel(item)]));
        const last = items.length + 1;
        ws.addRow(['', 'الإجمالي', '', '', '', { formula: `SUM(F2:F${last})`, result: Math.round(an.totalCost) }, '']);
        head(ws, 1);
        body(ws, 2, last + 1, { zebra: true });
        for (let r = 2; r <= last + 1; r += 1) { ws.getCell(r, 4).numFmt = '#,##0.##'; ws.getCell(r, 5).numFmt = '#,##0.00'; ws.getCell(r, 6).numFmt = '#,##0'; }
        ws.getRow(last + 1).font = { bold: true, name: 'Arial' };
        items.forEach((item, i) => { if (item.rateSrc === 'ai') ws.getCell(i + 2, 5).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF3C4' } }; });
        if (hasEstimates(c)) ws.getCell(last + 3, 2).value = 'الخانات الصفراء أسعار تقديرية (مش مؤكدة من الملف أو تعديل يدوي)، راجعها قبل الاعتماد.';
    }

    if (has('cashflow')) {
        progress('بيجهّز التدفق النقدي…');
        const ws = wb.addWorksheet('التدفق النقدي', { views: view({ state: 'frozen', ySplit: 1 }) });
        ws.columns = [{ header: 'الشهر', width: 18 }, { header: 'صرف الشهر (ج.م)', width: 20 }, { header: 'التراكمي (ج.م)', width: 20 }, { header: 'نسبة التراكمي %', width: 16 }];
        an.months.forEach((row) => ws.addRow([row.label, Math.round(row.cost), Math.round(row.cum), an.totalCost > 0 ? Math.round((row.cum / an.totalCost) * 100) : 0]));
        head(ws, 1);
        body(ws, 2, ws.rowCount, { zebra: true });
        for (let r = 2; r <= ws.rowCount; r += 1) { ws.getCell(r, 2).numFmt = '#,##0'; ws.getCell(r, 3).numFmt = '#,##0'; }
        if (an.totalCost > 0) { progress('بيرسم التدفق النقدي…'); await addImage(ws, <div className="boq-xl-chart"><BarChart values={an.months.map((row) => row.cost)} ticks={cd.monthTicks} color="#73a89a" label="التدفق" line={an.months.map((row) => row.cum)} lineColor="#d62839" lineLabel="التراكمي" /></div>, 5, 1, 640); }
        else ws.getCell(ws.rowCount + 2, 1).value = 'مفيش أسعار في المشروع، فالتدفق النقدي فاضي.';
    }

    if (has('progress')) {
        progress('بيجهّز المتابعة…');
        const ws = wb.addWorksheet('المتابعة', { views: view({ state: 'frozen', ySplit: 1 }) });
        ws.columns = [{ header: 'الرمز', width: 9 }, { header: 'البند', width: 46 }, { header: 'المخطط %', width: 12 }, { header: 'الفعلي %', width: 12 }, { header: 'الفرق %', width: 11 }, { header: 'الحالة', width: 14 }];
        items.forEach((item) => { const p = Math.round(itemPlanned(item, an.statusIdx)); ws.addRow([item.code, item.name, p, item.progress || 0, (item.progress || 0) - p, statusOf(item, an)]); });
        head(ws, 1);
        body(ws, 2, ws.rowCount, { zebra: true });
        ws.getCell(1, 8).value = `تاريخ المتابعة: ${an.statusDate}`; ws.getCell(1, 9).value = `مخطط ${an.plannedNow.toFixed(1)}% / فعلي ${progressRecorded(project) ? `${an.actualNow.toFixed(1)}%` : 'غير مسجل'}`;
    }

    // التواريخ خلايا تاريخ حقيقية بصيغة يوم/شهر/سنة (مش نص)
    wb.eachSheet((ws: any) => ws.eachRow((row: any) => row.eachCell((cell: any) => {
        if (typeof cell.value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(cell.value)) { cell.value = parseISO(cell.value); cell.numFmt = 'dd/mm/yyyy'; cell.alignment = { ...(cell.alignment || {}), horizontal: 'center' }; }
    })));
    progress('بيكتب ملف الإكسل…');
    const buffer: ArrayBuffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const filename = `gadwal-${slugOf(c.name)}-${stamp()}.xlsx`;
    save(blob, filename);
    return { filename, bytes: blob.size };
}

function parseISO(value: string): Date {
    const parts = value.split('-').map(Number);
    return new Date(Date.UTC(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1));
}

// ---------- PDF ----------
const PW = 1123;
const PH = 794;

function Page({ title, sub, n, total, children }: { title: string; sub: string; n: number; total: number; children?: React.ReactNode }) {
    return <div className="boq-pg" style={{ width: PW, height: PH }}>
        <div className="boq-pg-head"><b>{title}</b><span>{sub}</span></div>
        <div className="boq-pg-body">{children}</div>
        <div className="boq-pg-foot"><span dir="ltr">{n} / {total}</span><span>جدول CPM من المقايسة</span></div>
    </div>;
}

function chunk<T>(list: T[], size: number): T[][] {
    const out: T[][] = [];
    for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
    return out.length ? out : [[]];
}

function Tbl({ cols, rows, cls }: { cols: string[]; rows: (string | number)[][]; cls?: (i: number) => string }) {
    return <table className="boq-pt"><thead><tr>{cols.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={i} className={cls ? cls(i) : ''}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody></table>;
}

function Stat({ label, value, tone }: { label: string; value: string | number; tone?: string }) {
    return <div className={`boq-pstat ${tone || ''}`}><span>{label}</span><b>{value}</b></div>;
}

export function buildPages(c: Ctx, sections: SectionId[]): { title: string; body: React.ReactNode }[] {
    // بنود من غير سعر: أي رقم تكلفة في التقرير لازم يقول إنه جزئي
    const unpriced = c.project.items.filter((it) => costOf(it) <= 0).length;
    const { schedule, project, an } = c;
    const has = (id: SectionId) => sections.includes(id);
    const items = sortedItems(c);
    const cd = chartData(an, project);
    const pages: { title: string; body: React.ReactNode }[] = [];
    const ROWS = 17;
    if (has('summary')) {
        const crit = items.filter((item) => item.critical);
        pages.push({
            title: 'ملخص المشروع',
            body: <>
                <div className="boq-pgrid">
                    <Stat label="مدة المشروع" value={durText(project, schedule)} tone="red" />
                    <Stat label="تاريخ البداية" value={fmtFull(parseISO(project.start))} />
                    <Stat label="تاريخ الانتهاء" value={fmtFull(dateFor(project.start, Math.max(0, schedule.total - 1), project.weekend))} />
                    <Stat label="عدد البنود" value={schedule.itemCount ?? items.length} />
                    <Stat label="البنود الحرجة" value={schedule.criticalIds.length} tone="red" />
                    <Stat label="ذروة العمالة" value={`${an.peakWorkers} عامل`} />
                    <Stat label="إجمالي التكلفة" value={an.totalCost > 0 ? `${money(an.totalCost)} ج.م` : 'لا يوجد أسعار'} />
                    <Stat label={`المخطط حتى ${dmyISO(an.statusDate)}`} value={`${an.plannedNow.toFixed(1)}%`} />
                    <Stat label="الفعلي" value={progressRecorded(project) ? `${an.actualNow.toFixed(1)}%` : 'غير مسجل'} />
                </div>
                {hasEstimates(c) && <div className="boq-pwarn">بعض الأسعار تقديرية (مش مؤكدة من الملف أو تعديل يدوي) ولازم تتراجع قبل الاعتماد.</div>}
                <h3 className="boq-ph3">أهم بنود المسار الحرج{crit.length > 8 ? ` (أول 8 من ${crit.length})` : ` (${crit.length})`}</h3>
                <Tbl cols={['الرمز', 'البند', 'المدة (يوم)', 'البداية', 'النهاية']} rows={crit.slice(0, 8).map((item) => [item.code, item.name, item.dur, startOfP(item, c), endOfP(item, c)])} />
            </>,
        });
    }
    if (has('table')) {
        chunk(items, ROWS).forEach((part, i, all) => pages.push({
            title: `الجدول الزمني التفصيلي (${i + 1}/${all.length})`,
            body: <Tbl cols={['الرمز', 'البند', 'الوحدة', 'الكمية', 'المدة (يوم)', 'البداية', 'النهاية', 'أبكر بداية ES', 'أبكر نهاية EF', 'أخر بداية LS', 'أخر نهاية LF', 'السماحية الكلية TF', 'السماحية الحرة (الفلوت الحر) FF']} rows={part.map((item) => [item.code, item.name, item.unit, item.qty, item.dur, startOfP(item, c), endOfP(item, c), item.es, item.ef, item.ls, item.lf, item.tf, item.ff])} cls={(k) => (part[k].critical ? 'is-crit' : '')} />,
        }));
    }
    if (has('gantt')) {
        const byTrade = TRADE_ORDER.flatMap((trade) => items.filter((item) => item.trade === trade));
        chunk(byTrade, 14).forEach((part, i, all) => pages.push({
            title: `مخطط جانت (${i + 1}/${all.length})`,
            body: <div className="boq-pgantt"><Gantt schedule={{ ...schedule, items: part }} project={project} openId={null} fit zoom={c.zoom || 'week'} todayIndex={-1} onPick={() => undefined} onPin={() => undefined} onDuration={() => undefined} /><div className="boq-pcap">الأحمر: مسار حرج · الأزرق: بند عادي</div></div>,
        }));
    }
    if (has('critical')) {
        const crit = items.filter((item) => item.critical);
        chunk(crit, ROWS).forEach((part, i, all) => pages.push({
            title: `المسار الحرج (${i + 1}/${all.length})`,
            body: <Tbl cols={['الرمز', 'البند', 'المدة (يوم)', 'البداية', 'النهاية']} rows={part.map((item) => [item.code, item.name, item.dur, startOfP(item, c), endOfP(item, c)])} cls={() => 'is-crit'} />,
        }));
    }
    if (has('resources')) {
        pages.push({
            title: 'العمالة والمعدات',
            body: <>
                <div className="boq-pgrid is-4"><Stat label="ذروة العمالة" value={`${an.peakWorkers} عامل`} /><Stat label="يوم الذروة" value={fmtShort(dateFor(project.start, an.peakDay, project.weekend))} /><Stat label="إجمالي عامل/يوم" value={money(an.manDays)} /><Stat label="ذروة المعدات" value={an.peakEquip} /></div>
                <BarChart values={cd.bucketed(an.workers)} ticks={cd.dayTicks} color="#5c76ad" label="العمالة" />
                {an.peakEquip > 0 && <BarChart values={cd.bucketed(an.equip)} ticks={cd.dayTicks} color="#e36d42" label="المعدات" />}
            </>,
        });
    }
    if (has('scurve')) {
        pages.push({
            title: 'منحنى S',
            body: <>
                {schedule.cycle ? <>
                    <div className="boq-pcap">منحنى S متوقف: في الجدول حلقة مقفولة في العلاقات، وأي رقم هنا كاذب — صلّح العلاقات من «العلاقات ← مراجعة المقترحات» والمنحنى هيرجع.</div>
                </> : <>
                    <div className="boq-pgrid is-4"><Stat label={`المخطط حتى ${dmyISO(an.statusDate)}`} value={`${an.plannedNow.toFixed(1)}%`} /><Stat label="الفعلي" value={progressRecorded(project) ? `${an.actualNow.toFixed(1)}%` : 'غير مسجل'} /><Stat label="SPI" value={progressRecorded(project) && an.plannedNow > 0 ? an.spi.toFixed(2) : '—'} /><Stat label="بنود متأخرة" value={an.late} /></div>
                    <SCurve cum={an.cum} ticks={cd.sTicks} statusIdx={an.statusIdx} actual={an.actualNow} planned={an.plannedNow} hasActual={progressRecorded(project)} />
                    <div className="boq-pcap">الوزن بالتكلفة لو فيه أسعار، وإلا بالمدة.</div>
                </>}
            </>,
        });
    }
    if (has('prices')) {
        const parts = chunk(items, ROWS);
        parts.forEach((part, i, all) => pages.push({
            title: `الأسعار وتكلفة البنود (${i + 1}/${all.length})`,
            body: <>
                <Tbl cols={['الرمز', 'البند', 'الوحدة', 'الكمية', 'سعر الوحدة (ج.م)', 'الإجمالي (ج.م)', 'مصدر السعر']} rows={part.map((item) => [item.code, item.name, item.unit, item.qty, item.rate ? money(item.rate) : '—', costOf(item) > 0 ? money(costOf(item)) : '—', srcLabel(item)])} cls={(k) => (part[k].rateSrc === 'ai' ? 'is-est' : '')} />
                {i === all.length - 1 && <div className="boq-ptotal">إجمالي التكلفة: {money(an.totalCost)} ج.م</div>}
                {i === all.length - 1 && hasEstimates(c) && <div className="boq-pwarn">الصفوف الصفراء أسعار تقديرية (مش مؤكدة من الملف أو تعديل يدوي) وتحتاج مراجعة.</div>}
            </>,
        }));
    }
    if (has('cashflow')) {
        pages.push({
            title: 'التدفق النقدي الشهري',
            body: an.totalCost > 0
                ? <><div className="boq-pgrid is-4"><Stat label="إجمالي التكلفة" value={`${money(an.totalCost)} ج.م`} /><Stat label={unpriced ? 'متوسط الصرف الشهري (جزئي)' : 'متوسط الصرف الشهري'} value={`${money(an.totalCost / Math.max(1, an.months.length))} ج.م`} /><Stat label={unpriced ? 'أعلى شهر (جزئي)' : 'أعلى شهر'} value={`${money(Math.max(...an.months.map((row) => row.cost)))} ج.م`} /></div>
                    {unpriced ? <div className="boq-pwarn">{`الأرقام دي من التكلفة المسعّرة بس — ${arBand(unpriced)} من غير سعر مش داخل الحساب، فالمتوسط وأعلى شهر أقل من الحقيقة.`}</div> : null}
                    <BarChart values={an.months.map((row) => row.cost)} ticks={cd.monthTicks} color="#73a89a" label="التدفق" line={an.months.map((row) => row.cum)} lineColor="#d62839" lineLabel="التراكمي" /></>
                : <div className="boq-pwarn">مفيش أسعار في المشروع، فالتدفق النقدي مش متاح.</div>,
        });
        if (an.totalCost > 0) chunk(an.months, 14).forEach((part, i, all) => pages.push({
            title: `جدول التدفق النقدي (${i + 1}/${all.length})`,
            body: <Tbl cols={['الشهر', 'صرف الشهر (ج.م)', 'التراكمي (ج.م)', 'نسبة التراكمي']} rows={part.map((row) => [row.label, money(row.cost), money(row.cum), `${Math.round((row.cum / an.totalCost) * 100)}%`])} />,
        }));
    }
    if (has('progress')) {
        chunk(items, ROWS).forEach((part, i, all) => pages.push({
            title: `المتابعة: الفعلي مقابل المخطط (${i + 1}/${all.length})`,
            body: <>
                {i === 0 && <div className="boq-pgrid is-4"><Stat label="تاريخ المتابعة" value={dmyISO(an.statusDate)} /><Stat label="المخطط" value={`${an.plannedNow.toFixed(1)}%`} /><Stat label="الفعلي" value={progressRecorded(project) ? `${an.actualNow.toFixed(1)}%` : 'غير مسجل'} /><Stat label="بنود متأخرة" value={an.late} /></div>}
                <Tbl cols={['الرمز', 'البند', 'المخطط %', 'الفعلي %', 'الحالة']} rows={part.map((item) => [item.code, item.name, Math.round(itemPlanned(item, an.statusIdx)), item.progress || 0, statusOf(item, an)])} cls={(k) => (statusOf(part[k], an).startsWith('متأخر') ? 'is-crit' : '')} />
            </>,
        }));
    }
    return pages;
}

/** جهّز مكتبات التصدير مسبقاً لما نافذة التصدير تتفتح (من غير ما يرمي أخطار). */
export function preloadExportChunks() {
    void import('jspdf').then(markAppReady).catch(() => void 0);
    void import('html2canvas').then(markAppReady).catch(() => void 0);
    void import('exceljs').then(markAppReady).catch(() => void 0);
}

/** معاينة للطباعة: نفس صفحات التقرير من غير أي مكتبات إضافية — بديل آمن للـ PDF. */
export function PrintPages({ c, sections }: { c: Ctx; sections: SectionId[] }) {
    const pages = buildPages(c, sections);
    const sub = `${c.name} · ${dmyLocal(new Date())}`;
    return <div className="boq-printpages">
        {pages.map((p, i) => <div key={i} className="boq-printpage">
            <Page title={p.title} sub={sub} n={i + 1} total={pages.length}>{p.body}</Page>
        </div>)}
    </div>;
}

export async function exportPdf(c: Ctx, sections: SectionId[], progress: (text: string) => void, withCover = false, previewOnly = false): Promise<{ filename: string; bytes: number; pages: number }> {
    if (!sections.length) throw new Error('no sections');
    const { exportPdfText } = await dynImport(() => import('./pdftext'));
    const { blob, pages } = await exportPdfText(c, sections, sortedItems(c), progress, hasEstimates(c), withCover);
    const filename = `gadwal-${slugOf(c.name)}-${stamp()}.pdf`;
    if (previewOnly) {
        // معاينة في تاب جديد: نفس الملف بالظبط، من غير ما يتنزّل. لو المتصفح منع التاب بننزّله.
        const url = URL.createObjectURL(blob);
        const win = window.open(url, '_blank');
        if (!win) save(blob, filename);
        return { filename, bytes: blob.size, pages };
    }
    save(blob, filename);
    return { filename, bytes: blob.size, pages };
}
