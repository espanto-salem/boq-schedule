// عدّاد فهم البنود: «اتعرفنا على X من Y بند» + قائمة غير المصنفة بتصنيف يدوي محفوظ على الجهاز.
import React, { useEffect, useRef, useState } from 'react';
import { CATS } from './kbcats';
import TERMS from './data/terms-ar-en.json';
import { recognizeAll, type Stats } from './recognize';
import { learnLabel, learnedPersists, loadLearned, onLearnedChange } from './learn';
import { arBand } from './boq';

const LABEL = new Map<string, string>();
for (const t of (TERMS as unknown as { terms: { cat: string; ar: string[]; en: string[] }[] }).terms) {
    if (!LABEL.has(t.cat)) LABEL.set(t.cat, `${t.ar[0] || t.cat} — ${t.en[0] || t.cat}`);
}
const CATS_LIST = Array.from(new Set([...CATS.map((c) => c[0]).filter((c) => LABEL.has(c)), ...LABEL.keys()]));

const fmt = (n: number) => n.toLocaleString('en-US');

export function Recognition(props: { names: string[]; rev?: unknown; compact?: boolean; prodDoc?: number; prodEst?: number; fileDur?: number }) {
    const [tick, setTick] = useState(0);
    const [stats, setStats] = useState<Stats | null>(null);
    const [open, setOpen] = useState(false);
    const [note, setNote] = useState('');
    const namesRef = useRef(props.names);
    namesRef.current = props.names;

    useEffect(() => { void loadLearned().then(() => setTick((t) => t + 1)); }, []);
    useEffect(() => onLearnedChange(() => setTick((t) => t + 1)), []);
    useEffect(() => {
        let alive = true;
        setStats(null);
        const t = window.setTimeout(() => { if (alive) setStats(recognizeAll(namesRef.current)); }, 30);
        return () => { alive = false; window.clearTimeout(t); };
    }, [props.rev, tick]);

    const learn = (name: string, cat: string) => {
        if (!cat) return;
        setNote(`اتحفظ تصنيف «${name.slice(0, 40)}${name.length > 40 ? '…' : ''}» كـ«${LABEL.get(cat) || cat}». بيتطبق على مقترحات العلاقات الجديدة.`);
        void learnLabel(name, cat).then(() => setTick((t) => t + 1));
    };

    if (!stats) return <p className="boq-muted" role="status">بنجهّز عدّاد فهم البنود…</p>;
    const unknown = stats.unknown;
    const shown = unknown.slice(0, 150);
    return <div className="boq-note" style={{ display: 'grid', gap: 6 }} role="status" aria-label="عدّاد فهم البنود">
        <div>
            <b>اتعرفنا على {fmt(stats.known)} من {arBand(fmt(stats.total))}</b>
            {unknown.length ? <> · <b>{fmt(unknown.length)} بند مش في القاموس</b></> : <> · كل البنود مفهومة</>}
            {props.prodDoc != null ? (props.fileDur ? <> · <b>{fmt(props.fileDur)}</b> بمدد من الملف{props.prodEst && props.prodEst > props.fileDur ? <> · <b>{fmt(props.prodEst - props.fileDur)}</b> بتقدير عام</> : null}</> : <> · <b>{fmt(props.prodDoc)}</b> بمعدل إنتاجية موثق · <b>{fmt(props.prodEst || 0)}</b> بتقدير عام</>) : null}
        </div>
        <div className="boq-muted">
            التعريف: مطابقة في قاموس مصطلحات البناء ({fmt(stats.kb)}) + مطابقة تقريبية بدرجة 0.62 أو أعلى ({fmt(stats.fuzzy)}) + تصنيفات علّمتها بنفسك ({fmt(stats.user)}).
        </div>
        {unknown.length > 0 && <div className="boq-imp-acts">
            <button type="button" className="boq-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'اقفل قائمة غير المصنفة' : `اعرض غير المصنفة (${fmt(unknown.length)})`}</button>
            {open && !learnedPersists() && <span className="boq-muted">التصنيفات مش بتتحفظ على الجهاز ده (وضع خاص/تصفح متخفي) — هتفضل شغالة لحد ما تقفل الصفحة.</span>}
        </div>}
        {open && <div className="boq-table-wrap"><table className="boq-table"><thead><tr><th>البند غير المصنف</th><th>صنّفه كإيه؟</th></tr></thead>
            <tbody>{shown.map((name, i) => <tr key={`${i}-${name.slice(0, 20)}`}>
                <td>{name.length > 110 ? `${name.slice(0, 110)}…` : name}</td>
                <td><select aria-label={`تصنيف ${name.slice(0, 30)}`} value="" onChange={(e) => learn(name, e.target.value)}>
                    <option value="">اختار التصنيف…</option>
                    {CATS_LIST.map((cat) => <option key={cat} value={cat}>{LABEL.get(cat) || cat}</option>)}
                </select></td>
            </tr>)}</tbody></table>
            {unknown.length > shown.length ? <small className="boq-muted">معروض أول {fmt(shown.length)} من {fmt(unknown.length)}.</small> : null}
        </div>}
        {note ? <p className="boq-muted" role="status">{note}</p> : null}
    </div>;
}
