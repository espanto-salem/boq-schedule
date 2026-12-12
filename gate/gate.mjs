// بوابة قبول توليد العلاقات: مقايستين صناعيتين مستقلتين، توقعات مكتوبة مسبقًا (golden) من غير الاطلاع على ناتج التوليد.
import { parseBOQ, autoSequence, linkOrigin, scheduleGaps, emptyProject } from '../src/boq.ts';
import { enforceLogic, auditLinks } from '../src/logic.ts';

const BOQS = {
  'A-villa': {
    lines: [
      'حفر وإزالة تربة الأساسات م3 600', 'خرسانة عادية للقواعد م3 60', 'حديد تسليح القواعد طن 15', 'خرسانة مسلحة للقواعد والميد م3 140',
      'عزل رأسي بيتومين للأساسات م2 400', 'ردم حول الأساسات م3 350', 'خرسانة مسلحة للأعمدة م3 70', 'خرسانة مسلحة للأسقف والكمرات م3 180',
      'مباني طوب أحمر م2 1800', 'أعمال تأسيس سباكة مواسير صرف م.ط 500', 'تأسيس كهرباء مواسير وعلب عدد 150', 'محارة داخلية م2 3600',
      'عزل حمامات م2 200', 'سيراميك أرضيات م2 1200', 'رخام سلالم م2 80', 'دهانات بلاستيك م2 5000', 'أبواب خشب عدد 30',
      'تركيب أطقم صحية عدد 12', 'تركيب مفاتيح وبريزات عدد 200', 'اختبار وتسليم مقطوعية 1',
    ],
    // golden: [سابق, لاحق] بأرقام البنود (1-based)
    golden: [[1,2],[2,4],[3,4],[4,5],[5,6],[4,7],[7,8],[8,9],[9,12],[9,10],[9,11],[10,12],[11,12],[9,13],[13,14],[12,14],[12,16],[14,16],[14,18],[16,19],[12,15],[15,20],[16,20],[18,20],[19,20],[14,20],[12,17],[17,20]],
    direct: [[5,6]], // لازم يكون رابط مباشر (عزل ← ردم)
    handoff: [[11,12],[10,12]], // تسليم بين تخصصين (كهرباء/صحي ← معماري)
    free: [17],
  },
  'B-warehouse': {
    lines: [
      'حفر م3 300', 'خرسانة عادية م3 30', 'حديد تسليح للقواعد طن 8', 'خرسانة مسلحة للقواعد م3 60', 'عزل مائي للأساسات م2 250', 'ردم م3 200',
      'خرسانة مسلحة للأعمدة م3 40', 'هيكل معدني للمخزن طن 25', 'تغطية سقف بصاج ساندوتش بانل م2 1500', 'مباني طوب للحوائط م2 900', 'محارة م2 1800',
      'أرضيات خرسانية مسلحة للمخزن م3 120', 'تمديد مواسير مياه حريق م.ط 600', 'تمديد كابلات كهرباء وصواني م.ط 1200', 'تركيب كشافات إنارة عدد 90',
      'دهانات م2 2500', 'تركيب مضخات عدد 4', 'اختبار ضغط وتشغيل تجريبي مقطوعية 1',
    ],
    golden: [[1,2],[2,4],[3,4],[4,5],[5,6],[4,7],[7,8],[8,9],[4,10],[10,11],[6,12],[12,17],[8,13],[8,14],[11,16],[16,15],[14,15],[13,18],[14,18],[15,18],[16,18],[17,18],[9,18]],
    direct: [[5,6]],
    handoff: [[16,15]],
    free: [],
  },
};

