const { autoSequence, closeScheduleGaps, scheduleGaps, compute } = await import('../src/boq');
const demo = JSON.parse(await (await fetch('demo.json')).text());
const clone = (p: any) => JSON.parse(JSON.stringify(p));
// مشروع فيه فراغ متعمّد: بندين متوازيين بعدين بند متأخر مفصول عنهم
const base = clone(demo);
base.items = base.items.slice(0, 4).map((it: any) => ({ ...it, preds: [], manual: 3, manualSet: true, pin: 0 }));
base.items[3].pin = 9; // بند مثبّت بعد فراغ
const before = { gaps: scheduleGaps(base), total: (compute(base) as any).total };
const res = closeScheduleGaps(base);
const after = { gaps: scheduleGaps(res.project), total: (compute(res.project) as any).total, closed: res.closed, left: res.left };
const seq = autoSequence(base);
const afterSeq = { gaps: scheduleGaps(seq), total: (compute(seq) as any).total };
(window as any).__gap = { before, after, afterSeq };
