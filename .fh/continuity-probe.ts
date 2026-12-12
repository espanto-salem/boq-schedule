import { emptyProject, SAMPLE, closeScheduleGaps, scheduleGaps, compute, type Project } from '../src/boq';
const items = SAMPLE.items.slice(0, 3).map((i,n) => ({...i, id: ['a','b','c'][n], code: ['T01','T02','T03'][n], name: ['حفر الأساسات','تجهيز الموقع','خرسانة مسلحة للقواعد'][n], manual: [3,1,3][n], pin: 0, preds: []}));
const p: Project = { ...emptyProject(), items };
p.items[2].preds = [{id:'b',type:'FS',lag:6,src:'user'}];
const result = closeScheduleGaps(p);
console.log(JSON.stringify({before: scheduleGaps(p), after: scheduleGaps(result.project), countedClosed:result.closed, itemStarts:compute(result.project).items.map(x=>[x.code,x.es,x.ef]), added:result.project.items[2].preds.filter(x=>x.ruleRef==='CONTINUITY'), project:result.project}));
