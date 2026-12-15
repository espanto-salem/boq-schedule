import { readFileSync } from 'node:fs';
import { unpackLib } from '../src/pack';
import { utf8Bytes } from '../src/cloud';
const lib: any = unpackLib(JSON.parse(readFileSync('/tmp/bigproj.json', 'utf8')));
const big = lib.list.find((e: any) => e.project.items.length > 100);
const P = big.project;
const fb = P.feedback || [];
console.log('FBCOUNT', fb.length, 'chars', JSON.stringify(fb).length);
const sample = fb.slice(-1)[0];
console.log('SAMPLE', JSON.stringify(sample).slice(0, 300));
for (const n of [50, 100, 200, 500]) {
    const cut = { ...P, feedback: fb.slice(-n) };
    const s = JSON.stringify(cut);
    console.log('N', n, 'chars', s.length, 'bytes', utf8Bytes(s), 'pctOfCap', +((s.length / 5000000) * 100).toFixed(1));
}
const s0 = JSON.stringify(P);
console.log('BEFORE chars', s0.length, 'bytes', utf8Bytes(s0), 'pctOfCap', +((s0.length / 5000000) * 100).toFixed(1));
