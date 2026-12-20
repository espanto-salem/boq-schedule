import React, { useMemo, useState } from 'react';
import { compute, dateFor, fmtDate, fmtShort, LINK_LABEL, linkStatusLabel, isActiveLink, wouldCycle, type Computed, type Item, type LinkType, type Pred, type Project } from './boq';
import { enforceLogic } from './logic';

function sentence(pred: Pred, sourceName: string): string {
    const lag = pred.lag;
    const days = Math.abs(lag);
    const d = days === 1 ? 'يوم' : days === 2 ? 'يومين' : `${days} أيام`;
    switch (pred.type) {
        case 'FS':
            if (lag === 0) return `بيبدأ بعد ما «${sourceName}» يخلص تماماً`;
            if (lag > 0) return `بيبدأ بعد ما «${sourceName}» يخلص بـ ${d}`;
            return `بيبدأ قبل ما «${sourceName}» يخلص بـ ${d} (شغل بالتوازي)`;
        case 'SS':
            if (lag === 0) return `بيبدأ أول ما «${sourceName}» يبدأ`;
            if (lag > 0) return `بيبدأ بعد بداية «${sourceName}» بـ ${d}`;
            return `بيبدأ قبل بداية «${sourceName}» بـ ${d}`;
        case 'FF':
            if (lag === 0) return `بيخلص بالتزامن مع خلاص «${sourceName}»`;
            if (lag > 0) return `بيخلص بعد خلاص «${sourceName}» بـ ${d}`;
            return `بيخلص قبل خلاص «${sourceName}» بـ ${d}`;
        case 'SF':
        default:
            return `«${sourceName}» مايبدأش غير بعد ما البند ده يخلص${lag ? ` (بفارق ${d})` : ''}`;
    }
}

const TYPE_CARDS: { type: LinkType; title: string; hint: string; example: string }[] = [
    { type: 'FS', title: 'واحد ورا التاني', hint: 'الأشهر: البند يبدأ بعد ما السابق يخلص', example: 'المحارة تخلص وبعدين الدهان يبدأ' },
    { type: 'SS', title: 'يبدأوا مع بعض', hint: 'البند يبدأ مع بداية السابق أو بعدها بفارق', example: 'الحفر يبدأ ومعاه توريد الرمل' },
    { type: 'FF', title: 'يخلصوا مع بعض', hint: 'البند يخلص بالتزامن مع خلاص السابق', example: 'الاختبارات تخلص مع آخر التشطيب' },
    { type: 'SF', title: 'التاني يبدأ لما ده يخلص', hint: 'حالة نادرة: السابق يبدأ بعد ما البند ده يخلص', example: 'نادراً ما هتحتاجها' },
];

