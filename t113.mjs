import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle2',timeout:60000});
const em='qa-'+crypto.randomBytes(4).toString('hex')+'@example.com',pw=crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]',em);await p.type('input[type=password]',pw);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('حساب جديد'));x&&x.click()});await sleep(3500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-ob-choice')].find(b=>/مشروع جديد/.test(b.textContent));x&&x.click()});await sleep(2500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>/ابدأ المشروع/.test(b.textContent));x&&x.click()});await sleep(1500);
const nav=async(t)=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e.length&&e[e.length-1].click()},t);await sleep(1300)};
await nav('البنود');
const inp=await p.$('input[type=file][accept*=xlsx]');await inp.uploadFile('/downloads/file-0e2ac117.xlsx');await sleep(4500);
if(await p.$('.boq-imp')){await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-imp button')].find(b=>/مشروع جديد/.test(b.textContent));x&&x.click()});await sleep(5000);}
const probe=async(tag)=>{const r=await p.evaluate(()=>{const d=document.documentElement;
 const clipped=[...document.querySelectorAll('span,b,strong,td,th,button,label,p,em,small,summary,h1,h2,h3')].filter(e=>{
   const s=getComputedStyle(e); if(s.overflow!=='hidden'&&s.textOverflow!=='ellipsis') return false;
   return e.scrollWidth>e.clientWidth+2 && (e.textContent||'').trim().length>0;
 }).slice(0,8).map(e=>({c:(e.className||'').toString().slice(0,32),t:(e.textContent||'').trim().slice(0,16),sw:e.scrollWidth,cw:e.clientWidth}));
 return {iw:window.innerWidth,sw:d.scrollWidth,over:d.scrollWidth>window.innerWidth+1,clipped}});console.log(tag,JSON.stringify(r));};
for(const [w,h,m] of [[390,844,true],[768,1024,false],[1280,900,false],[390,844,true]]){
  await p.setViewport({width:w,height:h,isMobile:m,hasTouch:m});await sleep(900);
  await probe('w'+w);
  await p.screenshot({path:`/downloads/r-${w}.png`});
}
await nav('الجدول');await sleep(900);await probe('gantt390');
await p.setViewport({width:1280,height:900,isMobile:false,hasTouch:false});await sleep(900);await probe('gantt1280');
await p.screenshot({path:'/downloads/r-gantt1280.png'});
console.log('done');await b.close();
