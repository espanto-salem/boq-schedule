import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const W=Number(process.env.W||390),H=900,T=process.env.TAG||'ai';
let pass=0,fail=0;const ok=(n,c,x='')=>{c?(pass++,console.log('PASS',n,x)):(fail++,console.log('FAIL',n,x))};
const num=s=>Number(String(s||'').replace(/[^\d.-]/g,''))||0;
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();await p.setViewport({width:W,height:H,isMobile:true,hasTouch:true,deviceScaleFactor:2});
p.on('pageerror',e=>console.log('ERR',e.message.slice(0,120)));
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle2',timeout:60000});
const em='qa-'+crypto.randomBytes(4).toString('hex')+'@example.com',pw=crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]',em);await p.type('input[type=password]',pw);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('حساب جديد'));x&&x.click()});await sleep(3500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-ob-choice')].find(b=>/مشروع جديد/.test(b.textContent));x&&x.click()});await sleep(2500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>/ابدأ المشروع/.test(b.textContent));x&&x.click()});await sleep(1500);
const nav=async(t)=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e.length&&e[e.length-1].click()},t);await sleep(1300)};
const txt=()=>p.evaluate(()=>document.body.innerText.replace(/\s+/g,' '));
const kpi=async()=>{const t=await txt();return {cost:(t.match(/إجمالي التكلفة\s*([\d,]+)/)||[])[1],items:(t.match(/من (\d+) بند/)||[])[1]}};
await nav('البنود');
const inp=await p.$('input[type=file][accept*=xlsx]');await inp.uploadFile('/downloads/odd_layout-77204083.xlsx');await sleep(3500);
if(await p.$('.boq-map')){await p.evaluate(()=>{const e=[...document.querySelectorAll('.boq-map button')].find(b=>/استورد البنود/.test(b.textContent));e&&e.click()});await sleep(4500);}
if(await p.$('.boq-imp')){await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-imp button')].find(b=>/مشروع جديد/.test(b.textContent));x&&x.click()});await sleep(5000);}
console.log('K0',JSON.stringify(await kpi()));
await nav('التكلفة');await sleep(1200);
await p.evaluate(()=>{const d=document.getElementById('boq-bulk');if(d){d.open=true;d.scrollIntoView({block:'start'})}});await sleep(500);
await p.evaluate(()=>{const b=[...document.querySelectorAll('#boq-bulk button')].find(b=>/تقدير الذكاء الاصطناعي/.test(b.textContent));b&&b.click()});
let prev='';
for(let i=0;i<24;i++){await sleep(4000);prev=await p.evaluate(()=>{const e=document.querySelector('.boq-bulkprev');return e?e.innerText.replace(/\s+/g,' '):''});if(prev)break;}
console.log('PREVIEW',prev.slice(0,200));
ok('AI preview appeared',/تقدير الذكاء الاصطناعي/.test(prev));
await p.screenshot({path:`/downloads/${T}-preview.png`});
if(prev){
  await p.evaluate(()=>{const b=[...document.querySelectorAll('.boq-bulkprev button')].find(b=>/طبّق على/.test(b.textContent));b&&b.click()});await sleep(1500);
  const k1=await kpi();console.log('K1',JSON.stringify(k1));
  ok('AI bulk raised the total',num(k1.cost)>0,k1.cost);
  await p.screenshot({path:`/downloads/${T}-applied.png`});
  await p.evaluate(()=>{const b=[...document.querySelectorAll('#boq-bulk button')].find(b=>/تراجع/.test(b.textContent));b&&b.click()});await sleep(1200);
  const k2=await kpi();console.log('K2',JSON.stringify(k2));
  ok('undo back to zero',num(k2.cost)===0,k2.cost);
}
console.log('pass',pass,'fail',fail);await b.close();
