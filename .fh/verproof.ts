import { pushVersion, loadVersions, restoreVersion } from '../src/versions';
const mem: Record<string, string> = {};
const store = { getItem: (k: string) => (k in mem ? mem[k] : null), setItem: (k: string, v: string) => { mem[k] = v; }, removeItem: (k: string) => { delete mem[k]; } };
const proj = (qty: number) => ({ id: 'p1', name: 'مشروع', items: [{ id: 'i1', name: 'حفر', qty }] } as never);
const t0 = Date.parse('2026-12-16T12:00:00Z');
pushVersion('p1', proj(10), { store, now: t0 });
pushVersion('p1', proj(20), { store, now: t0 + 40_000 });   // تعديل تاني بعد 40 ثانية
pushVersion('p1', proj(20), { store, now: t0 + 80_000 });   // نفس المحتوى: مفيش لقطة
const list = loadVersions('p1', store);
const q = (p: unknown) => JSON.stringify(p).match(/"qty":(\d+)/)?.[1];
const first = restoreVersion('p1', list[0].at, store);
console.log(JSON.stringify({ snapshots: list.length, ats: list.map((s) => s.at), qty_in_first: first ? q(first.project) : null, qty_in_last: q(list[list.length - 1].project) }));
