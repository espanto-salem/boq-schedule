import { arBand, arRel } from './boq';
import { useState } from 'react';
import { EvmCurve, BarChart, PayCurve, type Tick } from './Charts';
import { compute, TERM_TIP, type Project, type DelayEntry } from './boq';
import { DNum } from './ui';
import { DateField } from './App';
import { costOf, money, workersOf, evmOf, todayISO, type Analysis } from './analysis';

const nv = (v: string) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const Field = ({ label, value, onChange, hint, step, max, sug, est }: { label: string; value: number; onChange: (v: number) => void; hint?: string; step?: number; max?: number; sug?: { value: number; basis: string }; est?: boolean }) => <label className="boq-field">
    <span>{label}{est ? <i className="boq-badge is-est" title="قيمة استرشادية من النظام — عدّلها لو شروط العقد عندك مختلفة">تقدير</i> : null}</span>
    <DNum inputMode="decimal" min={0} max={max} step={step || 1} value={value} onCommit={onChange} />
    {hint ? <em>{hint}</em> : null}
    {sug ? <SugBtn get={() => sug} apply={onChange} /> : null}
</label>;

function loadOf(project: Project) {
    const s = compute(project);
    const days = new Array<number>(Math.max(1, s.total)).fill(0);
    s.items.forEach((it) => { for (let d = it.es; d < it.ef; d += 1) if (d < days.length) days[d] += workersOf(it); });
    return { s, days };
}

// تسوية جشعة: بنأجّل بنود غير حرجة (ليها سماحية) في أيام الزحمة من غير ما نأخّر نهاية المشروع
/** عدد البنود اللي التسوية هتثبّتها — بيتقال قبل التطبيق، مش بعده */
export function levelPreviewPins(project: Project, cap: number): number {
    const r = levelProject(project, cap);
    return r.project.items.filter((it) => (it.pin || 0) > 0 && !(project.items.find((x) => x.id === it.id)?.pin)).length;
}
export function levelProject(project: Project, cap: number): { project: Project; moved: number; ok: boolean } {
    const excessOf = (pr: Project) => loadOf(pr).days.reduce((t, v) => t + Math.max(0, v - cap), 0);
    let cur = project; let moved = 0; let ex = excessOf(cur);
    const base = compute(project).total;
    for (let i = 0; i < 60 && ex > 0; i += 1) {
        const s = compute(cur);
        let best: { pr: Project; ex: number } | null = null;
        s.items.filter((it) => it.tf > 0 && !it.critical).forEach((c) => {
            for (let sh = 1; sh <= Math.min(c.tf, 30); sh += 1) {
                const next = { ...cur, items: cur.items.map((x) => (x.id === c.id ? { ...x, pin: c.es + sh } : x)) };
                if (compute(next).total > base) break;
                const e = excessOf(next);
                if (e < ex && (!best || e < best.ex)) best = { pr: next, ex: e };
            }
        });
        if (!best) break;
        cur = (best as { pr: Project; ex: number }).pr; ex = (best as { pr: Project; ex: number }).ex; moved += 1;
    }
    return { project: cur, moved, ok: ex === 0 };
}