export function DepsEditor(props: { item: Computed; project: Project; onChange: (next: Item) => void }) {
    const { item, project } = props;
    const [query, setQuery] = useState('');
    const [addId, setAddId] = useState('');
    const [addType, setAddType] = useState<LinkType>('FS');
    const [addLag, setAddLag] = useState(0);
    const [linkErr, setLinkErr] = useState('');
    const [undo, setUndo] = useState<Pred | null>(null);
    const preds = (item.preds || []).filter((pred) => !pred.id.startsWith('__') && project.items.some((other) => other.id === pred.id));
    const nameOf = (id: string) => {
        const src = project.items.find((other) => other.id === id);
        return src ? (src.code ? `${src.code} · ${src.name}` : src.name) : id;
    };

    const matches = useMemo(() => {
        const q = query.trim();
        const pool = project.items.filter((other) => other.id !== item.id && !other.id.startsWith('__') && !preds.some((pred) => pred.id === other.id && isActiveLink(pred)));
        if (!q) return pool.slice(0, 6);
        return pool.filter((other) => other.name.includes(q) || other.code.includes(q)).slice(0, 6);
    }, [query, project.items, item.id, preds]);

    // معاينة حية: احسب الجدول لو الرابط الجديد اتضاف
    const preview = useMemo(() => {
        if (!addId) return null;
        if (wouldCycle(project.items, addId, item.id)) return { cycle: true } as const;
        const nextItems = project.items.map((other) => other.id === item.id
            ? { ...other, preds: preds.filter((pred) => !(pred.id === addId && !isActiveLink(pred))).concat([{ id: addId, type: addType, lag: addLag, src: 'user' as const, reason: 'أضافها المهندس يدوياً', status: 'accepted' as const }]) }
            : other);
        const next = compute(enforceLogic({ ...project, items: nextItems }, new Set([item.id])).project);
        if (next.cycle) return { cycle: true } as const;
        const now = next.items.find((other) => other.id === item.id);
        if (!now) return null;
        return { cycle: false, es: now.es, ef: now.ef, total: next.total } as const;
    }, [addId, addType, addLag, project, item.id, preds]);

    const addLink = () => {
        if (!addId) return;
        if (preview && preview.cycle) {
            setLinkErr(`مينفعش تخلي «${nameOf(addId)}» سابق لـ«${item.name}»: الربط ده هيعمل حلقة مقفولة والحساب هيتكسر. اختار بند تاني أو امسح الرابط القديم الأول.`);
            return;
        }
        setLinkErr('');
        setUndo(null);
        props.onChange({ ...item, preds: preds.filter((pred) => !(pred.id === addId && !isActiveLink(pred))).concat([{ id: addId, type: addType, lag: addLag, src: 'user' as const, reason: 'أضافها المهندس يدوياً', status: 'accepted' as const }]) });
        setAddId('');
        setQuery('');
        setAddLag(0);
    };

    const removeLink = (pred: Pred) => {
        setUndo(pred);
        props.onChange({ ...item, preds: preds.filter((other) => !(other.id === pred.id && other.type === pred.type)) });
    };

    return <div className="boq-deps">
        <p className="boq-muted">لإضافة علاقة: ابحث عن البند السابق، اختار نوع العلاقة وفارق الأيام، راجع المعاينة وبعدين اضغط «اربط البندين». للتغيير امسح العلاقة وأضفها من جديد، وتقدر تتراجع عن المسح.</p>
        {preds.some((p) => p.type === 'SS' || p.type === 'FF') ? <p className="boq-warn">علاقات التداخل وفوارقها مبدئية. راجع تقسيم الأدوار والقطاعات وتوفر الأطقم قبل اعتماد الجدول.</p> : null}
        <span className="boq-preds-label">بيبدأ بعد</span>
        {preds.length === 0 && <span className="boq-muted">مفيش سوابق، البند بيبدأ من أول المشروع.</span>}
        {preds.map((pred) => <div className="boq-depcard" key={pred.id + '|' + pred.type}>
            <span className="boq-depsentence">{sentence(pred, nameOf(pred.id))}</span>
            <span className="boq-deptag">{LINK_LABEL[pred.type]}{pred.lag ? ` ${pred.lag}` : ''} · {linkStatusLabel(pred)}</span>
            <button type="button" className="boq-x boq-depdel" aria-label="امسح الرابط" onClick={() => removeLink(pred)}>×</button>
        </div>)}
        {undo ? <div className="boq-undo" role="status">
            <span>اتمسح الرابط مع «{nameOf(undo.id)}».</span>
            <button type="button" className="boq-linkbtn" onClick={() => { props.onChange({ ...item, preds: preds.concat([undo]) }); setUndo(null); }}>تراجع عن المسح</button>
        </div> : null}

        <div className="boq-depadd">
            <span className="boq-preds-label">ضيف رابط جديد</span>
            <input
                className="boq-input"
                type="text"
                value={query}
                onChange={(event) => { setQuery(event.target.value); }}
                placeholder="ابحث بالاسم أو الرمز…"
                aria-label="ابحث عن البند السابق"
            />
            {addId ? <div className="boq-depchosen">
                <span>السابق المختار: <b>{nameOf(addId)}</b></span>
                <button type="button" className="boq-linkbtn" onClick={() => setAddId('')}>غيّر الاختيار</button>
            </div> : <div className="boq-depresults">
                {matches.map((other) => <button key={other.id} type="button" className="boq-depoption" onClick={() => { setAddId(other.id); setLinkErr(''); }}>
                    {other.code ? `${other.code} · ` : ''}{other.name}
                </button>)}
                {!matches.length && <span className="boq-muted">مفيش بنود مطابقة للبحث.</span>}
            </div>}

            {addId ? <>
                <span className="boq-preds-label">نوع العلاقة</span>
                <div className="boq-typelist" role="radiogroup" aria-label="نوع العلاقة">
                    {TYPE_CARDS.map((card) => <button
                        key={card.type}
                        type="button"
                        role="radio"
                        aria-checked={addType === card.type}
                        className={`boq-typecard${addType === card.type ? ' is-on' : ''}`}
                        onClick={() => setAddType(card.type)}
                    >
                        <b>{card.title}</b>
                        <span>{card.hint}</span>
                        <small>مثال: {card.example}</small>
                        <small className="boq-deptag">{LINK_LABEL[card.type]}</small>
                    </button>)}
                </div>

                <span className="boq-preds-label">فارق الأيام</span>
                <div className="boq-lagrow">
                    <button type="button" className="boq-lagbtn" aria-label="قلل الفارق" onClick={() => setAddLag(addLag - 1)}>−</button>
                    <span className="boq-lagval" dir="ltr">{addLag > 0 ? `+${addLag}` : addLag}</span>
                    <button type="button" className="boq-lagbtn" aria-label="زوّد الفارق" onClick={() => setAddLag(addLag + 1)}>+</button>
                    <span className="boq-muted">{addLag === 0 ? 'من غير فارق' : addLag > 0 ? `استنى ${addLag} ${addLag === 1 ? 'يوم' : 'أيام'} زيادة` : `تداخل ${-addLag} ${addLag === -1 ? 'يوم' : 'أيام'} (شغل بالتوازي)`}</span>
                </div>

                {preview ? <div className={`boq-deppreview${preview.cycle ? ' is-bad' : ''}`} role="status">
                    {preview.cycle
                        ? 'الربط ده هيعمل حلقة مقفولة والحساب هيتكسر، جرّب بند تاني.'
                        : <>لو اتحط الرابط: البند هيبدأ يوم {preview.es + 1} ({fmtDate(dateFor(project.start, preview.es, project.weekend))}){preview.es !== item.es ? ` بدل يوم ${item.es + 1}` : '، زي ما هو'}، وهيخلص {fmtShort(dateFor(project.start, Math.max(0, preview.ef - 1), project.weekend))}، ونهاية المشروع يوم {preview.total}.</>}
                </div> : null}
                {linkErr ? <div className="boq-warn" role="alert">{linkErr}</div> : null}
                <button type="button" className="boq-btn is-primary" onClick={addLink}>اربط البندين</button>
            </> : null}
        </div>
    </div>;
}
