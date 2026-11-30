import React, { useState } from 'react';
import type { Item } from './boq';
import { aiEstimatePrices } from './ai';
import { money } from './analysis';
import { saneRate } from './sanity';

export interface DbEntry { name: string; unit: string; rate: number; date: string }
const KEY = 'boq-pricedb-v1';

export function loadDb(): DbEntry[] {
    try {
        const raw = localStorage.getItem(KEY);
        const v = raw ? JSON.parse(raw) : [];
        return Array.isArray(v) ? v.filter((e) => e && typeof e.name === 'string' && Number(e.rate) > 0).map((e) => ({ name: String(e.name), unit: String(e.unit || ''), rate: Number(e.rate), date: String(e.date || '') })) : [];
    } catch (e) { return []; }
}
export function saveDb(list: DbEntry[]): void { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { void e; } }

const STOP = new Set(['بالمتر', 'المسطح', 'المكعب', 'الطولي', 'بالعدد', 'بالكيلو', 'جرام', 'توريد', 'وتركيب', 'وعمل', 'عمل', 'وتنفيذ', 'تنفيذ', 'و', 'في', 'من', 'على', 'او', 'أو', 'مع', 'جميع', 'طبقا', 'طبقاً', 'حسب', 'بند', 'شامل']);
function norm(text: string): string[] {
    const t = String(text || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\u0600-\u06FFa-z0-9\s]/g, ' ');
    return t.split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w));
}
function unitKey(u: string): string { return String(u || '').replace(/[\s.]/g, '').toLowerCase(); }

/** أقرب بند في القاعدة: تشابه كلمات (Jaccard) + وحدة متطابقة. بيرجع null لو التشابه ضعيف. */
export function matchDb(db: DbEntry[], name: string, unit: string): { entry: DbEntry; score: number } | null {
    const a = new Set(norm(name));
    if (!a.size) return null;
    let best: { entry: DbEntry; score: number } | null = null;
    db.forEach((entry) => {
        const b = new Set(norm(entry.name));
        let inter = 0; a.forEach((w) => { if (b.has(w)) inter += 1; });
        const uni = a.size + b.size - inter;
        let score = uni ? inter / uni : 0;
        if (unitKey(entry.unit) && unitKey(entry.unit) === unitKey(unit)) score += 0.1; else if (unitKey(entry.unit) && unitKey(unit)) score -= 0.2;
        if (!best || score > best.score) best = { entry, score };
    });
    return best && (best as { score: number }).score >= 0.5 ? best : null;
}

export function mergeIntoDb(db: DbEntry[], items: { name: string; unit: string; rate: number }[], date: string): { list: DbEntry[]; added: number; updated: number } {
    const list = db.slice(); let added = 0; let updated = 0;
    items.forEach((it) => {
        if (!(it.rate > 0)) return;
        const at = list.findIndex((e) => e.name === it.name && unitKey(e.unit) === unitKey(it.unit));
        if (at >= 0) { if (list[at].rate !== it.rate) { list[at] = { ...list[at], rate: it.rate, date }; updated += 1; } } else { list.push({ name: it.name, unit: it.unit, rate: it.rate, date }); added += 1; }
    });
    return { list, added, updated };
}

