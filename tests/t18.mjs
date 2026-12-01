import esbuild from 'esbuild';
const b=await esbuild.build({entryPoints:['src/boq.ts'],bundle:true,format:'esm',write:false});
const bq=await import('data:text/javascript,'+encodeURIComponent(b.outputFiles[0].text));
const txt=`حفر أساسات\tم3\t300
خرسانة عادية\tم3\t30
حديد تسليح قواعد\tطن\t12
خرسانة مسلحة للقواعد\tم3\t80
خرسانة مسلحة للأعمدة\tم3\t40
توريد وصب خرسانة الأسقف\tم3\t120
حديد تسليح الأسقف\tطن\t14
أعمال المباني بالطوب الأحمر\tم2\t900
مواسير كهرباء 20 مم\tم\t800
مواسير تغذية مياه\tم\t500
محارة داخلية\tم2\t2000
دهان بلاستيك\tم2\t2000
تركيب سيراميك أرضيات\tم2\t600
أعمال عزل مائي للحمامات\tم2\t100`;
const r=bq.parseBOQ(txt);
r.items.forEach(i=>console.log(i.stage,i.trade,i.unit,'|',i.name));
const p=bq.rulesEstimate({start:'2026-12-06',weekend:[5,6],items:r.items,whatIf:null});
const nm=id=>p.items.find(x=>x.id===id).name;
p.items.forEach(i=>console.log(i.stage,i.name,'<-',i.preds.map(q=>nm(q.id)).join(' ; ')));
