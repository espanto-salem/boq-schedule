import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2500);
// شاشة المحاكاة: من «المتابعة» أو زر المحاكاة
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim()==='المزيد');b?.click();});await W(1200);
const tabs=await p.evaluate(()=>[...document.querySelectorAll('button,a')].map(x=>(x.textContent||'').trim()).filter(t=>/✦|مساعد|المساعد/.test(t)).slice(0,6));
console.log('TABS', JSON.stringify(tabs));
const nav=await p.evaluate(()=>{
  const b=[...document.querySelectorAll('button,a')].find(x=>/✦/.test(x.textContent||''));
  if(b){b.click();return (b.textContent||'').trim().slice(0,30);}
  return null;
});
console.log('NAV', JSON.stringify(nav));
await W(2500);
const k=await p.evaluate(()=>{
  const l=[...document.querySelectorAll('.boq-sim-kpi-label')].map(x=>(x.textContent||'').trim());
  const n=[...document.querySelectorAll('.boq-sim-num,.boq-sim-run')].map(x=>(x.textContent||'').trim());
  return {labels:l, nums:n};
});
console.log('KPI', JSON.stringify(k));
await p.screenshot({path:'/downloads/mobile/sim-390.png'});
await b.close();
