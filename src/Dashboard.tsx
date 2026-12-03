import React, { useMemo, useState } from 'react';
import { Project, Schedule, TRADE_LABEL, TRADE_ORDER, Trade, dateFor, fmtShort } from './boq';
import { Analysis, costOf, money, workersOf, itemPlanned } from './analysis';

// لوحة معلومات: كل الأرقام محسوبة من محرك الجدول والتكلفة الموجود — من غير أي نداء ذكاء اصطناعي.
// قاعدة مهمة: أي حاجة «فعلية» مش مسجلة بتتعرض «غير مسجل» — مش صفر، ومش مستنتجة من تاريخ اليوم.

type Props = {
    project: Project;
    schedule: Schedule;
    an: Analysis;
    onOpenItem?: (id: string) => void;
};

const short = (value: number): string => {
    if (!Number.isFinite(value)) return '0';
    if (Math.abs(value) >= 1e6) return `${+(value / 1e6).toFixed(1)}M`;
    if (Math.abs(value) >= 1e3) return `${+(value / 1e3).toFixed(1)}K`;
    return `${+value.toFixed(1)}`;
};

export default function Dashboard({ project, schedule, an, onOpenItem }: Props) {
    const [trade, setTrade] = useState<Trade | 'all'>('all');
    const [stage, setStage] = useState<string>('all');
    const [asTable, setAsTable] = useState(false);

    const stages = useMemo(() => Array.from(new Set(project.items.map((item) => item.stage))).sort((a, b) => a - b), [project.items]);
    const filtered = useMemo(() => schedule.items.filter((item) => (trade === 'all' || item.trade === trade) && (stage === 'all' || String(item.stage) === stage)), [schedule.items, trade, stage]);

    const hasProgress = project.items.some((item) => (item.progress || 0) > 0);
    const hasPrices = project.items.some((item) => (item.rate || 0) > 0 || (item.extraCost || 0) > 0);
    const plannedNow = hasProgress ? Math.round(an.plannedNow) : null;
    const actualNow = hasProgress ? Math.round(an.actualNow) : null;
    const lateDays = hasProgress && an.late > 0 ? Math.round(an.late) : hasProgress ? 0 : null;
    const end = schedule.cycle ? null : dateFor(project.start, schedule.total, project.weekend);

    // منحنى S المخطط (تراكمي %) + الفعلي لو مسجل
    const curve = useMemo(() => {
        const total = Math.max(1, schedule.total);
        const step = Math.max(1, Math.round(total / 60));
        const points: { x: number; y: number }[] = [];
        for (let day = 0; day < total; day += step) points.push({ x: day / total, y: Math.max(0, Math.min(100, an.cum[day] || 0)) });
        points.push({ x: 1, y: 100 });
        return points;
    }, [an.cum, schedule.total]);

    const costByStage = useMemo(() => {
        const map = new Map<number, number>();
        filtered.forEach((item) => map.set(item.stage, (map.get(item.stage) || 0) + costOf(item)));
        return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
    }, [filtered]);

    const laborByTrade = useMemo(() => TRADE_ORDER.map((key) => ({
        trade: key,
        label: TRADE_LABEL[key],
        manDays: filtered.filter((item) => item.trade === key).reduce((sum, item) => sum + workersOf(item) * Math.max(1, item.dur), 0),
    })).filter((row) => row.manDays > 0), [filtered]);

    const criticalByTrade = useMemo(() => {
        const map = new Map<Trade, number>();
        filtered.filter((item) => item.critical).forEach((item) => map.set(item.trade, (map.get(item.trade) || 0) + Math.max(1, item.dur)));
        return TRADE_ORDER.map((key) => ({ trade: key, label: TRADE_LABEL[key], days: map.get(key) || 0 })).filter((row) => row.days > 0);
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

    const maxCost = Math.max(1, ...costByStage.map((row) => row[1]));
    const maxLabor = Math.max(1, ...laborByTrade.map((row) => row.manDays));
    const critTotal = criticalByTrade.reduce((sum, row) => sum + row.days, 0);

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
                <h2 className="boq-dash-title">لوحة معلومات</h2>
                <p className="boq-dash-sub">نظرة واحدة على المشروع: المدة والتكلفة والمسار الحرج واللي محتاج عينك — الأرقام من الجدول المحسوب.</p>
            </div>
            <div className="boq-dash-tools">
                <button type="button" className={`boq-btn is-quiet${asTable ? ' is-active' : ''}`} aria-pressed={asTable} onClick={() => setAsTable(!asTable)}>{asTable ? 'عرض كرسوم' : 'عرض كجداول'}</button>
            </div>
        </div>

        <div className="boq-dash-filters" role="group" aria-label="فلاتر اللوحة">
            <span className="boq-dash-filter-label">التخصص</span>
            <button type="button" className={`boq-pill${trade === 'all' ? ' is-on' : ''}`} onClick={() => setTrade('all')}>الكل</button>
            {TRADE_ORDER.map((key) => <button key={key} type="button" className={`boq-pill${trade === key ? ' is-on' : ''}`} onClick={() => setTrade(key)}>{TRADE_LABEL[key]}</button>)}
            <span className="boq-dash-filter-label">المرحلة</span>
            <select className="boq-input boq-dash-select" value={stage} onChange={(event) => setStage(event.target.value)} aria-label="فلتر المرحلة">
                <option value="all">كل المراحل</option>
                {stages.map((value) => <option key={value} value={String(value)}>مرحلة {value}</option>)}
            </select>
        </div>

        <div className="boq-dash-kpis">
            {kpi('مدة المشروع', schedule.cycle ? '—' : `${schedule.total}`, schedule.cycle ? 'فيه حلقة دائرية' : 'يوم عمل')}
            {kpi('تاريخ الانتهاء', end ? fmtShort(end) : '—', end ? `${end.getUTCFullYear()}` : 'مش محسوب')}
            {kpi('التكلفة الإجمالية', hasPrices ? money(an.totalCost) : 'غير مسجل', hasPrices ? 'ج.م · تقديرية' : 'البنود من غير أسعار', hasPrices ? 'plain' : 'muted')}
            {kpi('الإنجاز المخطط', plannedNow == null ? 'غير مسجل' : `${plannedNow}%`, plannedNow == null ? 'مفيش تقدم مسجل' : `لحد ${an.statusDate}`, plannedNow == null ? 'muted' : 'plain')}
            {kpi('الإنجاز الفعلي', actualNow == null ? 'غير مسجل' : `${actualNow}%`, actualNow == null ? 'سجّل نسب الإنجاز من تاب المتابعة' : `SPI ${an.spi.toFixed(2)}`, actualNow == null ? 'muted' : 'plain')}
            {kpi('تأخير متوقع', lateDays == null ? 'غير متاح' : `${lateDays} يوم`, lateDays == null ? 'بيحتاج تقدم مسجل' : lateDays > 0 ? 'متأخر عن الخطة' : 'مطابق للخطة', lateDays == null ? 'muted' : lateDays > 0 ? 'critical' : 'plain')}
        </div>

        <div className="boq-dash-row">
            <div className="boq-dash-card">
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
            </div>

            <div className="boq-dash-card">
                <div className="boq-dash-card-head"><b>توزيع التكلفة على المراحل</b><span>{hasPrices ? 'تقديرية' : 'غير مسجل'}</span></div>
                {!hasPrices ? <p className="boq-dash-empty">مفيش أسعار مسجلة على البنود — التكلفة هتفضل «غير مسجل» لحد ما تحط الأسعار.</p>
                    : asTable ? <table className="boq-dash-table"><thead><tr><th>المرحلة</th><th>التكلفة</th></tr></thead><tbody>
                        {costByStage.map(([key, value]) => <tr key={key}><td>مرحلة {key}</td><td>{money(value)}</td></tr>)}
                    </tbody></table>
                        : <div className="boq-dash-bars">
                            {costByStage.map(([key, value]) => <div className="boq-dash-bar" key={key}>
                                <span className="boq-dash-bar-label">مرحلة {key}</span>
                                <span className="boq-dash-bar-track"><i style={{ width: `${(value / maxCost) * 100}%` }} /></span>
                                <span className="boq-dash-bar-value">{short(value)}</span>
                            </div>)}
                        </div>}
            </div>
        </div>

        <div className="boq-dash-row">
            <div className="boq-dash-card">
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
            </div>

            <div className="boq-dash-card">
                <div className="boq-dash-card-head"><b>المسار الحرج</b><span>حسب التخصص</span></div>
                {critTotal === 0 ? <p className="boq-dash-empty">مفيش أنشطة حرجة في الفلتر الحالي.</p>
                    : <div className="boq-dash-donut-wrap">
                        <svg viewBox="0 0 120 120" className="boq-dash-donut" role="img" aria-label="المسار الحرج">
                            {(() => {
                                let offset = 0;
                                const colors = ['#c2412d', '#d98324', '#2a6f62', '#3b6ea5', '#7a5ba6'];
                                return criticalByTrade.map((row, index) => {
                                    const share = row.days / critTotal;
                                    const dash = share * 100;
                                    const circle = <circle key={row.trade} cx="60" cy="60" r="46" fill="none" stroke={colors[index % colors.length]} strokeWidth="16"
                                        strokeDasharray={`${dash} ${100 - dash}`} strokeDashoffset={-offset} transform="rotate(-90 60 60)" />;
                                    offset += dash;
                                    return circle;
                                });
                            })()}
                            <text x="60" y="58" textAnchor="middle" className="boq-dash-donut-value">{Math.round(critTotal)}</text>
                            <text x="60" y="74" textAnchor="middle" className="boq-dash-donut-label">يوم حرج</text>
                        </svg>
                        <ul className="boq-dash-legend-list">
                            {criticalByTrade.map((row, index) => <li key={row.trade}><i style={{ background: ['#c2412d', '#d98324', '#2a6f62', '#3b6ea5', '#7a5ba6'][index % 5] }} />{row.label}<span>{Math.round((row.days / critTotal) * 100)}%</span></li>)}
                        </ul>
                    </div>}
            </div>
        </div>

        <div className="boq-dash-card">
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
        </div>
    </section>;
}
