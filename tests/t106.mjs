import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const W=Number(process.env.W||390),H=Number(process.env.H||900),T=process.env.TAG||'s';
let pass=0,fail=0;const ok=(n,c,x='')=>{c?(pass++,console.log('PASS',n,x)):(fail++,console.log('FAIL',n,x))};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();await p.setViewport({width:W,height:H,isMobile:W<600,hasTouch:W<600});
p.on('pageerror',e=>console.log('ERR',e.message.slice(0,100)));
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle2',timeout:60000});
const em='qa-'+crypto.randomBytes(4).toString('hex')+'@example.com',pw=crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]',em);await p.type('input[type=password]',pw);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('حساب جديد'));x&&x.click()});await sleep(3500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-ob-choice')].find(b=>/مشروع جديد/.test(b.textContent));x&&x.click()});await sleep(2500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>/ابدأ المشروع/.test(b.textContent));x&&x.click()});await sleep(1500);
const nav=async(t)=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e.length&&e[e.length-1].click()},t);await sleep(1300)};
await nav('البنود');
const inp=await p.$('input[type=file][accept*=xlsx]');await inp.uploadFile('/downloads/file-0e2ac117.xlsx');await sleep(4000);
if(await p.$('.boq-imp')){await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-imp button')].find(b=>/مشروع جديد/.test(b.textContent));x&&x.click()});await sleep(5000);}
// stepper
const steps=await p.evaluate(()=>[...document.querySelectorAll('.boq-step')].map(s=>s.innerText.replace(/\s+/g,' ')));
console.log('STEPS',JSON.stringify(steps));
ok('5 steps',steps.length===5);
ok('step labels',/البنود/.test(steps[0])&&/الإنتاجية/.test(steps[1])&&/الجدول/.test(steps[2])&&/التكلفة/.test(steps[3])&&/المتابعة/.test(steps[4]));
const on0=await p.evaluate(()=>{const s=document.querySelector('.boq-step.is-on');return s?s.innerText.replace(/\s+/g,' '):''});
ok('current step = البنود',/البنود/.test(on0),on0);
const nx=await p.evaluate(()=>{const b=document.querySelector('.boq-stepnext');return b?b.innerText.replace(/\s+/g,' '):''});
ok('next button names next step',/الخطوة اللي بعدها/.test(nx)&&/الإنتاجية/.test(nx),nx);
const sw=await p.$('.boq-steps-wrap');if(sw)await sw.screenshot({path:`/downloads/${T}-steps.png`});
for(const want of ['الإنتاجية','الجدول','التكلفة','المتابعة']){
  await p.evaluate(()=>{const b=document.querySelector('.boq-stepnext');b&&b.click()});await sleep(1200);
  const on=await p.evaluate(()=>{const s=document.querySelector('.boq-step.is-on');return s?s.innerText.replace(/\s+/g,' '):''});
  ok('next -> '+want,on.includes(want),on);
}
ok('last step no next button',!(await p.$('.boq-stepnext')));
// price suggestion cards
await nav('البنود');await sleep(800);
await p.evaluate(()=>document.querySelectorAll('.boq-irow:not(.is-head)')[2].click());await sleep(900);
await p.evaluate(()=>{const d=document.querySelector('.boq-ps');d&&d.scrollIntoView({block:'center'})});await sleep(400);
const ps=await p.evaluate(()=>{const e=document.querySelector('.boq-ps');return e?e.innerText.replace(/\s+/g,' '):''});
console.log('PS',ps.slice(0,220));
const cards=await p.evaluate(()=>[...document.querySelectorAll('.boq-pscard')].map(c=>{const r=c.getBoundingClientRect();const n=c.querySelector('.boq-psname').getBoundingClientRect();const pr=c.querySelector('.boq-psprice').getBoundingClientRect();const bt=c.querySelector('button').getBoundingClientRect();return {w:Math.round(r.width),nameRight:Math.round(r.right-n.right),priceRight:Math.round(r.right-pr.right),btnLeft:Math.round(bt.left-r.left),overlap:(n.right>pr.left&&n.bottom>pr.top&&n.top<pr.bottom)}}));
console.log('CARDS',JSON.stringify(cards));
ok('3 cards',cards.length===3);
ok('no label/price overlap',cards.every(c=>!c.overlap));
ok('apply button inside card',cards.every(c=>c.btnLeft>=0&&c.btnLeft<c.w));
const el=await p.$('.boq-ps');if(el)await el.screenshot({path:`/downloads/${T}-ps.png`});
await p.screenshot({path:`/downloads/${T}-full.png`});
console.log('pass',pass,'fail',fail);await b.close();
