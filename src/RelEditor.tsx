import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { LINK_LABEL, linkStatusLabel, isActiveLink, wouldCycle, type Item, type LinkType, type Pred, type Project } from './boq';

interface Props {
    project: Project;
    itemId: string;
    queue?: { index: number; total: number };
    onSave: (items: Item[]) => void;
    onClose: () => void;
}

const label = (x?: Item) => (x ? `${x.code ? x.code + ' · ' : ''}${x.name}` : '؟');

// D26: نفس فحص الحلقة المستخدم في باقي الواجهات (boq.ts) — مصدر واحد بدل نسخة محلية

// بوب-أب تعديل علاقات بند واحد بس: سوابقه ولواحقه، النوع والفارق، إضافة ومسح — بمعاينة قبل الحفظ
export function RelEditor({ project, itemId, queue, onSave, onClose }: Props) {
    const [draft, setDraft] = useState<Item[]>(() => project.items.map((x) => ({ ...x, preds: x.preds.map((p) => ({ ...p })) })));
    const [addPred, setAddPred] = useState('');
    const [addSucc, setAddSucc] = useState('');
    const [note, setNote] = useState('');
    const [negOk, setNegOk] = useState(false);
    const [lagNote, setLagNote] = useState('');
    const byId = new Map(draft.map((x) => [x.id, x] as [string, Item]));
    const me = byId.get(itemId);
    const preds = me ? me.preds.filter((p) => !p.id.startsWith('__') && byId.has(p.id)) : [];
    const succLinks = draft.flatMap((x) => x.id.startsWith('__') ? [] : x.preds.filter((p) => p.id === itemId).map((p) => ({ x, p })));
    const succs = Array.from(new Map(succLinks.map((r) => [r.x.id, r.x])).values());
    const dirty = JSON.stringify(draft.map((x) => [x.id, x.preds])) !== JSON.stringify(project.items.map((x) => [x.id, x.preds]));

    const patchPred = (from: string, oldType: LinkType, patch: { type?: LinkType; lag?: number }) => setDraft((list) => list.map((x) => x.id !== itemId ? x : { ...x, preds: x.preds.map((p) => (p.id === from && p.type === oldType ? { ...p, ...patch, src: 'user' as const, status: 'accepted' as const } : p)) }));
    const dropPred = (from: string, type: LinkType) => setDraft((list) => list.map((x) => x.id !== itemId ? x : { ...x, preds: x.preds.filter((p) => !(p.id === from && p.type === type)) }));
    const addPredLink = (from: string) => {
        if (!from || !me) return;
        if (wouldCycle(draft, from, itemId)) { setNote('مينفعش: الربط ده بيعمل حلقة — البند ده أصلاً سابق للبند اللي بتحاول تحطه قبله.'); return; }
        setDraft((list) => list.map((x) => x.id !== itemId ? x : { ...x, preds: x.preds.filter((p) => !(p.id === from && !isActiveLink(p))).concat([{ id: from, type: 'FS' as LinkType, lag: 0, src: 'user' as const, status: 'accepted' as const, reason: 'ربطها المهندس يدويًا' }]) }));
        setNote(''); setAddPred('');
    };
    const patchSucc = (to: string, oldType: LinkType, patch: { type?: LinkType; lag?: number }) => setDraft((list) => list.map((x) => x.id !== to ? x : { ...x, preds: x.preds.map((p) => (p.id === itemId && p.type === oldType ? { ...p, ...patch, src: 'user' as const, status: 'accepted' as const } : p)) }));
    const dropSucc = (to: string, type: LinkType) => setDraft((list) => list.map((x) => x.id !== to ? x : { ...x, preds: x.preds.filter((p) => !(p.id === itemId && p.type === type)) }));
    const addSuccLink = (to: string) => {
        if (!to || !me) return;
        if (wouldCycle(draft, itemId, to)) { setNote('مينفعش: الربط ده بيعمل حلقة.'); return; }
        setDraft((list) => list.map((x) => x.id !== to ? x : { ...x, preds: x.preds.filter((p) => !(p.id === itemId && !isActiveLink(p))).concat([{ id: itemId, type: 'FS' as LinkType, lag: 0, src: 'user' as const, status: 'accepted' as const, reason: 'ربطها المهندس يدويًا' }]) }));
        setNote(''); setAddSucc('');
    };

    // علاقات بفارق سالب لسه في المسودة: تحذير جوه النافذة قبل الحفظ نفسه، والحفظ ما يعديش غير بتأكيد
    const negPreds = preds.filter((p) => p.lag < 0).map((p) => ({ other: label(byId.get(p.id)), type: p.type, lag: p.lag, dir: 'pred' as const }));
    const negSuccs = succLinks.map((r) => ({ x: r.x, link: r.p })).filter((r) => r.link && r.link.lag < 0)
        .map((r) => ({ other: label(r.x), type: r.link!.type, lag: r.link!.lag, dir: 'succ' as const }));
    const negLinks = negPreds.concat(negSuccs);

    const predOpts = draft.filter((x) => x.id !== itemId && !x.id.startsWith('__') && !preds.some((p) => p.id === x.id && isActiveLink(p)) && !wouldCycle(draft, x.id, itemId));
    const succOpts = draft.filter((x) => x.id !== itemId && !x.id.startsWith('__') && !x.preds.some((p) => p.id === itemId && isActiveLink(p)) && !wouldCycle(draft, itemId, x.id));

    return createPortal(<div className="boq-modal-back" onClick={onClose}>
        <div className="boq-modal" role="dialog" aria-label="تعديل علاقات البند" onClick={(e) => e.stopPropagation()}>
            <div className="boq-modal-head">
                <h2>تعديل علاقات: {label(me)}</h2>
                <button type="button" className="boq-x" aria-label="اقفل" onClick={onClose}>×</button>
            </div>
            {queue && queue.total > 1 ? <p className="boq-muted" style={{ margin: '2px 0 8px' }}>بند {queue.index + 1} من {queue.total} — اللي محتاج ربط بعد التعديل اللي عملته.</p> : null}
            <p className="boq-muted" style={{ margin: '2px 0 10px' }}>عدّل سوابق البند ولواحقه هنا بس. التعديل بيتطبق بزرار «حفظ التعديلات وتطبيقها» بس — لو قفلت النافذة من غير ما تدوسه، مفيش حاجة هتتغير. وأي علاقة تخص بند تاني مش بتتلمس من هنا.</p>

            <h3 style={{ margin: '10px 0 6px', fontSize: 16 }}>السوابق — {preds.length}</h3>
            {!preds.some(isActiveLink) ? <>
                <p className="boq-muted" style={{ margin: '0 0 6px' }}>{preds.length ? 'مفيش سابق شغّال — اللي تحت مقترح/مرفوض ومش داخل الحساب.' : 'مفيش سوابق — البند ده بيبدأ لوحده.'}</p>
                {/* نقطة بداية لازم تتسجل في البيانات: الجدول مش بيستنتجها من ترتيب الصفوف */}
                <label className="boq-field" style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '0 0 8px' }}>
                    <input type="checkbox" checked={!!(me as unknown as { entry?: boolean }).entry} onChange={(e) => setDraft((list) => list.map((x) => x.id !== itemId ? x : { ...x, entry: e.target.checked }))} />
                    <span>نقطة بداية معتمدة — البند ده بداية جبهة عمل، مسموح له يبدأ لوحده</span>
                </label>
            </> : null}
            {preds.map((p) => <div key={p.id + '|' + p.type} className="boq-depcard" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
                <span style={{ flex: '1 1 220px', fontWeight: 600 }}>{label(byId.get(p.id))} <small className="boq-muted">· {linkStatusLabel(p)}</small></span>
                <select className="boq-input boq-reltype" value={p.type} onChange={(e) => patchPred(p.id, p.type, { type: e.target.value as LinkType })} aria-label="نوع العلاقة">{(['FS', 'SS', 'FF', 'SF'] as LinkType[]).map((t) => <option key={t} value={t}>{LINK_LABEL[t]}</option>)}</select>
                <input className="boq-input boq-mini" dir="ltr" style={{ direction: 'ltr', textAlign: 'center' }} type="number" min={-365} max={365} value={p.lag} onChange={(e) => { const raw = Math.round(Number(e.target.value) || 0); const cl = Math.max(-365, Math.min(365, raw)); setLagNote(cl !== raw ? `أقصى فارق ±365 يوم عمل — القيمة ${raw} اتقصّت لـ ${cl}.` : ''); patchPred(p.id, p.type, { lag: cl }); }} aria-label="فارق الأيام" />
                <button type="button" className="boq-btn is-quiet" onClick={() => dropPred(p.id, p.type)}>امسح</button>
            </div>)}
            <div className="boq-tools" style={{ gap: 8, marginBottom: 12 }}>
                <select className="boq-input boq-reltype" value={addPred} onChange={(e) => setAddPred(e.target.value)} aria-label="أضف سابق">
                    <option value="">أضف سابق…</option>
                    {predOpts.map((x) => <option key={x.id} value={x.id}>{label(x)}</option>)}
                </select>
                <button type="button" className="boq-btn" disabled={!addPred} onClick={() => addPredLink(addPred)}>أضف كسابق</button>
            </div>

            <h3 style={{ margin: '10px 0 6px', fontSize: 16 }}>اللواحق (succ) — {succLinks.length}</h3>
            {succLinks.length === 0 ? <p className="boq-muted" style={{ margin: '0 0 6px' }}>مفيش لواحق — مفيش بند مستني البند ده.</p> : null}
            {succLinks.map(({ x: s, p: link }) => {
                return <div key={s.id + '|' + link.type} className="boq-depcard" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
                    <span style={{ flex: '1 1 220px', fontWeight: 600 }}>{label(s)} <small className="boq-muted">· {linkStatusLabel(link)}</small></span>
                    <select className="boq-input boq-reltype" value={link ? link.type : 'FS'} onChange={(e) => patchSucc(s.id, link.type, { type: e.target.value as LinkType })} aria-label="نوع العلاقة">{(['FS', 'SS', 'FF', 'SF'] as LinkType[]).map((t) => <option key={t} value={t}>{LINK_LABEL[t]}</option>)}</select>
                    <input className="boq-input boq-mini" dir="ltr" style={{ direction: 'ltr', textAlign: 'center' }} type="number" min={-365} max={365} value={link ? link.lag : 0} onChange={(e) => { const raw = Math.round(Number(e.target.value) || 0); const cl = Math.max(-365, Math.min(365, raw)); setLagNote(cl !== raw ? `أقصى فارق ±365 يوم عمل — القيمة ${raw} اتقصّت لـ ${cl}.` : ''); patchSucc(s.id, link.type, { lag: cl }); }} aria-label="فارق الأيام" />
                    <button type="button" className="boq-btn is-quiet" onClick={() => dropSucc(s.id, link.type)}>امسح</button>
                </div>;
            })}
            <div className="boq-tools" style={{ gap: 8, marginBottom: 12 }}>
                <select className="boq-input boq-reltype" value={addSucc} onChange={(e) => setAddSucc(e.target.value)} aria-label="أضف لاحق">
                    <option value="">أضف لاحق…</option>
                    {succOpts.map((x) => <option key={x.id} value={x.id}>{label(x)}</option>)}
                </select>
                <button type="button" className="boq-btn" disabled={!addSucc} onClick={() => addSuccLink(addSucc)}>أضف كلاحق</button>
            </div>

            {note ? <p className="boq-note" style={{ color: '#b42318' }}>{note}</p> : null}
            {lagNote ? <p className="boq-note" role="alert" style={{ color: '#b42318' }}>{lagNote}</p> : null}
            {negLinks.length ? <div className="boq-warn" role="alert" style={{ marginBottom: 10 }}>
                <b>قبل ما تحفظ: فيه {negLinks.length === 1 ? 'علاقة واحدة' : `${negLinks.length} علاقات`} بفارق سالب — يعني تداخل، مش تسريع.</b>
                <ul style={{ margin: '6px 0 6px', paddingInlineStart: 18 }}>
                    {negLinks.map((l, i) => <li key={i}>
                        {l.dir === 'pred'
                            ? <>البند ده هيبدأ قبل ما «{l.other}» يخلص بـ {Math.abs(l.lag)} يوم عمل ({l.type} {l.lag}).</>
                            : <>«{l.other}» هيبدأ قبل ما البند ده يخلص بـ {Math.abs(l.lag)} يوم عمل ({l.type} {l.lag}).</>}
                    </li>)}
                </ul>
                <label style={{ display: 'inline-flex', gap: 8, alignItems: 'center', fontWeight: 600 }}>
                    <input type="checkbox" checked={negOk} onChange={(e) => setNegOk(e.target.checked)} />
                    فاهم إن ده تداخل — احفظ بالفارق السالب زي ما هو
                </label>
            </div> : null}
            <div className="boq-modal-acts">
                <button type="button" className="boq-btn is-primary" onClick={() => onSave(draft)} disabled={!dirty || (negLinks.length > 0 && !negOk)}>حفظ التعديلات وتطبيقها</button>
                <button type="button" className="boq-btn is-quiet" onClick={onClose}>إلغاء</button>
            </div>
        </div>
    </div>, document.body);
}
