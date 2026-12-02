import React from 'react';
import { KB_VERSION, PRECEDENCE_RULES, STAGE_RULES, STAGE_SPECIAL, CROSS_RULES, CURING_RULES, CUR_INSULATION_LAG, CUR_BACKFILL_LAG, PROD_RULES, REF_DURATIONS, type KBMeta } from './kb';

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

/** متصفح قاعدة المعرفة: كل قاعدة بمعرفها وسببها ومصدرها وحالة تحققها ونسختها */
export function KbPanel() {
    const all = [...PRECEDENCE_RULES, ...STAGE_RULES, ...STAGE_SPECIAL, ...CROSS_RULES, ...CURING_RULES, CUR_INSULATION_LAG, CUR_BACKFILL_LAG, ...PROD_RULES, ...REF_DURATIONS];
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
    </details>;
}
