import { readFileSync } from 'node:fs';
import { compute } from '../src/boq';
const proj = JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const s = compute(proj);
const fin = s.items.find(i=>i.id==='__finish');
console.log(JSON.stringify({inItems: !!fin, preds: fin? (fin.preds||[]).length : -1, total: s.total, finEf: fin?.ef}));