export function CapacityPanel({ project, update }: { project: Project; update: (p: Project) => void }) {
    const cap = project.capacity || 0;
    const [msg, setMsg] = useState('');
    const { days } = loadOf(project);
    const over = cap > 0 ? days.filter((v) => v > cap).length : 0;
    const peak = Math.max(0, ...days);
    return <>
        <div className="boq-sub">سعة الموقع</div>
        <div className="boq-pair">
            <Field label="أقصى عدد عمال في اليوم (سعة الموقع)" value={project.capacity || ''} onChange={(v) => { setMsg(''); update({ ...project, capacity: Math.max(0, Math.round(v)) }); }} hint="سيبه فاضي = من غير حد" />
            <div><SugBtn get={() => peak > 0 ? ({ value: Math.max(1, Math.round(peak * 0.8)), basis: `80% من ذروة العمالة الحالية (${peak}) كسعة واقعية، والتسوية هتحاول تنزّل الزحمة عليها` }) : null} apply={(v) => { setMsg(''); update({ ...project, capacity: v }); }} /></div>
        </div>
        {cap > 0 && over > 0 ? <div className="boq-note is-warn" role="alert">
            تحذير: العمالة بتعدّي سعة الموقع ({cap} عامل) في {over} يوم، والذروة {peak} عامل.
            <div className="boq-tools"><button type="button" className="boq-btn" onClick={() => {
                const r = levelProject(project, cap);
                if (r.moved === 0) { setMsg('مفيش بنود غير حرجة تتأجّل من غير ما النهاية تتأخر. الحل: زوّد السعة أو راجع الأطقم.'); return; }
                update(r.project);
                setMsg(r.ok ? `اتأجّل ${arBand(r.moved)} (غير حرج) والعمالة بقت جوه السعة، والنهاية زي ما هي.` : `اتأجّل ${arBand(r.moved)} وفضل زحمة في أيام على المسار الحرج. النهاية زي ما هي، والباقي محتاج قرار منك.`);
            }}>{(() => { const n = levelPreviewPins(project, cap); return n > 0 ? `طبّق اقتراح التسوية (هيثبّت ${n === 1 ? 'بند واحد' : n === 2 ? 'بندين' : n <= 10 ? `${n} بنود` : `${n} بند`})` : 'طبّق اقتراح التسوية'; })()}</button></div>
        </div> : null}
        {cap > 0 && over === 0 ? <p className="boq-note">العمالة جوه سعة الموقع طول المشروع (الذروة {peak} عامل).</p> : null}
        {msg ? <p className="boq-note">{msg}</p> : null}
    </>;
}

