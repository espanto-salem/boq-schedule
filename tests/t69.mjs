import puppeteer from 'puppeteer-core';import crypto from 'crypto';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();await p.setViewport({width:1280,height:900});
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle2',timeout:60000});
await p.screenshot({path:'/downloads/r-login-1280.png'});
const em='qa-'+crypto.randomBytes(4).toString('hex')+'@example.com',pw=crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]',em);await p.type('input[type=password]',pw);
await p.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes('حساب جديد'))?.click());await sleep(3500);
await p.evaluate(()=>[...document.querySelectorAll('.boq-ob-choice')].find(b=>/Demo|تجريبي/.test(b.textContent))?.click());await sleep(2500);
const nav=async t=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e.length&&e[e.length-1].click()},t);await sleep(1000)};
for(const w of [360]){
 await p.setViewport({width:w,height:w<500?740:900});await p.reload({waitUntil:'networkidle2'});await sleep(2500);
 for(const [k,t] of [['sched','الجدول'],['items','البنود']]){
  await nav(t);
  const r=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,tf:[...document.querySelectorAll('[data-label^="سماحية"]')].filter(e=>e.getClientRects().length&&e.getClientRects().length>0&&e.getBoundingClientRect().height>26).length}));
  console.log(w,k,JSON.stringify(r),r.sw>r.cw+1?'OVERFLOW':'ok');
  if(k!=='items') {const x=await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tick')].map(e=>e.getBoundingClientRect());let ov=0;for(let i=1;i<t.length;i++){const a=t[i-1],c=t[i];if(Math.min(a.right,c.right)>Math.max(a.left,c.left)&&a.width)ov++}const w=[...document.querySelectorAll('.boq-tr [data-label^="سماحية"]')].filter(e=>e.getBoundingClientRect().height>24).length;return {r:[...document.querySelectorAll('.boq-tick')].map(e=>e.textContent+'@'+Math.round(e.getBoundingClientRect().left)+'-'+Math.round(e.getBoundingClientRect().right)),ticks:t.length,tickOverlap:ov,floatWrap:w}});console.log(' ',w,JSON.stringify(x));await p.screenshot({path:`/downloads/r-${k}-${w}.png`});}
 }}
await b.close();
