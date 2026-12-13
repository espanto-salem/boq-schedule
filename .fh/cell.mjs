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
console.log(JSON.stringify(await p.evaluate(()=>{
  const cell=document.querySelector('.boq-irow .boq-icell.is-name');
  if(!cell) return {none:true};
  const target=cell.querySelector('b')||cell.querySelector('span')||cell;
  const cs=getComputedStyle(target);
  return {html:cell.innerHTML.slice(0,240), tag:target.tagName, w:Math.round(cell.getBoundingClientRect().width),
    clamp:cs.webkitLineClamp, disp:cs.display, ov:cs.overflow, h:Math.round(target.getBoundingClientRect().height),
    textLen:(target.textContent||'').length, endsEllipsis:(target.innerText||'').trim().endsWith('…')};
}),null,1));
await b.close();
