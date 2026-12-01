import React, { useEffect, useState } from 'react';
import type { Item } from './boq';
import { aiEstimatePrices } from './ai';
import { money } from './analysis';
import { saneRate } from './sanity';
import { AiBar } from './ui';
import { GLOBAL_PRICES } from './globalseed';

export interface DbEntry { name: string; unit: string; rate: number; date: string; src?: 'file' | 'manual' | 'ai' }
const KEY = 'boq-pricedb-v1';

export function loadDb(): DbEntry[] {
    try {
        const raw = localStorage.getItem(KEY);
        const v = raw ? JSON.parse(raw) : [];
        return Array.isArray(v) ? v.filter((e) => e && typeof e.name === 'string' && Number(e.rate) > 0).map((e) => ({ name: String(e.name), unit: String(e.unit || ''), rate: Number(e.rate), date: String(e.date || ''), src: e.src === 'file' || e.src === 'ai' ? e.src : 'manual' })) : [];
    } catch (e) { return []; }
}
export function saveDb(list: DbEntry[]): void { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { void e; } }

const STOP = new Set(['بالمتر', 'المسطح', 'المكعب', 'الطولي', 'بالعدد', 'بالكيلو', 'جرام', 'توريد', 'وتركيب', 'وعمل', 'عمل', 'وتنفيذ', 'تنفيذ', 'و', 'في', 'من', 'على', 'او', 'أو', 'مع', 'جميع', 'طبقا', 'طبقاً', 'حسب', 'بند', 'شامل']);
function norm(text: string): string[] {
    const t = String(text || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\u0600-\u06FFa-z0-9\s]/g, ' ');
    return t.split(/\s+/).filter((w) => (w.length > 1 || /\d/.test(w)) && !STOP.has(w));
}
function unitKey(u: string): string { return String(u || '').replace(/[\s.]/g, '').toLowerCase(); }

/** أقرب بند في القاعدة: مطابقة تامة الأول، وبعدها تشابه كلمات (Jaccard) + وحدة متطابقة.
 *  لو أفضل مطابقة تقريبية ومفيش فرق واضح عن اللي بعدها، بنرجع null بدل ما نطبّق سعر بند تاني بالغلط. */
/** قاعدة الأسعار الفعّالة = القاعدة المحلية (الجهاز) فوق القاعدة العامة لكل المستخدمين (اتبنت من ملف محطة الفردوس) — المحلية بتكسب عند التعارض. */
export function allDb(local: DbEntry[]): DbEntry[] {
    const keys = new Set(local.map((e) => `${e.name}|${unitKey(e.unit)}`));
    return local.concat(GLOBAL_PRICES.filter((g) => !keys.has(`${g.name}|${unitKey(g.unit)}`)));
}

export function matchDb(db: DbEntry[], name: string, unit: string): { entry: DbEntry; score: number } | null {
    const ukey = unitKey(unit);
    const exact = db.find((entry) => entry.name === name && unitKey(entry.unit) === ukey)
        || db.find((entry) => entry.name === name)
        || db.find((entry) => norm(entry.name).join(' ') === norm(name).join(' ') && (!unitKey(entry.unit) || unitKey(entry.unit) === ukey));
    if (exact) return { entry: exact, score: 1 };
    const a = new Set(norm(name));
    if (!a.size) return null;
    let best: { entry: DbEntry; score: number } | null = null;
    let second = 0;
    db.forEach((entry) => {
        const b = new Set(norm(entry.name));
        let inter = 0; a.forEach((w) => { if (b.has(w)) inter += 1; });
        const uni = a.size + b.size - inter;
        let score = uni ? inter / uni : 0;
        if (unitKey(entry.unit) && unitKey(entry.unit) === ukey) score += 0.1; else if (unitKey(entry.unit) && ukey) score -= 0.2;
        if (!best || score > best.score) { if (best) second = Math.max(second, best.score); best = { entry, score }; }
        else if (score > second) second = score;
    });
    if (!best) return null;
    if ((best as { score: number }).score < 0.5) return null;
    if (second > 0 && (best as { score: number }).score - second < 0.05) return null;
    return best;
}

