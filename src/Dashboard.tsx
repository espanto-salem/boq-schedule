import React, { useMemo, useRef, useState } from 'react';
import { Project, Schedule, TRADE_LABEL, TRADE_ORDER, Trade, dateFor, fmtShort } from './boq';
import { Analysis, costOf, money, workersOf, itemPlanned } from './analysis';

// داشبورد: كل الأرقام محسوبة من محرك الجدول والتكلفة الموجود — من غير أي نداء تلقائي.
// قاعدة مهمة: أي حاجة «فعلية» مش مسجلة بتتعرض «غير مسجل» — مش صفر، ومش مستنتجة من تاريخ اليوم.
// التقسيمة بتاعة الأعمال جاية من أقسام المقايسة نفسها (sec/sub) — مفيش أي تجميع من عندنا.

type Props = {
    project: Project;
    schedule: Schedule;
    an: Analysis;
    title?: string;
    onOpenItem?: (id: string) => void;
};

const NO_SEC = 'من غير قسم';

const short = (value: number): string => {
    if (!Number.isFinite(value)) return '0';
    if (Math.abs(value) >= 1e6) return `${+(value / 1e6).toFixed(1)}M`;
    if (Math.abs(value) >= 1e3) return `${+(value / 1e3).toFixed(1)}K`;
    return `${+value.toFixed(1)}`;
};

const sectionOf = (item: { sec?: string }): string => {
    const value = (item.sec || '').trim();
    return value || NO_SEC;
};

type PrintToggles = { kpi: boolean; curve: boolean; cost: boolean; labor: boolean; crit: boolean; attn: boolean };

