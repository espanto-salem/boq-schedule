import { readFileSync } from 'node:fs';
import { GLOBAL_PROD } from '/tmp/wt9/src/globalseed.ts';
import { findEntry } from '/tmp/wt9/src/prodlib.ts';
const proj=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const drifted=proj.items.filter(x=>x.prodSrc==='lib' && (()=>{const e=findEntry(GLOBAL_PROD,x.name,x.unit); return !!e && (Math.abs((e.prod||0)-(x.prod||0))>1e-9 || Math.abs((e.crew||0)-(x.crew||0))>1e-9)})());
console.log('drifted', drifted.length);
drifted.slice(0,5).forEach(x=>{const e=findEntry(GLOBAL_PROD,x.name,x.unit); console.log(' •', x.name.slice(0,40), '| مخزّن', x.prod, '×', x.crew, '| القاعدة', e.prod, '×', e.crew)});