export function mergeIntoDb(db: DbEntry[], items: { name: string; unit: string; rate: number; src?: 'file' | 'manual' | 'ai' }[], date: string): { list: DbEntry[]; added: number; updated: number } {
    const list = db.slice(); let added = 0; let updated = 0;
    items.forEach((it) => {
        if (!(it.rate > 0)) return;
        const at = list.findIndex((e) => e.name === it.name && unitKey(e.unit) === unitKey(it.unit));
        const src = it.src || 'manual';
        if (at >= 0) { if (list[at].rate !== it.rate || list[at].src !== src) { list[at] = { ...list[at], rate: it.rate, date, src }; updated += 1; } } else { list.push({ name: it.name, unit: it.unit, rate: it.rate, date, src }); added += 1; }
    });
    return { list, added, updated };
}

/** ٣ مصادر جنب بعض لسعر البند: الملف / قاعدة البيانات / الذكاء الاصطناعي (تقدير). */
export function PriceSuggest({ item, onApply }: { item: Item; onApply: (rate: number, src: 'file' | 'db' | 'ai') => void }) {
    const [ai, setAi] = useState<number | null | 'busy' | 'fail'>(null);
    const db = allDb(loadDb());
    const hit = matchDb(db, item.name, item.unit);
    const fileRate = item.fileRate && item.fileRate > 0 ? item.fileRate : (item.rateSrc === 'file' && item.rate ? item.rate : 0);
    const askAi = async () => {
        setAi('busy');
        try {
            const run = await aiEstimatePrices([item], () => undefined);
            const v = run.prices.get(item.id);
            setAi(v && v > 0 ? v : 'fail');
        } catch (e) { setAi('fail'); }
    };
    const row = (label: string, note: string, value: number | null, src: 'file' | 'db' | 'ai') => <div className={`boq-pscard is-${src}`} key={src}>
        <div className="boq-psinfo">
            <b className="boq-psname">{label}</b>
            <small className="boq-psnote">{note}</small>
        </div>
        <div className="boq-psact">
            <span className={`boq-psprice${value ? '' : ' is-empty'}`}>{value ? `${money(value)} ج.م` : '—'}</span>
            <button type="button" className="boq-btn boq-psapply" disabled={!value} onClick={() => value && onApply(value, src)}>طبّق</button>
        </div>
    </div>;
    return <div className="boq-ps" role="group" aria-label="أسعار مقترحة للبند">
        <b className="boq-pstitle">أسعار مقترحة (اختار مصدر)</b>
        <div className="boq-pslist">
        {row('من الملف', fileRate ? 'سعر المقايسة اللي اترفعت' : 'مفيش سعر من ملف لهذا البند', fileRate || null, 'file')}
        {row('قاعدة بيانات الأسعار', hit ? `أقرب بند: ${hit.entry.name.slice(0, 50)} (تطابق ${Math.round(hit.score * 100)}%)` : db.length ? 'مفيش بند قريب كفاية في القاعدة' : 'القاعدة فاضية لسه', hit ? hit.entry.rate : null, 'db')}
        <div className="boq-pscard is-ai">
            <div className="boq-psinfo">
                <b className="boq-psname">الذكاء الاصطناعي</b>
                <small className="boq-psnote">تقدير تقريبي، مش سعر مؤكد</small>
            </div>
            <div className="boq-psact">
                <span className={`boq-psprice${typeof ai === 'number' ? '' : ' is-empty'}`}>{ai === 'busy' ? 'بيحسب…' : ai === 'fail' ? 'ما ردّش' : typeof ai === 'number' ? `${money(ai)} ج.م` : '—'}</span>
                {typeof ai === 'number'
                    ? <button type="button" className="boq-btn boq-psapply" onClick={() => onApply(ai, 'ai')}>طبّق</button>
                    : <button type="button" className="boq-btn boq-psapply" disabled={ai === 'busy'} onClick={askAi}>اقتراح</button>}
            </div>
        </div>
        </div>
    </div>;
}

