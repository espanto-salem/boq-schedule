import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const W=Number(process.env.W||390),H=Number(process.env.H||900),T=process.env.TAG||'v';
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
await nav('الإعدادات');
await p.evaluate(()=>document.querySelectorAll('.boq-theme-opt')[1].click());await sleep(700);
await nav('البنود');
const inp=await p.$('input[type=file][accept*=xlsx]');await inp.uploadFile('/downloads/file-0e2ac117.xlsx');await sleep(4500);
if(await p.$('.boq-imp')){await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-imp button')].find(b=>/مشروع جديد/.test(b.textContent));x&&x.click()});await sleep(5000);}
await p.screenshot({path:`/downloads/${T}-items.png`});
await p.evaluate(()=>document.querySelectorAll('.boq-irow:not(.is-head)')[2].click());await sleep(1000);
await p.evaluate(()=>{const e=document.querySelector('.boq-editor');e&&e.scrollIntoView({block:'start'})});await sleep(500);
await p.screenshot({path:`/downloads/${T}-editor.png`});
// contrast probe on visible text
const low=await p.evaluate(()=>{
  const lum=(c)=>{const m=c.match(/\d+/g);if(!m)return null;const [r,g,b]=m.map(Number);const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)};
  const bgOf=(el)=>{let e=el;while(e){const c=getComputedStyle(e).backgroundColor;if(c&&c!=='rgba(0, 0, 0, 0)'&&c!=='transparent')return c;e=e.parentElement}return 'rgb(15,20,32)'};
  const out=[];for(const el of document.querySelectorAll('span,small,b,strong,td,th,button,label,p,em')){
    const t=(el.textContent||'').trim();if(!t||el.children.length)continue;const r=el.getBoundingClientRect();if(r.width<2||r.height<2)continue;
    const s=getComputedStyle(el);const l1=lum(s.color),l2=lum(bgOf(el));if(l1===null||l2===null)continue;
    const ratio=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
    if(ratio<2.2)out.push({t:t.slice(0,18),c:s.color,bg:bgOf(el),r:Math.round(ratio)});
  }return out.slice(0,8)});
console.log('LOWCONTRAST',JSON.stringify(low));
ok('no unreadable text',low.length===0);
console.log('pass',pass,'fail',fail);await b.close();
