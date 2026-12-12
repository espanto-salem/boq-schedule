import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1440,height:900,deviceScaleFactor:1});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2500);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim()==='الجدول');b?.click();});await W(2500);
const rows = await p.evaluate(()=>{
  const trs=[...document.querySelectorAll('tr')].filter(tr=>/شرح|علاوة/.test(tr.textContent||'')).slice(0,4);
  return trs.map(tr=>(tr.textContent||'').replace(/\s+/g,' ').trim().slice(0,90));
});
console.log('ADJROWS', JSON.stringify(rows,null,1));
const el = await p.evaluateHandle(()=>{const tr=[...document.querySelectorAll('tr')].find(t=>/علاوة|شرح/.test(t.textContent||''));return tr||null;});
const h = el.asElement();
if (h) { await h.evaluate(e=>e.scrollIntoView({block:'center'})); await W(400); }
await p.screenshot({path:'/downloads/mobile/adj-1440.png'});
await b.close();