export const CASH_DEF = { advance: 10, retention: 5, tax: 14, payDays: 30 };
export function CashTerms({ project, update, an }: { project: Project; update: (p: Project) => void; an: Analysis }) {
    const c = project.cash || { advance: 0, retention: 0, tax: 0 };
    const setKeys: string[] = Array.isArray(c.set) ? c.set : [];
    const est = (k: string) => !setKeys.includes(k);
    const v = (k: 'advance' | 'retention' | 'tax' | 'payDays') => (est(k) ? CASH_DEF[k] : typeof c[k] === 'number' ? (c[k] as number) : CASH_DEF[k]);
    // أي تعديل من المستخدم بيثبّت القيمة (وبيشيل علامة «تقدير») — والحساب بيفضل على نفس الأرقام، مفيش أي مبلغ بيتغير
    const put = (k: 'advance' | 'retention' | 'tax' | 'payDays', val: number) => update({ ...project, cash: { ...c, [k]: Math.max(0, Math.min(k === 'payDays' ? 365 : 100, val)), set: setKeys.includes(k) ? setKeys : setKeys.concat([k]) } });
    const adv = v('advance'); const ret = v('retention'); const tax = v('tax'); const payDays = v('payDays');
    const n = an.months.length;
    const rows = an.months.map((m, i) => {
        const a = m.cost * adv / 100;
        const r = m.cost * ret / 100;
        const t = m.cost * tax / 100;
        const release = i === n - 1 ? an.totalCost * ret / 100 : 0;
        const first = i === 0 ? an.totalCost * adv / 100 : 0;
        return { label: m.label, gross: m.cost, adv: a, ret: r, tax: t, net: m.cost - a - r + t + release + first, note: [first ? 'شامل الدفعة المقدمة' : '', release ? 'شامل الإفراج عن الاستقطاع' : ''].filter(Boolean).join(' + ') };
    });
    // الفلوس اللي بتقبضها بتوصل بعد مدة السداد: بنزحزح التحصيل للأمام بعدد شهور، والفرق هو رأس المال الشغّال
    const shift = Math.max(0, Math.round(payDays / 30));
    const collect = new Array<number>(Math.max(1, n)).fill(0);
    rows.forEach((r, i) => { const j = Math.min(Math.max(0, n - 1), i + shift); collect[j] += r.net; });
    let cs = 0; let cc = 0;
    const spend = an.months.map((m) => (cs += m.cost));
    const coll = collect.map((x) => (cc += x));
    const gaps = spend.map((s, i) => s - coll[i]);
    const maxGap = Math.max(0, ...gaps);
    const gapAt = gaps.indexOf(maxGap);
    const top = rows.slice().sort((a, b) => b.net - a.net).slice(0, 3);
    const ticks: Tick[] = an.months.map((row, i) => ({ i, label: `${Number(row.key.slice(5))}/${row.key.slice(2, 4)}` })).filter((_, i, all) => all.length <= 8 || i % Math.ceil(all.length / 8) === 0);
    return <>
        <div className="boq-sub">شروط الدفع والمستخلصات</div>
        <p className="boq-muted">أرقام «تقدير» تحت هي افتراضات النظام (دفعة مقدمة 10%، استقطاع 5%، ضريبة 14%، سداد بعد 30 يوم). عدّلها بشروط عقدك وهيتبقى المحسوب عليها — التعديل بيوصف تحصيلك، ومش بيغيّر أي سعر أو تكلفة في المشروع.</p>
        <div className="boq-pair">
            <Field label="دفعة مقدمة %" value={adv} est={est('advance')} max={100} onChange={(x) => put('advance', x)} hint="بتستلمها في الشهر الأول وتتخصم بالتساوي من كل مستخلص" />
            <Field label="استقطاع ضمان أعمال %" value={ret} est={est('retention')} max={100} onChange={(x) => put('retention', x)} hint="بيتخصم من كل مستخلص ويتحرّر في آخر شهر" />
            <Field label="ضريبة / قيمة مضافة %" value={tax} est={est('tax')} max={100} onChange={(x) => put('tax', x)} hint="بتتضاف على قيمة كل مستخلص" />
            <Field label="السداد بعد (يوم)" value={payDays} est={est('payDays')} max={365} onChange={(x) => put('payDays', x)} hint="المدة من تقديم المستخلص لحد ما الفلوس توصلك" />
        </div>
        {n ? <>
            <div className="boq-charttitle">المصروف الفعلي على الأرض مقابل اللي بتقبضه من المستخلصات (بالجنيه، تراكمي)</div>
            <div className="boq-legend2">
                <span><i style={{ background: '#d62839' }} />المصروف الفعلي على الأرض</span>
                <span><i style={{ background: '#2f9e6b' }} />اللي بتقبضه من المستخلصات</span>
                <span><i style={{ background: 'rgba(214,40,57,0.25)' }} />الفرق (فلوسك المحبوسة)</span>
            </div>
            <PayCurve spend={spend} collect={coll} ticks={ticks} />
            <p className="boq-note">{maxGap > 0
                ? <>أكبر فرق تمويل: <b>{money(maxGap)} ج.م</b> في {an.months[Math.max(0, gapAt)] ? an.months[Math.max(0, gapAt)].label : 'آخر الشهر'} — الفلوس دي بتصرفها من جيبك قبل ما تقبضها من المستخلص.</>
                : 'مفيش فرق تمويل في الشروط الحالية: اللي بتقبضه بيغطي المصروف طول المشروع.'}</p>
            <p className="boq-muted">إجمالي المصروف {money(an.totalCost)} ج.م · إجمالي التحصيل الصافي {money(coll[coll.length - 1] || 0)} ج.م (شامل الضريبة اللي بتتورّد للمصلحة، مش فلوس بتفضل معاك). المصروف هنا توزيع تكلفة الخطة على الشهور — لو مسجّل تكلفة فعلية للبنود، الفعلي هو المرجع.</p>
            <div className="boq-scroll"><table className="boq-table2">
                <thead><tr><th>الشهر</th><th>المستخلص</th><th>خصم الدفعة المقدمة</th><th>استقطاع</th><th>ضريبة</th><th>الصافي المتوقع</th></tr></thead>
                <tbody>{rows.map((r) => <tr key={r.label}><td data-k="الشهر" className="is-k">{r.label}</td><td data-k="المستخلص">{money(r.gross)}</td><td data-k="خصم الدفعة المقدمة">{money(r.adv)}</td><td data-k="استقطاع">{money(r.ret)}</td><td data-k="ضريبة">{money(r.tax)}</td><td data-k="الصافي المتوقع">{money(r.net)}{r.note ? <small> ({r.note})</small> : null}</td></tr>)}</tbody>
            </table></div>
            <p className="boq-note">أعلى 3 دفعات صافية: {top.map((r) => `${r.label} (${money(r.net)})`).join('، ')}.</p>
        </> : <p className="boq-note">حط نسب الدفعة المقدمة والاستقطاع والضريبة علشان يتحسب الصافي لكل مستخلص.</p>}
    </>;
}

