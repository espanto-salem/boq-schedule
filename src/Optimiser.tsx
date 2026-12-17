/**
 * «الأطقم والحل الأمثل» — شاشة محرّك الحل الأمثل
 * Crews & optimisation screen: the finding first, then the time/cost trade,
 * then the numbers the user owns (team rate and team size per trade).
 *
 * Same components and classes as the rest of the app — مفيش ستايل جديد.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Caption, DNum, Group, Paragraph } from './ui';
import { money } from './analysis';
import { dateFor, fmtDate, TRADE_LABEL, TRADE_ORDER, type Project, arBand } from './boq';
import {
    optimise, planFromProject, peakCrews, defaultRates, defaultCrewSizes, crewPlanCsv, RATE_DEFAULT,
    type OptimiseResult, type Point,
} from './optimiser/index';

const TRADES = TRADE_ORDER;

/** توقيع خفيف للخطة — عشان الحساب ما يتكررش مع كل حرف في أي خانة تانية */
function planSignature(project: Project): string {
    const items = project.items.map((it) => `${it.id}:${it.qty}:${it.prod}:${it.crew}:${it.manual}:${it.manualSet ? 1 : 0}:${it.pin || 0}:${(it.preds || []).length}:${it.trade}`).join('|');
    return `${project.start}|${(project.weekend || []).join(',')}|${project.capacity || 0}|${items}`;
}

const pct = (v: number): string => `${v.toFixed(1)}%`;

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
    return <label className="boq-field"><span>{label}</span>{children}{hint ? <em>{hint}</em> : null}</label>;
}

/** علامات محورية بأرقام مستديرة */
function niceTicks(min: number, max: number, count: number): number[] {
    const span = Math.max(1e-9, max - min);
    const ladder = [1, 2, 2.5, 5, 10];
    let best: { step: number; n: number } | null = null;
    for (let k = -2; k <= 6; k += 1) {
        for (const m of ladder) {
            const step = m * Math.pow(10, k);
            const n = Math.floor(max / step) - Math.ceil(min / step) + 1;
            if (n < 2 || n > 8) continue;
            if (!best || Math.abs(n - count) < Math.abs(best.n - count)) best = { step, n };
        }
    }
    if (!best) return [min, max];
    const step = best.step;
    const out: number[] = [];
    for (let v = Math.ceil(min / step) * step; v <= max + step * 0.001; v += step) out.push(Math.round(v * 1000) / 1000);
    return out.length >= 2 ? out : [min, max];
}

function shortMoney(v: number): string {
    if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(2).replace(/\.?0+$/, '')} مليون`;
    if (Math.abs(v) >= 1e4) return `${Math.round(v / 1000)} ألف`;
    return money(v);
}

/** رسم المنحنى: أيام العمل في الأفقي والتكلفة في الرأسي — بياخد عرض الشاشة زي أي بلوك في التطبيق */
function FrontierChart({ points, sel, onSelect }: { points: Point[]; sel: number; onSelect: (i: number) => void }) {
    const wrap = useRef<HTMLDivElement | null>(null);
    const [w, setW] = useState(720);
    useEffect(() => {
        const el = wrap.current;
        if (!el) return;
        const set = (): void => setW(Math.max(300, el.clientWidth || 720));
        set();
        const ro = new ResizeObserver(set);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    const narrow = w < 520;
    const W = w;
    const H = narrow ? 300 : 250;
    const padL = narrow ? 54 : 68;
    const padR = narrow ? 24 : 32;
    const padT = 22;
    const padB = narrow ? 34 : 36;
    const xs = points.map((p) => p.finish);
    const ys = points.map((p) => p.money || 0);
    const xMin = Math.min(...xs);
    const xMax = Math.max(...xs);
    const yMin = Math.min(...ys);
    const yMax = Math.max(...ys);
    const yPad = (yMax - yMin) * 0.12 || 1;
    const lo = yMin - yPad;
    const hi = yMax + yPad;
    const x = (v: number): number => padL + ((v - xMin) / Math.max(1, xMax - xMin)) * (W - padL - padR);
    const y = (v: number): number => H - padB - ((v - lo) / Math.max(1e-9, hi - lo)) * (H - padT - padB);
    const xTicks = niceTicks(xMin, xMax, narrow ? 3 : 5).filter((v) => v >= xMin && v <= xMax);
    const yTicks = niceTicks(lo, hi, narrow ? 3 : 4).filter((v) => v >= lo && v <= hi);
    const fs = narrow ? 10 : 11;

    const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.finish).toFixed(1)},${y(p.money || 0).toFixed(1)}`).join(' ');
    const base = points[0];
    const fastest = points[points.length - 1];

    return <div ref={wrap} className="boq-opt-chartwrap">
        <svg className="boq-opt-chart" viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label="منحنى الوقت والتكلفة">
            {yTicks.map((t) => <g key={`y${t}`}>
                <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="var(--ds-hairline)" strokeWidth="1" />
                <text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize={fs} fill="var(--ds-ink-3)">{shortMoney(t)}</text>
            </g>)}
            {xTicks.map((t) => <g key={`x${t}`}>
                <line x1={x(t)} x2={x(t)} y1={padT} y2={H - padB} stroke="var(--ds-hairline)" strokeWidth="1" strokeDasharray="3 4" />
                <text x={x(t)} y={H - padB + 15} textAnchor="middle" fontSize={fs} fill="var(--ds-ink-3)">{Math.round(t)}</text>
            </g>)}
            <text x={padL - 6} y={padT - 8} textAnchor="end" fontSize={fs} fill="var(--ds-ink-3)">ج.م</text>
            <text x={W - padR} y={H - 4} textAnchor="end" fontSize={fs} fill="var(--ds-ink-3)">أيام عمل</text>
            <path d={line} fill="none" stroke="#5c76ad" strokeWidth={narrow ? 2 : 2.5} strokeLinejoin="round" />
            {points.map((p, i) => {
                const isSel = i === sel;
                const isBase = i === 0;
                const isFast = i === points.length - 1;
                const fill = isBase ? 'var(--ds-ink)' : isFast ? '#c63f0a' : '#5c76ad';
                return <g key={i} onClick={() => onSelect(i)} style={{ cursor: 'pointer' }}>
                    <circle cx={x(p.finish)} cy={y(p.money || 0)} r={isSel ? 7 : 4.5} fill={fill} stroke={isSel ? 'var(--ds-ink)' : 'transparent'} strokeWidth={isSel ? 2 : 0} opacity={isSel || isBase || isFast ? 1 : 0.7} />
                    <title>{`${p.finish} يوم عمل · ${money(p.money || 0)} ج.م${isBase ? ' · خطتك الحالية' : ''}${isFast ? ' · أسرع خطة لقيناها' : ''}`}</title>
                    <circle cx={x(p.finish)} cy={y(p.money || 0)} r={13} fill="transparent" />
                </g>;
            })}
        </svg>
    </div>;
}

