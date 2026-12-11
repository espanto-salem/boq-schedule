const { logChange } = await import('../src/App');
const { compute } = await import('../src/boq');
const demo = JSON.parse(await (await fetch('demo.json')).text());
const clone = (p: any) => JSON.parse(JSON.stringify(p));
const a = clone(demo); const b = clone(demo);
// إضافة رابط
const it1 = b.items[1], it2 = b.items[2];
it2.preds = (it2.preds || []).concat([{ id: it1.id, type: 'SS', lag: 0, src: 'user', reason: 'يدوي', conf: 'high', status: 'confirmed' }]);
const linkLog = logChange(a, b);
// تثبيت
const c = clone(demo); c.items[3].pin = 12;
const pinLog = logChange(demo, c);
// مدة
const d = clone(demo); d.items[4].manual = 9;
const durLog = logChange(demo, d);
// حذف رابط
const e = clone(b); e.items[2].preds = [];
const delLog = logChange(b, e);
(window as any).__log = { codes: { it1: it1.code, it2: it2.code }, linkLog, pinLog, durLog, delLog };
