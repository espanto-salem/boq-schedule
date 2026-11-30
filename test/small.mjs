globalThis.__aiDebug=true;
import { parseBOQ } from '/downloads/boq-schedule/src/boq.ts';
import { aiEstimateAll } from '/downloads/boq-schedule/src/ai.ts';
const r=parseBOQ('حفر وردم الأساسات 850 م3\nخرسانة عادية للقواعد 45 م3\nخرسانة مسلحة للقواعد 120 م3\nمباني طوب 1450 م2\nمحارة 2600 م2\nدهانات 2400 م2\nتمديد مواسير صرف 300 م.ط\nأسلاك كهرباء 900 م.ط\nبلاط أرضيات 480 م2');
const t=Date.now();const x=await aiEstimateAll(r.items,()=>{});console.log((Date.now()-t)+'ms',x.relations,x.okItems);console.log(x.items.map(i=>i.name+' p'+i.prod+' c'+i.crew+' s'+i.stage+' <-'+i.preds.length).join('\n'));