export default function Dashboard({ project, schedule, an, title, onOpenItem }: Props) {
    const [sec, setSec] = useState<string>('all');
    const [asTable, setAsTable] = useState(false);
    const [printOpen, setPrintOpen] = useState(false);
    const [paper, setPaper] = useState<'A4' | 'A3'>('A4');
    const [orient, setOrient] = useState<'portrait' | 'landscape'>('landscape');
    const [inc, setInc] = useState<PrintToggles>({ kpi: true, curve: true, cost: true, labor: true, crit: true, attn: true });
    const [preview, setPreview] = useState(false);
    const frameRef = useRef<HTMLIFrameElement | null>(null);

    const sections = useMemo(() => {
        const seen: string[] = [];
        project.items.forEach((item) => {
            const key = sectionOf(item);
            if (!seen.includes(key)) seen.push(key);
        });
        return seen;
    }, [project.items]);

    const filtered = useMemo(() => schedule.items.filter((item) => sec === 'all' || sectionOf(item) === sec), [schedule.items, sec]);

    const hasProgress = project.items.some((item) => (item.progress || 0) > 0);
    const hasPrices = project.items.some((item) => (item.rate || 0) > 0 || (item.extraCost || 0) > 0);
    const plannedNow = hasProgress ? Math.round(an.plannedNow) : null;
    const actualNow = hasProgress ? Math.round(an.actualNow) : null;
    const lateDays = hasProgress && an.late > 0 ? Math.round(an.late) : hasProgress ? 0 : null;
    const end = schedule.cycle ? null : dateFor(project.start, Math.max(0, schedule.total - 1), project.weekend);

    const curve = useMemo(() => {
        const total = Math.max(1, schedule.total);
        const step = Math.max(1, Math.round(total / 60));
        const points: { x: number; y: number }[] = [];
        for (let day = 0; day < total; day += step) points.push({ x: day / total, y: Math.max(0, Math.min(100, an.cum[day] || 0)) });
        points.push({ x: 1, y: 100 });
        return points;
    }, [an.cum, schedule.total]);

    // التكلفة على أقسام المقايسة زي ما هي في الملف
    const costBySection = useMemo(() => {
        const map = new Map<string, number>();
        filtered.forEach((item) => map.set(sectionOf(item), (map.get(sectionOf(item)) || 0) + costOf(item)));
        return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    }, [filtered]);

    const laborByTrade = useMemo(() => TRADE_ORDER.map((key) => ({
        trade: key,
        label: TRADE_LABEL[key],
        manDays: filtered.filter((item) => item.trade === key).reduce((sum, item) => sum + workersOf(item) * Math.max(1, item.dur), 0),
    })).filter((row) => row.manDays > 0), [filtered]);

    // المسار الحرج على أقسام المقايسة
    const critBySection = useMemo(() => {
        const map = new Map<string, number>();
        filtered.filter((item) => item.critical).forEach((item) => map.set(sectionOf(item), (map.get(sectionOf(item)) || 0) + Math.max(1, item.dur)));
        return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    }, [filtered]);

    const attention = useMemo(() => filtered
        .map((item) => {
            const planned = hasProgress ? itemPlanned(item, an.statusIdx) : null;
            const actual = (item.progress || 0) > 0 ? item.progress || 0 : null;
            const gap = planned != null && actual != null ? planned - actual : 0;
            return { item, planned, actual, gap };
        })
        .filter((row) => row.item.critical || row.gap > 5)
        .sort((a, b) => b.gap - a.gap || (b.item.critical ? 1 : 0) - (a.item.critical ? 1 : 0))
        .slice(0, 5), [filtered, hasProgress, an.statusIdx]);

    const maxCost = Math.max(1, ...costBySection.map((row) => row[1]));
    const maxLabor = Math.max(1, ...laborByTrade.map((row) => row.manDays));
    const critTotal = critBySection.reduce((sum, row) => sum + row[1], 0);
    const palette = ['#c2412d', '#d98324', '#2a6f62', '#3b6ea5', '#7a5ba6', '#8a6d3b', '#4a7a8c'];

    // مستند طباعة مستقل: HTML كامل جوه iframe — مفيش أي اعتماد على تنسيقات الشاشة
    const buildPrintHtml = (): string => {
        const rowsCost = costBySection.map(([name, value]) => `<tr><td>${name}</td><td>${hasPrices ? money(value) : 'غير مسجل'}</td></tr>`).join('');
        const rowsLabor = laborByTrade.map((row) => `<tr><td>${row.label}</td><td>${Math.round(row.manDays)}</td></tr>`).join('');
        const rowsCrit = critBySection.map(([name, days]) => `<tr><td>${name}</td><td>${Math.round(days)}</td></tr>`).join('');
        const rowsAttn = attention.map((row) => `<tr><td>${row.item.code ? row.item.code + ' · ' : ''}${row.item.name}</td><td>${row.item.critical ? 'حرج' : '—'}</td><td>${row.actual == null ? 'غير مسجل' : row.actual + '%'}</td><td>${row.planned == null ? 'غير مسجل' : Math.round(row.planned) + '%'}</td></tr>`).join('');
        const curvePts = curve.map((point) => `${34 + point.x * 278},${128 - (point.y / 100) * 112}`).join(' ');
        const kpiCards = [
            ['مدة المشروع', schedule.cycle ? '—' : `${schedule.total} يوم عمل`],
            ['تاريخ الانتهاء', end ? `${fmtShort(end)} / ${end.getUTCFullYear()}` : '—'],
            ['التكلفة الإجمالية', hasPrices ? `${money(an.totalCost)} ج.م (تقديرية)` : 'غير مسجل'],
            ['الإنجاز المخطط', plannedNow == null ? 'غير مسجل' : `${plannedNow}%`],
            ['الإنجاز الفعلي', actualNow == null ? 'غير مسجل' : `${actualNow}%`],
            ['تأخير متوقع', lateDays == null ? 'غير متاح' : `${lateDays} يوم`],
        ].map(([label, value]) => `<div class="kpi"><span>${label}</span><b>${value}</b></div>`).join('');
        const svg = inc.curve ? `<div class="card"><h3>منحنى S — المخطط مقابل الفعلي</h3><svg viewBox="0 0 320 150" width="100%" height="150">
            <line x1="34" y1="10" x2="34" y2="128" stroke="#bbb"/><line x1="34" y1="128" x2="312" y2="128" stroke="#bbb"/>
            ${[0, 25, 50, 75, 100].map((v) => `<line x1="30" y1="${128 - (v / 100) * 112}" x2="312" y2="${128 - (v / 100) * 112}" stroke="#eee"/><text x="28" y="${132 - (v / 100) * 112}" font-size="8" text-anchor="end" fill="#666">${v}</text>`).join('')}
            <polyline points="${curvePts}" fill="none" stroke="#2a6f62" stroke-width="2"/>
            ${actualNow != null && an.statusIdx >= 0 ? `<circle cx="${34 + (an.statusIdx / Math.max(1, schedule.total)) * 278}" cy="${128 - (actualNow / 100) * 112}" r="4" fill="#c2412d"/>` : ''}
        </svg><p class="note">${actualNow == null ? 'الفعلي: غير مسجل' : `الفعلي عند ${an.statusDate}: ${actualNow}%`}</p></div>` : '';
        return `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${title || 'داشبورد'}</title>
<style>
@page { size: ${paper} ${orient}; margin: 10mm; }
* { box-sizing: border-box; }
body { font-family: "Segoe UI", Tahoma, Arial, sans-serif; color: #111; margin: 0; padding: 0; background: #fff; }
.head { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #1f2a44; padding-bottom: 6px; margin-bottom: 12px; }
.head b { font-size: 16px; } .head span { font-size: 11px; color: #555; }
.kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 10px; }
.kpi { border: 1px solid #ddd; border-radius: 8px; padding: 8px 10px; }
.kpi span { display: block; font-size: 10.5px; color: #666; } .kpi b { font-size: 15px; }
.card { border: 1px solid #ddd; border-radius: 8px; padding: 10px; margin-bottom: 10px; break-inside: avoid; page-break-inside: avoid; }
.card h3 { margin: 0 0 8px; font-size: 12.5px; }
table { width: 100%; border-collapse: collapse; font-size: 11px; }
th, td { border-bottom: 1px solid #eee; padding: 5px 6px; text-align: right; }
th { background: #f4f4f4; font-weight: 600; }
.note { font-size: 10px; color: #666; margin: 6px 0 0; }
.cols { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
</style></head><body>
<div class="head"><b>${title || 'داشبورد المشروع'}</b><span>${sec === 'all' ? 'كل الأقسام' : sec} · ${new Date().toLocaleDateString('ar-EG')}</span></div>
${inc.kpi ? `<div class="kpis">${kpiCards}</div>` : ''}
${svg}
<div class="cols">
${inc.cost ? `<div class="card"><h3>توزيع التكلفة على أقسام المقايسة</h3>${hasPrices ? `<table><thead><tr><th>القسم</th><th>التكلفة</th></tr></thead><tbody>${rowsCost}</tbody></table>` : '<p class="note">مفيش أسعار مسجلة — غير مسجل.</p>'}</div>` : ''}
${inc.labor ? `<div class="card"><h3>العمالة حسب التخصص (يوم عمل · تقديرية)</h3>${rowsLabor ? `<table><thead><tr><th>التخصص</th><th>أيام عمل</th></tr></thead><tbody>${rowsLabor}</tbody></table>` : '<p class="note">مفيش بنود في الفلتر الحالي.</p>'}</div>` : ''}
${inc.crit ? `<div class="card"><h3>المسار الحرج حسب أقسام المقايسة</h3>${rowsCrit ? `<table><thead><tr><th>القسم</th><th>أيام حرجة</th></tr></thead><tbody>${rowsCrit}</tbody></table>` : '<p class="note">مفيش أنشطة حرجة.</p>'}</div>` : ''}
${inc.attn ? `<div class="card"><h3>أهم 5 بنود محتاجة عينك</h3>${rowsAttn ? `<table><thead><tr><th>البند</th><th>حرج</th><th>الفعلي</th><th>المخطط</th></tr></thead><tbody>${rowsAttn}</tbody></table>` : '<p class="note">مفيش بنود حرجة أو متأخرة.</p>'}</div>` : ''}
</div>
</body></html>`;
    };

    // الطباعة من مستند مستقل: بنفتح معاينة (iframe) وبنطبع منها — مفيش أي اعتماد على تنسيقات الشاشة
    const openPreview = () => { setPreview(true); };

    const printNow = () => {
        setPreview(true);
        window.setTimeout(() => {
            const frame = frameRef.current;
            try {
                if (frame && frame.contentWindow) { frame.contentWindow.focus(); frame.contentWindow.print(); return; }
            } catch (e) { /* fall through */ }
            try { window.print(); } catch (e) { /* المستخدم يقدر يطبع من معاينة المتصفح */ }
        }, 400);
    };

    const kpi = (label: string, value: string, note: string, tone?: 'plain' | 'critical' | 'muted') => (
        <div className={`boq-dash-kpi${tone === 'critical' ? ' is-critical' : ''}${tone === 'muted' ? ' is-muted' : ''}`} key={label}>
            <span className="boq-dash-kpi-label">{label}</span>
            <b className="boq-dash-kpi-value">{value}</b>
            <span className="boq-dash-kpi-note">{note}</span>
        </div>
    );

    return <section className="boq-sec boq-dash" id="boq-s-dash">
        <div className="boq-dash-head">
            <div>
                <h2 className="boq-dash-title">داشبورد</h2>
                <p className="boq-dash-sub">نظرة واحدة على المشروع: المدة والتكلفة والمسار الحرج واللي محتاج عينك — الأرقام من الجدول المحسوب، والأقسام زي ما هي في المقايسة.</p>
            </div>
            <div className="boq-dash-tools">
                <button type="button" className={`boq-btn is-quiet${asTable ? ' is-active' : ''}`} aria-pressed={asTable} onClick={() => setAsTable(!asTable)}>{asTable ? 'عرض كرسوم' : 'عرض كجداول'}</button>
                <button type="button" className={`boq-btn${printOpen ? ' is-active' : ''}`} aria-expanded={printOpen} onClick={() => setPrintOpen(!printOpen)}>طباعة</button>
                <button type="button" className="boq-btn is-primary" onClick={openPreview}>معاينة الطباعة</button>
            </div>
        </div>

        {printOpen ? <div className="boq-dash-printpanel">
            <div className="boq-dash-printrow">
                <span className="boq-dash-filter-label">مقاس الورق</span>
                <button type="button" className={`boq-pill${paper === 'A4' ? ' is-on' : ''}`} onClick={() => setPaper('A4')}>A4</button>
                <button type="button" className={`boq-pill${paper === 'A3' ? ' is-on' : ''}`} onClick={() => setPaper('A3')}>A3</button>
                <span className="boq-dash-filter-label">الاتجاه</span>
                <button type="button" className={`boq-pill${orient === 'portrait' ? ' is-on' : ''}`} onClick={() => setOrient('portrait')}>طولي</button>
                <button type="button" className={`boq-pill${orient === 'landscape' ? ' is-on' : ''}`} onClick={() => setOrient('landscape')}>عرضي</button>
            </div>
            <div className="boq-dash-printrow">
                <span className="boq-dash-filter-label">اللي يتحط في الطباعة</span>
                {([['kpi', 'المؤشرات'], ['curve', 'منحنى S'], ['cost', 'التكلفة على الأقسام'], ['labor', 'العمالة'], ['crit', 'المسار الحرج'], ['attn', 'البنود المحتاجة عينك']] as [keyof PrintToggles, string][]).map(([key, label]) => (
                    <button key={key} type="button" className={`boq-pill${inc[key] ? ' is-on' : ''}`} aria-pressed={inc[key]} onClick={() => setInc({ ...inc, [key]: !inc[key] })}>{label}</button>
                ))}
            </div>
            <div className="boq-dash-printrow">
                <button type="button" className="boq-btn is-primary" onClick={printNow}>طباعة / حفظ PDF</button>
                <small className="boq-muted">هيتطبع القسم الحالي بس (الفلتر اللي مختاره). اختار «كل الأقسام» لو عايز المشروع كله.</small>
            </div>
        </div> : null}

        <div className="boq-dash-filters" role="group" aria-label="فلاتر الداشبورد">
            <span className="boq-dash-filter-label">القسم (زي المقايسة)</span>
            <button type="button" className={`boq-pill${sec === 'all' ? ' is-on' : ''}`} onClick={() => setSec('all')}>كل الأقسام</button>
            {sections.map((name) => <button key={name} type="button" className={`boq-pill${sec === name ? ' is-on' : ''}`} onClick={() => setSec(name)}>{name}</button>)}
        </div>

        <div className="boq-dash-printhead">
            <b>{title || 'داشبورد المشروع'}</b>
            <span>{sec === 'all' ? 'كل الأقسام' : sec} · {new Date().toLocaleDateString('ar-EG')}</span>
        </div>

        {inc.kpi ? <div className="boq-dash-kpis">
            {kpi('مدة المشروع', schedule.cycle ? '—' : `${schedule.total}`, schedule.cycle ? 'فيه حلقة دائرية' : 'يوم عمل')}
            {kpi('تاريخ الانتهاء', end ? fmtShort(end) : '—', end ? `${end.getUTCFullYear()}` : 'مش محسوب')}
            {kpi('التكلفة الإجمالية', hasPrices ? money(an.totalCost) : 'غير مسجل', hasPrices ? 'ج.م · تقديرية' : 'البنود من غير أسعار', hasPrices ? 'plain' : 'muted')}
            {kpi('الإنجاز المخطط', plannedNow == null ? 'غير مسجل' : `${plannedNow}%`, plannedNow == null ? 'مفيش تقدم مسجل' : `لحد ${an.statusDate}`, plannedNow == null ? 'muted' : 'plain')}
            {kpi('الإنجاز الفعلي', actualNow == null ? 'غير مسجل' : `${actualNow}%`, actualNow == null ? 'سجّل نسب الإنجاز من تاب المتابعة' : `SPI ${an.spi.toFixed(2)}`, actualNow == null ? 'muted' : 'plain')}
            {kpi('تأخير متوقع', lateDays == null ? 'غير متاح' : `${lateDays} يوم`, lateDays == null ? 'بيحتاج تقدم مسجل' : lateDays > 0 ? 'متأخر عن الخطة' : 'مطابق للخطة', lateDays == null ? 'muted' : lateDays > 0 ? 'critical' : 'plain')}
        </div> : null}

        <div className="boq-dash-row">
            {inc.curve ? <div className="boq-dash-card">
                <div className="boq-dash-card-head"><b>منحنى S — المخطط مقابل الفعلي</b><span>% من الشغل التراكمي</span></div>
                <svg className="boq-dash-svg" viewBox="0 0 320 150" role="img" aria-label="منحنى S">
                    <line x1="34" y1="10" x2="34" y2="128" className="boq-dash-axis" />
                    <line x1="34" y1="128" x2="312" y2="128" className="boq-dash-axis" />
                    {[0, 25, 50, 75, 100].map((value) => <g key={value}>
                        <line x1="30" y1={128 - (value / 100) * 112} x2="312" y2={128 - (value / 100) * 112} className="boq-dash-grid" />
                        <text x="28" y={132 - (value / 100) * 112} className="boq-dash-tick" textAnchor="end">{value}</text>
                    </g>)}
                    <polyline className="boq-dash-planned" points={curve.map((point) => `${34 + point.x * 278},${128 - (point.y / 100) * 112}`).join(' ')} />
                    {actualNow != null && an.statusIdx >= 0 ? <g>
                        <line x1={34 + (an.statusIdx / Math.max(1, schedule.total)) * 278} y1="10" x2={34 + (an.statusIdx / Math.max(1, schedule.total)) * 278} y2="128" className="boq-dash-statusline" />
                        <circle cx={34 + (an.statusIdx / Math.max(1, schedule.total)) * 278} cy={128 - (actualNow / 100) * 112} r="4.5" className="boq-dash-actualdot" />
                        <text x={34 + (an.statusIdx / Math.max(1, schedule.total)) * 278} y={128 - (actualNow / 100) * 112 - 8} className="boq-dash-dotlabel" textAnchor="middle">{actualNow}%</text>
                    </g> : null}
                </svg>
                <div className="boq-dash-legend">
                    <span><i className="boq-dash-key is-planned" />المخطط</span>
                    <span>{actualNow == null ? <em className="boq-dash-muted">الفعلي: غير مسجل</em> : <><i className="boq-dash-key is-actual" />الفعلي</>}</span>
                </div>
            </div> : null}

            {inc.cost ? <div className="boq-dash-card">
                <div className="boq-dash-card-head"><b>توزيع التكلفة على أقسام المقايسة</b><span>{hasPrices ? 'تقديرية' : 'غير مسجل'}</span></div>
                {!hasPrices ? <p className="boq-dash-empty">مفيش أسعار مسجلة على البنود — التكلفة هتفضل «غير مسجل» لحد ما تحط الأسعار.</p>
                    : asTable ? <table className="boq-dash-table"><thead><tr><th>القسم</th><th>التكلفة</th></tr></thead><tbody>
                        {costBySection.map(([name, value]) => <tr key={name}><td>{name}</td><td>{money(value)}</td></tr>)}
                    </tbody></table>
                        : <div className="boq-dash-bars">
                            {costBySection.map(([name, value]) => <div className="boq-dash-bar" key={name}>
                                <span className="boq-dash-bar-label" title={name}>{name}</span>
                                <span className="boq-dash-bar-track"><i style={{ width: `${(value / maxCost) * 100}%` }} /></span>
                                <span className="boq-dash-bar-value">{short(value)}</span>
                            </div>)}
                        </div>}
            </div> : null}
        </div>

        <div className="boq-dash-row">
            {inc.labor ? <div className="boq-dash-card">
                <div className="boq-dash-card-head"><b>العمالة حسب التخصص</b><span>يوم عمل · تقديرية</span></div>
                {laborByTrade.length === 0 ? <p className="boq-dash-empty">مفيش بنود في الفلتر الحالي.</p>
                    : asTable ? <table className="boq-dash-table"><thead><tr><th>التخصص</th><th>أيام عمل</th></tr></thead><tbody>
                        {laborByTrade.map((row) => <tr key={row.trade}><td>{row.label}</td><td>{Math.round(row.manDays)}</td></tr>)}
                    </tbody></table>
                        : <div className="boq-dash-bars">
                            {laborByTrade.map((row) => <div className="boq-dash-bar" key={row.trade}>
                                <span className="boq-dash-bar-label">{row.label}</span>
                                <span className="boq-dash-bar-track"><i className="is-alt" style={{ width: `${(row.manDays / maxLabor) * 100}%` }} /></span>
                                <span className="boq-dash-bar-value">{Math.round(row.manDays)}</span>
                            </div>)}
                        </div>}
            </div> : null}

            {inc.crit ? <div className="boq-dash-card">
                <div className="boq-dash-card-head"><b>المسار الحرج</b><span>حسب أقسام المقايسة</span></div>
                {critTotal === 0 ? <p className="boq-dash-empty">مفيش أنشطة حرجة في الفلتر الحالي.</p>
                    : <div className="boq-dash-donut-wrap">
                        <svg viewBox="0 0 120 120" className="boq-dash-donut" role="img" aria-label="المسار الحرج">
                            {(() => {
                                let offset = 0;
                                return critBySection.map(([name, days], index) => {
                                    const dash = (days / critTotal) * 100;
                                    const circle = <circle key={name} cx="60" cy="60" r="46" fill="none" stroke={palette[index % palette.length]} strokeWidth="16"
                                        strokeDasharray={`${dash} ${100 - dash}`} strokeDashoffset={-offset} transform="rotate(-90 60 60)" />;
                                    offset += dash;
                                    return circle;
                                });
                            })()}
                            <text x="60" y="58" textAnchor="middle" className="boq-dash-donut-value">{Math.round(critTotal)}</text>
                            <text x="60" y="74" textAnchor="middle" className="boq-dash-donut-label">يوم حرج</text>
                        </svg>
                        <ul className="boq-dash-legend-list">
                            {critBySection.map(([name, days], index) => <li key={name}><i style={{ background: palette[index % palette.length] }} />{name}<span>{Math.round((days / critTotal) * 100)}%</span></li>)}
                        </ul>
                    </div>}
            </div> : null}
        </div>

        {inc.attn ? <div className="boq-dash-card">
            <div className="boq-dash-card-head"><b>أهم 5 بنود محتاجة عينك</b><span>حرجة أو متأخرة</span></div>
            {attention.length === 0 ? <p className="boq-dash-empty">مفيش بنود حرجة أو متأخرة في الفلتر الحالي.</p>
                : <div className="boq-dash-attn">
                    {attention.map((row) => <button type="button" key={row.item.id} className="boq-dash-attn-row" onClick={() => onOpenItem && onOpenItem(row.item.id)}>
                        <span className="boq-dash-attn-name">{row.item.code ? `${row.item.code} · ` : ''}{row.item.name}</span>
                        <span className="boq-dash-attn-tags">
                            {row.item.critical ? <i className="boq-badge">حرج</i> : null}
                            {row.actual == null ? <span className="boq-dash-muted">الفعلي غير مسجل</span> : <span>{row.actual}%</span>}
                            {row.planned != null ? <span className="boq-dash-muted">مخطط {Math.round(row.planned)}%</span> : null}
                        </span>
                    </button>)}
                </div>}
        </div> : null}
        {preview ? <div className="boq-printpreview" role="dialog" aria-label="معاينة الطباعة">
            <div className="boq-printpreview-bar">
                <b>معاينة الطباعة — {paper} {orient === 'portrait' ? 'طولي' : 'عرضي'}</b>
                <span className="boq-printpreview-acts">
                    <button type="button" className="boq-btn is-primary" onClick={printNow}>طباعة / حفظ PDF</button>
                    <button type="button" className="boq-btn is-quiet" onClick={() => setPreview(false)}>إغلاق</button>
                </span>
            </div>
            <iframe ref={frameRef} className="boq-printpreview-frame" title="معاينة الطباعة" srcDoc={buildPrintHtml()} />
        </div> : null}
    </section>;
}
