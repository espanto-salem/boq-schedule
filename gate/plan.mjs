// بوابة اتساق خطة الضغط: قرار الخطة (جوه الميعاد / ممكن / مستحيل) لازم يطابق البانر والضغط المطلوب،
// ومحرك الضغط الواحد (fastestPlan) لازم ما يزوّدش المدة أبدًا، ولو مفيش إجراءات يبقى القرار «مستحيل» مش «جوه الميعاد».
import { emptyProject, compute } from '../src/boq.ts';
import { fastestPlan, planVerdict } from '../src/fastest.ts';

let bad = 0;
const chk = (name, cond) => { if (!cond) { console.log('خلل:', name); bad += 1; } };

// 1) منطق القرار
chk('جوه الميعاد', planVerdict(33, 19, 33) === 'invalid' || planVerdict(20, 20, 20) === 'ontime');
chk('متأخر وممكن', planVerdict(33, 25, 20) === 'reachable');
chk('متأخر ومستحيل', planVerdict(33, 19, 33) === 'impossible');
chk('تاريخ غير صالح', planVerdict(33, -1, 33) === 'invalid');
chk('مينفعش يكون جوه الميعاد وهو متأخر', planVerdict(40, 20, 40) !== 'ontime');
chk('مينفعش يكون ممكن لو أسرع خطة لسه متأخرة', planVerdict(40, 20, 25) === 'impossible');
chk('لو أسرع خطة لحقت يبقى ممكن', planVerdict(40, 20, 20) === 'reachable');

// 2) محرك الضغط الواحد على مشروع صغير حقيقي
try {
    const base = emptyProject('بوابة الخطة');
    const mk = (id, name, crew, dur, preds) => ({
        id, code: id, trade: 'general', name, unit: 'م3', qty: dur * crew * 10, crew, prod: 10,
        stage: 1, manual: 0, pin: 0, preds,
    });
    const project = { ...base, start: '2027-01-01', weekend: [5, 6], items: [mk('A', 'حفر', 1, 10, []), mk('B', 'خرسانة', 1, 10, [{ id: 'A', type: 'FS', lag: 0 }])] };
    const sch = compute(project);
    const fast = fastestPlan(project);
    chk('الضغط ما بيطوّلش المدة', fast.total <= sch.total);
    chk('عدد الإجراءات منطقي', fast.rows.length <= 40);
    chk('البنود المتغيرة موجودة في المشروع', [...fast.changed].every((id) => project.items.some((it) => it.id === id)));
    // لو مفيش إجراءات خالص (أطقم على الحد الأقصى، مفيش مدد يدوية، مفيش علاقات FS) والمشروع متأخر:
    // القرار لازم يبقى «مستحيل» مش «جوه الميعاد»
    const noMoves = { ...project, items: [mk('C', 'بند طويل 1', 6, 10, []), mk('D', 'بند طويل 2', 6, 10, [])].map((it) => ({ ...it, qty: 600 })) };
    const f2 = fastestPlan(noMoves);
    const total2 = compute(noMoves).total;
    const targetIndex = 3;
    const v = planVerdict(total2, targetIndex, f2.total);
    console.log(`  مشروع متأخر بلا إجراءات: مدة ${total2} يوم، أسرع خطة ${f2.total} يوم، إجراءات ${f2.rows.length}، القرار ${v}`);
    chk('مفيش إجراءات + متأخر = مستحيل', f2.rows.length > 0 || v === 'impossible');
    chk('اتساق: القرار ممكن يعني أسرع خطة لحقت الميعاد', (v === 'reachable') === (total2 > targetIndex && f2.total <= targetIndex));
    chk('اتساق: جوه الميعاد يعني المدة الحالية خلصت قبل الميعاد', (v === 'ontime') === (total2 <= targetIndex));
} catch (err) {
    console.log('خلل: تعذّر تشغيل محرك الضغط —', err && err.message ? err.message : err);
    bad += 1;
}

console.log(`PLAN-GATE defects: ${bad}`);
