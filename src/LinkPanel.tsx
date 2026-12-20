import React, { useMemo, useState } from 'react';
import { TERM_TIP, LINK_LABEL, TRADE_LABEL, linkStatusLabel, isActiveLink, wouldCycle, type Computed, type Item, type LinkType, type Pred, type Project, arRel } from './boq';
import { illogicalLink } from './sanity';
import { aiFetch } from './aiGateway';

interface Props {
    item: Computed;
    project: Project;
    stages: Map<string, number>;
    onProject: (next: Project) => void;
    onClose: () => void;
}

type Side = 'pred' | 'succ';

function label(it: Item): string { return `${it.code ? it.code + ' · ' : ''}${it.name}`; }

// هل الرابط from -> to مسموح (من غير دورة ومن غير تعارض منطقي)؟
function allowed(items: Item[], from: string, to: string): boolean {
    return from !== to && !wouldCycle(items, from, to);
}

export function LinkPanel({ item, project, stages, onProject, onClose }: Props) {
    const [picker, setPicker] = useState<Side | null>(null);
    const [chosen, setChosen] = useState<string[]>([]);
    const [q, setQ] = useState('');
    const [type, setType] = useState<LinkType>('FS');
    const [msg, setMsg] = useState('');
    const [aiBusy, setAiBusy] = useState(false);
    const [aiNote, setAiNote] = useState('');
    const items = project.items;
    const byId = new Map(items.map((x) => [x.id, x] as [string, Item]));
    const me = byId.get(item.id) as Item;
    const preds = me.preds.filter((p) => !p.id.startsWith('__') && byId.has(p.id));
    const succLinks = items.flatMap((x) => x.id.startsWith('__') ? [] : x.preds.filter((p) => p.id === item.id).map((p) => ({ x, p })));
    const succs = Array.from(new Map(succLinks.map((r) => [r.x.id, r.x])).values());

    const setItems = (next: Item[]) => onProject({ ...project, whatIf: null, items: next });

    const candidates = useMemo(() => {
        if (!picker) return [];
        const have = new Set(picker === 'pred' ? preds.filter(isActiveLink).map((p) => p.id) : succLinks.filter((r) => isActiveLink(r.p)).map((r) => r.x.id));
        const term = q.trim();
        return items.filter((x) => x.id !== item.id && !x.id.startsWith('__') && !have.has(x.id) && (!term || label(x).includes(term)));
    }, [picker, q, items, item.id, preds.length, succs.length]);

    const blocked = (other: Item): boolean => (picker === 'pred' ? !allowed(items, other.id, item.id) : !allowed(items, item.id, other.id));

    const open = (side: Side, pre: string[] = []) => { setPicker(side); setChosen(pre); setQ(''); setMsg(''); setType('FS'); };

    const apply = () => {
        let cur = items;
        let added = 0; let skipped = 0;
        chosen.forEach((id) => {
            const from = picker === 'pred' ? id : item.id;
            const to = picker === 'pred' ? item.id : id;
            if (!allowed(cur, from, to)) { skipped += 1; return; }
            cur = cur.map((x) => (x.id === to ? { ...x, preds: x.preds.filter((p) => !(p.id === from && !isActiveLink(p))).concat([{ id: from, type, lag: 0, src: 'user' as const, status: 'accepted' as const, reason: 'ربطها المهندس يدويًا' }]) } : x));
            added += 1;
        });
        if (added) setItems(cur);
        setMsg(added ? `اتعمل ${arRel(added)}${skipped ? `، واتخطّى ${skipped} لأنهم هيعملوا حلقة مقفولة` : ''}.` : 'مفيش رابط اتعمل: الاختيارات هتعمل حلقة مقفولة.');
        setPicker(null); setChosen([]);
    };

    const patchLink = (to: string, from: string, oldType: LinkType, patch: { type?: LinkType; lag?: number }) =>
        setItems(items.map((x) => (x.id === to ? { ...x, preds: x.preds.map((p) => (p.id === from && p.type === oldType ? { ...p, ...patch, src: 'user' as const, status: 'accepted' as const } : p)) } : x)));
    const dropLink = (to: string, from: string, type: LinkType) => {
        setItems(items.map((x) => (x.id === to ? { ...x, preds: x.preds.filter((p) => !(p.id === from && p.type === type)) } : x)));
        setMsg('اتشال الرابط.');
    };

    // اقتراح بالقواعد: أقرب بنود قبل/بعد حسب مرحلة التنفيذ، ومن نفس الفئة أولًا
    const ruleSuggest = (): { p: string[]; s: string[] } => {
        const st = (x: Item) => stages.get(x.id) ?? 7;
        const mine = st(me);
        const pool = items.filter((x) => x.id !== item.id);
        const pick = (list: Item[], dir: 1 | -1) => list
            .sort((a, b) => (Number(b.trade === me.trade) - Number(a.trade === me.trade)) || (dir === 1 ? st(a) - st(b) : st(b) - st(a)))
            .slice(0, 2).map((x) => x.id);
        const before = pool.filter((x) => st(x) < mine && !preds.some((p) => p.id === x.id && isActiveLink(p)));
        const after = pool.filter((x) => st(x) > mine && !succLinks.some((r) => r.x.id === x.id && isActiveLink(r.p)));
        // أقرب مرحلة أولًا
        const nearest = (list: Item[], dir: 1 | -1) => {
            const best = list.length ? (dir === -1 ? Math.max(...list.map(st)) : Math.min(...list.map(st))) : 0;
            return pick(list.filter((x) => st(x) === best), dir);
        };
        return { p: nearest(before, -1), s: nearest(after, 1) };
    };

    const aiLink = async () => {
        setAiBusy(true); setAiNote(''); setMsg('');
        const near = items.filter((x) => x.id !== item.id).slice(0, 150);
        const list = near.map((x, at) => [at + 1, x.name]);
        let sugg: { p: string[]; s: string[] } | null = null;
        let by = 'القواعد';
        try {
            const ctl = new AbortController();
            const timer = setTimeout(() => ctl.abort(), 45000);
            const res = await aiFetch( {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
                body: JSON.stringify({ model: 'openai', response_format: { type: 'json_object' }, max_tokens: 800, messages: [{ role: 'user', content: 'بند في مقايسة أعمال مقاولات: "' + me.name + '". من القائمة دي اختار البنود اللي لازم تخلص قبل ما يبدأ (p) والبنود اللي لازم تبدأ بعد ما يخلص (s). رجّع JSON بالشكل {"p":[أرقام],"s":[أرقام]} بحد أقصى 3 في كل واحد، وأرقام بس من القائمة. القائمة: ' + JSON.stringify(list) }] }),
            });
            clearTimeout(timer);
            if (res.ok) {
                const data = await res.json();
                const raw = String(data?.choices?.[0]?.message?.content || '');
                const j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
                const idOf = (n: unknown) => { const at = Number(n) - 1; return Number.isInteger(at) && at >= 0 && at < near.length ? near[at].id : ''; };
                sugg = { p: (Array.isArray(j.p) ? j.p : []).map(idOf).filter(Boolean), s: (Array.isArray(j.s) ? j.s : []).map(idOf).filter(Boolean) };
                by = 'النظام';
            }
        } catch (e) { void e; }
        if (!sugg || (!sugg.p.length && !sugg.s.length)) { sugg = ruleSuggest(); by = 'القواعد (النظام مردّش)'; }
        // فلترة: من غير دورة ومن غير تعارض منطقي ومن غير تعارض مراحل
        const ctx = items.map((x) => x.name).join(' ');
        const okP = sugg.p.filter((id) => { const o = byId.get(id); return o && allowed(items, id, item.id) && !illogicalLink(o, me, ctx) && (stages.get(id) ?? 0) <= (stages.get(item.id) ?? 99); });
        const okS = sugg.s.filter((id) => { const o = byId.get(id); return o && allowed(items, item.id, id) && !illogicalLink(me, o, ctx) && (stages.get(id) ?? 99) >= (stages.get(item.id) ?? 0); });
        let cur = items; let n = 0;
        okP.forEach((id) => { if (!preds.some((p) => p.id === id)) { cur = cur.map((x) => (x.id === item.id ? { ...x, preds: x.preds.concat([{ id, type: 'FS' as LinkType, lag: 0, src: 'user' as const, reason: 'ربط يدوي من تعديل العلاقات', status: 'accepted' as const }]) } : x)); n += 1; } });
        okS.forEach((id) => { if (allowed(cur, item.id, id) && !(byId.get(id) as Item).preds.some((p) => p.id === item.id)) { cur = cur.map((x) => (x.id === id ? { ...x, preds: x.preds.concat([{ id: item.id, type: 'FS' as LinkType, lag: 0, src: 'user' as const, reason: 'ربط يدوي من تعديل العلاقات', status: 'accepted' as const }]) } : x)); n += 1; } });
        if (!n) {
            // لو النظام ما اقترحش حاجة صالحة: القواعد، وبعدها أقرب جار قبل وبعد في ترتيب المقايسة
            const rs = ruleSuggest();
            let pp = rs.p; let ss = rs.s;
            if (!pp.length && !ss.length) {
                const at = items.findIndex((x) => x.id === item.id);
                if (at > 0) pp = [items[at - 1].id];
                if (at >= 0 && at < items.length - 1) ss = [items[at + 1].id];
            }
            pp.forEach((id) => { if (allowed(cur, id, item.id) && !(byId.get(item.id) as Item).preds.some((p) => p.id === id)) { cur = cur.map((x) => (x.id === item.id ? { ...x, preds: x.preds.concat([{ id, type: 'FS' as LinkType, lag: 0, src: 'user' as const, reason: 'ربط يدوي من تعديل العلاقات', status: 'accepted' as const }]) } : x)); n += 1; } });
            ss.forEach((id) => { if (allowed(cur, item.id, id) && !(byId.get(id) as Item).preds.some((p) => p.id === item.id)) { cur = cur.map((x) => (x.id === id ? { ...x, preds: x.preds.concat([{ id: item.id, type: 'FS' as LinkType, lag: 0, src: 'user' as const, reason: 'ربط يدوي من تعديل العلاقات', status: 'accepted' as const }]) } : x)); n += 1; } });
            if (n) by = 'القواعد (ترتيب البنود في المقايسة)';
        }
        if (n) setItems(cur);
        setAiNote(n ? `اتضافت ${n} علاقة باقتراح ${by}. مفيش حلقات مقفولة، ولو مش عاجبك العلاقة امسحها بالعلامة ×.` : `مفيش علاقات جديدة مناسبة اتلقت (${by}).`);
        setAiBusy(false);
    };

    const row = (it: Item, side: Side, p: Pred) => {
        const to = side === 'pred' ? item.id : it.id;
        const from = side === 'pred' ? it.id : item.id;
        return <div className="boq-lprow" key={side + it.id + '|' + p.type}>
            <span className="boq-lpname">{label(it)} <small className="boq-muted">· {linkStatusLabel(p)}</small></span>
            <select className="boq-lpsel" value={p.type} aria-label="نوع العلاقة" onChange={(e) => patchLink(to, from, p.type, { type: e.target.value as LinkType })}>
                {(Object.keys(LINK_LABEL) as LinkType[]).map((t) => <option key={t} value={t}>{LINK_LABEL[t]}</option>)}
            </select>
            <input className="boq-lplag" type="number" value={p.lag} aria-label="الفارق الزمني (Lag) بالأيام" title={TERM_TIP.Lag} onChange={(e) => patchLink(to, from, p.type, { lag: Math.round(Number(e.target.value) || 0) })} />
            <button type="button" className="boq-lpdel" aria-label="امسح الرابط" onClick={() => dropLink(to, from, p.type)}>×</button>
        </div>;
    };

    return <div className="boq-lp" role="region" aria-label="علاقات البند">
        <div className="boq-lphead">
            <div><b>{label(me)}</b><small>{TRADE_LABEL[me.trade]} · ES يوم {item.es + 1} · EF يوم {item.ef} · TF {item.tf}{item.critical ? ' · على المسار الحرج (CP)' : ''}</small></div>
            <button type="button" className="boq-lpx" aria-label="اقفل" onClick={onClose}>×</button>
        </div>
        <div className="boq-lpcols">
            <div className="boq-lpcol">
                <h4 title={TERM_TIP.Pred}>بيبدأ بعد، السوابق ({preds.length})</h4>
                {preds.length === 0 && <span className="boq-muted">مفيش سوابق.</span>}
                {preds.map((p) => row(byId.get(p.id) as Item, 'pred', p))}
                <button type="button" className="boq-btn" onClick={() => open('pred')}>ضيف سوابق</button>
            </div>
            <div className="boq-lpcol">
                <h4 title={TERM_TIP.Succ}>بعده ييجي، اللواحق Succ ({succLinks.length})</h4>
                {succLinks.length === 0 && <span className="boq-muted">مفيش لواحق.</span>}
                {succLinks.map((r) => row(r.x, 'succ', r.p))}
                <button type="button" className="boq-btn" onClick={() => open('succ')}>ضيف لواحق</button>
            </div>
        </div>
        <button type="button" className="boq-btn is-primary boq-lpai" disabled={aiBusy} onClick={aiLink}>{aiBusy ? 'بيفكر…' : 'اربطهم تلقائيًا'}</button>
        {aiNote && <p className="boq-export-msg is-ok" role="status">{aiNote}</p>}
        {msg && <p className="boq-export-msg is-ok" role="status">{msg}</p>}
        {picker && <div className="boq-modal-back" role="dialog" aria-modal="true" onClick={() => setPicker(null)}>
            <div className="boq-modal boq-lpmodal" onClick={(e) => e.stopPropagation()}>
                <div className="boq-modal-head"><h2>{picker === 'pred' ? 'اختار السوابق' : 'اختار اللواحق'}</h2><button type="button" className="boq-lpx" aria-label="اقفل" onClick={() => setPicker(null)}>×</button></div>
                <p className="boq-muted">{picker === 'pred' ? `البنود اللي لازم تخلص قبل «${me.name}»` : `البنود اللي هتبدأ بعد «${me.name}»`}. تقدر تختار أكتر من بند.</p>
                <input className="boq-input" placeholder="ابحث باسم بند…" value={q} onChange={(e) => setQ(e.target.value)} />
                <div className="boq-lplist">
                    {candidates.slice(0, 200).map((o) => {
                        const bad = blocked(o); const on = chosen.includes(o.id);
                        return <label key={o.id} className={`boq-lpopt${on ? ' is-on' : ''}${bad ? ' is-bad' : ''}`}>
                            <input type="checkbox" disabled={bad} checked={on} onChange={() => setChosen((l) => (l.includes(o.id) ? l.filter((x) => x !== o.id) : l.concat([o.id])))} />
                            <span>{label(o)}{bad ? ' (هيعمل حلقة مقفولة)' : ''}</span>
                        </label>;
                    })}
                    {candidates.length > 200 ? <span className="boq-muted">معروض أول 200 من {candidates.length} — ابحث بالاسم عشان توصل لبند بعيد.</span> : null}
                    {!candidates.length && <span className="boq-muted">مفيش بنود مطابقة.</span>}
                </div>
                <div className="boq-modal-acts">
                    <select className="boq-lpsel" value={type} aria-label="نوع العلاقة" onChange={(e) => setType(e.target.value as LinkType)}>
                        {(Object.keys(LINK_LABEL) as LinkType[]).map((t) => <option key={t} value={t}>{LINK_LABEL[t]}</option>)}
                    </select>
                    <button type="button" className="boq-btn is-primary" disabled={!chosen.length} onClick={apply}>اربط المحدد ({chosen.length})</button>
                    <button type="button" className="boq-btn" onClick={() => setPicker(null)}>إلغاء</button>
                </div>
            </div>
        </div>}
    </div>;
}
