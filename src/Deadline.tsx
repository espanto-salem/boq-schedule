import { DateField } from './App';
import React, { useMemo, useState } from 'react';
import { Project, compute, dateFor, fmtShort } from './boq';
import { fastestPlan, planVerdict } from './fastest';

// تاب «اضغط لتحقيق الـDEADLINE»: بيحسب إجراءات حقيقية على البنود الحرجة (زيادة طقم / تقليل مدة يدوية /
// تحويل علاقة FS لـSS) ويعيد تشغيل محرك الـCPM بعد كل إجراء، لحد ما المشروع يوصل للميعاد أو الإجراءات تخلص.
// لو الميعاد مستحيل بيقولها بصراحة ويطلع أقرب تاريخ ممكن مع السبب. مفيش أي أرقام مخترعة: تكلفة الإجراء
// بتتحسب من أسعار البنود نفسها لو موجودة، وغير كده بتتكتب «محتاج يومية العامل».

type PlanRow = { id: string; name: string; action: string; detail: string; days: number; risk: boolean };

const MAX_STEPS = 24;

function workIndexFor(start: string, date: string, weekend: number[]): number {
    if (!start || !date) return -1;
    const from = new Date(`${start}T00:00:00Z`).getTime();
    const to = new Date(`${date}T00:00:00Z`).getTime();
    if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return -1;
    let index = 0;
    let cursor = from;
    const day = 86400000;
    while (cursor < to && index < 4000) {
        const weekday = new Date(cursor).getUTCDay();
        const next = cursor + day;
        if (!weekend.includes(weekday)) index += 1;
        cursor = next;
    }
    return index;
}