export function Optimiser({ project, projectId, update }: { project: Project; projectId?: string; update: (p: Project, keepScen?: boolean, expectId?: string) => void }) {
    const rates = useMemo(() => ({ ...defaultRates(), ...(project.crewRates || {}) }), [project.crewRates]);
    const sizes = useMemo(() => ({ ...defaultCrewSizes(), ...(project.crewSizes || {}) }), [project.crewSizes]);
    const [out, setOut] = useState<OptimiseResult | null>(null);
    const [busy, setBusy] = useState(true);
    const [sel, setSel] = useState(0);
    const [note, setNote] = useState('');
    const sig = planSignature(project);
    const ratesSig = TRADES.map((t) => `${t}:${rates[t]}:${sizes[t]}`).join(',');

    useEffect(() => {
        setBusy(true);
        const timer = setTimeout(() => {
            const plan = planFromProject(project);
            const pool = {
                crews: peakCrews(project),
                costPerCrewDay: rates,
                workersPerCrew: sizes,
                labels: TRADE_LABEL,
                maxWorkers: project.capacity || 0,
            };
            const r = optimise(plan, pool, { searchSteps: 600, frontierSteps: 60, poolFromPlan: true });
            setOut(r);
            setSel(0);
            setBusy(false);
        }, 30);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sig, ratesSig]);

    const setRate = (trade: string, value: number): void => {
        update({ ...project, crewRates: { ...rates, [trade]: Math.max(0, Math.round(value)) } }, false, projectId);
        setNote('');
    };
    const setSize = (trade: string, value: number): void => {
        const n = Math.min(50, Math.max(1, Math.round(value)));
        update({ ...project, crewSizes: { ...sizes, [trade]: n } }, false, projectId);
        setNote('');
    };
    const resetRates = (): void => {
        update({ ...project, crewRates: undefined, crewSizes: undefined }, false, projectId);
        setNote('رجعت أسعار وأحجام الأطقم الافتراضية.');
    };

    const download = (point: Point): void => {
        const csv = crewPlanCsv(point, project, TRADE_LABEL);
        const url = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a');
        const safe = `${(project.name || 'مشروع').replace(/[\\/:*?"<>|]+/g, '-')}-خطة-الأطقم-${point.finish}-يوم.csv`;
        link.href = url;
        link.download = safe;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        setNote(`اتنزّلت خطة الأطقم: ${safe}`);
    };

    if (!out) {
        return <Group label="الأطقم والحل الأمثل" heading>
            <Paragraph>بنحسب أقصر مدة ممكنة بالأطقم اللي عندك، وأقل تكلفة إضافية لكل تاريخ نهاية.</Paragraph>
            <p className="boq-muted">{busy ? 'لحظة… بنحسب.' : ''}</p>
        </Group>;
    }

    if (!out.feasible) {
        return <Group label="الأطقم والحل الأمثل" heading>
            <Paragraph>المحرك محتاج يعرف أطقم كل تخصص عشان يحسب.</Paragraph>
            {out.notes.map((n, i) => <p key={i} className="boq-note is-warn">{n}</p>)}
        </Group>;
    }

    const point = out.frontier[Math.min(sel, out.frontier.length - 1)];
    const startDate = fmtDate(dateFor(project.start, 0, project.weekend));
    const endDate = fmtDate(dateFor(project.start, Math.max(0, point.finish - 1), project.weekend));
    const base = out.frontier[0];
    const fastest = out.frontier[out.frontier.length - 1];

    return <Group label="الأطقم والحل الأمثل" heading>
        {out.verdict.lines.map((line, i) => i === 0
            ? <p key={i} className="boq-note">{line}</p>
            : <p key={i} className="boq-muted">{line}</p>)}

        {busy ? <p className="boq-muted">بنعيد الحساب…</p> : null}

        <div className="boq-sub">منحنى الوقت والتكلفة</div>
        <Paragraph>كل نقطة خطة كاملة ممكن تنفيذها: أيام العمل في الأفقي، وتكلفة العمالة في الرأسي. دوس على أي نقطة تشوف تفاصيلها وتنزّل خطة أطقمها.</Paragraph>
        <FrontierChart points={out.frontier} sel={sel} onSelect={setSel} />
        <p className="boq-muted">الأرقام دي من بحث الأطقم في الشاشة دي. محرك الضغط الكامل في شاشة البدائل بيزوّد أطقم على المسار الحرج كله، فممكن يوصل لرقم أقل — وده الرقم اللي بيتعرض هناك.</p>
        <div className="boq-legend2">
            <span><i style={{ background: 'var(--ds-ink)' }} />خطتك الحالية ({base.finish} يوم · {money(base.money || 0)} ج.م)</span>
            <span><i style={{ background: '#c63f0a' }} />أسرع نقطة في البحث ده — أكتر أطقم ({fastest.finish} يوم · {money(fastest.money || 0)} ج.م)</span>
            <span><i style={{ background: '#5c76ad' }} />باقي النقاط ({out.frontier.length - 2})</span>
        </div>

        <div className="boq-mini">
            <div className="boq-stat"><span>النهاية</span><b>{endDate}</b></div>
            <div className="boq-stat"><span>أيام عمل</span><b>{point.finish}</b></div>
            <div className="boq-stat"><span>طقم-يوم</span><b>{Math.round(point.crewDays)}</b></div>
            <div className="boq-stat"><span>تكلفة العمالة</span><b>{money(point.money || 0)} ج.م</b></div>
            <div className="boq-stat"><span>زيادة عن خطتك</span><b>{point.extraMoney ? `+${money(point.extraMoney)} ج.م` : 'صفر'}</b></div>
            <div className="boq-stat"><span>بنود اتكسّرت</span><b>{point.crashed.length}</b></div>
        </div>
        <Caption>الخطة بتبدأ {startDate} وتخلص {endDate} · {point.crashed.length ? `${arBand(point.crashed.length)} اتكسّرت (طقم زيادة أو وقت إضافي)` : 'من غير أي تكسير'} · الفرق عن الحد الأدنى المضمون {pct(point.gapPct)}.</Caption>
        <div className="boq-tools">
            <button type="button" className="boq-btn is-primary" onClick={() => download(point)}>نزّل خطة الأطقم (CSV)</button>
            {sel !== 0 ? <button type="button" className="boq-btn is-quiet" onClick={() => setSel(0)}>رجّع لخطتك الحالية</button> : null}
        </div>
        {note ? <p className="boq-note">{note}</p> : null}

        <div className="boq-sub">أسعار وأحجام الأطقم</div>
        <Paragraph>الأرقام دي أسعار سوق القاهرة (ديسمبر ٢٠٢٦) شاملة المصاريف الإدارية، وهي <b>افتراضية</b> — اكتب أرقامك وهي اللي هتتحسب. السعر لليوم الواحد للطقم كله، مش للفرد.</Paragraph>
        {TRADES.map((t) => <div className="boq-opt-rate" key={t}>
            <b className="boq-opt-rate-nm">{TRADE_LABEL[t]}</b>
            <Field label="تكلفة الطقم/يوم (ج.م)">
                <DNum key={`${projectId || ''}-r-${t}`} value={rates[t] || 0} onCommit={(v) => setRate(t, v)} min={0} max={100000} step={50} aria-label={`تكلفة طقم ${TRADE_LABEL[t]}`} />
            </Field>
            <Field label="أفراد الطقم">
                <DNum key={`${projectId || ''}-s-${t}`} value={sizes[t] || 1} onCommit={(v) => setSize(t, v)} min={1} max={50} step={1} aria-label={`أفراد طقم ${TRADE_LABEL[t]}`} />
            </Field>
            <em className="boq-muted">{RATE_DEFAULT[t] ? RATE_DEFAULT[t].team : 'طقم'} · {sizes[t]} أفراد</em>
        </div>)}
        <div className="boq-tools">
            <button type="button" className="boq-btn is-quiet" onClick={resetRates}>رجّع الأسعار الافتراضية</button>
        </div>
        <Caption>{`إجمالي العمالة في خطتك كما هي: ${Math.round(out.baseCrewDays)} طقم-يوم بتكلفة ${money(out.baseMoney || 0)} ج.م، على ${out.baseFinish} يوم عمل.`}</Caption>
    </Group>;
}
