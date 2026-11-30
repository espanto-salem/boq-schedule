import React, { useMemo, useState } from 'react';
import { compute, dateFor, durationOf, fmtShort, type Item, type Project } from './boq';
import { costOf, money } from './analysis';

// افتراضات التقدير (بتتعرض للمستخدم): تكلفة تسريع الأطقم والمصاريف غير المباشرة لليوم
const PREMIUM = 0.04;
const OVERHEAD_PER_DAY = 0.0005;

interface Option { key: 'fast' | 'balanced' | 'safe'; title: string; project: Project; changed: number; premium: number; days: number; end: Date; delta: number; costDelta: number; pros: string; cons: string }

function boost(project: Project, factor: number, minDur: number, passes: number): { project: Project; changed: Set<string> } {
    let cur = project; const changed = new Set<string>();
    for (let pass = 0; pass < passes; pass += 1) {
        const sch = compute(cur);
        if (sch.cycle) break;
        const crit = new Set(sch.items.filter((x) => x.critical && !(x.manual > 0)).map((x) => x.id));
        cur = { ...cur, items: cur.items.map((it) => {
            if (!crit.has(it.id) || changed.has(it.id) || durationOf(it) < minDur) return it;
            changed.add(it.id);
            return { ...it, crew: Math.ceil((it.crew || 1) * factor) };
        }) };
    }
    return { project: cur, changed };
}

function safeBuffer(project: Project): { project: Project; changed: Set<string> } {
    const sch = compute(project);
    const crit = new Set(sch.items.filter((x) => x.critical).map((x) => x.id));
    const byId = new Map(project.items.map((x) => [x.id, x] as [string, Item]));
    const changed = new Set<string>();
    const items = project.items.map((it) => {
        if (!crit.has(it.id)) return it;
        let touched = false;
        const preds = it.preds.map((p) => {
            const src = byId.get(p.id);
            if (src && p.type === 'FS' && src.trade !== it.trade && p.lag < 1) { touched = true; return { ...p, lag: p.lag + 1 }; }
            return p;
        });
        if (touched) changed.add(it.id);
        return touched ? { ...it, preds } : it;
    });
    return { project: { ...project, items }, changed };
}

