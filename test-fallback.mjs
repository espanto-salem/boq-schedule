import {parseBOQ,rulesEstimate,auditSequencing} from '/tmp/seq.mjs';
const txt='حفر أساسات\t200\tم3\nخرسانة مسلحة قواعد\t40\tم3\nمباني طوب\t800\tم2\nتمديدات صحي\t200\tم.ط\nعزل حمامات\t300\tم2\nمحارة حوائط\t1200\tم2\nبلاط أرضيات\t300\tم2\nسيراميك حوائط\t200\tم2\nاختبار ضغط الشبكة والتسليم\t1\tعدد\nلوحات الكهرباء\t2\tعدد\nخزانات وسخانات\t2\tعدد';
const p=rulesEstimate({start:'2026-12-06',weekend:[5,6],whatIf:null,items:parseBOQ(txt).items});
const by=n=>p.items.find(x=>x.name===n);let f=0;const ok=(n,v)=>{console.log(v?'PASS':'FAIL',n);if(!v)f++};
ok('wet proof min duration',by('عزل حمامات').manual===6);
ok('pressure follows proof',by('اختبار ضغط الشبكة والتسليم').preds.some(q=>q.id===by('عزل حمامات').id));
ok('tank follows rough-in',by('خزانات وسخانات').preds.some(q=>q.id===by('تمديدات صحي').id));
ok('audit clean',auditSequencing(p.items).length===0);
process.exit(f);
