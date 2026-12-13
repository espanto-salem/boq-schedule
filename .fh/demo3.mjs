import { SAMPLE, compute } from '/tmp/wt9/src/boq.ts';
import { scheduleQuality, approvalState, BLOCKED_SCORE_CAP } from '/tmp/wt9/src/quality.ts';
const sch=compute(SAMPLE); const q=scheduleQuality(sch,SAMPLE); const ap=approvalState(q,BLOCKED_SCORE_CAP);
const sug=SAMPLE.items.reduce((n,it)=>n+(it.preds||[]).filter(p=>p.status==='suggested').length,0);
const noPred=SAMPLE.items.filter(it=>!it.entry&&!it.milestone&&!(it.preds||[]).length).length;
console.log('demo: items',sch.itemCount,'score',q.score,ap.key,'| مقترحات',sug,'| بلا سابق',noPred,'| قرارات',sug+noPred);
