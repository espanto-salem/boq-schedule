import React from 'react';
import { KB_CATEGORIES, KB_REFERENCES, RESOURCE_DEP_RULES, refsByCategory } from './kb/library';
import { KB_VERSION, PRECEDENCE_RULES, STAGE_RULES, STAGE_SPECIAL, CROSS_RULES, CURING_RULES, CUR_INSULATION_LAG, CUR_BACKFILL_LAG, PROD_RULES, REF_DURATIONS, CORPUS_PRIORS, CORPUS_TOTALS, type KBMeta, type CorpusPrior } from './kb';
import { arRel } from './boq';

const STATUS_LABEL: Record<string, string> = { verified: 'موثقة', 'expert-reviewed': 'راجعها خبير', general: 'معرفة عامة', unverified: 'غير موثقة' };
const TYPE_LABEL: Record<string, string> = { hard: 'صارمة', soft: 'مرنة' };

function RuleRow(props: { rule: KBMeta }) {
    const r = props.rule;
    return <div className="boq-depcard">
        <span className="boq-depsentence"><b dir="ltr">{r.id}</b> · {r.name} — {r.reason}</span>
        <span className="boq-deptag">{TYPE_LABEL[r.type] || r.type}</span>
        <span className="boq-deptag">{STATUS_LABEL[r.src.status] || r.src.status}</span>
        <span className="boq-deptag">نسخة {r.v}</span>
        <small className="boq-muted">المصدر: {r.src.ref}{r.src.url ? ` (${r.src.url})` : ''}</small>
    </div>;
}

function RuleGroup(props: { title: string; rules: KBMeta[] }) {
    if (!props.rules.length) return null;
    return <>
        <div className="boq-sub">{props.title} ({props.rules.length})</div>
        {props.rules.map((r) => <RuleRow key={r.id} rule={r} />)}
    </>;
}

/** مقدمات إحصائية من مشاريع منفذة — الرقم ظاهر في السطر عشان يتقري مع حجم عينته */
function PriorGroup(props: { title: string; rules: CorpusPrior[] }) {
    if (!props.rules.length) return null;
    return <>
        <div className="boq-sub">{props.title} ({props.rules.length})</div>
        {props.rules.map((r) => <div className="boq-depcard" key={r.id}>
            <span className="boq-depsentence"><b dir="ltr">{r.id}</b> · {r.name} — <b>{r.value}</b></span>
            <span className="boq-deptag">مقدمة إحصائية</span>
            <span className="boq-deptag">عينة {r.n.toLocaleString('en-US')}</span>
            <small className="boq-muted">{r.reason}</small>
            <small className="boq-muted">المصدر: {r.src.ref}</small>
        </div>)}
    </>;
}

/** متصفح قاعدة المعرفة: كل قاعدة بمعرفها وسببها ومصدرها وحالة تحققها ونسختها */
export function KbPanel() {
    const all = [...PRECEDENCE_RULES, ...STAGE_RULES, ...STAGE_SPECIAL, ...CROSS_RULES, ...CURING_RULES, CUR_INSULATION_LAG, CUR_BACKFILL_LAG, ...PROD_RULES, ...REF_DURATIONS, ...CORPUS_PRIORS];
    const active = all.filter((r) => r.status === 'active').length;
    const reviewed = all.filter((r) => r.src.status === 'expert-reviewed').length;
    return <details className="boq-details">
        <summary>قاعدة المعرفة الهندسية: {all.length} قاعدة ({active} نشطة، {reviewed} بحالة «راجعها خبير») — نسخة {KB_VERSION}</summary>
        <p className="boq-muted">كل قاعدة تسلسل ومرحلة ومعالجة ومعدل إنتاجية مسجلة هنا بمعرف ثابت وسبب هندسي ومصدر وحالة تحقق ورقم نسخة. القواعد «الصارمة» ماتتكسرش، و«المرنة» تقترح وتقبل التعديل حسب ظروف المشروع. القواعد اللي مصدرها خبرة سوق مسجلة «راجعها خبير» لحد ما مهندس يوثقها.</p>
        <RuleGroup title="قواعد الأسبقية" rules={PRECEDENCE_RULES} />
        <RuleGroup title="قواعد مراحل التنفيذ" rules={STAGE_RULES} />
        <RuleGroup title="حالات التصنيف الخاصة" rules={STAGE_SPECIAL} />
        <RuleGroup title="قواعد عابرة للتخصصات" rules={CROSS_RULES} />
        <RuleGroup title="قواعد المعالجة والردم" rules={[...CURING_RULES, CUR_INSULATION_LAG, CUR_BACKFILL_LAG]} />
        <RuleGroup title="معدلات الإنتاجية الموثقة" rules={PROD_RULES} />
        <RuleGroup title="مدد مرجعية منشورة (محطات CNG/وقود)" rules={REF_DURATIONS} />
        <PriorGroup title="مقدمات من مشاريع منفذة (مش حقيقة — تقبل التعديل)" rules={CORPUS_PRIORS} />
        <p className="boq-muted">دي مش قواعد تسلسل ولا مدد مقررة: أرقام مقاسة على {CORPUS_TOTALS.projects} مشروع منفذ ({CORPUS_TOTALS.activities.toLocaleString('en-US')} نشاط، {arRel(CORPUS_TOTALS.relationships.toLocaleString('en-US'))}). بتتقرا كتوقع أولي بس — قواعد ملف المستخدم وأي تعديل يدوي يكسبوا عليها دايمًا.</p>

        <div className="boq-sub">أقسام قاعدة المعرفة ({KB_CATEGORIES.length})</div>
        {KB_CATEGORIES.map((c) => <div className="boq-depcard" key={c.id}>
            <span className="boq-depsentence"><b>{c.name}</b> — {c.purpose}</span>
            {c.variable ? <span className="boq-deptag">متغيرة</span> : <span className="boq-deptag">ثابتة</span>}
            <small className="boq-muted">بيحتوي: {c.holds}</small>
        </div>)}

        <div className="boq-sub">المراجع المعتمدة ({KB_REFERENCES.length})</div>
        {KB_CATEGORIES.map((c) => {
            const list = refsByCategory(c.id);
            if (!list.length) return null;
            return <div key={c.id}>
                <div className="boq-muted">{c.name}</div>
                {list.map((r) => <div className="boq-depcard" key={r.id}>
                    <span className="boq-depsentence"><b dir="ltr">{r.id}</b> · {r.title}</span>
                    <span className="boq-deptag">{r.priority === 'high' ? 'أولوية عالية' : 'أولوية متوسطة'}</span>
                    <span className="boq-deptag">{r.publisher}</span>
                    <small className="boq-muted">{r.use}</small>
                    {r.caveat ? <small className="boq-muted">تحذير: {r.caveat}</small> : null}
                    {r.url ? <small className="boq-muted" dir="ltr">{r.url}</small> : null}
                </div>)}
            </div>;
        })}

        <div className="boq-sub">علاقات الموارد ({RESOURCE_DEP_RULES.length}) — منفصلة عن العلاقات الفنية</div>
        <p className="boq-muted">دي مش قواعد تسلسل فني ثابتة: سببها محدودية مورد، وبتتغير أول ما تتضاف معدة أو طقم جديد.</p>
        {RESOURCE_DEP_RULES.map((r) => <div className="boq-depcard" key={r.id}>
            <span className="boq-depsentence"><b dir="ltr">{r.id}</b> · {r.name} — {r.reason}</span>
            <span className="boq-deptag" dir="ltr">{r.relation}</span>
            <span className="boq-deptag">{r.constraint}</span>
        </div>)}
    </details>;
}
