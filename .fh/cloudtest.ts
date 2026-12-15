import { pushRemote, fetchRemoteEx, utf8Bytes, DATA_CHAR_CAP } from '../src/cloud';
import { readFileSync } from 'node:fs';
import { unpackLib } from '../src/pack';

const lib: any = unpackLib(JSON.parse(readFileSync('/tmp/bigproj.json', 'utf8')));
const big = lib.list.find((e: any) => e.project.items.length > 100);
const items = big.project.items;
function slice(n: number) { const p = structuredClone(big.project); p.items = items.slice(0, n); return p; }
const ladder: any[] = [];
for (const target of [200 * 1024, 700 * 1024, 1200 * 1024]) {
    let lo = 1, hi = items.length, best = 1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; const s = JSON.stringify(slice(mid)); if (utf8Bytes(s) <= target) { best = mid; lo = mid + 1; } else hi = mid - 1; }
    const s = JSON.stringify(slice(best));
    const links = slice(best).items.reduce((c: number, it: any) => c + (it.preds || []).length, 0);
    ladder.push({ targetKB: target / 1024, items: best, links, chars: s.length, bytes: utf8Bytes(s), pctOfCap: +((s.length / DATA_CHAR_CAP) * 100).toFixed(1) });
}
console.log('LADDER', JSON.stringify(ladder));
const over = { ...structuredClone(big.project), items: items.concat(items.map((it: any) => ({ ...it, name: it.name + ' نسخة' }))) };
const overStr = JSON.stringify(over);
try { await pushRemote('X', 'n', overStr); console.log('CAP fail: wrote'); }
catch (e) { console.log('CAP', (e as Error).message, 'chars', overStr.length, 'bytes', utf8Bytes(overStr)); }
const cases: [string, () => Promise<Response>][] = [
    ['ok', async () => new Response(JSON.stringify({ owner: 'TESTUID', data: '{"a":1}' }), { status: 200 })],
    ['permission', async () => new Response('denied', { status: 403 })],
    ['not-found', async () => new Response(null, { status: 404 })],
    ['http500', async () => new Response('boom', { status: 500 })],
    ['corrupt', async () => new Response(JSON.stringify({ owner: 'TESTUID' }), { status: 200 })],
    ['network', async () => { throw new Error('Failed to fetch'); }],
];
const out: any[] = [];
for (const [name, impl] of cases) {
    (globalThis as any).fetch = impl;
    const r = await fetchRemoteEx('P1');
    out.push({ case: name, ok: r.ok, reason: r.ok ? '-' : r.reason, detail: r.ok ? '-' : String(r.detail).slice(0, 40) });
}
console.log('REASONS', JSON.stringify(out));
