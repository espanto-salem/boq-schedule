import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let pass=0,fail=0; const ok=(n,c,x='')=>{c?(pass++,console.log('PASS',n,x)):(fail++,console.log('FAIL',n,x))};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1440,height:900});
await p.evaluateOnNewDocument(()=>{window.__dl=[];const oc=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{if(b instanceof Blob)window.__dl.push(b);return oc(b)}});
p.on('pageerror',e=>console.log('ERR',e.message.slice(0,100)));
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle2',timeout:60000});
const em='qa-'+crypto.randomBytes(4).toString('hex')+'@example.com', pw=crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]',em);await p.type('input[type=password]',pw);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('حساب جديد'));x&&x.click()});await sleep(3500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('مشروع تجريبي'));x&&x.click()});await sleep(1200);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>/تصدير تقرير/.test(b.textContent));x&&x.click()});await sleep(600);
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-modal button')].find(b=>/Primavera/.test(b.textContent));x&&x.click()});await sleep(1500);
const xer=await p.evaluate(async()=>{const b=(window.__dl||[])[window.__dl.length-1];return b?await b.text():null});
ok('X1 xer blob captured',!!xer, xer?xer.length+' chars':'none');
if(xer){
  const tables={};let cur=null;
  for(const ln of xer.split(/\r?\n/)){const c=ln.split('\t');
    if(c[0]==='%T'){cur={fields:[],rows:[]};tables[c[1]]=cur}
    else if(c[0]==='%F'&&cur)cur.fields=c.slice(1);
    else if(c[0]==='%R'&&cur)cur.rows.push(c.slice(1));}
  let allAligned=true;
  for(const[t,d]of Object.entries(tables)){const bad=d.rows.filter(r=>r.length!==d.fields.length);
    if(bad.length){allAligned=false;console.log('MISALIGNED',t,'fields',d.fields.length,'bad rows',bad.length,'width',bad[0].length)}}
  ok('X2 every table: header count = row count',allAligned, Object.keys(tables).join(','));
  ok('X3 ERMHDR present',xer.startsWith('ERMHDR'));
  for(const t of['TASK','TASKPRED','PROJECT','RSRC','TASKRSRC','CALENDAR','CURRTYPE','PROJWBS'])ok('X4 table '+t+' exists',!!tables[t]);
  const T=tables.TASK;
  if(T){const idx=n=>T.fields.indexOf(n);
    const r0=T.rows[0];
    ok('X5 create_user=admin',T.rows.every(r=>r[idx('create_user')]==='admin'), r0[idx('create_user')]);
    ok('X6 location_id empty',T.rows.every(r=>r[idx('location_id')]===''));
    ok('X7 early_start_date is date',T.rows.every(r=>/^\d{4}-\d{2}-\d{2} 08:00$/.test(r[idx('early_start_date')])),r0[idx('early_start_date')]);
    ok('X8 task_code plausible',T.rows.every(r=>r[idx('task_code')]&&r[idx('task_code')].length<20),r0[idx('task_code')]);
    ok('X9 task_name arabic kept',T.rows.every(r=>r[idx('task_name')].length>0));
    ok('X10 driving_path_flag Y/N',T.rows.every(r=>/^[YN]$/.test(r[idx('driving_path_flag')])));
    ok('X11 priority_type PT_Normal',T.rows.every(r=>r[idx('priority_type')]==='PT_Normal'));
    ok('X12 rows = demo items (23)',T.rows.length===23,'got '+T.rows.length);}
  const TP=tables.TASKPRED;
  if(TP){const pi=n=>TP.fields.indexOf(n);
    ok('X13 preds have valid type',TP.rows.every(r=>/^PR_(FS|SS|FF|SF)$/.test(r[pi('pred_type')])));
    ok('X14 lag numeric',TP.rows.every(r=>!isNaN(Number(r[pi('lag_hr_cnt')]))));}
}
console.log(`\n== t50: ${pass} pass / ${fail} fail ==`);
await b.close();process.exit(fail?1:0);