export function PriceDbPanel({ onChange }: { onChange?: () => void }) {
    const [db, setDb] = useState<DbEntry[]>(() => loadDb());
    useEffect(() => {
        const sync = () => setDb(loadDb());
        window.addEventListener('boq-db-changed', sync);
        return () => window.removeEventListener('boq-db-changed', sync);
    }, []);
    const [q, setQ] = useState('');
    const [nn, setNn] = useState(''); const [nu, setNu] = useState('م2'); const [nr, setNr] = useState('');
    const commit = (list: DbEntry[]) => { setDb(list); saveDb(list); onChange && onChange(); };
    const shown = db.map((e, i) => ({ e, i })).filter(({ e }) => !q.trim() || e.name.includes(q.trim())).slice(0, 200);
    const exportCsv = () => {
        const esc = (x: string) => `"${String(x).replace(/"/g, '""')}"`;
        const csv = '\uFEFF' + ['البند,الوحدة,السعر,التاريخ'].concat(db.map((e) => [esc(e.name), esc(e.unit), e.rate, e.date].join(','))).join('\n');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'price-database.csv'; a.click();
    };
    return <details className="boq-details" id="boq-pricedb"><summary>قاعدة بيانات الأسعار ({db.length} بند)</summary>
        <p className="boq-muted">القاعدة دي مشتركة لكل مشاريعك على الجهاز ده، ومحفوظة في المتصفح ده بس (مش على سيرفر ومش مزامنة بين الأجهزة). صدّر نسخة CSV لو عايز تحتفظ بيها.</p>
        <input className="boq-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث في القاعدة…" aria-label="ابحث في قاعدة الأسعار" />
        <div className="boq-pdb">
            {shown.map(({ e, i }) => <div className="boq-pdbrow" key={i}>
                <span className="boq-pdbname">{e.name}<small>{e.unit}{e.date ? ` · ${e.date}` : ''} · {e.src === 'file' ? 'من ملف' : e.src === 'ai' ? 'تقدير AI' : 'يدوي'}</small></span>
                <input className="boq-pdbrate" type="number" min={0} value={e.rate} aria-label={`سعر ${e.name}`} onChange={(ev) => commit(db.map((x, j) => (j === i ? { ...x, rate: Math.max(0, Number(ev.target.value) || 0) } : x)))} />
                <button type="button" className="boq-lpdel" aria-label="امسح من القاعدة" onClick={() => commit(db.filter((_, j) => j !== i))}>×</button>
            </div>)}
            {!db.length && <p className="boq-muted">القاعدة فاضية. أي مقايسة ترفعها وفيها أسعار بتتضاف هنا تلقائي، وتقدر تعدّل السعر أو تمسحه.</p>}
        </div>
        <div className="boq-pdbadd">
            <input className="boq-input" value={nn} onChange={(e) => setNn(e.target.value)} placeholder="اسم بند جديد" aria-label="اسم البند" />
            <input className="boq-input is-short" value={nu} onChange={(e) => setNu(e.target.value)} placeholder="الوحدة" aria-label="الوحدة" />
            <input className="boq-input is-short" type="number" min={0} value={nr} onChange={(e) => setNr(e.target.value)} placeholder="السعر" aria-label="السعر" />
            <button type="button" className="boq-btn" disabled={!nn.trim() || !(Number(nr) > 0)} onClick={() => { commit(mergeIntoDb(db, [{ name: nn.trim(), unit: nu.trim(), rate: Number(nr), src: 'manual' }], new Date().toISOString().slice(0, 10)).list); setNn(''); setNr(''); }}>أضف للقاعدة</button>
            <button type="button" className="boq-btn" disabled={!db.length} onClick={exportCsv}>تصدير CSV</button>
        </div>
    </details>;
}

