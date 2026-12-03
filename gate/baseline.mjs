// بوابة خط الأساس: التجميد، الثبات ضد التعديلات، والفروق.
import { emptyProject, compute } from '../src/boq.ts';
import { freezeBaseline, compareBaseline } from '../src/baseline.ts';

let bad = 0;
const chk = (name, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) { console.log(`خلل: ${name} — الناتج ${JSON.stringify(got)} والمتوقع ${JSON.stringify(want)}`); bad += 1; } };
const mk = (id, dur, preds = [], extra = {}) => ({ id, code: id, trade: 'general', name: id, unit: 'م3', qty: dur * 10, crew: 1, prod: 10, stage: 1, manual: 0, pin: 0, preds, ...extra });

const p1 = { ...emptyProject(), start: '2027-01-03', items: [mk('A', 5), mk('B', 3, [{ id: 'A', type: 'FS', lag: 0 }])] };
const s1 = compute(p1);
const base = freezeBaseline(s1, '2026-12-03T10:00:00.000Z');

chk('لقطة — الإجمالي', base.total, 8);
chk('لقطة — عدد البنود', Object.keys(base.items).length, 2);
chk('لقطة — قيم البند', base.items.A, { es: 0, ef: 5, dur: 5 });

// 1) مفيش فروق لو الجدول زي ما هو
let d = compareBaseline(base, s1);
chk('مطابق للخطة', [d.totalDelta, d.slipped.length, d.onPlan], [0, 0, true]);

// 2) تأخير في بند بيظهر كإزاحة
const p2 = { ...p1, items: [mk('A', 7), mk('B', 3, [{ id: 'A', type: 'FS', lag: 0 }])] };
d = compareBaseline(base, compute(p2));
chk('تأخير — فرق الإجمالي', d.totalDelta, 2);
chk('تأخير — أول بند اتأخر', [d.slipped[0].id, d.slipped[0].days], ['B', 2]);
chk('تأخير — B اتأخر يومين', d.slipped.some((row) => row.id === 'B' && row.days === 2), true);
chk('تأخير — مش مطابق', d.onPlan, false);

// 3) بند جديد و بند متشال
const p3 = { ...p1, items: [mk('A', 5), mk('C', 2, [{ id: 'A', type: 'FS', lag: 0 }])] };
d = compareBaseline(base, compute(p3));
chk('بند جديد ومتشال', [d.added, d.removed], [1, 1]);

// 4) خط أساس مش موجود
chk('مفيش خط أساس', compareBaseline(undefined, s1), null);

// 5) اللقطة مش بتتغير لو الجدول اتغير (تجميد فعلي)
const before = JSON.stringify(base);
compareBaseline(base, compute(p2));
chk('اللقطة مجمّدة', JSON.stringify(base), before);

console.log(`BASELINE-GATE defects: ${bad}`);
