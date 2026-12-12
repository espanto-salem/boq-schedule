import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const out={};
for(const w of [390,600]){
  const p=await b.newPage();
  await p.setViewport({width:w,height:844,deviceScaleFactor:2,isMobile:w<700,hasTouch:true});
  await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
  await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1200);
  await p.evaluate((proj)=>{
    const lib={current:'real1',list:[{id:'real1',name:'مقايسة الخصوص غير مسعرة',project:proj,savedAt:Date.now()}]};
    localStorage.setItem('boq.projects.v1',JSON.stringify(lib));
  },proj);
  await p.reload({waitUntil:'networkidle2'});await W(3500);
  // تاب البنود
  await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>(x.textContent||'').trim()==='البنود');b&&b.click()});await W(2500);
  const items=await p.evaluate(()=>{
    const rows=[...document.querySelectorAll('.boq-irow')].filter(x=>!x.classList.contains('is-head'));
    const vh=window.innerHeight; const vis=rows.filter(r=>{const b=r.getBoundingClientRect();return b.top<vh&&b.bottom>0}).length;
    return {rows:rows.length, firstH:rows[0]?Math.round(rows[0].getBoundingClientRect().height):0, pageH:Math.round(document.body.scrollHeight), visible:vis, sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth, firstText:(rows[0]?.innerText||'').replace(/\n+/g,' | ').slice(0,110)};
  });
  await p.evaluate(()=>{const r=[...document.querySelectorAll('.boq-irow')].find(x=>!x.classList.contains('is-head'));r&&r.scrollIntoView({block:'start'});window.scrollBy(0,-60)});await W(600);
  await p.screenshot({path:`/downloads/mobile/real-items-${w}.png`});
  // تاب الجدول
  await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>(x.textContent||'').trim()==='الجدول');b&&b.click()});await W(3000);
  const g=await p.evaluate(()=>{
    const labels=[...document.querySelectorAll('.boq-glabel')];
    const txt=document.body.innerText;
    return {labels:labels.length, dates:txt.includes('/2026')||txt.includes('/2027'), sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth};
  });
  await p.evaluate(()=>window.scrollTo(0,950));await W(800);
  await p.screenshot({path:`/downloads/mobile/real-gantt-${w}.png`});
  out['w'+w]={items,g};
  await p.close();
}
console.log(JSON.stringify(out,null,1));
await b.close();
