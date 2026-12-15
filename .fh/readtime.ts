import { readFileSync } from 'node:fs';
import { unpackLib } from '../src/pack';
import { utf8Bytes, payloadOf } from '../src/cloud';
const lib: any = unpackLib(JSON.parse(readFileSync('/tmp/bigproj.json', 'utf8')));
const big = lib.list.find((e: any) => e.project.items.length > 100);
const before = JSON.stringify(big.project);
const after = payloadOf(big.project);
const bench = (s: string) => { let best = 1e9; for (let i = 0; i < 5; i += 1) { const t = performance.now(); JSON.parse(s); best = Math.min(best, performance.now() - t); } return +best.toFixed(1); };
console.log(JSON.stringify({ items: big.project.items.length, before: { chars: before.length, bytes: utf8Bytes(before), parseMs: bench(before) }, after: { chars: after.length, bytes: utf8Bytes(after), parseMs: bench(after) } }));