export function EvmPanel({ project, projectId, update, an }: { project: Project; projectId?: string; update: (p: Project, keepScen?: boolean, expectId?: string) => void; an: Analysis }) {
    const items = project.items;
    const { bac, pv, ev, ac, cpi, spi, eac } = evmOf(project, an);
    const f = (v: number) => (v > 0 ? v.toFixed(2) : '-');
    const rec = project.items.some((it) => (it.progress || 0) > 0);
    return <>
        <div className="boq-sub" title={TERM_TIP.EVM}>التكلفة الفعلية وقيمة الإنجاز (EVM)</div>
        <p className="boq-muted">اكتب التكلفة الفعلية المصروفة لكل بند (ج.م). المؤشرات بتتحسب على البنود اللي ليها تكلفة فعلية بس.</p>
        {!project.baselinePlan ? <p className="boq-note is-warn" role="status">مفيش خط أساس مثبّت: المؤشرات دي مقارنة بالخطة الحالية اللي بتتغير مع أي تعديل، فمتعتمدش عليها كانحراف رسمي. ثبّت خط الأساس من «ثبّت الخطة الحالية كخط أساس» في الإعدادات.</p> : null}
        <div className="boq-mini boq-evm">
            <div className="boq-stat"><span>الميزانية BAC</span><b>{money(bac)}</b></div>
            <div className="boq-stat"><span>القيمة المخططة PV</span><b>{money(pv)}</b></div>
            <div className="boq-stat"><span>القيمة المكتسبة EV</span><b>{money(ev)}</b></div>
            <div className="boq-stat"><span>التكلفة الفعلية AC</span><b>{money(ac)}</b></div>
            <div className={`boq-stat ${cpi && cpi < 1 ? 'is-bad' : cpi ? 'is-good' : ''}`}><span>CPI (كفاءة التكلفة)</span><b>{f(cpi)}</b></div>
            <div className={`boq-stat ${spi && spi < 1 ? 'is-bad' : spi ? 'is-good' : ''}`}><span>SPI (كفاءة الجدول)</span><b>{f(spi)}</b></div>
            <div className="boq-stat"><span>التكلفة المتوقعة EAC</span><b>{eac ? money(eac) : '-'}</b></div>
            <div className={`boq-stat ${eac && eac > bac ? 'is-bad' : ''}`}><span>الفرق المتوقع VAC</span><b>{eac ? money(bac - eac) : '-'}</b></div>
        </div>
        {bac > 0 ? <>
            <div className="boq-charttitle">منحنى القيمة تراكميًا (بالجنيه)</div>
            <div className="boq-legend2">
                <span><i style={{ background: '#5c76ad' }} />المخطط PV</span>
                <span><i style={{ background: '#2f9e6b' }} />المكتسب EV</span>
                <span><i style={{ background: '#d62839' }} />الفعلي AC</span>
                {eac > 0 ? <span><i style={{ background: 'transparent', border: '2px dashed #d62839' }} />المتوقع EAC</span> : null}
            </div>
            <EvmCurve cumCost={an.months.map((row) => row.cum)} ticks={an.months.map((row, i) => ({ i, label: `${Number(row.key.slice(5))}/${row.key.slice(2, 4)}` })).filter((_, i, all) => all.length <= 8 || i % Math.ceil(all.length / 8) === 0) as Tick[]} statusIdx={an.months.findIndex((row) => row.key === an.statusDate.slice(0, 7))} ev={ev} ac={ac} eac={eac} bac={bac} />
        </> : null}
        {(cpi > 0 || spi > 0) ? <>
            <div className="boq-charttitle">كفاءة التكلفة والجدول (1.00 = على المخطط بالظبط)</div>
            <div className="boq-gauges">
                {([{ label: 'CPI — كفاءة التكلفة', v: cpi, tip: TERM_TIP.CPI }, { label: 'SPI — كفاءة الجدول', v: spi, tip: TERM_TIP.SPI }]).filter((g) => g.v > 0).map((g) => <div className="boq-gauge" key={g.label} title={g.tip}>
                    <span className="boq-gauge-l">{g.label}</span>
                    <div className="boq-gauge-track" dir="ltr"><i className={g.v < 1 ? 'is-bad' : 'is-good'} style={{ width: `${Math.min(100, (g.v / 2) * 100)}%` }} /><b className="boq-gauge-mark" /></div>
                    <b className={`boq-gauge-v ${g.v < 1 ? 'is-bad' : 'is-good'}`}>{g.v.toFixed(2)}</b>
                </div>)}
            </div>
        </> : null}
        {eac > 0 && bac > 0 ? <>
            <div className="boq-charttitle">الميزانية مقابل المصروف والمتوقع</div>
            <BarChart values={[bac, ac, eac]} ticks={[{ i: 0, label: 'BAC الميزانية' }, { i: 1, label: 'AC المصروف' }, { i: 2, label: 'EAC المتوقع' }]} color="#73a89a" label="مقارنة الميزانية بالمصروف والمتوقع" />
        </> : null}
        <p className="boq-note">SPI و CPI مع بعض: {cpi ? (!spi ? (cpi < 1 ? 'بتصرف أكتر من المخطط (SPI هيظهر لما تاريخ المتابعة يعدّي بداية المشروع).' : 'التكلفة تمام (SPI هيظهر لما تاريخ المتابعة يعدّي بداية المشروع).') : cpi < 1 && spi < 1 ? 'متأخر وبيصرف أكتر من المخطط.' : cpi < 1 ? 'ماشي في الجدول بس بتصرف أكتر من المخطط.' : spi < 1 ? 'التكلفة مظبوطة بس الجدول متأخر.' : 'الجدول والتكلفة تمام.') : 'اكتب نسبة إنجاز وتكلفة فعلية علشان تظهر القراءة.'} الإنجاز {rec ? (an.byCost ? (an.costCoverage.priced < an.costCoverage.total ? `موزون بالتكلفة الجزئية (${an.actualNow.toFixed(1)}%) وبالمدة (${an.actualDur.toFixed(1)}%) — ${an.costCoverage.priced} من ${an.costCoverage.total} بند مسعّر بس` : `موزون بالتكلفة (${an.actualNow.toFixed(1)}%) وبالمدة (${an.actualDur.toFixed(1)}%)`) : `موزون بالمدة (${an.actualDur.toFixed(1)}%) — مفيش بنود مسعّرة فالوزن بالتكلفة مش متاح`) : 'لسه مش مسجّل — سجّل نسبة إنجاز للبنود علشان القراءة تتحسب'}.</p>
        <details className="boq-details boq-actualbox"><summary>تكلفة فعلية لكل بند</summary>
            <div className="boq-rows boq-scroll">
                {items.map((it) => <div className="boq-row" key={it.id}>
                    <span className="boq-rn">{it.name}<small>المخطط {money(costOf(it))}</small></span>
                    <DNum min={0} inputMode="decimal" placeholder="0" aria-label={`تكلفة فعلية ${it.name}`} blankZero value={it.ac || 0} onCommit={(v) => update({ ...project, items: project.items.map((x) => (x.id === it.id ? { ...x, ac: Math.max(0, v) } : x)) }, false, projectId)} />
                </div>)}
            </div>
        </details>
    </>;
}

