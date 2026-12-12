import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1440,height:1000,deviceScaleFactor:1});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(3000);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim()==='الجدول');b?.click();});await W(2500);
await p.evaluate(()=>{const el=document.getElementById('boq-s1');if(el)el.scrollIntoView({block:'start'});});
await W(800);
const info=await p.evaluate(()=>{
  const cls=[...new Set([...document.querySelectorAll('[class*="boq-g"]')].map(e=>e.className.toString().split(' ')[0]))].slice(0,20);
  const anyName=[...document.querySelectorAll('[class*="name"]')].slice(0,6).map(e=>({c:e.className.toString().slice(0,40), t:(e.textContent||'').trim().slice(0,24)}));
  return {cls, anyName, gantt: !!document.querySelector('.boq-gantt')};
});
console.log('G', JSON.stringify(info));
await p.screenshot({path:'/downloads/mobile/gantt1440-full.png'});
await b.close();
