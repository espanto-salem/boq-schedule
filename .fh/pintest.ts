const { levelProject } = await import('../src/Extras');
const { analyseRecovery } = await import('../src/recovery');
const { compute, emptyProject } = await import('../src/boq');
const demo = JSON.parse(await (await fetch('demo.json')).text());
const before = demo.items.filter((i: any) => (i.pin || 0) > 0).length;
const peak = compute(demo).items.reduce(() => 0, 0);
const sch = compute(demo) as any;
// ذروة العمالة الحالية
let peakWorkers = 0;
const perDay = new Map<number, number>();
for (const it of sch.items) {
  const a = Math.max(0, Math.round(it.es || 0));
  const z = Math.max(a + 1, Math.round(it.ef || 0));
  const w = (it.workers && it.workers > 0 ? it.workers : (it.crew || 1) * 4);
  for (let d = a; d < z; d += 1) perDay.set(d, (perDay.get(d) || 0) + w);
}
for (const v of perDay.values()) if (v > peakWorkers) peakWorkers = v;
const cap = 2;
const r = levelProject(demo, cap);
const pinnedAfter = r.project.items.filter((i: any) => (i.pin || 0) > 0).map((i: any) => ({ code: i.code, name: (i.name || '').slice(0, 20), pin: i.pin }));
let reorderPins: any = 'skipped';
try {
  const sols: any = analyseRecovery(demo, { kind: 'delay', id: sch.items[0].id, days: 3, note: '', mode: 'start' } as any, { wage: 0, overhead: 0 } as any);
  const reorder = (sols.solutions || []).find((s: any) => s.key === 'reorder');
  reorderPins = reorder ? reorder.project.items.filter((i: any) => (i.pin || 0) > 0).map((i: any) => ({ code: i.code, pin: i.pin })) : 'no-reorder-solution';
} catch (e) { reorderPins = 'error:' + String(e).slice(0, 80); }
const cap2 = 4;
const r2 = levelProject(demo, cap2);
const pins2 = r2.project.items.filter((i: any) => (i.pin || 0) > 0).map((i: any) => ({ code: i.code, pin: i.pin }));
const sameDay = pins2.length - new Set(pins2.map((x: any) => x.pin)).size;
(window as any).__pin = { cap4: { moved: r2.moved, pins: pins2.length, distinctDays: new Set(pins2.map((x: any) => x.pin)).size, sameDayPairs: sameDay, sample: pins2.slice(0, 8) }, items: demo.items.length, pinsBefore: before, peakWorkers, cap, moved: r.moved, pinsAfter: pinnedAfter.length, sample: pinnedAfter.slice(0, 10), reorderPins };