const CLS: Record<DelayEntry['cls'], string> = { excusable: 'مبرر', compensable: 'مبرر وله تعويض', non: 'غير مبرر' };
export function DelayLog({ project, update }: { project: Project; update: (p: Project) => void }) {
    const list = project.delays || [];
    const [text, setText] = useState(''); const [party, setParty] = useState('');
    const [cls, setCls] = useState<DelayEntry['cls']>('excusable'); const [days, setDays] = useState(1);
    const [date, setDate] = useState(todayISO());
    const sum = (k?: DelayEntry['cls']) => list.filter((d) => !k || d.cls === k).reduce((s, d) => s + d.days, 0);
    return <>
        <div className="boq-sub">سجل التأخيرات</div>
        <div className="boq-lib-add boq-delay-add">
            <DateField label="تاريخ الحدث" value={date} onChange={(v) => v && setDate(v)} />
            <input className="boq-input" placeholder="السبب" title="السبب (مثال: تأخر توريد الحديد)" aria-label="السبب" value={text} onChange={(e) => setText(e.target.value)} />
            <input className="boq-input" placeholder="المسؤول" title="المسؤول (مقاول / عميل / مورد)" aria-label="المسؤول" value={party} onChange={(e) => setParty(e.target.value)} />
            <select className="boq-input" value={cls} onChange={(e) => setCls(e.target.value as DelayEntry['cls'])} aria-label="تصنيف التأخير">{(Object.keys(CLS) as DelayEntry['cls'][]).map((k) => <option key={k} value={k}>{CLS[k]}</option>)}</select>
            <input className="boq-input" type="number" min={0} value={days} onChange={(e) => setDays(Math.max(0, Math.round(nv(e.target.value))))} aria-label="أيام التأخير" />
            <button type="button" className="boq-btn" title={!text.trim() ? 'اكتب وصف التأخير الأول' : days <= 0 ? 'اكتب عدد أيام التأخير (أكبر من صفر)' : ''} disabled={!text.trim() || days <= 0} onClick={() => { update({ ...project, delays: list.concat([{ id: Math.random().toString(36).slice(2, 9), date, text: text.trim(), party: party.trim(), cls, days }]) }); setText(''); setParty(''); }}>+ سجّل التأخير</button>
            {!text.trim() || days <= 0 ? <span className="boq-note">{!text.trim() ? 'الزرار مقفول لحد ما تكتب وصف التأخير.' : 'الزرار مقفول لحد ما تكتب عدد أيام أكبر من صفر.'}</span> : null}
        </div>
        {list.length ? <div className="boq-scroll"><table className="boq-table2">
            <thead><tr><th>التاريخ</th><th>السبب</th><th>المسؤول</th><th>التصنيف</th><th>الأيام</th><th>التراكمي</th><th></th></tr></thead>
            <tbody>{list.map((d, i) => <tr key={d.id}><td>{d.date.split('-').reverse().join('/')}</td><td>{d.text}</td><td>{d.party || '-'}</td><td>{CLS[d.cls]}</td><td>{d.days}</td><td>{list.slice(0, i + 1).reduce((s, x) => s + x.days, 0)}</td><td><button type="button" className="boq-linkbtn" onClick={() => update({ ...project, delays: list.filter((x) => x.id !== d.id) })}>شيل</button></td></tr>)}</tbody>
        </table></div> : <p className="boq-muted">مفيش تأخيرات مسجّلة لسه.</p>}
        {list.length ? <p className="boq-note">الإجمالي {sum()} يوم: مبرر {sum('excusable')}، مبرر وله تعويض {sum('compensable')}، غير مبرر {sum('non')}.</p> : null}
    </>;
}