export function Proposals({ project, onApply }: { project: Project; onApply: (next: Project) => void }) {
    const [applied, setApplied] = useState<{ key: string; prev: Project } | null>(null);
    const base = useMemo(() => compute(project), [project]);
    const baseCost = useMemo(() => project.items.reduce((s, it) => s + costOf(it), 0), [project]);
    const options = useMemo((): Option[] => {
        if (base.cycle || !project.items.length) return [];
        const mk = (key: Option['key'], title: string, r: { project: Project; changed: Set<string> }, pros: string, cons: string): Option => {
            const s = compute(r.project);
            const premium = project.items.reduce((sum, it) => (r.changed.has(it.id) && key !== 'safe' ? sum + costOf(it) * PREMIUM : sum), 0);
            const delta = s.total - base.total;
            return { key, title, project: r.project, changed: r.changed.size, premium, days: s.total, end: dateFor(project.start, s.total, project.weekend), delta, costDelta: premium + delta * baseCost * OVERHEAD_PER_DAY, pros, cons };
        };
        return [
            mk('fast', 'الأسرع', boost(project, 2, 4, 3), 'بينهي المشروع أبكر ما يمكن بزيادة الأطقم على بنود المسار الحرج.', 'محتاج أطقم ومعدات أكتر وتنسيق أصعب، والتكلفة أعلى، وأي تأخير في التوريد بيظهر بسرعة.'),
            mk('balanced', 'المتوازن', boost(project, 1.5, 8, 2), 'بيوفر وقت معقول من غير ضغط كبير: بيزوّد الأطقم على أطول بنود المسار الحرج بس.', 'التوفير في الوقت أقل من الأسرع، وفي الغالب لسه محتاج متابعة للمسار الحرج.'),
            mk('safe', 'الأكثر أمانًا', safeBuffer(project), 'بيحط يوم فاصل قبل تسليم الشغل بين الفئات على المسار الحرج، فالأخطاء والتشطيبات بتتصلّح من غير ما الجدول يتهز.', 'المشروع بيخلص متأخر شوية، ومفيش توفير في الوقت.'),
        ];
    }, [project, base, baseCost]);

    if (!options.length) return <p className="boq-muted">ضيف بنود وراجع الجدول الأول عشان نقترح بدايل.</p>;
    const dl = project.deadline ? new Date(project.deadline + 'T00:00:00') : null;
    const baseEnd = dateFor(project.start, base.total, project.weekend);
    let rec: Option['key'] = 'balanced';
    let why = 'بيوفر وقت من غير تكلفة وضغط كبيرين.';
    const bal = options.find((o) => o.key === 'balanced') as Option; const fast = options.find((o) => o.key === 'fast') as Option;
    if (dl && baseEnd > dl) {
        if (bal.end <= dl) { rec = 'balanced'; why = 'الجدول الحالي بيعدّي الموعد النهائي، والمتوازن بيلحقه.'; }
        else if (fast.end <= dl) { rec = 'fast'; why = 'الجدول الحالي بيعدّي الموعد النهائي، والأسرع بس هو اللي بيلحقه.'; }
        else { rec = 'fast'; why = 'ولا بديل بيلحق الموعد النهائي بالكامل، والأسرع أقرب واحد ليه.'; }
    } else if (bal.delta === 0 && fast.delta === 0) { rec = 'safe'; why = 'التسريع مش بيوفر وقت هنا، فالأمان أحسن.'; }

    const apply = (o: Option) => { setApplied({ key: o.key, prev: project }); onApply(o.project); };
    const fmtDelta = (d: number) => (d === 0 ? <span>نفس المدة</span> : d < 0 ? <b className="boq-good">أسرع بـ {-d} يوم</b> : <b className="boq-bad">أبطأ بـ {d} يوم</b>);
    const fmtCost = (c: number) => (Math.abs(c) < 1 ? <span>من غير تغيير</span> : c < 0 ? <b className="boq-good">توفير {money(Math.abs(c))} ج.م تقريبًا</b> : <b className="boq-bad">زيادة تكلفة {money(Math.abs(c))} ج.م تقريبًا</b>);

    return <div className="boq-prop">
        <p className="boq-muted">الاقتراحات دي محسوبة بقواعد وأرقام بسيطة (مش ذكاء اصطناعي): بنزوّد أطقم بنود المسار الحرج أو بنحط يوم فاصل. تقدير التكلفة بافتراض {PREMIUM * 100}% زيادة على بنود الأطقم المزودة و{OVERHEAD_PER_DAY * 100}% من قيمة المشروع مصاريف غير مباشرة لكل يوم، فاعتبره تقدير مش رقم مضمون.</p>
        <p className="boq-legend"><b className="boq-good">أخضر = توفير / أسرع</b> <b className="boq-bad">أحمر = زيادة تكلفة / أبطأ</b></p>
        {applied ? <div className="boq-undo" role="status"><span>اتطبّق بديل «{(options.find((o) => o.key === applied.key) || { title: '' }).title}».</span>
            <button type="button" className="boq-linkbtn" onClick={() => { onApply(applied.prev); setApplied(null); }}>تراجع</button></div> : null}
        <div className="boq-propgrid">
            <div className="boq-propcard is-base"><b>الوضع الحالي</b>
                <span className="boq-propnum">{base.total} يوم عمل</span><span>النهاية: {fmtShort(baseEnd)}</span></div>
            {options.map((o) => <div key={o.key} className={`boq-propcard${rec === o.key ? ' is-rec' : ''}`}>
                <b>{o.title}{rec === o.key ? <span className="boq-proprec">المقترح</span> : null}</b>
                <span className="boq-propnum">{o.days} يوم عمل</span><span>{fmtDelta(o.delta)}</span>
                <span>النهاية: {fmtShort(o.end)}</span>
                <span>تكلفة الأطقم الزيادة: {o.premium > 0 ? <b className="boq-bad">زيادة تكلفة {money(o.premium)} ج.م تقريبًا</b> : 'مفيش'}</span>
                <span>المصاريف غير المباشرة: {fmtCost(o.delta * baseCost * OVERHEAD_PER_DAY)}</span>
                <span><span>الأثر الصافي: {fmtCost(o.costDelta)}</span></span>
                <span>اتعدّل: {o.changed} بند</span>
                <p><b>المميزات:</b> {o.pros}</p>
                <p><b>العيوب:</b> {o.cons}</p>
                {rec === o.key ? <p className="boq-propwhy">ليه مقترح: {why}</p> : null}
                <button type="button" className={`boq-btn${rec === o.key ? ' is-primary' : ''}`} disabled={o.changed === 0} onClick={() => apply(o)}>طبّق «{o.title}»</button>
            </div>)}
        </div>
    </div>;
}
