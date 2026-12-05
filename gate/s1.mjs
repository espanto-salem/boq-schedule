// بوابة S-1: استيراد ← تصدير (XER وXML) ← استيراد في مشروع نضيف ← حفظ/تحميل JSON. مقارنة بالكود لكل بند.
import fs from 'node:fs'; import { DOMParser } from '@xmldom/xmldom'; globalThis.DOMParser = DOMParser;
import { importProjectFile, exportXer, exportMspdi } from '../src/interop.ts';
import { SAMPLE, RULES_VERSION } from '../src/boq.ts';
import { finalizeFreshProject } from '../src/logic.ts';
import { computeCal } from '../src/calplan.ts';
import { compute, setHolidays } from '../src/boq.ts';
import { costOf } from '../src/analysis.ts';
let bad = 0;
const sched = (proj) => { setHolidays(proj.holidays); return computeCal(proj); };
const cmp = (label, A, B, fields, tolerate) => {
  const by = new Map(B.items.map((i) => [i.code, i])); let n = 0; const diff = {};
  A.items.forEach((a) => { const b = by.get(a.code); if (!b) { diff.missing = (diff.missing || 0) + 1; return; } n += 1; fields.forEach((f) => { if (a[f] !== b[f]) diff[f] = (diff[f] || 0) + 1; }); });
  const tot = Object.entries(diff).filter(([k]) => !(tolerate || []).includes(k)); const sum = tot.reduce((s, [, v]) => s + v, 0);
  console.log(`${sum ? 'خلل' : 'ok'}: ${label} (${n} بند) ${JSON.stringify(diff)}`);
  if (sum) bad += 1;
};
for (const f of ['Project_Schedule', 'MDL4D', 'Expressway-Project']) {
  const p = `gate/samples/${f}.xer`; if (!fs.existsSync(p)) continue;
  const A = importProjectFile(f + '.xer', fs.readFileSync(p, 'utf8')).project; const sA = sched(A);
  const x = exportXer(A, f); const B = importProjectFile(f + '-rt.xer', x).project; const sB = sched(B);
  console.log(f, 'XER total', sA.total, sB.total, 'bounds', sA.baseISO, sB.baseISO);
  cmp(`${f} XER→XER`, sA, sB, ['startISO', 'endISO', 'tf', 'ff', 'critical', 'dur']);
  const m = exportMspdi(A, f); const C = importProjectFile(f + '.xml', m).project; const sC = sched(C);
  console.log(f, 'XML total', sC.total);
  cmp(`${f} XER→XML`, sA, sC, ['startISO', 'endISO', 'dur', 'tf', 'ff', 'critical']);
  const costSum = (p) => Math.round(p.items.reduce((t, i) => t + (Number(costOf(i)) || 0), 0));
  console.log(`   تكلفة ${costSum(A)}/${costSum(B)}/${costSum(C)}`);
  const J = JSON.parse(JSON.stringify(A)); const sJ = sched(J);
  cmp(`${f} حفظ/تحميل`, sA, sJ, ['startISO', 'endISO', 'tf', 'ff', 'critical', 'dur']);
  const lagsA = A.items.reduce((s, i) => s + (i.preds || []).filter((q) => q.lag).length, 0), lagsB = B.items.reduce((s, i) => s + (i.preds || []).filter((q) => q.lag).length, 0);
  console.log(`   لاجات ${lagsA}/${lagsB} علاقات ${A.items.reduce((s, i) => s + i.preds.length, 0)}/${B.items.reduce((s, i) => s + i.preds.length, 0)} تقاويم ${(A.calendars || []).length}/${(B.calendars || []).length} إجازات تقاويم ${(A.calendars || []).reduce((s, c) => s + c.holidays.length, 0)}/${(B.calendars || []).reduce((s, c) => s + c.holidays.length, 0)} ساعات ${(A.calendars || []).filter((c) => c.hrs).length}/${(B.calendars || []).filter((c) => c.hrs).length}`);
}
// U-1: مشروع مبني من مقايسة بأسعار (الديمو) — التكلفة والمدد والحرجة لازم ترجع زي ما هي في التصدير والاستيراد
{
  const D = finalizeFreshProject(JSON.parse(JSON.stringify(SAMPLE)), RULES_VERSION, 'gate');
  // الديمو بيتحسب بمحرك compute (نفس اللي الشاشة بتعرضه للمشاريع المبنية من مقايسة)
  const plain = (p) => { setHolidays(p.holidays); return compute(p); };
  const sD = plain(D);
  const costSum = (p) => Math.round(p.items.reduce((t, i) => t + (Number(costOf(i)) || 0), 0));
  for (const kind of ['xer', 'xml']) {
    const txt = kind === 'xer' ? exportXer(D, 'gate-demo') : exportMspdi(D, 'gate-demo');
    const E = importProjectFile(`gate-demo.${kind}`, txt).project; const sE = plain(E);
    cmp(`demo XER→${kind.toUpperCase()}`, sD, sE, ['startISO', 'endISO', 'dur', 'tf', 'ff', 'critical']);
    const cD = costSum(D), cE = costSum(E);
    const critD = sD.items.filter((i) => i.critical).length, critE = sE.items.filter((i) => i.critical).length;
    const ok = cD === cE && sD.total === sE.total && critD === critE;
    console.log(`${ok ? 'ok' : 'خلل'}: demo ${kind.toUpperCase()} — تكلفة ${cD}/${cE} · مدة ${sD.total}/${sE.total} · حرج ${critD}/${critE} · بنود ${D.items.length}/${E.items.length}`);
    if (!ok) bad += 1;
  }
}
console.log(`S1-GATE defects: ${bad}`);
