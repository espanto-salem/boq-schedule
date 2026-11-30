import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
import fs from 'fs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const exp=JSON.parse(fs.readFileSync('/downloads/xl-tests/expected.json'));
const only=(process.env.ONLY||'').split(',').filter(Boolean);
const W=Number(process.env.W||1440),H=Number(process.env.H||900);
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();await p.setViewport({width:W,height:H,isMobile:W<600,hasTouch:W<600});
p.on('pageerror',e=>console.log('ERR',e.message.slice(0,100)));
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle2',timeout:60000});
const em='qa-'+crypto.randomBytes(4).toString('hex')+'@example.com',pw=crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]',em);await p.type('input[type=password]',pw);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('حساب جديد'));x&&x.click()});await sleep(3500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-ob-choice')].find(b=>/مشروع جديد/.test(b.textContent));x&&x.click()});await sleep(900);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>/ابدأ المشروع/.test(b.textContent));x&&x.click()});await sleep(1500);
await p.evaluate(()=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith('البنود'));e.length&&e[e.length-1].click()});await sleep(900);
const cost=()=>p.evaluate(()=>{const t=document.body.innerText.replace(/\s+/g,' ');const m=/إجمالي التكلفة\s*([\d,]+)/.exec(t);return m?Number(m[1].replace(/,/g,'')):0});
const names=Object.keys(exp).filter(f=>!only.length||only.some(o=>f.startsWith(o)));
for(const f of names){
  let before=await cost();
  const inp=await p.$('input[type=file][accept*=xlsx]');await inp.uploadFile('/downloads/xl-tests/'+f+'.xlsx');await sleep(3000);
  if(await p.$('.boq-imp')){await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-imp button')].find(b=>/استبدل/.test(b.textContent));x&&x.click()});await sleep(3000);before=0;}
  let dlg=await p.$('.boq-map');let mapped='';
  if(dlg){await p.screenshot({path:`/downloads/map-${f.slice(0,2)}-${W}.png`});mapped='MAP';
    await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-map button')].find(b=>/استورد البنود/.test(b.textContent));x&&x.click()});await sleep(3000);
    if(await p.$('.boq-imp')){await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-imp button')].find(b=>/استبدل/.test(b.textContent));x&&x.click()});await sleep(3000);before=0;}}
  const note=await p.evaluate(()=>(document.querySelector('.boq-note')||{}).textContent||'');
  const n=/اتضافت (\d+) بند/.exec(note);
  await sleep(1500);const after=await cost();
  const ok=n&&Number(n[1])===exp[f].count&&Math.abs(after-before-exp[f].total)<1;
  console.log(ok?'PASS':'FAIL',f,mapped,n&&n[1],after-before,'exp',exp[f].count,exp[f].total);
}
await b.close();
