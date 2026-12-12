import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2000);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim()==='الأطقم والتكلفة');b?.click();});await W(3000);
const t=await p.evaluate(()=>{
  const l=document.querySelector('.boq-legend2');
  const m=[...document.querySelectorAll('.boq-muted')].map(x=>(x.textContent||'').trim()).find(x=>/محرك الضغط/.test(x));
  return {legend:(l?.textContent||'').trim().slice(0,200), note:(m||'').slice(0,140)};
});
console.log('OPT', JSON.stringify(t,null,1).slice(0,700));
const el=await p.$('.boq-legend2');
if(el){await el.evaluate(e=>e.scrollIntoView({block:'center'}));await W(400);}
await p.screenshot({path:'/downloads/mobile/opt-390.png'});
await b.close();
