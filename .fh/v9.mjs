import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const longest=(proj.items||[]).map(i=>i.name||'').sort((a,b)=>b.length-a.length)[0];
console.log('LONGEST len='+longest.length, longest.slice(0,60));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
for (const width of [390,1280]) {
 const p=await b.newPage(); await p.setViewport({width,height:1000,isMobile:width<700,deviceScaleFactor:1});
 await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(700);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
 await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='البنود'); el&&el.click();}); await W(1800);
 const r=await p.evaluate((L)=>{const els=[...document.querySelectorAll('.boq-icell.is-name > b, .boq-icell.is-name')];
  const hit=els.find(e=>(e.textContent||'').trim().length>120)||null;
  if(!hit) return {none:true, n:els.length};
  const cs=getComputedStyle(hit); const q=hit.getBoundingClientRect();
  return {len:(hit.textContent||'').trim().length, clamp:cs.webkitLineClamp, ov:cs.overflow, h:Math.round(q.height), sh:hit.scrollHeight, ch:hit.clientHeight, clipped:hit.scrollHeight>hit.clientHeight+2, full:(hit.textContent||'').trim()===L};}, longest);
 console.log(width, JSON.stringify(r));
 await p.screenshot({path:`/downloads/v9-items-${width}.png`});
 await p.close();
}
await b.close();
