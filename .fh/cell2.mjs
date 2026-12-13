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
  const els=[...document.querySelectorAll('.boq-icell.is-name b')];
  const info=els.map(e=>{const cs=getComputedStyle(e);const r=e.getBoundingClientRect();const cell=e.closest('.boq-icell');
    return {len:(e.textContent||'').length, cellW:cell?Math.round(cell.getBoundingClientRect().width):null, h:Math.round(r.height), clamp:cs.webkitLineClamp, ell:(e.innerText||'').trim().endsWith('…')};});
  info.sort((a,b)=>b.len-a.len);
  return {n:els.length, longest:info.slice(0,3), anyClamped:info.filter(o=>o.clamp!=='none').length};
}),null,1));
await p.screenshot({path:'/downloads/v390-13-items-name.png'});
await b.close();
