import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();await p.setViewport({width:390,height:900,isMobile:true,hasTouch:true});
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle2',timeout:60000});
const em='qa-'+crypto.randomBytes(4).toString('hex')+'@example.com',pw=crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]',em);await p.type('input[type=password]',pw);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('حساب جديد'));x&&x.click()});await sleep(3500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-ob-choice')].find(b=>/مشروع جديد/.test(b.textContent));x&&x.click()});await sleep(2500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>/ابدأ المشروع/.test(b.textContent));x&&x.click()});await sleep(1500);
const nav=async(t)=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e.length&&e[e.length-1].click()},t);await sleep(1300)};
await nav('الإعدادات');
await p.evaluate(()=>document.querySelectorAll('.boq-theme-opt')[1].click());await sleep(700);
await nav('البنود');
const inp=await p.$('input[type=file][accept*=xlsx]');await inp.uploadFile('/downloads/file-0e2ac117.xlsx');await sleep(4500);
if(await p.$('.boq-imp')){await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-imp button')].find(b=>/مشروع جديد/.test(b.textContent));x&&x.click()});await sleep(5000);}
await p.evaluate(()=>document.querySelectorAll('.boq-irow:not(.is-head)')[2].click());await sleep(1000);
const r=await p.evaluate(()=>{
  const light=(c)=>{const m=(c||'').match(/\d+(\.\d+)?/g);if(!m||m.length<3)return false;const [r,g,b]=m.map(Number);return r>190&&g>185&&b>175};
  const out=[];
  for(const el of document.querySelectorAll('*')){
    const s=getComputedStyle(el);const bgs=s.backgroundColor;
    const grad=(s.backgroundImage||'').includes('gradient');
    if(light(bgs)||(grad&&/255|250, 247|251, 252/.test(s.backgroundImage)))out.push({c:(el.className||'').toString().slice(0,44),bg:bgs,gi:grad?s.backgroundImage.slice(0,60):''});
  }
  const seen=new Set();return out.filter(o=>{const k=o.c+o.bg;if(seen.has(k))return false;seen.add(k);return true}).slice(0,20)});
console.log(JSON.stringify(r,null,0));
await b.close();
