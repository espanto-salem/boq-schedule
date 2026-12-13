import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='البنود'); t&&t.click();});await W(4500);
const r=await p.evaluate(()=>{
  const cells=document.querySelectorAll('.boq-icell'); const cell=document.querySelector('.boq-icell.is-name')||cells[0]; const html=cell?cell.innerHTML.slice(0,200):null; const bEl=cell?cell.querySelector('b'):null;
  if(!bEl) return {none:true, cells:cells.length};
  const cs=getComputedStyle(bEl); const rect=bEl.getBoundingClientRect();
  const row=cell.closest('.boq-irow');
  return {html, w:Math.round(cell.getBoundingClientRect().width), textLen:(bEl.textContent||'').length,
    shownLen:(bEl.innerText||'').length, clamp:cs.webkitLineClamp, display:cs.display, overflow:cs.overflow,
    h:Math.round(rect.height), rowH:row?Math.round(row.getBoundingClientRect().height):null,
    endsWithEllipsis:(bEl.innerText||'').trim().endsWith('…')};
});
await p.screenshot({path:'/downloads/v390-12-items-name.png'});
console.log(JSON.stringify(r,null,1));
await b.close();
