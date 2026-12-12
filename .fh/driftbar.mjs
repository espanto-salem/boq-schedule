import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1440,height:900});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1000);
await p.evaluate((proj)=>{localStorage.setItem('boq.projects.v1',JSON.stringify({current:'r1',list:[{id:'r1',name:'مقايسة الخصوص غير مسعرة',project:proj,savedAt:Date.now()}]}))},proj);
await p.reload({waitUntil:'networkidle2'});await W(3500);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>(x.textContent||'').trim()==='البنود');b&&b.click()});await W(2000);
// ابحث عن 16-1
const found = await p.evaluate(()=>{
  const inp=document.querySelector('.boq-itemtools input');
  if(inp){inp.value='16-1';inp.dispatchEvent(new Event('input',{bubbles:true}));}
  return !!inp;
});
await W(1800);
const clicked = await p.evaluate(()=>{
  const row=[...document.querySelectorAll('.boq-irow')].find(r=>/^16-1/.test((r.innerText||'').trim()));
  if(row){row.click();return true} return false;
});
await W(1500);
const m=await p.evaluate(()=>{
  const bar=document.querySelector('.boq-libdriftbar');
  const d=document.querySelector('.boq-libdrift');
  return {found:!!d, bar:bar?(bar.innerText||'').replace(/\n+/g,' | ').slice(0,160):null, text:d?(d.innerText||'').replace(/\n+/g,' | ').slice(0,160):null};
});
console.log(JSON.stringify({search:found, clicked, ...m},null,1));
if (m.found) {
  await p.evaluate(()=>{const btn=[...document.querySelectorAll('.boq-libdrift button')].find(b=>/شوف الأثر/.test(b.textContent||''));btn&&btn.click()});
  await W(2500);
  const m2=await p.evaluate(()=>{const d=document.querySelector('.boq-libdrift');return d?(d.innerText||'').replace(/\n+/g,' | ').slice(0,320):null});
  console.log('IMPACT', JSON.stringify(m2));
  await p.evaluate(()=>{const d=document.querySelector('.boq-libdrift'); d&&d.scrollIntoView({block:'center'})});
  await W(500);
  await p.screenshot({path:'/downloads/mobile/libdriftbar-1440.png'});
}
await b.close();
