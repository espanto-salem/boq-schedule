// بوابة فاحص جودة الجدول: كل نوع ملاحظة بيتكشف صح، والدرجة بتتحرك في الاتجاه الصح.
import { emptyProject, compute } from '../src/boq.ts';
import { scheduleQuality } from '../src/quality.ts';

let bad = 0;
const chk = (name, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) { console.log(`خلل: ${name} — الناتج ${JSON.stringify(got)} والمتوقع ${JSON.stringify(want)}`); bad += 1; } };
const mk = (id, dur, preds = [], extra = {}) => ({ id, code: id, trade: 'general', name: id, unit: 'م3', qty: dur * 10, crew: 1, prod: 10, stage: 1, manual: 0, pin: 0, preds, ...extra });
const run = (items) => { const p = { ...emptyProject(), start: '2027-01-03', items }; return scheduleQuality(compute(p), p); };
const kinds = (r) => r.issues.map((i) => i.kind).sort();

// 1) جدول سليم: سلسلة متصلة من غير مشاكل
let r = run([mk('A', 5, [], { entry: true }), mk('B', 3, [{ id: 'A', type: 'FS', lag: 0 }]), mk('C', 4, [{ id: 'B', type: 'FS', lag: 0 }])]);
chk('سلسلة سليمة — مفيش ملاحظات', r.issues.length, 0);
chk('سلسلة سليمة — درجة 100', r.score, 100);

// 2) بند معزول = منطق ناقص
r = run([mk('A', 5), mk('B', 3), mk('C', 4, [{ id: 'A', type: 'FS', lag: 0 }])]);
chk('بند معزول — منطق ناقص', kinds(r).includes('no-logic'), true);

// 3) بند بيخلص بدري من غير لاحق: الشبكة بتتقفل بمعلَم «تسليم المشروع» المولّد تلقائي،
// فمبقاش طرف مفتوح. ملاحظة التسلسل («متوصل بالمعلَم بس») بتظهر في المشاريع الكبيرة بس (أكتر من 15 نشاط)
// عشان مشروع صغير فيه بندين متوصلين ببعض ميتعاقبش على حاجة مش عيب.
r = run([mk('A', 10), mk('B', 2, [{ id: 'A', type: 'FS', lag: 0 }]), mk('C', 3, [{ id: 'A', type: 'FS', lag: 0 }])]);
chk('طرف مفتوح في النهاية — اتقفل بالمعلَم', kinds(r).includes('open-finish'), false);
{
  const p = { ...emptyProject(), start: '2027-01-03', items: [mk('A', 10), mk('B', 2, [{ id: 'A', type: 'FS', lag: 0 }]), mk('C', 3, [{ id: 'A', type: 'FS', lag: 0 }])] };
  chk('طرف مفتوح في النهاية — المعلَم اتولد', compute(p).items.some((i) => i.id === '__finish'), true);
}

// 4) تأخير طويل في العلاقة
r = run([mk('A', 5), mk('B', 3, [{ id: 'A', type: 'FS', lag: 9 }])]);
chk('تأخير طويل — مكتشف', kinds(r).includes('long-lag'), true);

// 5) عوم عالي: بند قصير موازي لسلسلة طويلة
r = run([mk('A', 2), mk('B', 2, [{ id: 'A', type: 'FS', lag: 0 }]), mk('C', 20, [{ id: 'A', type: 'FS', lag: 0 }]), mk('D', 2, [{ id: 'C', type: 'FS', lag: 0 }])]);
chk('عوم عالي — مكتشف', kinds(r).includes('high-float'), true);

// 6) اسم مكرر
r = run([mk('A', 3, [], { name: 'خرسانة' }), mk('B', 3, [{ id: 'A', type: 'FS', lag: 0 }], { name: 'خرسانة' })]);
chk('اسم مكرر — مكتشف', kinds(r).includes('duplicate-name'), true);

// 7) الدرجة بتنزل مع المشاكل
const clean = run([mk('A', 5), mk('B', 3, [{ id: 'A', type: 'FS', lag: 0 }])]);
const messy = run([mk('A', 5), mk('B', 3), mk('C', 4), mk('D', 6)]);
chk('الدرجة بتنزل', messy.score < clean.score, true);
chk('الدرجة بين 0 و100', messy.score >= 0 && messy.score <= 100, true);

// 8) الملخص نص مفهوم
chk('الملخص نص', typeof r.summary === 'string' && r.summary.length > 10, true);

// 9) مشروع فاضي ما بيكسرش
const empty = scheduleQuality(compute(emptyProject()), emptyProject());
chk('مشروع فاضي', [empty.issues.length, typeof empty.score], [0, 'number']);

console.log(`QUALITY-GATE defects: ${bad}`);

// 9) بدايتين معتمدتين على جبهتين: لازم يعدّوا الاتنين، ونفس النتيجة لو ترتيب الصفوف اتقلب
{
  const a = mk('A', 5, [], { entry: true });
  const b = mk('B', 4, [], { entry: true, trade: 'electrical' });
  const c = mk('C', 3, [{ id: 'A', type: 'FS', lag: 0 }]);
  const d = mk('D', 2, [{ id: 'B', type: 'FS', lag: 0 }], { trade: 'electrical' });
  const r1 = run([a, b, c, d]);
  const r2 = run([d, c, b, a]);
  chk('بدايتين معتمدتين — مفيش unplaced', r1.issues.some((i) => i.kind === 'unplaced'), false);
  chk('بدايتين معتمدتين — الدرجة 100', r1.score, 100);
  chk('بدايتين معتمدتين — ترتيب معكوس بنفس النتيجة', r2.score, r1.score);
  chk('بدايتين معتمدتين — نفس الملاحظات', kinds(r2), kinds(r1));
}

// 10) بدايتين من غير أي توثيق (حالة الأنترلوك): لازم يتوقفوا، ونفس النتيجة بترتيب معكوس
{
  const a = mk('A', 5);
  const b = mk('B', 4, [], { trade: 'electrical' });
  const c = mk('C', 3, [{ id: 'A', type: 'FS', lag: 0 }]);
  const d = mk('D', 2, [{ id: 'B', type: 'FS', lag: 0 }], { trade: 'electrical' });
  const r1 = run([a, b, c, d]);
  const r2 = run([d, c, b, a]);
  const n1 = r1.issues.find((i) => i.kind === 'unplaced')?.count || 0;
  const n2 = r2.issues.find((i) => i.kind === 'unplaced')?.count || 0;
  chk('بدايتين من غير توثيق — الاتنين بيتوقفوا', n1, 2);
  chk('بدايتين من غير توثيق — نفس العدد بترتيب معكوس', n2, n1);
  chk('بدايتين من غير توثيق — مش صالح للاعتماد', r1.score <= 89, true);
}
