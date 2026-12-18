import { useMemo, useState } from 'react';
import { detectPlan, extractItems, NO_COLS } from './xlsx';
import type { ColMap, SheetData, SheetPlan } from './xlsx';

const FIELDS: { key: keyof ColMap; label: string; need?: boolean }[] = [
    { key: 'name', label: 'البند (الوصف)', need: true },
    { key: 'qty', label: 'الكمية', need: true },
    { key: 'unit', label: 'الوحدة' },
    { key: 'rate', label: 'الفئة / سعر الوحدة' },
    { key: 'total', label: 'الإجمالي' },
    { key: 'code', label: 'م / الكود' },
];
const letter = (n: number) => { let s = ''; let x = n + 1; while (x > 0) { const r = (x - 1) % 26; s = String.fromCharCode(65 + r) + s; x = Math.floor((x - 1) / 26); } return s; };

export function ImportMapDialog({ sheets, onImport, onClose, guessed }: { guessed?: boolean; sheets: SheetData[]; onImport: (lines: string[], note: string, skipped?: { row: number; why: string; text: string; sheet: string }[], skippedTotal?: number, headings?: string[]) => void; onClose: () => void }) {
    // أول شيت فيه خطة وبنود، وإلا أول شيت فيه صفوف كتير
    const firstGood = useMemo(() => {
        const at = sheets.findIndex((s) => { const p = detectPlan(s.rows); return p && extractItems(s, p).count > 0; });
        if (at >= 0) return at;
        let best = 0; sheets.forEach((s, i) => { if (s.rows.length > sheets[best].rows.length) best = i; });
        return best;
    }, [sheets]);
    const [sheetAt, setSheetAt] = useState(firstGood);
    const [plan, setPlan] = useState<SheetPlan>(() => detectPlan(sheets[firstGood].rows) || { header: -1, cols: { ...NO_COLS }, auto: false });
    const sheet = sheets[sheetAt];
    const width = Math.min(26, Math.max(4, ...sheet.rows.slice(0, 120).map((r) => (r || []).length)));
    const res = useMemo(() => (plan.cols.name >= 0 && plan.cols.qty >= 0 ? extractItems(sheet, plan) : null), [sheet, plan]);
    const pickSheet = (at: number) => { setSheetAt(at); setPlan(detectPlan(sheets[at].rows) || { header: -1, cols: { ...NO_COLS }, auto: false }); };
    const setCol = (key: keyof ColMap, value: number) => setPlan((p) => ({ ...p, cols: { ...p.cols, [key]: value } }));
    const previewRows = sheet.rows.slice(Math.max(0, plan.header + 1), Math.max(0, plan.header + 1) + 6);
    const cols = Array.from({ length: width }, (_, i) => i);
    const colLabel = (c: number) => {
        const head = sheet.rows[Math.max(0, plan.header)]?.[c] || '';
        return `${letter(c)}${head ? ` - ${head.slice(0, 14)}` : ''}`;
    };
    return (
        <div className="boq-modal-back" onClick={onClose}>
            <div className="boq-modal boq-map" role="dialog" aria-label="اختيار أعمدة الملف" onClick={(e) => e.stopPropagation()}>
                <div className="boq-modal-head"><h2>اختار أعمدة الملف</h2><button type="button" className="boq-x" aria-label="اقفل" onClick={onClose}>×</button></div>
                <p className="boq-map-help">{guessed ? 'اتأكد من الأعمدة قبل الاستيراد: الأعمدة اتخمّنت تلقائياً من محتوى الملف، وغيّر أي عمود شايفه غلط. ' : 'معرفتش أحدد أعمدة البنود في الملف تلقائياً. '}اختار الشيت وصف العناوين وعمود كل حاجة، وهتشوف معاينة البنود قبل الاستيراد.</p>
                <div className="boq-map-grid">
                    <label className="boq-map-f">الشيت
                        <select value={sheetAt} onChange={(e) => pickSheet(Number(e.target.value))}>
                            {sheets.map((s, i) => <option key={i} value={i}>{s.name || `شيت ${i + 1}`}</option>)}
                        </select>
                    </label>
                    <label className="boq-map-f">صف العناوين (0 = مفيش عناوين)
                        <input type="number" min={0} max={Math.max(1, sheet.rows.length)} inputMode="numeric" value={plan.header + 1} onChange={(e) => setPlan((p) => ({ ...p, header: Math.max(0, Math.floor(Number(e.target.value) || 0)) - 1 }))} />
                    </label>
                    {FIELDS.map((f) => (
                        <label key={f.key} className="boq-map-f">{f.label}{f.need ? ' *' : ''}
                            <select value={plan.cols[f.key]} onChange={(e) => setCol(f.key, Number(e.target.value))}>
                                <option value={-1}>{f.need ? '— اختار —' : 'مفيش'}</option>
                                {cols.map((c) => <option key={c} value={c}>{colLabel(c)}</option>)}
                            </select>
                        </label>
                    ))}
                </div>
                <div className="boq-map-scroll">
                    <table className="boq-map-tbl">
                        <thead><tr>{cols.map((c) => <th key={c}>{letter(c)}</th>)}</tr></thead>
                        <tbody>{previewRows.map((row, r) => <tr key={r}>{cols.map((c) => <td key={c}>{(row && row[c] ? row[c] : '').slice(0, 24)}</td>)}</tr>)}</tbody>
                    </table>
                </div>
                <p className="boq-map-sum">{res ? (res.count ? `هيتستورد ${res.count} بند` : 'مفيش بنود بكميات بالأعمدة دي. جرب أعمدة تانية.') : 'اختار عمود البند وعمود الكمية.'}</p>
                {res && res.lines.slice(0, 4).map((l, i) => { const f = l.split('\t'); return <div key={i} className="boq-map-pv"><b>{f[1]} {f[2] || ''}</b> {f[0].slice(0, 60)}</div>; })}
                <div className="boq-modal-acts">
                    <button type="button" className="boq-btn is-primary" disabled={!res || !res.count} onClick={() => res && onImport(res.lines, `من الشيت «${sheet.name}». `, (res.skipped || []).map((row) => ({ ...row, sheet: sheet.name })), res.skippedTotal, res.headings)}>استورد البنود</button>
                    <button type="button" className="boq-btn is-quiet" onClick={onClose}>إلغاء</button>
                </div>
            </div>
        </div>
    );
}
