import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1000,height:600,deviceScaleFactor:2});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1200);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>/مشروع تجريبي/.test(x.textContent||'')); b&&b.click();});await W(2600);
const shot=async(tab,sel,file)=>{
  if(tab) await p.evaluate((t)=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()===t); b&&b.click()},tab);
  await W(2400);
  const el=await p.$(sel); if(!el) return 'missing';
  await el.screenshot({path:'/tmp/_scroll.png'});   // بيسكرول العنصر للشاشة
  await W(500);
  await p.screenshot({path:file});
  return 'ok';
};
console.log(await shot('الجدول','#boq-s1','/downloads/lp5-gantt.png'));
console.log(await shot('التكلفة','#boq-s7','/downloads/lp5-cost.png'));
console.log(await shot('المتابعة','#boq-s8','/downloads/lp5-track.png'));
await b.close();
