import { computeCal } from '../src/calplan';
import { emptyProject } from '../src/boq';
const mk=(hp,hol)=>({...emptyProject(),start:'2027-01-03',weekend:[5,6],holidays:hol,holidayPack:hp,calendars:[{id:'7d',weekend:[],holidays:[]}],items:[{id:'A',name:'A',manual:5,preds:[]},{id:'B',name:'B',manual:5,preds:[{id:'A',type:'FS',lag:0}],cal:'7d'}]});
for (const [l,p] of [['undef',mk(undefined,['2027-01-07'])],['on',mk({on:true,off:[],opt:[]},['2027-01-07'])],['nohol',mk(undefined,[])]]) { const s=computeCal(p); console.log(l,(s.items||[]).map(i=>i.id+' '+i.startISO+'..'+i.endISO).join(' ; ')); }
