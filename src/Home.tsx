// لوحة التحكم: الصفحة الرئيسية الجديدة — نفس لغة الموك (نيلي داكن، كروت متدرّجة، أكسنت برتقالي).
// كل رقم هنا محسوب من محرك الجدول والتكلفة الموجود. مفيش رقم من غير مصدر، ومفيش «صفر» مكان «غير مسجل».
import React, { useMemo } from 'react';
import { Project, Schedule, fmtDate, dateFor, arBand, arDay, TRADE_LABEL, type Item } from './boq';
import { Analysis, costOf, money, evmOf } from './analysis';
import { loadVersions } from './versions';

type GoPage = ((page: string) => void) | undefined;

export type HomeProps = {
    project: Project;
    schedule: Schedule;
    an: Analysis;
    projectId: string;
    userName: string;
    onGoPage?: GoPage;
    onOpenItem?: (id: string) => void;
    onExport?: () => void;
    onOpenLib?: () => void;
    onSearch?: () => void;
    snapshots?: { at: string }[];
    projects?: { id: string; name: string; count: number; at?: number; current?: boolean }[];
    onOpenProject?: (id: string) => void;
};

const NO_SEC = 'من غير قسم';

// مبلغ مختصر للكروت: 12.5 مليون / 840 ألف / 1,240
export function moneyShort(value: number): string {
    const v = Math.round(value);
    const a = Math.abs(v);
    if (a >= 1e9) return `${+(v / 1e9).toFixed(1)} مليار`;
    if (a >= 1e6) return `${+(v / 1e6).toFixed(1)} مليون`;
    if (a >= 1e3) return `${+(v / 1e3).toFixed(0)} ألف`;
    return v.toLocaleString('en-US');
}

// «منذ 5 دقائق» — عربي سليم بالجمع الصح
export function relTime(iso: string, now = Date.now()): string {
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) return '';
    const mins = Math.max(0, Math.round((now - t) / 60000));
    if (mins < 1) return 'الآن';
    if (mins < 60) return mins === 1 ? 'منذ دقيقة' : mins === 2 ? 'منذ دقيقتين' : mins <= 10 ? `منذ ${mins} دقائق` : `منذ ${mins} دقيقة`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return hours === 1 ? 'منذ ساعة' : hours === 2 ? 'منذ ساعتين' : hours <= 10 ? `منذ ${hours} ساعات` : `منذ ${hours} ساعة`;
    const days = Math.round(hours / 24);
    if (days < 30) return days === 1 ? 'منذ يوم' : days === 2 ? 'منذ يومين' : days <= 10 ? `منذ ${days} أيام` : `منذ ${days} يوم`;
    return fmtDate(new Date(t));
}

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

export function Card({ title, icon, tone, extra, titleAction, children, className }: {
    title: string; icon?: React.ReactNode; tone?: string; extra?: React.ReactNode; titleAction?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
    return <section className={`gd-card${className ? ` ${className}` : ''}`}>
        <header className="gd-card-head">
            <h3>{icon ? <span className={`gd-ico${tone ? ` is-${tone}` : ''}`} aria-hidden>{icon}</span> : null}{title}</h3>
            {titleAction ? <div className="gd-card-titleact">{titleAction}</div> : null}
            {extra ? <div className="gd-card-extra">{extra}</div> : null}
        </header>
        {children}
    </section>;
}

type Tone = 'violet' | 'teal' | 'amber' | 'blue' | 'green' | 'orange';

// عيلة أيقونات واحدة للكروت: شبكة 24، خط 1.8، أطراف مدوّرة، currentColor
const KI: Record<string, React.ReactNode> = {
    cost: <><circle cx="12" cy="12" r="8" /><path d="M14.6 9.4c-.5-.8-1.4-1.2-2.6-1.2-1.5 0-2.6.8-2.6 2 0 2.6 5.4 1.4 5.4 4 0 1.3-1.2 2.1-2.8 2.1-1.2 0-2.2-.4-2.7-1.3M12 6.4v1.8M12 16.2V18" /></>,
    duration: <><rect x="3.5" y="5" width="17" height="16" rx="2.5" /><path d="M8 3v4M16 3v4M3.5 10h17" /></>,
    items: <><path d="M4 6h16M4 12h16M4 18h10" /><circle cx="19" cy="18" r="1.6" /></>,
    progress: <><path d="M4 19a8 8 0 1 1 16 0" /><path d="M12 19l4.2-6.4" /></>,
};
const KpiIco = ({ k }: { k: string }) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ width: 20, height: 20, display: 'block' }}>{KI[k] || KI.items}</svg>);