function build(lines) {
  const parsed = parseBOQ(lines.join('\n'));
  const p = enforceLogic(autoSequence({ ...emptyProject('gate'), whatIf: null, items: parsed.items })).project;
  return p;
}
function closure(n, edges) {
  const adj = Array.from({ length: n + 1 }, () => []);
  edges.forEach(([a, b]) => adj[a].push(b));
  const reach = Array.from({ length: n + 1 }, () => new Set());
  for (let s = 1; s <= n; s += 1) { const st = [s]; while (st.length) { const x = st.pop(); adj[x].forEach((y) => { if (!reach[s].has(y)) { reach[s].add(y); st.push(y); } }); } }
  return reach;
}
let totalBad = 0;
for (const [name, cfg] of Object.entries(BOQS)) {
  const p = build(cfg.lines);
  const n = cfg.lines.length;
  if (p.items.length !== n) { console.log(`${name}: parsed ${p.items.length}/${n} items — FAIL`); totalBad += 1; continue; }
  const idx = new Map(p.items.map((it, i) => [it.id, i + 1]));
  const gen = []; p.items.forEach((it, i) => it.preds.forEach((q) => gen.push([idx.get(q.id), i + 1])));
  const genReach = closure(n, gen);
  const gold = closure(n, cfg.golden);
  const lab = (i) => `${i}:${cfg.lines[i - 1].split(' ').slice(0, 3).join(' ')}`;
  const missing = cfg.golden.filter(([a, b]) => !genReach[a].has(b) && !cfg.free.includes(a) && !cfg.free.includes(b));
  const forbidden = []; for (let a = 1; a <= n; a += 1) for (const b of gold[a]) if (genReach[b].has(a)) forbidden.push([b, a]);
  const extras = p.items.flatMap((it) => it.preds.map((pred) => ({ a: idx.get(pred.id), b: idx.get(it.id), it, pred }))).filter(({ a, b }) => !gold[a].has(b) && !cfg.free.includes(a) && !cfg.free.includes(b));
  const continuity = extras.filter(({ pred }) => linkOrigin(pred) === 'continuity');
  const continuityEffective = continuity.filter(({ it, pred }) => scheduleGaps({ ...p, items: p.items.map((i) => i.id === it.id ? { ...i, preds: i.preds.filter(r => r !== pred) } : i) }) > scheduleGaps(p));
  const directMiss = cfg.direct.filter(([a, b]) => !gen.some(([x, y]) => x === a && y === b));
  const handMiss = cfg.handoff.filter(([a, b]) => !genReach[a].has(b));
  const succ = new Set(gen.map(([a]) => a)); const pred = new Set(gen.map(([, b]) => b));
  const unlabelled = p.items.flatMap(it => it.preds).filter(pred => ['dependency','continuity'].includes(linkOrigin(pred)) && !pred.reason?.trim());
  const orphans = p.items.map((_, i) => i + 1).filter((i) => !pred.has(i) && i > 1 && !(gold[1].has(i) === false && i === 1) && cfg.golden.some(([, b]) => b === i));
  const warns = auditLinks(p).filter((x) => x.kind !== 'dayzero').length;
  // ثبات: استيراد تاني لنفس الملف
  const p2 = build(cfg.lines);
  const sig = (q) => q.items.map((it, i) => it.preds.map((x) => `${q.items.findIndex((o) => o.id === x.id)}${x.type}${x.lag}`).sort().join(',')).join(';');
  const stable = sig(p) === sig(p2);
  console.log(`\n=== ${name}: links=${gen.length}`);
  console.log(` ناقصة (golden مش متوصلة): ${missing.length}`, missing.map(([a, b]) => `${lab(a)}→${lab(b)}`));
  console.log(` ممنوعة (معكوسة): ${forbidden.length}`, forbidden.slice(0, 8).map(([a, b]) => `${lab(a)}→${lab(b)}`));
  console.log(` links beyond golden minimum: ${extras.length}; origins: ${JSON.stringify(Object.fromEntries(['continuity','dependency','user','file'].map(k => [k, extras.filter(({pred}) => linkOrigin(pred) === k).length])))}; continuity links with measured improvement: ${continuityEffective.length}/${continuity.length}; automatic without reason: ${unlabelled.length}`, extras.map(({a,b,pred}) => `${lab(a)} → ${lab(b)} (${linkOrigin(pred)}; ${pred.reason || 'no reason'})`));
  console.log(` رابط مباشر لازم (عزل←ردم): ${directMiss.length ? 'ناقص ' + JSON.stringify(directMiss) : 'تمام'}; تسليم بين تخصصين: ${handMiss.length ? 'ناقص ' + JSON.stringify(handMiss) : 'تمام'}`);
  console.log(` بنود من غير سابق (غير الأول): ${orphans.length} ${JSON.stringify(orphans)}; تحذيرات: ${warns}; ثبات الاستيراد: ${stable ? 'تمام' : 'مختلف'}`);
  totalBad += missing.length + forbidden.length + warns + unlabelled.length + directMiss.length + handMiss.length + (stable ? 0 : 1);
}
console.log(`\nTOTAL defects: ${totalBad}`);
