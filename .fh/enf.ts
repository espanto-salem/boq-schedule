import { SAMPLE, setHolidays } from '../src/boq';
import { enforceLogic } from '../src/logic';
import { effectiveHolidays } from '../src/egHolidays';
setHolidays(effectiveHolidays(SAMPLE));
const before = SAMPLE.items.map(i => `${i.code}(${i.id}) <- ${(i.preds||[]).map(p=>p.id+(p.lag?`+${p.lag}`:'')).join(',')}`);
const r: any = enforceLogic(SAMPLE);
console.log(JSON.stringify({added: r.added, removed: r.removed, after: (r.project.items||[]).map((i:any)=>`${i.code}(${i.id}) <- ${(i.preds||[]).map((p:any)=>p.id+(p.lag?`+${p.lag}`:'')).join(',')}`)}, null, 1));
