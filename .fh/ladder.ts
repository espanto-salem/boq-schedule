import { readFileSync } from 'node:fs';
import { unpackLib } from '../src/pack';
import { utf8Bytes } from '../src/cloud';
const lib: any = unpackLib(JSON.parse(readFileSync('/tmp/bigproj.json', 'utf8')));
const big = lib.list.find((e: any) => e.project.items.length > 100);
const P = structuredClone(big.project); P.feedback = [];
const items = P.items;
console.log('REAL', JSON.stringify({ items: big.project.items.length, chars: JSON.stringify(big.project).length, bytes: utf8Bytes(JSON.stringify(big.project)), feedbackChars: JSON.stringify(big.project.feedback).length }));
for (const target of [200 * 1024, 700 * 1024, 1200 * 1024]) {
    let lo = 1, hi = items.length, best = 1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; const q = { ...structuredClone(P), items: items.slice(0, mid) }; if (utf8Bytes(JSON.stringify(q)) <= target) { best = mid; lo = mid + 1; } else hi = mid - 1; }
    const q = { ...structuredClone(P), items: items.slice(0, best) };
    const s = JSON.stringify(q);
    const links = q.items.reduce((c: number, it: any) => c + (it.preds || []).length, 0);
    console.log('LADDER', JSON.stringify({ targetKB: target / 1024, items: best, links, chars: s.length, bytes: utf8Bytes(s), pctOfCap: +((s.length / 5000000) * 100).toFixed(1) }));
}