export interface SugV { value: number; basis: string; conf?: string; range?: string }
export function SugBtn({ get, apply, pop }: { get: () => SugV | null; apply: (v: number) => void; pop?: boolean }) {
    const [sg, setSg] = useState<SugV | null | 'none'>(null);
    return <span className={pop ? 'boq-sugwrap is-pop' : 'boq-sugwrap'}>
        <button type="button" className="boq-ai" aria-label="اقتراح تلقائي" onClick={(e) => { e.preventDefault(); setSg(sg ? null : (get() || 'none')); }}>اقتراح تلقائي</button>
        {sg ? <span className="boq-sug" role="status">{sg === 'none' ? 'مفيش أساس كافي لاقتراح قيمة هنا.' : <>المقترح: <b>{sg.value}</b>. الأساس: {sg.basis}.{sg.range ? ` النطاق المقبول: ${sg.range}.` : ''}{sg.conf ? ` الثقة: ${sg.conf}.` : ''} <button type="button" className="boq-linkbtn" onClick={(e) => { e.preventDefault(); apply(sg.value); setSg(null); }}>طبّق</button> <button type="button" className="boq-linkbtn" onClick={(e) => { e.preventDefault(); setSg(null); }}>تجاهل</button></>}</span> : null}
    </span>;
}
