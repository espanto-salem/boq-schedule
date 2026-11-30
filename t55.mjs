import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let pass=0,fail=0;const ok=(n,c,x='')=>{c?(pass++,console.log('PASS',n,x)):(fail++,console.log('FAIL',n,x))};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();await p.setViewport({width:1440,height:900});
p.on('pageerror',e=>console.log('ERR',e.message.slice(0,100)));
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle2',timeout:60000});
const em='qa-'+crypto.randomBytes(4).toString('hex')+'@example.com',pw=crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]',em);await p.type('input[type=password]',pw);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('حساب جديد'));x&&x.click()});await sleep(3500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-ob-choice')].find(b=>/مشروع جديد/.test(b.textContent));x&&x.click()});await sleep(900);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>/ابدأ المشروع/.test(b.textContent));x&&x.click()});await sleep(1500);
const nav=async(t)=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e.length&&e[e.length-1].click()},t);await sleep(900)};
await nav('البنود');
// paste a deliberately REVERSED BOQ: paint listed before plaster
const paste=await p.evaluate(()=>{const t=document.querySelector('.boq-paste');if(!t)return 'no-textarea: '+document.body.innerText.slice(0,120);const proto=Object.getPrototypeOf(t);Object.getOwnPropertyDescriptor(proto,'value').set.call(t,'دهانات حوائط\t2400\tم2\nمحارة حوائط\t2400\tم2');t.dispatchEvent(new Event('input',{bubbles:true}));return 'ok'});
console.log('paste:',paste.slice(0,140));
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('استورد المقايسة'));x&&x.click()});await sleep(1200);
ok('R1 reversed BOQ imported',await p.evaluate(()=>/دهانات حوائط/.test(document.body.innerText)&&/محارة حوائط/.test(document.body.innerText)));
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>/قدّر بالقواعد الهندسية/.test(b.textContent));x&&x.click()});await sleep(1500);
// open دهانات editor: its preds must include محارة
await p.evaluate(()=>{const r=[...document.querySelectorAll('.boq-item')].find(e=>/دهانات حوائط/.test(e.textContent));r&&r.click()});await sleep(800);
ok('R2 paint follows plaster',await p.evaluate(()=>{const s=[...document.querySelectorAll('.boq-depsentence')].map(e=>e.innerText).join('|');return /محارة/.test(s)}));
// open محارة editor: its preds must NOT include دهانات
await p.evaluate(()=>{const r=[...document.querySelectorAll('.boq-item')].find(e=>/محارة حوائط/.test(e.textContent));r&&r.click()});await sleep(800);
const dbg=await p.evaluate(()=>{const open=document.querySelector('.boq-item.is-open,.boq-editor,.boq-item.open');const el=document.querySelector('.boq-preds');return 'predsBox: '+(el?el.innerText.replace(/\n/g,' | ').slice(0,150):'(none)')});
console.log('DBG',dbg);
ok('R3 plaster does NOT follow paint',await p.evaluate(()=>{const s=[...document.querySelectorAll('.boq-depsentence')].map(e=>e.innerText).join('|');return !/دهانات/.test(s)}));
ok('R4 no orphan warning',await p.evaluate(()=>!/مش مربوطة كويس/.test(document.body.innerText)));
await nav('الجدول');
const gantt=await p.evaluate(()=>{const rows=[...document.querySelectorAll('.boq-gantt [class*="row"],.boq-row,tr')].map(r=>r.innerText).join('\n');return document.body.innerText});
ok('R5 schedule tab renders both items',/دهانات حوائط/.test(gantt)&&/محارة حوائط/.test(gantt));
console.log(`\n== t55: ${pass} pass / ${fail} fail ==`);
await b.close();process.exit(fail?1:0);
