import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1440,height:900,deviceScaleFactor:1});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2500);
const tabs=await p.evaluate(()=>[...document.querySelectorAll('nav button, .boq-nav button, aside button')].map(x=>(x.textContent||'').trim()).slice(0,12));
console.log('TABS', JSON.stringify(tabs));
const nav=await p.evaluate(()=>{
  const b=[...document.querySelectorAll('button,a')].find(x=>/✦/.test(x.textContent||''));
  if(b){b.click();return (b.textContent||'').trim().slice(0,24);}
  return null;
});
console.log('NAV', JSON.stringify(nav));
await W(3000);
const k=await p.evaluate(()=>({labels:[...document.querySelectorAll('.boq-sim-kpi-label')].map(x=>(x.textContent||'').trim()), nums:[...document.querySelectorAll('.boq-sim-num,.boq-sim-run')].map(x=>(x.textContent||'').trim())}));
console.log('KPI', JSON.stringify(k));
await p.screenshot({path:'/downloads/mobile/sim-1440.png'});
await b.close();