export function BulkPricing({ items, totalNow, onApply, onUndo, canUndo }: {
    items: Item[]; totalNow: number;
    onApply: (rates: Map<string, { rate: number; src: 'db' | 'file' | 'ai' }>) => void;
    onUndo: () => void; canUndo: boolean;
}) {
    const [plan, setPlan] = useState<{ rates: Map<string, number>; label: string } | null>(null);
    const [busy, setBusy] = useState('');
    const [done, setDone] = useState('');
    const [prog, setProg] = useState<{ done: number; total: number } | null>(null);
    const db = allDb(loadDb());
    const changed = plan ? items.filter((it) => { const r = plan.rates.get(it.id); return r && r > 0 && Math.abs(r - (it.rate || 0)) > 0.001; }).length : 0;
    const delta = plan ? items.reduce((sum, it) => { const r = plan.rates.get(it.id); return r && r > 0 ? sum + (r - (it.rate || 0)) * (it.qty || 0) : sum; }, 0) : 0;
    const applyFromDb = (source: DbEntry[]) => {
        const rates = new Map<string, number>();
        items.forEach((it) => { const hit = matchDb(source, it.name, it.unit); if (hit && hit.entry.rate > 0) rates.set(it.id, hit.entry.rate); });
        setDone('');
        if (rates.size) {
            const differs = items.filter((it) => { const r = rates.get(it.id); return r && r > 0 && Math.abs(r - (it.rate || 0)) > 0.001; }).length;
            if (!differs) { setPlan(null); setBusy(`قاعدة البيانات طابقت ${rates.size} بند، وأسعارها مطبّقة بالفعل — مفيش تغيير هيتطبق.`); return; }
            setPlan({ rates, label: 'قاعدة بيانات الأسعار' });
            setBusy(rates.size < items.length ? `اتطابق ${rates.size} بند مطابقة واضحة. ${items.length - rates.size} بند ما اتسعّرش عشان مفيش سعر مطابق واضح في القاعدة (أو المطابقة كانت ملتبسة).` : '');
            return;
        }
        setPlan(null);
        setBusy(source.length
            ? `قاعدة البيانات فيها ${source.length} بند مسعّر، بس مفيش ولا بند مطابق لأسماء ووحدات المقايسة دي (${items.length} بند). جرّب «من الملف المرفوع» أو «املأ القاعدة من أسعار المشروع ده».`
            : 'قاعدة بيانات الأسعار فاضية في المتصفح ده (0 بند). أسعار المشروع الحالي محفوظة في بنوده — دوس «املأ القاعدة من أسعار المشروع ده» وهتتحوّل لقاعدة مشتركة تسعّر بيها أي مشروع تاني.');
    };
    const fromDb = () => applyFromDb(db);
    const projectRates = () => items.map((it) => ({ name: it.name, unit: it.unit, rate: (it.fileRate && it.fileRate > 0 ? it.fileRate : 0) || it.rate || 0, src: (it.fileRate && it.fileRate > 0 ? 'file' : it.rateSrc === 'ai' ? 'ai' : 'manual') as 'file' | 'manual' | 'ai' })).filter((row) => row.rate > 0);
    const seedFromProject = () => {
        const rows = projectRates();
        if (!rows.length) { setPlan(null); setDone(''); setBusy('مفيش أسعار في المشروع الحالي تتضاف للقاعدة. سعّر بنود الأول أو ارفع ملف فيه أسعار.'); return; }
        const merged = mergeIntoDb(loadDb(), rows, new Date().toISOString().slice(0, 10));
        saveDb(merged.list);
        window.dispatchEvent(new Event('boq-db-changed'));
        setBusy('');
        setDone(`اتضاف ${merged.added} سعر جديد واتحدّث ${merged.updated} في قاعدة بيانات الأسعار (بقت ${merged.list.length} بند).`);
        applyFromDb(merged.list);
    };
    const fromFile = () => {
        const rates = new Map<string, number>();
        items.forEach((it) => { const r = it.fileRate && it.fileRate > 0 ? it.fileRate : (it.rateSrc === 'file' && it.rate ? it.rate : 0); if (r > 0) rates.set(it.id, r); });
        setDone('');
        if (!rates.size) { setPlan(null); setBusy('مفيش أسعار في الملف المرفوع لهذا المشروع.'); return; }
        const differs = items.filter((it) => { const r = rates.get(it.id); return r && r > 0 && Math.abs(r - (it.rate || 0)) > 0.001; }).length;
        if (!differs) { setPlan(null); setBusy(`أسعار الملف مطبّقة بالفعل على ${rates.size} بند من ${items.length} — مفيش أي بند هيتغير، فمش محتاج تطبّق تاني.`); return; }
        setBusy('');
        setPlan({ rates, label: 'أسعار الملف المرفوع' });
    };
    const fromAi = async () => {
        setPlan(null);
        setBusy('بيسأل الذكاء الاصطناعي المجاني عن أسعار السوق المصري… الخدمة المجانية بترد كل 45 ثانية تقريباً، فالمقايسات الكبيرة بتاخد كام دقيقة.');
        setProg({ done: 0, total: Math.max(1, Math.ceil(items.length / 25)) });
        try {
            const run = await aiEstimatePrices(items, (d, t, w) => { setProg({ done: d, total: t }); setBusy(`بيقدّر الأسعار: ${d} من ${t}${w ? ` (الدفعة الجاية بعد ${w} ث)` : '…'}`); });
            const rates = new Map<string, number>();
            items.forEach((it) => { const v = run.prices.get(it.id); if (v && v > 0) rates.set(it.id, saneRate(it.name, it.unit, v).value); });
            setBusy(rates.size ? '' : 'الخدمة المجانية ما ردّتش. جرب تاني بعد شوية أو استخدم مصدر تاني.');
            if (rates.size) setDone('خلصت بنجاح ✓ تقدير الذكاء الاصطناعي جاهز للمعاينة.');
            setPlan(rates.size ? { rates, label: 'تقدير الذكاء الاصطناعي' } : null);
        } catch (e) { void e; setBusy('حصلت مشكلة في الاتصال بالخدمة المجانية. جرب تاني.'); }
        finally { setProg(null); }
    };
    return <details className="boq-details" id="boq-bulk"><summary>سعّر المقايسة كلها (تسعير جماعي)</summary>
        <p className="boq-caption">اختار مصدر السعر، وهتشوف معاينة قبل ما يتطبق على أي بند. تعديل سعر بند واحد بيفضل زي ما هو من جدول التكلفة تحت. <b>قاعدة الأسعار مشتركة لكل مشاريعك على الجهاز ده</b>، مش خاصة بالمشروع المفتوح.</p>
        <div className="boq-tools">
            <button type="button" className="boq-btn" onClick={fromDb}>من قاعدة بيانات الأسعار</button>
            <button type="button" className="boq-btn" onClick={fromFile}>من الملف المرفوع</button>
            <button type="button" className="boq-btn" onClick={() => void fromAi()}>تقدير الذكاء الاصطناعي</button>
            <button type="button" className="boq-btn is-quiet" onClick={seedFromProject}>املأ القاعدة من أسعار المشروع ده</button>
            {canUndo ? <button type="button" className="boq-btn is-quiet" onClick={() => { onUndo(); setPlan(null); setDone('تم التراجع: الأسعار رجعت زي ما كانت.'); }}>تراجع عن آخر تسعير جماعي</button> : null}
        </div>
        {prog ? <AiBar label="الذكاء الاصطناعي بيقدّر الأسعار…" prog={prog} /> : null}
        {busy ? <p className="boq-note">{busy}</p> : null}
        {plan ? <div className="boq-bulkprev">
            <div className="boq-bulkrow"><span>المصدر</span><b>{plan.label}</b></div>
            <div className="boq-bulkrow"><span>بنود هتتغير</span><b>{changed} من {items.length}</b></div>
            <div className="boq-bulkrow"><span>الإجمالي الحالي</span><b>{money(totalNow)} ج.م</b></div>
            <div className="boq-bulkrow"><span>الإجمالي بعد التسعير</span><b>{money(totalNow + delta)} ج.م</b></div>
            <div className="boq-bulkrow"><span>الفرق</span><b className={delta < 0 ? 'is-down' : 'is-up'}>{delta > 0 ? '+' : ''}{money(delta)} ج.م</b></div>
            <div className="boq-tools">
                <button type="button" className="boq-btn is-primary" disabled={!changed} onClick={() => { const m = new Map<string, { rate: number; src: 'db' | 'file' | 'ai' }>(); const src: 'db' | 'file' | 'ai' = plan!.label === 'تقدير الذكاء الاصطناعي' ? 'ai' : plan!.label === 'أسعار الملف المرفوع' ? 'file' : 'db'; items.forEach((it) => { const r = plan!.rates.get(it.id); if (r && r > 0) m.set(it.id, { rate: r, src }); }); onApply(m); setDone(`اتسعرت ${changed} بند من ${plan!.label}. الإجمالي بقى ${money(totalNow + delta)} ج.م.`); setPlan(null); }}>طبّق على {changed} بند</button>
                <button type="button" className="boq-btn is-quiet" onClick={() => setPlan(null)}>إلغاء</button>
            </div>
        </div> : null}
        {done ? <p className="boq-export-msg is-ok" role="status">{done}</p> : null}
    </details>;
}
