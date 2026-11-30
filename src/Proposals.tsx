import React, { useMemo } from 'react';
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

/**
 * بدائل الجدول. القاعدة: كل البدائل بتتحسب من **الجدول الرئيسي** (base) مش من البديل المطبَّق،
 * فالتبديل بينهم حر وبيتبدّل من غير ما الأرقام تتغيّر، والرجوع للرئيسي بيرجّع الجدول زي ما كان.
 */
export function Proposals({ project, base, appliedKey, onApply, onReset }: {
    project: Project;
    base: Project | null;
    appliedKey: string | null;
    onApply: (key: string, next: Project) => void;
    onReset: () => void;
}) {
    // الجدول المرجعي: الأصل المحفوظ وقت أول تطبيق، وإلا المشروع الحالي
    const ref = base || project;
    const baseSch = useMemo(() => compute(ref), [ref]);
    const baseCost = useMemo(() => ref.items.reduce((s, it) => s + costOf(it), 0), [ref]);
    const options = useMemo((): Option[] => {
        if (baseSch.cycle || !ref.items.length) return [];
        const mk = (key: Option['key'], title: string, r: { project: Project; changed: Set<string> }, pros: string, cons: string): Option => {
            const s = compute(r.project);
            const premium = ref.items.reduce((sum, it) => (r.changed.has(it.id) && key !== 'safe' ? sum + costOf(it) * PREMIUM : sum), 0);
            const delta = s.total - baseSch.total;
            return { key, title, project: r.project, changed: r.changed.size, premium, days: s.total, end: dateFor(ref.start, Math.max(0, s.total - 1), ref.weekend), delta, costDelta: premium + delta * baseCost * OVERHEAD_PER_DAY, pros, cons };
        };
        return [
            mk('fast', 'الأسرع', boost(ref, 2, 4, 3), 'بينهي المشروع أبكر ما يمكن بزيادة الأطقم على بنود المسار الحرج.', 'محتاج أطقم ومعدات أكتر وتنسيق أصعب، والتكلفة أعلى، وأي تأخير في التوريد بيظهر بسرعة.'),
            mk('balanced', 'المتوازن', boost(ref, 1.5, 8, 2), 'بيوفر وقت معقول من غير ضغط كبير: بيزوّد الأطقم على أطول بنود المسار الحرج بس.', 'التوفير في الوقت أقل من الأسرع، وفي الغالب لسه محتاج متابعة للمسار الحرج.'),
            mk('safe', 'الأكثر أمانًا', safeBuffer(ref), 'بيحط يوم فاصل قبل تسليم الشغل بين الفئات على المسار الحرج، فالأخطاء والتشطيبات بتتصلّح من غير ما الجدول يتهز.', 'المشروع بيخلص متأخر شوية، ومفيش توفير في الوقت.'),
        ];
    }, [ref, baseSch, baseCost]);

    if (!options.length) return <p className="boq-muted">ضيف بنود وراجع الجدول الأول عشان نقترح بدايل.</p>;
    const dl = ref.deadline ? new Date(ref.deadline + 'T00:00:00') : null;
    const baseEnd = dateFor(ref.start, Math.max(0, baseSch.total - 1), ref.weekend);
    let rec: Option['key'] = 'balanced';
    let why = 'بيوفر وقت من غير تكلفة وضغط كبيرين.';
    const bal = options.find((o) => o.key === 'balanced') as Option; const fast = options.find((o) => o.key === 'fast') as Option;
    if (dl && baseEnd > dl) {
        if (bal.end <= dl) { rec = 'balanced'; why = 'الجدول الحالي بيعدّي الموعد النهائي، والمتوازن بيلحقه.'; }
        else if (fast.end <= dl) { rec = 'fast'; why = 'الجدول الحالي بيعدّي الموعد النهائي، والأسرع بس هو اللي بيلحقه.'; }
        else { rec = 'fast'; why = 'ولا بديل بيلحق الموعد النهائي بالكامل، والأسرع أقرب واحد ليه.'; }
    } else if (bal.delta === 0 && fast.delta === 0) { rec = 'safe'; why = 'التسريع مش بيوفر وقت هنا، فالأمان أحسن.'; }

    const applied = appliedKey ? options.find((o) => o.key === appliedKey) : null;
    const fmtDelta = (d: number) => (d === 0 ? <span>نفس المدة</span> : d < 0 ? <b className="boq-good">أسرع بـ {-d} يوم</b> : <b className="boq-bad">أبطأ بـ {d} يوم</b>);
    const fmtCost = (c: number) => (Math.abs(c) < 1 ? <span>من غير تغيير</span> : c < 0 ? <b className="boq-good">توفير {money(Math.abs(c))} ج.م تقريبًا</b> : <b className="boq-bad">زيادة تكلفة {money(Math.abs(c))} ج.م تقريبًا</b>);
    const liveSch = compute(project);

    return <div className="boq-prop">
        <p className="boq-muted">الاقتراحات دي محسوبة بقواعد وأرقام بسيطة (مش ذكاء اصطناعي): بنزوّد أطقم بنود المسار الحرج أو بنحط يوم فاصل. تقدير التكلفة بافتراض {PREMIUM * 100}% زيادة على بنود الأطقم المزودة و{OVERHEAD_PER_DAY * 100}% من قيمة المشروع مصاريف غير مباشرة لكل يوم، فاعتبره تقدير مش رقم مضمون.</p>
        <p className="boq-legend"><b className="boq-good">أخضر = توفير / أسرع</b> <b className="boq-bad">أحمر = زيادة تكلفة / أبطأ</b></p>

        <div className="boq-proplive" role="status">
            <span>الجدول المطبَّق دلوقتي: <b>{applied ? `بديل «${applied.title}»` : 'الجدول الرئيسي (الأصلي)'}</b></span>
            <span>مدة المشروع: <b>{liveSch.cycle ? '—' : `${liveSch.total} يوم عمل`}</b></span>
            <span>النهاية: <b>{fmtShort(dateFor(project.start, Math.max(0, liveSch.total - 1), project.weekend))}</b></span>
        </div>
        <p className="boq-caption">كل البدائل محسوبة من الجدول الرئيسي، فتقدر تبدّل بينهم براحتك من غير ما أرقامهم تتغيّر، وترجع للرئيسي في أي وقت. أي تعديل يدوي في أي بند بيبدأ مقارنة جديدة من الجدول اللي بعده.</p>

        <div className="boq-propgrid">
            <div className={`boq-propcard is-base${appliedKey ? '' : ' is-on'}`}><b>الجدول الرئيسي (الأصلي){appliedKey ? null : <span className="boq-proprec">مطبَّق</span>}</b>
                <span className="boq-propnum">{baseSch.total} يوم عمل</span><span>النهاية: {fmtShort(baseEnd)}</span>
                <span>إجمالي التكلفة: {money(baseCost)} ج.م</span>
                {appliedKey ? <button type="button" className="boq-btn" onClick={onReset}>ارجع للجدول الرئيسي</button> : <span className="boq-muted">ده الجدول اللي شغال عليه.</span>}
            </div>
            {options.map((o) => {
                const isOn = appliedKey === o.key;
                return <div key={o.key} className={`boq-propcard${rec === o.key ? ' is-rec' : ''}${isOn ? ' is-on' : ''}`}>
                    <b>{o.title}{isOn ? <span className="boq-proprec is-live">مطبَّق دلوقتي</span> : rec === o.key ? <span className="boq-proprec">المقترح</span> : null}</b>
                    <span className="boq-propnum">{o.days} يوم عمل</span><span>{fmtDelta(o.delta)}</span>
                    <span>النهاية: {fmtShort(o.end)}</span>
                    <span>تكلفة الأطقم الزيادة: {o.premium > 0 ? <b className="boq-bad">زيادة تكلفة {money(o.premium)} ج.م تقريبًا</b> : 'مفيش'}</span>
                    <span>المصاريف غير المباشرة: {fmtCost(o.delta * baseCost * OVERHEAD_PER_DAY)}</span>
                    <span><span>الأثر الصافي: {fmtCost(o.costDelta)}</span></span>
                    <span>اتعدّل: {o.changed} بند</span>
                    <p><b>المميزات:</b> {o.pros}</p>
                    <p><b>العيوب:</b> {o.cons}</p>
                    {rec === o.key ? <p className="boq-propwhy">ليه مقترح: {why}</p> : null}
                    <button type="button" className={`boq-btn${isOn ? '' : rec === o.key ? ' is-primary' : ''}`} disabled={isOn || o.changed === 0} onClick={() => onApply(o.key, o.project)}>{isOn ? 'مطبَّق' : o.changed === 0 ? 'مفيش تغيير' : `طبّق «${o.title}»`}</button>
                </div>;
            })}
        </div>
    </div>;
}
