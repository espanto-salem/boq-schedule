import { readFileSync } from 'node:fs';
import { unpackLib } from '../src/pack';
const lib: any = unpackLib(JSON.parse(readFileSync('/tmp/bigproj.json', 'utf8')));
const big = lib.list.find((e: any) => e.project.items.length > 100);
const P = big.project;
const rows = Object.keys(P).map((k) => ({ key: k, chars: JSON.stringify(P[k]).length })).sort((a, b) => b.chars - a.chars);
console.log('KEYS', JSON.stringify(rows.slice(0, 8)));
const one = { ...structuredClone(P), items: P.items.slice(0, 1) };
console.log('BASE1', JSON.stringify(one).length, 'ITEMAVG', Math.round((JSON.stringify(P).length - JSON.stringify(one).length) / (P.items.length - 1)));