// سباركلآين من سلسلة محسوبة فعلًا (مفيش سلسلة = مفيش رسم)
export function Spark({ data, tone, label }: { data: number[]; tone: Tone; label: string }) {
    if (data.length < 2) return null;
    const W = 100, H = 24;
    const max = Math.max(...data), min = Math.min(...data);
    const span = max - min || 1;
    const pts = data.map((v, i) => `${((i / (data.length - 1)) * W).toFixed(1)},${(H - 2 - ((v - min) / span) * (H - 4)).toFixed(1)}`).join(' ');
    return <svg className={`gd-spark is-${tone}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
        <polygon points={`0,${H} ${pts} ${W},${H}`} className="gd-spark-area" />
        <polyline points={pts} />
    </svg>;
}

export function Kpi({ label, value, unit, sub, chip, tone, icon, bar, spark, sparkNote, planned }: {
    label: string; value: string; unit?: string; sub?: string; chip?: { text: string; up: boolean } | null; tone: Tone; icon: React.ReactNode; bar?: number | null; spark?: React.ReactNode; sparkNote?: string; planned?: boolean;
}) {
    return <div className={`gd-kpi is-${tone}${planned ? ' is-planned' : ''}`}>
        <span className="gd-kpi-ic" aria-hidden>{icon}</span>
        <div className="gd-kpi-body">
            <span className="gd-kpi-label">{label}</span>
            <div className="gd-kpi-top">
                <b className="gd-kpi-value">{value}{unit ? <small>{unit}</small> : null}</b>
            </div>
            {chip ? <span className={`gd-chip${chip.up ? ' is-up' : ' is-down'}`}>{chip.up ? '↑' : '↓'} {chip.text}</span> : null}
            {sub ? <span className="gd-kpi-sub">{sub}</span> : null}
            {typeof bar === 'number' ? <span className="gd-kpi-bar"><i style={{ width: `${Math.max(0, Math.min(100, bar))}%` }} /></span> : null}
            {spark ? <>{spark}{sparkNote ? <span className="gd-spark-note">{sparkNote}</span> : null}</> : null}
        </div>
    </div>;
}

// دونات المؤشر: قوس 270° بتدرّج من السماوي للأخضر — نفس شكل الموك
export function Gauge({ value, max, label, display, tone }: { value: number; max: number; label: string; display: string; tone?: string }) {
    const frac = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
    const R = 74;
    const C = 2 * Math.PI * R;
    const arc = C * 0.75;
    return <div className={`gd-gauge${tone ? ` is-${tone}` : ''}`}>
        <svg viewBox="0 0 200 200" role="img" aria-label={`${label} ${display}`}>
            <defs>
                <linearGradient id="gdGaugeGrad" x1="0" y1="1" x2="1" y2="0">
                    <stop offset="0%" stopColor="#1CC5D5" />
                    <stop offset="55%" stopColor="#2ED9A0" />
                    <stop offset="100%" stopColor="#3AEC72" />
                </linearGradient>
            </defs>
            <circle cx="100" cy="100" r={R + 14} fill="none" stroke="rgba(122,168,255,.10)" strokeWidth="1" />
            <circle cx="100" cy="100" r={R} fill="none" stroke="rgba(122,168,255,.12)" strokeWidth="22"
                strokeDasharray={`${arc} ${C}`} strokeLinecap="round" transform="rotate(135 100 100)" />
            {frac > 0 ? <circle cx="100" cy="100" r={R} fill="none" stroke="url(#gdGaugeGrad)" strokeWidth="22"
                strokeDasharray={`${Math.max(arc * frac, 6)} ${C}`} strokeLinecap="round" transform="rotate(135 100 100)" /> : null}
        </svg>
        <div className="gd-gauge-in">
            <span>{label}</span><b>{display}</b>
            {frac <= 0 ? <em>مش مسجل</em> : null}
        </div>
    </div>;
}

export function EvmCard({ project, an, onGo }: { project: Project; an: Analysis; onGo?: GoPage }) {
    const evm = useMemo(() => evmOf(project, an), [project, an]);
    const money1 = (v: number) => (v > 0 ? `${moneyShort(v)} ج.م` : 'غير مسجل');
    // نفس مصدر شريط التكلفة: لو فيه شهور مخططة وسعر، PV رقم حقيقي (ممكن يكون صفر)
    const hasPlan = (an.cum?.length || 0) > 0 && an.totalCost > 0;
    const ratio = (v: number) => (v > 0 ? v.toFixed(2) : 'غير مسجل');
    const rows: { k: string; v: string; good?: boolean }[] = [
        { k: 'SPI', v: ratio(evm.spi) },
        { k: 'CPI', v: ratio(evm.cpi), good: evm.cpi >= 1 },
        { k: 'BAC', v: money1(evm.bac) },
        { k: 'EV', v: money1(evm.ev) },
        { k: 'AC', v: money1(evm.ac) },
    ];
    // مفيش تكلفة فعلية: منعرضش دونات فاضي — نعرض اللي محسوب فعلًا (BAC وPV) وسطر واحد باللي ناقص
    if (evm.ac <= 0) return <Card title="أداء المشروع (EVM)" icon={<KpiIco k="progress" />} tone="teal" className="gd-evm"
        extra={<span className="gd-info" title="BAC ميزانية الإتمام، PV القيمة المخططة عند تاريخ الحالة. AC وCPI محتاجين تكلفة فعلية مسجلة">i</span>}>
        <div className="gd-evm-bare">
            <div><span>BAC — ميزانية الإتمام</span><b>{evm.bac > 0 ? `${moneyShort(evm.bac)} ج.م` : 'غير مسجل'}</b></div>
            <div><span>PV — القيمة المخططة عند تاريخ الحالة</span><b>{hasPlan ? `${moneyShort(evm.pv)} ج.م` : 'غير مسجل'}</b>
                {hasPlan && an.statusIdx < 0 ? <em className="gd-evm-sub">تاريخ الحالة قبل أول شهر في الجدول</em> : null}</div>
        </div>
        <p className="gd-note gd-evm-note">التكلفة الفعلية مش مسجلة، فـ AC وCPI مش محسوبين.</p>
        {onGo ? <button type="button" className="gd-mini-btn gd-evm-cta" onClick={() => onGo('progress')}>سجّل التكلفة من «المتابعة»</button> : null}
    </Card>;
    return <Card title="أداء المشروع (EVM)" icon="◍" tone="teal" className="gd-evm"
        extra={<span className="gd-info" title="القيمة المكتسبة: SPI/CPI نسبة الفعلي للمخطط، BAC ميزانية الإتمام، EV قيمة الإنجاز، AC التكلفة الفعلية">i</span>}>
        <div className="gd-evm-body">
            <Gauge value={evm.cpi > 0 ? evm.cpi : 0} max={1.5} label="CPI" display={evm.cpi > 0 ? evm.cpi.toFixed(2) : '—'} />
            <dl className="gd-evm-rows">
                {rows.map((r) => <div key={r.k} className="gd-evm-row">
                    <dt>{r.k}</dt>
                    <dd className={r.v === 'غير مسجل' ? 'is-empty' : r.good ? 'is-good' : ''}>{r.v}</dd>
                </div>)}
            </dl>
        </div>
        {evm.ac <= 0 ? <p className="gd-note">التكلفة الفعلية مش مسجلة — سجّلها من «المتابعة» عشان CPI وAC يتحسبوا.</p> : null}
    </Card>;
}

type Span = { start: number; end: number; xOf: (d: number) => number };

function spanOf(project: Project, schedule: Schedule): Span {
    const s = Date.parse(`${project.start}T00:00:00`);
    const endDate = dateFor(project.start, Math.max(1, schedule.total), project.weekend);
    const e = endDate.getTime();
    const span = Math.max(1, e - s);
    return { start: s, end: e, xOf: (d: number) => Math.max(0, Math.min(1, (d - s) / span)) };
}

function monthTicks(project: Project, schedule: Schedule, span: Span): { x: number; label: string }[] {
    const out: { x: number; label: string }[] = [];
    const d = new Date(span.start);
    d.setDate(1);
    while (d.getTime() <= span.end && out.length < 24) {
        const x = span.xOf(d.getTime());
        if (x >= 0 && x <= 1) out.push({ x, label: MONTHS[d.getMonth()] });
        d.setMonth(d.getMonth() + 1);
    }
    const step = Math.max(1, Math.ceil(out.length / 7));
    return out.filter((_, i) => i % step === 0);
}

// جانت مصغّر: شريط لكل قسم مقايسة (زي ما هو في الملف) + خط النهارده
export function MiniGantt({ project, schedule, an, onGoPage }: { project: Project; schedule: Schedule; an: Analysis; onGoPage?: GoPage }) {
    const span = useMemo(() => spanOf(project, schedule), [project.start, schedule.total]);
    const ticks = useMemo(() => monthTicks(project, schedule, span), [project.start, schedule.total]);
    const rows = useMemo(() => {
        const map = new Map<string, { es: number; ef: number; n: number; crit: number }>();
        schedule.items.forEach((it) => {
            if (it.id === schedule.finishId || it.milestone) return;
            const key = (it.sec || '').trim() || TRADE_LABEL[it.trade] || NO_SEC;
            const cur = map.get(key) || { es: Number.POSITIVE_INFINITY, ef: 0, n: 0, crit: 0 };
            cur.es = Math.min(cur.es, it.es);
            cur.ef = Math.max(cur.ef, it.ef);
            cur.n += 1;
            if (it.critical) cur.crit += 1;
            map.set(key, cur);
        });
        const list = Array.from(map.entries()).map(([name, v]) => ({ name, ...v, es: Number.isFinite(v.es) ? v.es : 0 }));
        list.sort((a, b) => b.ef - b.es - (a.ef - a.es) || a.es - b.es);
        return list.slice(0, 6);
    }, [schedule.items, schedule.finishId]);
    const todayX = an.statusIdx >= 0 ? span.xOf(dateFor(project.start, an.statusIdx, project.weekend).getTime()) : null;
    const xFor = (day: number) => span.xOf(dateFor(project.start, day, project.weekend).getTime());
    if (!rows.length) return <Card title="الجدول الزمني (Gantt)" icon="▤" tone="blue" className="gd-gantt">
        <p className="gd-empty">مفيش بنود في الجدول لسه — استورد المقايسة أو ضيف بنود، والجدول هيرسم لوحده.</p>
    </Card>;
    return <Card title="الجدول الزمني (Gantt)" icon="▤" tone="blue" className="gd-gantt"
        extra={<button type="button" className="gd-mini-btn" onClick={() => onGoPage?.('schedule')} title="افتح الجدول الكامل">↗</button>}>
        <div className="gd-gantt-body">
            <div className="gd-gantt-axis">
                {ticks.map((t) => <span key={t.label + t.x} style={{ right: `${t.x * 100}%` }}>{t.label}</span>)}
            </div>
            <div className="gd-gantt-rows">
                <div className="gd-gantt-lines">
                    {ticks.map((t) => <i key={`g${t.x}`} className="gd-gantt-grid" style={{ right: `${t.x * 100}%` }} />)}
                    {todayX != null ? <i className="gd-gantt-today" style={{ right: `${todayX * 100}%` }}>
                        <b>اليوم</b></i> : null}
                </div>
                {rows.map((r, i) => {
                    const x0 = xFor(r.es);
                    const x1 = xFor(Math.max(r.es + 1, r.ef));
                    const w = Math.max(1.5, (x1 - x0) * 100);
                    return <div key={r.name} className="gd-gantt-row">
                        <span className="gd-gantt-name" title={r.name}>{r.name}</span>
                        <span className="gd-gantt-track">
                            <i className={`gd-gantt-bar${i % 3 === 1 ? ' is-alt' : i % 3 === 2 ? ' is-teal' : ''}`}
                                style={{ right: `${x0 * 100}%`, width: `${w}%` }} title={`${r.name} · ${arBand(r.n)} · ${arDay(Math.round(r.ef - r.es))}`} />
                        </span>
                    </div>;
                })}
            </div>
        </div>
        <p className="gd-note">أطول {arBand(rows.length)} أقسام في المقايسة — التفاصيل الكاملة في «الجدول».</p>
    </Card>;
}

type SeriesPoint = { x: number; y: number };

// سلسلة الفعلي من سجل نسخ المشروع (versions.ts): كل لقطة فيها نسب الإنجاز والتكلفة الفعلية وقتها.
// مفيش اختراع: لو مفيش لقطات كفاية، الخط ميتـرسمش وخانته بتقول «مش مسجل».
export function useActualSeries(projectId: string, project: Project, an: Analysis, span: Span) {
    return useMemo(() => {
        let ev: SeriesPoint[] = [];
        let ac: SeriesPoint[] = [];
        try {
            const snaps = loadVersions(projectId) || [];
            const rows: { t: number; ev: number; ac: number; hasAc: boolean }[] = [];
            snaps.forEach((snap) => {
                const t = Date.parse(snap.at);
                const p = snap.project as Project | null;
                if (!Number.isFinite(t) || !p || !Array.isArray(p.items)) return;
                let total = 0;
                let evv = 0;
                let acc = 0;
                p.items.forEach((it) => {
                    const c = costOf(it);
                    total += c;
                    evv += c * Math.min(100, Math.max(0, it.progress || 0)) / 100;
                    acc += it.ac || 0;
                });
                if (total <= 0) return;
                rows.push({ t, ev: (evv / total) * 100, ac: (acc / total) * 100, hasAc: acc > 0 });
            });
            rows.sort((a, b) => a.t - b.t);
            const inSpan = rows.filter((r) => r.t >= span.start - 86400000 && r.t <= span.end + 86400000);
            if (inSpan.length >= 2) {
                ev = inSpan.map((r) => ({ x: span.xOf(r.t), y: Math.min(100, r.ev) }));
                if (inSpan.every((r) => r.hasAc)) ac = inSpan.map((r) => ({ x: span.xOf(r.t), y: Math.min(100, r.ac) }));
            }
        } catch (e) { void e; }
        const hasProgress = project.items.some((it) => (it.progress || 0) > 0);
        const nowPoint: SeriesPoint | null = hasProgress && an.statusIdx >= 0
            ? { x: span.xOf(dateFor(project.start, an.statusIdx, project.weekend).getTime()), y: Math.min(100, an.actualNow) }
            : null;
        return { ev, ac, nowPoint };
    }, [projectId, project.items, an.actualNow, an.statusIdx, span.start, span.end]);
}

export function SCurve({ project, schedule, an, projectId, onGoPage }: {
    project: Project; schedule: Schedule; an: Analysis; projectId: string; onGoPage?: GoPage;
}) {
    const span = useMemo(() => spanOf(project, schedule), [project.start, schedule.total]);
    const ticks = useMemo(() => monthTicks(project, schedule, span), [project.start, schedule.total]);
    const actual = useActualSeries(projectId, project, an, span);
    const W = 300;
    const H = 116;
    const px = (x: number) => 8 + x * W;
    const py = (y: number) => 8 + (1 - y / 100) * H;
    const pv = useMemo(() => {
        const total = Math.max(1, schedule.total);
        const step = Math.max(1, Math.round(total / 60));
        const pts: SeriesPoint[] = [];
        for (let day = 0; day < total; day += step) {
            pts.push({ x: span.xOf(dateFor(project.start, day, project.weekend).getTime()), y: Math.max(0, Math.min(100, an.cum[day] || 0)) });
        }
        pts.push({ x: 1, y: 100 });
        return pts;
    }, [an.cum, schedule.total, span.start, span.end]);
    const line = (pts: SeriesPoint[]) => pts.map((p) => `${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`).join(' ');
    const evPts = actual.ev.length >= 2 ? actual.ev : (actual.nowPoint ? [actual.nowPoint] : []);
    const acPts = actual.ac.length >= 2 ? actual.ac : [];
    return <Card title="منحنى التقدم (S-Curve)" icon="◠" tone="orange" className="gd-curve">
        <svg viewBox={`0 0 ${W + 16} ${H + 34}`} className="gd-curve-svg" role="img" aria-label="منحنى التقدم المخطط والفعلي">
            {[0, 25, 50, 75, 100].map((v) => <g key={v}>
                <line x1={px(0)} x2={px(1)} y1={py(v)} y2={py(v)} className="gd-curve-grid" />
                <text x={px(0) - 2} y={py(v) + 3} textAnchor="end" className="gd-curve-tick">{v}%</text>
            </g>)}
            <polyline points={line(pv)} className="gd-curve-pv" />
            {acPts.length ? <polyline points={line(acPts)} className="gd-curve-ac" /> : null}
            {evPts.length >= 2 ? <polyline points={line(evPts)} className="gd-curve-ev" /> : null}
            {actual.nowPoint ? <circle cx={px(actual.nowPoint.x)} cy={py(actual.nowPoint.y)} r="3.4" className="gd-curve-dot is-ev" /> : null}
            {acPts.length ? <circle cx={px(acPts[acPts.length - 1].x)} cy={py(acPts[acPts.length - 1].y)} r="3.4" className="gd-curve-dot is-ac" /> : null}
            {ticks.map((t) => <text key={t.label + t.x} x={px(t.x)} y={H + 26} textAnchor="middle" className="gd-curve-tick">{t.label}</text>)}
        </svg>
        <div className="gd-legend">
            <span><i className="is-pv" />المخطط (PV)</span>
            <span><i className="is-ev" />المنفّذ (EV)</span>
            <span><i className="is-ac" />التكلفة الفعلية (AC)</span>
        </div>
        {!evPts.length ? <p className="gd-note">المنفّذ مش مسجل — سجّل نسب الإنجاز في «المتابعة» والخط هيظهر من سجل النسخ.</p>
            : !acPts.length ? <p className="gd-note">التكلفة الفعلية مش مسجلة، فخط AC مش مرسوم.</p> : null}
    </Card>;
}

const QA: { k: string; label: string; sub?: string; icon: React.ReactNode; page?: string; act?: 'export' | 'lib' }[] = [
    { k: 'export', label: 'تصدير', sub: '(Primavera / MSP)', icon: '⤴', act: 'export' },
    { k: 'report', label: 'تقارير', sub: 'المشروع', icon: '▤', page: 'analysis' },
    { k: 'track', label: 'متابعة', sub: 'التنفيذ', icon: '☑', page: 'progress' },
    { k: 'evm', label: 'تحليل الأداء', sub: '(EVM)', icon: '▮', page: 'progress' },
    { k: 'cpm', label: 'المسار الحرج', sub: '(CPM)', icon: '⑃', page: 'schedule' },
    { k: 'gantt', label: 'الجدول الزمني', sub: '(Gantt)', icon: '▦', page: 'schedule' },
];

export function QuickActions({ onGoPage, onExport }: { onGoPage?: GoPage; onExport?: () => void }) {
    return <Card title="إجراءات سريعة" icon="⚡" tone="orange" className="gd-quick">
        <div className="gd-quick-grid">
            {QA.map((a) => <button key={a.k} type="button" className="gd-quick-tile"
                onClick={() => { if (a.act === 'export') onExport?.(); else if (a.page) onGoPage?.(a.page); }}>
                <span className="gd-quick-ic" aria-hidden>{a.icon}</span>
                <span className="gd-quick-label">{a.label}{a.sub ? <small>{a.sub}</small> : null}</span>
            </button>)}
        </div>
    </Card>;
}

// آخر الأنشطة: من سجل المشروع نفسه (project.log) — مفيش لوج مخترع. لو السجل فاضي، بنقول كده.
export function ActivityFeed({ project, snapshots, onStart }: { project: Project; snapshots: { at: string }[]; onStart?: () => void }) {
    const rows = useMemo(() => {
        const log = (project.log || []).slice(-4).reverse().map((row) => ({ at: row.at, text: row.text, kind: 'log' }));
        if (log.length) return log;
        return (snapshots || []).slice(-4).reverse().map((s) => ({ at: s.at, text: 'نسخة محفوظة من المشروع', kind: 'snap' }));
    }, [project.log, snapshots]);
    return <Card title="آخر الأنشطة" icon="◷" tone="blue" className="gd-act">
        {rows.length ? <ul className="gd-act-list">
            {rows.map((r, i) => <li key={`${r.at}-${i}`}>
                <span className={`gd-act-ic is-${i % 4}`} aria-hidden>{r.kind === 'snap' ? '❐' : '✎'}</span>
                <span className="gd-act-text">{r.text}</span>
                <span className="gd-act-time">{relTime(r.at)}</span>
            </li>)}
        </ul> : <div className="gd-act-empty">
            <span className="gd-act-empty-ic" aria-hidden>◷</span>
            <b>مفيش أنشطة لسه</b>
            <p>أول ما تعدّل حاجة في المشروع — استيراد مقايسة، تحديث الخطة، أو تسجيل إنجاز — بيتسجل هنا بوقته.</p>
            <button type="button" className="gd-act-empty-btn" onClick={onStart}>ابدأ من البنود</button>
        </div>}
    </Card>;
}

export function Hero({ onNew, onWatch, projectName }: { onNew?: () => void; onWatch?: () => void; projectName?: string }) {
    return <section className="gd-hero">
        <div className="gd-hero-scene" aria-hidden />
        <div className="gd-hero-copy">
            <h1>حوّل المقايسة إلى خطة تنفيذ احترافية</h1>
            <p>من BOQ إلى جدول زمني، تكلفة، متابعة، وتحليل أداء… كل ما تحتاجه لإدارة مشروعك باحترافية</p>
            <div className="gd-hero-chips">
                <span>▤ EVM</span><span>⑃ CPM</span><span>▦ تقارير احترافية</span><span>⚡ تخطيط ذكي</span>
            </div>
            <div className="gd-hero-acts">
                <button type="button" className="gd-cta" onClick={onNew}>+ مشروع جديد</button>
                <button type="button" className="gd-ghost" onClick={onWatch}><i aria-hidden>▶</i>شاهد كيف يعمل جدول</button>
            </div>
            {projectName ? <p className="gd-hero-proj">المشروع المفتوح: {projectName}</p> : null}
        </div>
    </section>;
}

// مشاريعك: كروت من مكتبة المشاريع الحقيقية — الاسم وعدد البنود وآخر تعديل بس (مفيش صور ولا أعضاء فريق)
export function ProjectsRow({ projects, onOpenLib, onOpenProject }: {
    projects: { id: string; name: string; count: number; at?: number; current?: boolean }[];
    onOpenLib?: () => void; onOpenProject?: (id: string) => void;
}) {
    const [onlyCurrent, setOnlyCurrent] = React.useState(false);
    const list = onlyCurrent ? projects.filter((p) => p.current) : projects;
    const tones = ['violet', 'teal', 'amber', 'blue'];
    return <Card title="مشاريعك" icon="▤" tone="blue"
        titleAction={onOpenLib ? <button type="button" className="gd-linkbtn gd-proj-all" onClick={onOpenLib}>كل المشاريع ←</button> : null}
        extra={
        <div className="gd-proj-extra">
            <div className="gd-chips" role="group" aria-label="فلتر المشاريع">
                <button type="button" className={onlyCurrent ? '' : 'is-on'} aria-pressed={!onlyCurrent} onClick={() => setOnlyCurrent(false)}>الكل</button>
                <button type="button" className={onlyCurrent ? 'is-on' : ''} aria-pressed={onlyCurrent} onClick={() => setOnlyCurrent(true)}>المشروع الحالي</button>
            </div>
        </div>
    }>
        {list.length ? <div className="gd-proj-grid">
            {list.map((p, i) => <button type="button" key={p.id} className={`gd-proj is-${tones[i % tones.length]}${p.current ? ' is-current' : ''}`} onClick={() => (onOpenProject ? onOpenProject(p.id) : onOpenLib?.())}>
                <span className="gd-proj-tile" aria-hidden>{p.name.trim().slice(0, 1)}</span>
                <span className="gd-proj-body">
                    <b>{p.name}</b>
                    <small>{arBand(p.count)}</small>
                    <small>{p.at ? `آخر تعديل ${fmtDate(new Date(p.at))}` : 'من غير تعديلات مسجّلة'}</small>
                </span>
                {p.current ? <span className="gd-proj-badge">مفتوح دلوقتي</span> : null}
            </button>)}
        </div> : <p className="gd-empty">مفيش مشروع مفتوح في الفلتر ده. اختار «الكل» أو افتح مشروع من المكتبة.</p>}
    </Card>;
}

export default function Home(props: HomeProps) {
    const { project, schedule, an, projectId, onGoPage, onExport, onOpenLib, snapshots, projects, onOpenProject } = props;
    const count = schedule.itemCount || schedule.items.length;
    const priced = an.costCoverage.priced;
    const totalItems = an.costCoverage.total || count;
    const hasPrices = an.totalCost > 0;
    const hasProgress = project.items.some((it) => (it.progress || 0) > 0);
    const calDays = schedule.calTotal || schedule.total;
    const months = Math.max(1, Math.round(calDays / 30.44));
    const monthsTxt = months === 1 ? 'شهر تقويمي واحد' : months === 2 ? 'شهرين تقويميين' : months <= 10 ? `${months} أشهر تقويمية` : `${months} شهر تقويمي`;
    const base = project.baselinePlan;
    const baseAt = base ? fmtDate(new Date(base.at)) : '';
    const durDelta = base && base.total > 0 ? ((schedule.total - base.total) / base.total) * 100 : null;
    const baseCount = base ? Object.keys(base.items || {}).length : 0;
    const itemDelta = baseCount > 0 ? ((count - baseCount) / baseCount) * 100 : null;
    const pct = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
    // التقدم المخطط التراكمي عند نهاية كل شهر — من منحنى المخطط اليومي نفسه (an.cum)
    const plannedSeries = useMemo(() => {
        const n = an.months.length;
        const total = Math.max(1, an.cum.length);
        if (n < 2) return [];
        return an.months.map((_, i) => an.cum[Math.min(total - 1, Math.max(0, Math.round(((i + 1) / n) * total) - 1))] || 0);
    }, [an.months, an.cum]);
    return <div className="gd-home">
        <Hero onNew={() => (onOpenLib ? onOpenLib() : onGoPage?.('items'))} onWatch={() => onGoPage?.('schedule')} projectName={project.name} />
        <div className="gd-kpis">
            <Kpi tone="violet" label={project.items.some((it) => it.rate > 0 && it.rateSrc !== 'file' && it.rateSrc !== 'manual') ? 'إجمالي التكلفة (فيها تقديري)' : 'إجمالي التكلفة'} icon={<KpiIco k="cost" />}
                value={hasPrices ? `${moneyShort(an.totalCost)} ج.م` : '—'}
                spark={hasPrices ? <Spark data={an.months.map((m) => m.cost)} tone="violet" label="الصرف الشهري المخطط على مدى المشروع" /> : null}
                sparkNote={hasPrices ? 'الصرف المخطط شهريًا' : undefined}
                sub={hasPrices ? `مسعّر ${arBand(priced)} من ${arBand(totalItems)}` : 'مفيش أسعار مسجّلة على البنود'} />
            <Kpi tone="teal" label="مدة المشروع" icon={<KpiIco k="duration" />}
                value={String(Math.round(schedule.total))} unit="يوم"
                sub={monthsTxt} chip={durDelta != null ? { text: pct(durDelta), up: durDelta >= 0 } : null} />
            <Kpi tone="amber" label="عدد الأنشطة" icon={<KpiIco k="items" />}
                value={count.toLocaleString('en-US')}
                chip={itemDelta != null ? { text: pct(itemDelta), up: itemDelta >= 0 } : null}
                sub={itemDelta != null ? `مقابل خط الأساس ${baseAt}` : 'بنود المقايسة الحالية'} />
            <Kpi tone="blue" label="نسبة التنفيذ" icon={<KpiIco k="progress" />}
                value={(hasProgress ? an.actualNow : an.plannedNow).toFixed(1)}
                unit="%"
                planned={!hasProgress}
                spark={hasProgress ? <Spark data={plannedSeries} tone="blue" label="التقدم المخطط التراكمي شهريًا" /> : null}
                chip={hasProgress ? { text: `${Math.abs(an.actualNow - an.plannedNow).toFixed(1)}% ${an.actualNow >= an.plannedNow ? 'قبل المخطط' : 'متأخر عن المخطط'}`, up: an.actualNow >= an.plannedNow } : null}
                sub={hasProgress ? `المخطط عند تاريخ الحالة ${an.plannedNow.toFixed(1)}%`
                    : an.plannedNow > 0 ? `مفيش تقدم مسجل على البنود — الرقم ده المخطط حسب الجدول (${an.plannedNow.toFixed(1)}%)`
                    : 'مفيش تقدم مسجل على البنود، فالرقم صفر'}
                bar={hasProgress ? an.actualNow : (an.plannedNow > 0 ? an.plannedNow : null)} />
        </div>
        {durDelta != null ? <p className="gd-delta-note">فروق المدة والأنشطة محسوبة مقابل خط الأساس المجمّد في {baseAt}.</p> : null}
        {projects && projects.length ? <div className="gd-row gd-row-projects"><ProjectsRow projects={projects} onOpenLib={onOpenLib} onOpenProject={onOpenProject} /></div> : null}
        <div className="gd-row gd-row-a">
            <EvmCard project={project} an={an} onGo={onGoPage} />
            <MiniGantt project={project} schedule={schedule} an={an} onGoPage={onGoPage} />
        </div>
        <div className="gd-row gd-row-b">
            <ActivityFeed project={project} snapshots={snapshots || []} onStart={() => onGoPage?.('items')} />
            <QuickActions onGoPage={onGoPage} onExport={onExport} />
            <SCurve project={project} schedule={schedule} an={an} projectId={projectId} onGoPage={onGoPage} />
        </div>
    </div>;
}
