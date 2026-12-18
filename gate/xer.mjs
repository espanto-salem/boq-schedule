// بوابة round-trip: تصدير XER ثم استيراده ونقارن البنود والمدد والعلاقات. (اختبار P6 الحقيقي مش ممكن هنا)
import { emptyProject, compute } from '../src/boq.ts';
import { exportXer, importXer, exportMspdi, importMspdi } from '../src/interop.ts';
import { DOMParser } from '@xmldom/xmldom';
globalThis.DOMParser = DOMParser;
let bad = 0;
const chk = (n, g, w) => { if (JSON.stringify(g) !== JSON.stringify(w)) { console.log(`خلل: ${n} — ${JSON.stringify(g)} / ${JSON.stringify(w)}`); bad += 1; } };
const mk = (id, dur, preds = []) => ({ id, code: id, trade: 'general', name: 'بند ' + id, unit: 'م3', qty: dur * 10, crew: 1, prod: 10, stage: 1, manual: 0, pin: 0, preds });
const p = { ...emptyProject(), start: '2027-01-03', items: [mk('A', 5), mk('B', 3, [{ id: 'A', type: 'FS', lag: 0 }]), mk('C', 4, [{ id: 'A', type: 'SS', lag: 2 }, { id: 'B', type: 'FS', lag: 1 }])] };
const before = compute(p);
const text = exportXer(p, 'اختبار');
const back = importXer(text).project;
const after = compute(back);
// قرار التكامل 2026-12-18: المصدَّر = البنود الحقيقية بس؛ المعلمان المحسوبان
// (__start/__finish) مش بيتصدّروا وبيتولّدوا من جديد عند الحساب، فالدورة مطابقة تمامًا.
chk('عدد البنود', back.items.length, 3);
chk('مفيش معالم محسوبة في الملف', back.items.filter((i) => i.id === '__start' || i.id === '__finish').length, 0);
chk('هوية البنود راجعة', back.items.map((i) => i.name), p.items.map((i) => i.name));
chk('عدد العلاقات', back.items.reduce((s, i) => s + i.preds.length, 0), 3);
chk('دورة تانية ما بتزوّدش', importXer(exportXer(back, 'اختبار')).project.items.length, 3);
chk('مدة المشروع', after.total, before.total);
chk('المدد', after.items.map((i) => i.dur).sort(), before.items.map((i) => i.dur).sort());
const x = importMspdi(exportMspdi(p, 'اختبار')).project;
const xa = compute(x);
chk('XML عدد البنود', x.items.length, 3);
chk('XML مفيش معالم محسوبة', x.items.filter((i) => i.id === '__start' || i.id === '__finish').length, 0);
chk('XML عدد العلاقات', x.items.reduce((s, i) => s + i.preds.length, 0), 3);
chk('XML دورة تانية ما بتزوّدش', importMspdi(exportMspdi(x, 'اختبار')).project.items.length, 3);
chk('XML مدة المشروع', xa.total, before.total);
console.log(`XER-GATE defects: ${bad}`);
