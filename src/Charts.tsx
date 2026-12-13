import React, { useEffect, useRef, useState } from 'react';

const H = 240;

function useWidth(): [React.RefObject<HTMLDivElement>, number] {
    const ref = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(520);
    useEffect(() => {
        const node = ref.current;
        if (!node) return undefined;
        const measure = () => setWidth(Math.max(280, Math.round(node.clientWidth || 520)));
        measure();
        if (typeof ResizeObserver === 'undefined') return undefined;
        const observer = new ResizeObserver(measure);
        observer.observe(node);
        return () => observer.disconnect();
    }, []);
    return [ref, width];
}

function tightMax(value: number): number {
    // سقف المحور تلقائي وقريب من أعلى قيمة فعلية (مش أقرب 1/2/5/10 اللي بتسيب فراغ كبير)
    if (value <= 0) return 1;
    const mag = Math.pow(10, Math.floor(Math.log10(value)));
    const norm = value / mag;
    const step = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((m) => m >= norm * 1.02) || 10;
    return step * mag;
}

function short(value: number): string {
    // المقياس بقى ضيّق، فالتقسيمات بتطلع بأرقام زي 0.75M و2.25M — خانتين عشريتين بيمنعوا التقريب لـ2.3M
    if (value >= 1e6) return `${+(value / 1e6).toFixed(2)} مليون`;
    if (value >= 1e3) return `${+(value / 1e3).toFixed(1)} ألف`;
    return `${+value.toFixed(1)}`;
}

export interface Tick { i: number; label: string }

// على الشاشات الضيقة منعرضش كل العلامات: بنرمي علامة من كل كام واحدة عشان الكلام ميتلخبطش فوق بعضه
function fitTicks(ticks: Tick[], iw: number): Tick[] {
    const maxN = Math.max(2, Math.floor(iw / 64));
    if (ticks.length <= maxN) return ticks;
    const step = Math.ceil(ticks.length / maxN);
    return ticks.filter((_, i) => i % step === 0);
}