/** ٣ مصادر جنب بعض لسعر البند: الملف / قاعدة البيانات / الذكاء الاصطناعي (تقدير). */
export function PriceSuggest({ item, onApply }: { item: Item; onApply: (rate: number, src: 'file' | 'db' | 'ai') => void }) {
    const [ai, setAi] = useState<number | null | 'busy' | 'fail'>(null);
    const db = loadDb();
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
        <p className="boq-muted">الأسعار دي محفوظة في المتصفح ده بس (مش على سيرفر ومش مزامنة بين الأجهزة). صدّر نسخة CSV لو عايز تحتفظ بيها.</p>
        <input className="boq-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث في القاعدة…" aria-label="ابحث في قاعدة الأسعار" />
        <div className="boq-pdb">
            {shown.map(({ e, i }) => <div className="boq-pdbrow" key={i}>
                <span className="boq-pdbname">{e.name}<small>{e.unit}{e.date ? ` · ${e.date}` : ''}</small></span>
                <input className="boq-pdbrate" type="number" min={0} value={e.rate} aria-label={`سعر ${e.name}`} onChange={(ev) => commit(db.map((x, j) => (j === i ? { ...x, rate: Math.max(0, Number(ev.target.value) || 0) } : x)))} />
                <button type="button" className="boq-lpdel" aria-label="امسح من القاعدة" onClick={() => commit(db.filter((_, j) => j !== i))}>×</button>
            </div>)}
            {!db.length && <p className="boq-muted">القاعدة فاضية. ارفع مقايسة فيها أسعار وهنسألك تضيفها هنا.</p>}
        </div>
        <div className="boq-pdbadd">
            <input className="boq-input" value={nn} onChange={(e) => setNn(e.target.value)} placeholder="اسم بند جديد" aria-label="اسم البند" />
            <input className="boq-input is-short" value={nu} onChange={(e) => setNu(e.target.value)} placeholder="الوحدة" aria-label="الوحدة" />
            <input className="boq-input is-short" type="number" min={0} value={nr} onChange={(e) => setNr(e.target.value)} placeholder="السعر" aria-label="السعر" />
            <button type="button" className="boq-btn" disabled={!nn.trim() || !(Number(nr) > 0)} onClick={() => { commit(mergeIntoDb(db, [{ name: nn.trim(), unit: nu.trim(), rate: Number(nr) }], new Date().toISOString().slice(0, 10)).list); setNn(''); setNr(''); }}>أضف للقاعدة</button>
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
    const db = loadDb();
    const changed = plan ? items.filter((it) => { const r = plan.rates.get(it.id); return r && r > 0 && Math.abs(r - (it.rate || 0)) > 0.001; }).length : 0;
    const delta = plan ? items.reduce((sum, it) => { const r = plan.rates.get(it.id); return r && r > 0 ? sum + (r - (it.rate || 0)) * (it.qty || 0) : sum; }, 0) : 0;
    const fromDb = () => {
        const rates = new Map<string, number>();
        items.forEach((it) => { const hit = matchDb(db, it.name, it.unit); if (hit && hit.entry.rate > 0) rates.set(it.id, hit.entry.rate); });
        setDone('');
        setPlan(rates.size ? { rates, label: 'قاعدة بيانات الأسعار' } : null);
        setBusy(rates.size ? '' : 'مفيش بنود مطابقة في قاعدة البيانات. ضيف أسعار للقاعدة الأول من القسم اللي تحت.');
    };
    const fromFile = () => {
        const rates = new Map<string, number>();
        items.forEach((it) => { const r = it.fileRate && it.fileRate > 0 ? it.fileRate : (it.rateSrc === 'file' && it.rate ? it.rate : 0); if (r > 0) rates.set(it.id, r); });
        setDone('');
        setPlan(rates.size ? { rates, label: 'أسعار الملف المرفوع' } : null);
        setBusy(rates.size ? '' : 'مفيش أسعار في الملف المرفوع لهذا المشروع.');
    };
    const fromAi = async () => {
        setPlan(null);
        setBusy('بيسأل الذكاء الاصطناعي المجاني عن أسعار السوق المصري… الخدمة المجانية بترد كل 45 ثانية تقريباً، فالمقايسات الكبيرة بتاخد كام دقيقة.');
        try {
            const run = await aiEstimatePrices(items, (d, t, w) => setBusy(`بيقدّر الأسعار: ${d} من ${t}${w ? ` (الدفعة الجاية بعد ${w} ث)` : '…'}`));
            const rates = new Map<string, number>();
            items.forEach((it) => { const v = run.prices.get(it.id); if (v && v > 0) rates.set(it.id, saneRate(it.name, it.unit, v).value); });
            setBusy(rates.size ? '' : 'الخدمة المجانية ما ردّتش. جرب تاني بعد شوية أو استخدم مصدر تاني.');
            setPlan(rates.size ? { rates, label: 'تقدير الذكاء الاصطناعي' } : null);
        } catch (e) { void e; setBusy('حصلت مشكلة في الاتصال بالخدمة المجانية. جرب تاني.'); }
    };
    return <details className="boq-details" id="boq-bulk"><summary>سعّر المقايسة كلها (تسعير جماعي)</summary>
        <p className="boq-caption">اختار مصدر السعر، وهتشوف معاينة قبل ما يتطبق على أي بند. تعديل سعر بند واحد بيفضل زي ما هو من جدول التكلفة تحت.</p>
        <div className="boq-tools">
            <button type="button" className="boq-btn" onClick={fromDb}>من قاعدة بيانات الأسعار</button>
            <button type="button" className="boq-btn" onClick={fromFile}>من الملف المرفوع</button>
            <button type="button" className="boq-btn" onClick={() => void fromAi()}>تقدير الذكاء الاصطناعي</button>
            {canUndo ? <button type="button" className="boq-btn is-quiet" onClick={() => { onUndo(); setPlan(null); setDone('تم التراجع: الأسعار رجعت زي ما كانت.'); }}>تراجع عن آخر تسعير جماعي</button> : null}
        </div>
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
