import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(3000);await W(4000);
const r=await p.$('.boq-irow:not(.is-head)');
await r.click();await W(1200);
const info=await p.evaluate(()=>{
  const d=document.querySelector('.boq-idates');
  const row=document.querySelector('.boq-irow:not(.is-open)');
  return {dates:(d?.textContent||'').trim(), rowTxt:(row?.textContent||'').trim().slice(0,60)};
});
console.log('MOBILE', JSON.stringify(info));
const dt=await p.$('.boq-idetail');
if(dt){await dt.evaluate(e=>e.scrollIntoView({block:'start'}));await W(400);}
await p.screenshot({path:'/downloads/mobile/item-open-390.png'});
const q=await b.newPage();
await q.setViewport({width:1440,height:900,deviceScaleFactor:1});
await q.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await q.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await q.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2000);
await q.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim().startsWith('البنود'));b?.click();});await W(2000);
const desk=await q.evaluate(()=>{
  const txt=document.body.innerText;
  const hasDates=/من \/ إلى/.test(txt);
  const row=document.querySelector('.boq-irow:not(.is-head)')||document.querySelector('.boq-table tbody tr');
  const cells=row?[...row.querySelectorAll('.boq-icell,td')].map(c=>c.getAttribute('data-label')||(c.textContent||'').trim().slice(0,18)):[];
  return {hasDates, cells: cells.slice(0,8), rowH: row?Math.round(row.getBoundingClientRect().height):null};
});
console.log('DESK', JSON.stringify(desk));
await q.screenshot({path:'/downloads/mobile/items-1440.png'});
await b.close();