// Bars (optionally a cumulative line on a second scale of 0..max of the line).
export function BarChart(props: {
    values: number[]; ticks: Tick[]; color: string; label: string; line?: number[]; lineColor?: string; lineLabel?: string;
}) {
    const [box, W] = useWidth();
    // المحور التاني (خط) محتاج عرض أكبر للأرقام زي «11.25 مليون» — كان مقصوص على 390
    const PAD = { l: W < 420 ? 66 : 44, r: props.line ? (W < 420 ? 80 : 62) : 12, t: 16, b: 30 };
    const n = Math.max(1, props.values.length);
    const max = tightMax(Math.max(...props.values, 0));
    const lineMax = props.line ? tightMax(Math.max(...props.line, 0)) : 1;
    const iw = W - PAD.l - PAD.r;
    const ih = H - PAD.t - PAD.b;
    const slot = iw / n;
    const bw = Math.max(1.5, Math.min(26, slot * 0.72));
    const x = (i: number) => PAD.l + slot * i + slot / 2;
    const y = (v: number) => PAD.t + ih - (v / max) * ih;
    const yl = (v: number) => PAD.t + ih - (v / lineMax) * ih;
    const grid = [0, 0.25, 0.5, 0.75, 1];
    return <div ref={box} className="boq-chartbox"><svg className="boq-chart" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={props.label} direction="ltr">
        <defs>
            <linearGradient id={`g-${props.color.replace(/[^a-z0-9]/gi, '')}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={props.color} stopOpacity="1" />
                <stop offset="100%" stopColor={props.color} stopOpacity="0.55" />
            </linearGradient>
        </defs>
        {grid.map((g) => <g key={g}>
            <line x1={PAD.l} x2={W - PAD.r} y1={PAD.t + ih - g * ih} y2={PAD.t + ih - g * ih} stroke="var(--ds-hairline)" />
            <text x={PAD.l - 6} y={PAD.t + ih - g * ih + 4} textAnchor="end" fontSize="11" fill="var(--ds-ink-3)">{short(max * g)}</text>
        </g>)}
        {props.values.map((v, i) => <rect key={i} x={x(i) - bw / 2} y={y(v)} width={bw} height={Math.max(0, PAD.t + ih - y(v))} rx={Math.min(4, bw / 2)} fill={`url(#g-${props.color.replace(/[^a-z0-9]/gi, '')})`} />)}
        {props.line && <polyline fill="none" stroke={props.lineColor || '#d62839'} strokeWidth="2.2" strokeLinejoin="round" points={props.line.map((v, i) => `${x(i)},${yl(v)}`).join(' ')} />}
        {props.line && grid.map((g) => <text key={`r${g}`} x={W - PAD.r + 6} y={PAD.t + ih - g * ih + 4} textAnchor="start" fontSize="11" fill={props.lineColor || '#d62839'}>{short(lineMax * g)}</text>)}
        {fitTicks(props.ticks, iw).map((t) => <text key={t.i} x={x(t.i)} y={H - 10} textAnchor={x(t.i) > W - PAD.r - 34 ? 'end' : x(t.i) < PAD.l + 34 ? 'start' : 'middle'} fontSize="11" fill="var(--ds-ink-3)">{t.label}</text>)}
    </svg></div>;
}

// Planned S-curve (cumulative %) with the actual point at the status date.
export function SCurve(props: { cum: number[]; ticks: Tick[]; statusIdx: number; actual: number; planned: number; hasActual?: boolean }) {
    const [box, W] = useWidth();
    const PAD = { l: W < 420 ? 66 : 44, r: 12, t: 16, b: 30 };
    const n = Math.max(2, props.cum.length + 1); // الصفر + نقطة نهاية كل فترة: مفيش قفزة رأسية في أول المنحنى
    const iw = W - PAD.l - PAD.r;
    const ih = H - PAD.t - PAD.b;
    const x = (i: number) => PAD.l + (iw * i) / (n - 1);
    const y = (v: number) => PAD.t + ih - (v / 100) * ih;
    const pts = [`${x(0)},${y(0)}`].concat(props.cum.map((v, i) => `${x(i + 1)},${y(v)}`));
    const area = `${pts.join(' ')} ${x(n - 1)},${y(0)}`;
    const si = Math.max(0, Math.min(n - 1, props.statusIdx));
    const showStatus = props.statusIdx >= 0 && props.statusIdx <= n;
    // مفيش إنجاز فعلي مسجّل = مفيش خط فعلي: الصفر مش قراءة أداء
    const showActual = props.hasActual !== false;
    return <div ref={box} className="boq-chartbox"><svg className="boq-chart" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="منحنى S" direction="ltr">
        <defs>
            <linearGradient id="boq-s-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#5c76ad" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#5c76ad" stopOpacity="0.02" />
            </linearGradient>
        </defs>
        {[0, 25, 50, 75, 100].map((g) => <g key={g}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(g)} y2={y(g)} stroke="var(--ds-hairline)" />
            <text x={PAD.l - 6} y={y(g) + 4} textAnchor="end" fontSize="11" fill="var(--ds-ink-3)">{g}%</text>
        </g>)}
        <polygon points={area} fill="url(#boq-s-fill)" />
        <polyline fill="none" stroke="#5c76ad" strokeWidth="2.6" strokeLinejoin="round" points={pts.join(' ')} />
        {showStatus && <g>
            <line x1={x(si)} x2={x(si)} y1={PAD.t} y2={PAD.t + ih} stroke="#e36d42" strokeDasharray="4 4" />
            {showActual && <line x1={x(0)} y1={y(0)} x2={x(si)} y2={y(props.actual)} stroke="#d62839" strokeWidth="2.2" strokeDasharray="5 3" />}
            <circle cx={x(si)} cy={y(props.planned)} r="5" fill="#5c76ad" stroke="#fff" strokeWidth="2" />
            {showActual && <circle cx={x(si)} cy={y(props.actual)} r="5.5" fill="#d62839" stroke="#fff" strokeWidth="2" />}
        </g>}
        {fitTicks(props.ticks, iw).map((t) => <text key={t.i} x={x(t.i)} y={H - 10} textAnchor={x(t.i) > W - PAD.r - 34 ? 'end' : x(t.i) < PAD.l + 34 ? 'start' : 'middle'} fontSize="11" fill="var(--ds-ink-3)">{t.label}</text>)}
    </svg></div>;
}

// EVM money S-curve: cumulative planned value with EV/AC at the status month and an EAC projection.
export function EvmCurve(props: { cumCost: number[]; ticks: Tick[]; statusIdx: number; ev: number; ac: number; eac: number; bac: number }) {
    const [box, W] = useWidth();
    const PAD = { l: W < 420 ? 66 : 48, r: W < 420 ? 72 : 14, t: 16, b: 30 };
    const n = Math.max(2, props.cumCost.length + 1); // نقطة الصفر + نقطة لكل شهر: المنحنى بيبدأ من الصفر من غير قفزة رأسية
    const iw = W - PAD.l - PAD.r;
    const ih = H - PAD.t - PAD.b;
    const top = tightMax(Math.max(props.bac, props.eac, props.cumCost[n - 2] || 0, props.ac, props.ev, 1));
    const x = (i: number) => PAD.l + (iw * i) / (n - 1);
    const y = (v: number) => PAD.t + ih - (v / top) * ih;
    const pts = [`${x(0)},${y(0)}`].concat(props.cumCost.map((v, i) => `${x(i + 1)},${y(v)}`));
    const area = `${pts.join(' ')} ${x(n - 1)},${y(0)}`;
    const si = Math.max(0, Math.min(n - 1, props.statusIdx));
    const showStatus = props.statusIdx >= 0 && props.statusIdx < n;
    const grid = [0, 0.25, 0.5, 0.75, 1];
    return <div ref={box} className="boq-chartbox"><svg className="boq-chart" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="منحنى القيمة المكتسبة" direction="ltr">
        <defs>
            <linearGradient id="boq-evm-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#5c76ad" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#5c76ad" stopOpacity="0.02" />
            </linearGradient>
        </defs>
        {grid.map((g) => <g key={g}>
            <line x1={PAD.l} x2={W - PAD.r} y1={PAD.t + ih - g * ih} y2={PAD.t + ih - g * ih} stroke="var(--ds-hairline)" />
            <text x={PAD.l - 6} y={PAD.t + ih - g * ih + 4} textAnchor="end" fontSize="11" fill="var(--ds-ink-3)">{short(top * g)}</text>
        </g>)}
        <polygon points={area} fill="url(#boq-evm-fill)" />
        <polyline fill="none" stroke="#5c76ad" strokeWidth="2.6" strokeLinejoin="round" points={pts.join(' ')} />
        {showStatus && <g>
            <line x1={x(si)} x2={x(si)} y1={PAD.t} y2={PAD.t + ih} stroke="#e36d42" strokeDasharray="4 4" />
            {props.eac > 0 && props.ac > 0 && <line x1={x(si)} y1={y(props.ac)} x2={x(n - 1)} y2={y(props.eac)} stroke="#d62839" strokeWidth="2" strokeDasharray="5 3" />}
            {props.ev > 0 && <circle cx={x(si)} cy={y(props.ev)} r="5.5" fill="#2f9e6b" stroke="var(--ds-bg1)" strokeWidth="2" />}
            {props.ac > 0 && <circle cx={x(si)} cy={y(props.ac)} r="5.5" fill="#d62839" stroke="var(--ds-bg1)" strokeWidth="2" />}
            {props.eac > 0 && <circle cx={x(n - 1)} cy={y(props.eac)} r="5" fill="none" stroke="#d62839" strokeWidth="2" strokeDasharray="3 2" />}
            <circle cx={x(si)} cy={y(Math.min(props.bac, (props.cumCost[si - 1] || 0)))} r="4.5" fill="#5c76ad" stroke="var(--ds-bg1)" strokeWidth="2" />
        </g>}
        {fitTicks(props.ticks, iw).map((t) => <text key={t.i} x={x(t.i)} y={H - 10} textAnchor="middle" fontSize="11" fill="var(--ds-ink-3)">{t.label}</text>)}
    </svg></div>;
}

/** المصروف على الأرض مقابل التحصيل من المستخلصات: خطين تراكميين، والمساحة بينهم هي الفلوس المحبوسة */
export function PayCurve(props: { spend: number[]; collect: number[]; ticks: Tick[] }) {
    const [box, W] = useWidth();
    const PAD = { l: W < 420 ? 66 : 48, r: W < 420 ? 72 : 14, t: 16, b: 30 };
    const n = Math.max(2, Math.max(props.spend.length, props.collect.length) + 1);
    const iw = W - PAD.l - PAD.r;
    const ih = H - PAD.t - PAD.b;
    const top = tightMax(Math.max(props.spend[props.spend.length - 1] || 0, props.collect[props.collect.length - 1] || 0, 1));
    const x = (i: number) => PAD.l + (iw * i) / (n - 1);
    const y = (v: number) => PAD.t + ih - (v / top) * ih;
    const pts = (arr: number[]) => [`${x(0)},${y(0)}`].concat(arr.map((v, i) => `${x(i + 1)},${y(v)}`));
    const sp = pts(props.spend);
    const co = pts(props.collect);
    const gap = sp.concat(co.slice().reverse());
    const grid = [0, 0.25, 0.5, 0.75, 1];
    return <div ref={box} className="boq-chartbox"><svg className="boq-chart" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="المصروف على الأرض مقابل اللي بتقبضه من المستخلصات" direction="ltr">
        {grid.map((g) => <g key={g}>
            <line x1={PAD.l} x2={W - PAD.r} y1={PAD.t + ih - g * ih} y2={PAD.t + ih - g * ih} stroke="var(--ds-hairline)" />
            <text x={PAD.l - 6} y={PAD.t + ih - g * ih + 4} textAnchor="end" fontSize="11" fill="var(--ds-ink-3)">{short(top * g)}</text>
        </g>)}
        <polygon points={gap.join(' ')} fill="#d62839" fillOpacity="0.10" />
        <polyline fill="none" stroke="#d62839" strokeWidth="2.6" strokeLinejoin="round" points={sp.join(' ')} />
        <polyline fill="none" stroke="#2f9e6b" strokeWidth="2.6" strokeLinejoin="round" points={co.join(' ')} />
        {fitTicks(props.ticks, iw).map((t) => <text key={t.i} x={x(t.i)} y={H - 10} textAnchor="middle" fontSize="11" fill="var(--ds-ink-3)">{t.label}</text>)}
    </svg></div>;
}
