globalThis.__aiDebug=true;
import { compute, SAMPLE, parseBOQ, autoSequence, linkOrphans } from '../src/boq.ts';
import { aiEstimateAll } from '../src/ai.ts';
const names=['حفر وردم','خرسانة عادية','خرسانة مسلحة قواعد','خرسانة أعمدة','خرسانة أسقف','مباني طوب','محارة','تمديد صرف','تأسيس كهرباء','بلاط أرضيات','سيراميك','دهانات','تركيب أطقم صحية','تركيب مفاتيح','نجارة أبواب','ألومنيوم شبابيك','عزل أسطح','لياسة','جبس أسقف','اختبار وتسليم'];
let lines=[];for(let i=0;i<300;i++){lines.push(`${names[i%20]} ${['ابيض','رمادي','مقاس كبير','مقاس صغير','عادي'][Math.floor(i/20)%5]} الدور ${Math.floor(i/100)+1}\t${50+(i*37)%900}\t${['م3','م2','م.ط','عدد'][i%4]}`)}
let t=Date.now();
const r=parseBOQ(lines.join('\n'));console.log('parse',r.items.length,Date.now()-t,'ms');
t=Date.now();
let p=autoSequence({...SAMPLE,items:r.items});let s=compute(p);console.log('fallback compute',s.items.length,'total',s.total,'cycle',s.cycle,'links',p.items.reduce((a,i)=>a+i.preds.length,0),Date.now()-t,'ms');
t=Date.now();
const run=await aiEstimateAll(r.items,(d,n)=>process.stdout.write(`${d}/${n} `));
console.log('\nai',Date.now()-t,'ms','ok',run.okItems,'failed',run.failedItems,'rel',run.relations);
t=Date.now();
p=linkOrphans({...SAMPLE,items:run.items});s=compute(p);console.log('ai compute total',s.total,'cycle',s.cycle,'links',p.items.reduce((a,i)=>a+i.preds.length,0),Date.now()-t,'ms');
