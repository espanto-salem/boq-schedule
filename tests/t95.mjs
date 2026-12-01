import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const W=Number(process.env.W||390),H=Number(process.env.H||800),T=process.env.TAG||'m';
const FILE='/downloads/file-0e2ac117.xlsx';
let pass=0,fail=0;const ok=(n,c,x='')=>{c?(pass++,console.log('PASS',n,x)):(fail++,console.log('FAIL',n,x))};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();await p.setViewport({width:W,height:H,isMobile:W<600,hasTouch:W<600});
p.on('pageerror',e=>console.log('ERR',e.message.slice(0,100)));
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle2',timeout:60000});
const em='qa-'+crypto.randomBytes(4).toString('hex')+'@example.com',pw=crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]',em);await p.type('input[type=password]',pw);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('حساب جديد'));x&&x.click()});await sleep(3500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-ob-choice')].find(b=>/Demo/.test(b.textContent));x&&x.click()});await sleep(2500);
const txt=()=>p.evaluate(()=>document.body.innerText.replace(/\s+/g,' '));
const nav=async(t)=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e.length&&e[e.length-1].click()},t);await sleep(1200)};
const kpi=async()=>{const t=await txt();return {cost:(t.match(/إجمالي التكلفة\s*([\d,]+)/)||[])[1],items:(t.match(/من (\d+) بند/)||[])[1]}};
await nav('البنود');
const before=await kpi();console.log('demo before',JSON.stringify(before));
const up=async()=>{const inp=await p.$('input[type=file][accept*=xlsx]');await inp.uploadFile(FILE);await sleep(3500)};
await up();
const chooser=await p.$('.boq-imp');ok('chooser shown with trial project open',!!chooser);
await p.screenshot({path:`/downloads/${T}-chooser.png`});
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-imp button')].find(b=>/مشروع جديد/.test(b.textContent));x&&x.click()});await sleep(5000);
const after=await kpi();const t1=await txt();
ok('new project cost = file total',after.cost==='10,611,250',JSON.stringify(after));
ok('101 items',after.items==='101');
ok('project named from file',/file-0e2ac117/.test(await p.evaluate(()=>[...document.querySelectorAll('input')].map(i=>i.value).join('|'))));
await p.screenshot({path:`/downloads/${T}-after-import.png`});

// #4 second import of same file -> new project name (2)
await up();
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-imp button')].find(b=>/مشروع جديد/.test(b.textContent));x&&x.click()});await sleep(5000);
const names=await p.evaluate(()=>[...document.querySelectorAll('select option')].map(o=>o.textContent));console.log(JSON.stringify(names.filter(n=>/file-0e2ac117/.test(n))));
ok('unique project names',names.filter(n=>/file-0e2ac117 \(2\)/.test(n)).length>=1);
// #3 replace wording
await up();
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-imp button')].find(b=>/استبدل/.test(b.textContent));x&&x.click()});await sleep(4000);
const note=await p.evaluate(()=>(document.querySelector('.boq-note')||{}).textContent||'');console.log('NOTE',note.slice(0,80));
ok('note count = 101',/اتضافت 101 بند/.test(note));
// #2 english file -> mapping modal
const inp=await p.$('input[type=file][accept*=xlsx]');await inp.uploadFile('/downloads/xl-tests/12-english-item-qty-unit-desc.xlsx');await sleep(3500);
ok('mapping modal for tiny/low-confidence file',!!(await p.$('.boq-map')));
await p.screenshot({path:`/downloads/${T}-map12.png`});
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-map button')].find(b=>/إلغاء/.test(b.textContent));x&&x.click()});await sleep(500);
console.log('pass',pass,'fail',fail);await b.close();
