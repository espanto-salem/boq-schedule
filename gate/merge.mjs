// دمج المشروع السحابي: اتحاد بالبند، المحلي يكسب في التعارض، التعديل يكسب على الحذف
import { mergeProjects, projectsDiffer } from '../src/merge.ts';

let bad = 0;
const check = (name, cond, extra = '') => { if (!cond) { bad += 1; console.log(`FAIL ${name} ${extra}`); } else console.log(`ok ${name}`); };

const item = (id, qty, name = id) => ({ id, code: id, trade: 'civil', name, unit: 'م3', qty });
const base = (items) => ({ start: '2026-01-01', weekend: [5, 6], items, whatIf: null });

// 1) بند اتضاف على الجهاز التاني بيتضاف
const mine1 = base([item('a', 1)]);
const theirs1 = base([item('a', 1), item('b', 2)]);
const r1 = mergeProjects(mine1, theirs1);
check('بند جديد من التاني', r1.project.items.length === 2 && r1.fromTheirs === 1, JSON.stringify(r1.project.items.map((i) => i.id)));

// 2) نفس البند اتعدل في الاتنين → المحلي يكسب وبيتحسب تعارض
const mine2 = base([item('a', 5)]);
const theirs2 = base([item('a', 9)]);
const r2 = mergeProjects(mine2, theirs2);
check('التعارض: المحلي يكسب', r2.project.items[0].qty === 5 && r2.conflicts === 1, JSON.stringify(r2.project.items[0]));

// 3) بند اتحذف عند المحلي واتعدل عند التاني → التعديل يكسب (ممنوع الحذف يمسح شغل)
const mine3 = base([]);
const theirs3 = base([item('a', 7)]);
const r3 = mergeProjects(mine3, theirs3);
check('التعديل يكسب على الحذف', r3.project.items.length === 1 && r3.project.items[0].qty === 7);

// 4) سجل التأخيرات بيتجمع من الاتنين
const mine4 = { ...base([item('a', 1)]), delays: [{ id: 'd1', date: '2026-01-02', text: 'مطر', party: 'المالك', cls: 'excusable', days: 2 }] };
const theirs4 = { ...base([item('a', 1)]), delays: [{ id: 'd2', date: '2026-01-03', text: 'معدات', party: 'المقاول', cls: 'non', days: 1 }] };
const r4 = mergeProjects(mine4, theirs4);
check('تجميع التأخيرات', r4.project.delays.length === 2 && r4.fromTheirs === 1);

// 5) لو مفيش اختلاف ما بنقولش فيه تعارض
const r5 = mergeProjects(base([item('a', 1)]), base([item('a', 1)]));
check('مفيش تعارض لو متطابقين', r5.conflicts === 0 && r5.fromTheirs === 0 && !projectsDiffer(base([item('a', 1)]), base([item('a', 1)])));

// 6) كل حقول المصفوفات في الناتج لازم تفضل مصفوفات فعلًا (feedback كان رجع كائن مرة ووقّع الشاشة)
const r6 = mergeProjects({ ...base([item('a', 1)]), feedback: [{ ts: 't1', itemId: 'a', predId: 'p', action: 'accept' }] }, { ...base([item('a', 1)]), feedback: [{ ts: 't2', itemId: 'b', predId: 'p', action: 'accept' }] });
check('feedback مصفوفة', Array.isArray(r6.project.feedback) && r6.project.feedback.length === 2, JSON.stringify(r6.project.feedback));
check('items مصفوفة', Array.isArray(r6.project.items));
check('delays مصفوفة', Array.isArray(r6.project.delays));
check('log مصفوفة', Array.isArray(r6.project.log));

// دمج ثلاثي: جهازين عدّلوا بندين مختلفين من نفس النسخة المتزامنة، ولا تعديل يضيع ولا تعارض
{
  const baseP = base([item('a', 1), item('b', 1)]);
  const mineP = base([item('a', 5), item('b', 1)]);   // أنا عدّلت a
  const theirP = base([item('a', 1), item('b', 9)]);  // هم عدّلوا b
  const r = mergeProjects(mineP, theirP, baseP);
  const da = r.project.items.find((i) => i.id === 'a').qty, db = r.project.items.find((i) => i.id === 'b').qty;
  check('دمج ثلاثي: تعديل a بتاعي وتعديل b بتاعهم الاتنين موجودين، من غير تعارض', da === 5 && db === 9 && r.conflicts === 0, JSON.stringify({ da, db, c: r.conflicts }));
  const r2 = mergeProjects(base([item('a', 5)]), base([item('a', 7)]), base([item('a', 1)]));
  check('دمج ثلاثي: نفس البند اتعدّل عند الاتنين = تعارض والمحلي يكسب', r2.conflicts === 1 && r2.project.items[0].qty === 5, JSON.stringify(r2.conflicts));
}

console.log(bad === 0 ? 'MERGE ok' : `MERGE bad=${bad}`);
process.exit(bad === 0 ? 0 : 1);