export default function Deadline({ project, onApply, compact, end }: { project: Project; onApply: (next: Project) => void; compact?: boolean; end?: string }) {
    const base = useMemo(() => compute(project), [project]);
    // نهاية المشروع من نفس مصدر الجدول (آخر يوم عمل شامل) — مش total كامل، عشان مفيش يوم زيادة
    const endDate = end || (base.cycle ? '' : dateFor(project.start, Math.max(0, base.total - 1), project.weekend).toISOString().slice(0, 10));
    const [target, setTarget] = useState<string>(project.deadline || endDate);
    const [plan, setPlan] = useState<{ rows: PlanRow[]; total: number; reached: boolean; earliest: number } | null>(null);
    const [busy, setBusy] = useState(false);
    const [applied, setApplied] = useState<{ next: Project; back: Project } | null>(null);

    const targetIndex = workIndexFor(project.start, target, project.weekend);
    const gap = base.cycle || targetIndex < 0 ? 0 : base.total - targetIndex;

    const buildPlan = () => {
        if (base.cycle || targetIndex < 0) return;
        setBusy(true);
        try {
            // محرك واحد لأقصى ضغط ممكن — نفس المحرك اللي بيحسب بديل «الأسرع» في شاشة البدائل
            const fast = fastestPlan(project);
            setPlan({ rows: fast.rows, total: fast.total, reached: fast.total <= targetIndex, earliest: fast.total });
            setApplied(null);
        } finally {
            setBusy(false);
        }
    };

    const verdict = planVerdict(base.total, targetIndex, plan ? plan.earliest : base.total);

    const apply = () => {
        if (!plan || !plan.rows.length) return;
        const fast = fastestPlan(project);
        setApplied({ next: fast.project, back: project });
        onApply(fast.project);
    };

    const undo = () => {
        if (!applied) return;
        onApply(applied.back);
        setApplied(null);
    };

    const endOf = (index: number) => (base.cycle ? '—' : fmtShort(dateFor(project.start, Math.max(0, index), project.weekend)));
    // آخر يوم عمل شامل: نفس تعريف الهيدر والتصدير (total - 1)
    const endOfTotal = (total: number) => endOf(Math.max(0, total - 1));

    return <section className={`boq-dl${compact ? ' is-compact' : ' boq-sec'}`} id="boq-s-dl">
        <div className={`boq-dl-hero${compact ? ' is-compact' : ''}`}>
            <div>
                <h2 className="boq-dl-title">اضغط لتحقيق الموعد النهائي <span dir="ltr" className="boq-dl-en">(DEADLINE)</span></h2>
                <p className="boq-dl-sub">{compact ? 'خطة الضغط على المسار الحرج: زيادة أطقم، تقصير مدد، تشغيل متوازي — الجدول بيتحسب من جديد بعد كل إجراء.' : 'حدّد تاريخ التسليم، والتطبيق يحسب إجراءات فعلية على المسار الحرج (طقم زيادة، تقصير مدة، تشغيل متوازي) ويعيد الجدول بعد كل إجراء.'}</p>
            </div>
            <div className="boq-dl-input">
                <label className="boq-field"><span>تاريخ التسليم المطلوب</span><DateField label="تاريخ التسليم المطلوب" value={target} onChange={(v) => { setTarget(v); setPlan(null); }} /></label>
                <button type="button" className="boq-btn is-primary" disabled={busy || base.cycle} onClick={buildPlan}>{busy ? 'بحسب…' : 'احسب الخطة'}</button>
            </div>
        </div>

        <div className="boq-dl-kpis">
            <div className="boq-dash-kpi"><span className="boq-dash-kpi-label">نهاية المشروع الحالية</span><b className="boq-dash-kpi-value">{endOfTotal(base.total)}</b><span className="boq-dash-kpi-note">{base.total} يوم عمل</span></div>
            <div className={`boq-dash-kpi${gap > 0 ? ' is-critical' : ''}`}><span className="boq-dash-kpi-label">الضغط المطلوب (أيام عمل)</span><b className="boq-dash-kpi-value">{gap > 0 ? `${gap} يوم` : 'مطابق'}</b><span className="boq-dash-kpi-note">{targetIndex < 0 ? 'التاريخ قبل بداية المشروع' : `الميعاد = يوم عمل ${targetIndex}`}</span></div>
            <div className="boq-dash-kpi"><span className="boq-dash-kpi-label">الأنشطة الحرجة</span><b className="boq-dash-kpi-value">{base.criticalIds.length}</b><span className="boq-dash-kpi-note">من {base.items.length} بند</span></div>
        </div>

        {base.cycle ? <p className="boq-export-msg is-err">فيه حلقة دائرية في العلاقات — صلّحها الأول من تاب مراجعة العلاقات.</p> : null}

        {plan ? (plan.rows.length === 0
            ? (verdict === 'ontime'
                ? <p className="boq-dash-empty">المشروع أصلاً جوه الميعاد — مفيش ضغط مطلوب.</p>
                : <p className="boq-export-msg is-err">مستحيل نوصل للميعاد ده: مفيش أي إجراء متاح يقرّب الجدول (الأطقم وصلت الحد الأقصى أو البنود الحرجة مدتها أقل من 3 أيام). أقرب تاريخ ممكن <b>{endOfTotal(plan.earliest)}</b> ({plan.earliest} يوم عمل) — نفس نهاية المشروع الحالية. الفرق الباقي {plan.total - targetIndex} يوم محتاج قرار منك (موارد إضافية أو تعديل الميعاد).</p>)
            : <>
                {plan.reached
                    ? <p className="boq-export-msg is-ok">الخطة توصّل للميعاد: {plan.total} يوم عمل ({endOfTotal(plan.total)}) — {plan.rows.length} إجراء.</p>
                    : <p className="boq-export-msg is-err">مستحيل نوصل للميعاد ده: أقرب تاريخ ممكن <b>{endOfTotal(plan.earliest)}</b> ({plan.earliest} يوم عمل) بعد استنفاد كل الإجراءات المتاحة. الفرق الباقي {plan.total - targetIndex} يوم محتاج قرار منك (موارد إضافية أو تعديل الميعاد).</p>}
                <div className="boq-dash-card">
                    <div className="boq-dash-card-head"><b>خطة الضغط</b><span>{plan.rows.length} إجراء</span></div>
                    <div className="boq-dl-rows">
                        {plan.rows.map((row, index) => <div className="boq-dl-row" key={`${row.id}-${index}`}>
                            <span className="boq-dl-num">{index + 1}</span>
                            <span className="boq-dl-name">{row.name}</span>
                            <span className="boq-dl-action">{row.action}</span>
                            <span className="boq-dl-detail">{row.detail}</span>
                            <span className="boq-dl-days">−{row.days} يوم</span>
                            {row.risk ? <span className="boq-badge">يحتاج قرارك</span> : null}
                        </div>)}
                    </div>
                    <div className="boq-modal-acts">
                        <button type="button" className="boq-btn is-primary" onClick={apply}>طبّق الخطة</button>
                        {applied ? <button type="button" className="boq-btn is-quiet" onClick={undo}>تراجع</button> : null}
                    </div>
                </div>
            </>)
            : <p className="boq-dash-empty">حدّد التاريخ واضغط «احسب الخطة» — هتشوف الإجراءات وأثرها على الجدول قبل أي تطبيق.</p>}
    </section>;
}
