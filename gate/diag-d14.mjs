// تشخيص D14/D18: بيفشل حاليًا ومش جزء من البوابات الخضراء (اسمه diag عشان gates.sh يتخطاه).
// الهدف: يفضل في الريبو كحالة إعادة إنتاج، ولما يتصلح يتحول لبوابة عادية باسم gate/ff.mjs.
import fs from 'node:fs';
import { importProjectFile } from '../src/interop.ts';
import { computeCal } from '../src/calplan.ts';

const mk = (id, dur, preds) => ({ id, code: id, trade: 'civil', name: id, unit: 'م', qty: 1, crew: 1, prod: 1, stage: 1, manual: dur, manualSet: true, pin: 0, preds });
const base = { start: '2027-01-03', weekend: [5, 6], holidays: [], holidayPack: { on: false, off: [], opt: [] } };

console.log('== D14: FF بلاج موجب مع راحة جمعة/سبت');
const p = { ...base, items: [mk('A', 1, []), mk('B', 2, [{ id: 'A', type: 'FF', lag: 5 }])] };
const s = computeCal(p);
const b = s.items.find((i) => i.code === 'B');
console.log(`  B عندنا ${b.startISO} → ${b.endISO} | المتوقع 2027-01-07 → 2027-01-10`);

console.log('== D14 مسح: كل أنواع العلاقات مع لاجات 0/2/5');
for (const type of ['FS', 'SS', 'FF', 'SF']) {
    for (const lag of [0, 2, 5]) {
        const pp = { ...base, items: [mk('A', 3, []), mk('B', 2, [{ id: 'A', type, lag }])] };
        const ss = computeCal(pp);
        const bb = ss.items.find((i) => i.code === 'B');
        console.log(`  ${type}+${lag}: B ${bb.startISO} → ${bb.endISO}`);
    }
}

console.log('== D18: معلم بعد آخر نشاط (MDL4D C1100)');
const f = 'gate/samples/MDL4D.xer';
if (fs.existsSync(f)) {
    const imp = importProjectFile('MDL4D.xer', fs.readFileSync(f, 'utf8'));
    const sch = computeCal(imp.project);
    for (const code of ['C1100', 'C4110']) {
        const it = sch.items.find((x) => x.code === code);
        if (it) console.log(`  ${code}: عندنا ${it.startISO} (dur=${it.dur})`);
    }
    console.log('  بريمافيرا: C1100 = 2024-04-12');
}
