import { durationOf } from '../src/boq';
import type { Item } from '../src/boq';
// نفس شكل بنود الملف: كمية 1، طاقم 1، أيام 1..30 مثبّتة يدويًا (manualSet)
const mk = (days: number): Item => ({ id: 'x' + days, code: '', trade: 'civil', name: 'بند', unit: 'مهمة', qty: 1, crew: 1, prod: 1, stage: 1, manual: days, manualSet: true, pin: 0, preds: [] } as unknown as Item);
const derive = (it: Item): Item => ({ ...it, manual: 0, manualSet: false, prod: 1 / (it as unknown as { manual: number }).manual, prodSrc: 'file' } as unknown as Item);
const rows: { days: number; before: number; after: number; qty5: number }[] = [];
for (let d = 1; d <= 30; d += 1) {
    const a = mk(d); const b = derive(a);
    rows.push({ days: d, before: durationOf(a), after: durationOf(b), qty5: durationOf({ ...b, qty: 5 } as Item) });
}
console.log(JSON.stringify({ cases: rows.length, sameDuration: rows.every((r) => r.before === r.after), diffs: rows.filter((r) => r.before !== r.after).slice(0, 3), sample: [rows[0], rows[1], rows[6]], qtyMoves: rows.every((r) => r.qty5 !== r.after) }));
