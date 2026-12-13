import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
for (const width of [1280,390]) {
 const p=await b.newPage(); await p.setViewport({width,height:900,isMobile:width<700,deviceScaleFactor:1});
 const seed={current:'a',list:[{id:'a',name:'مقايسة الخصوص غير مسعرة',project:proj,savedAt:Date.now()},{id:'b',name:'مقايسة الخصوص غير مسعرة',project:proj,savedAt:Date.now()-86400000},{id:'c',name:'مشروع تجريبي',project:{...proj,items:proj.items.slice(0,40)},savedAt:Date.now()-2*86400000}]};
 await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify(seed));
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
 const opts=await p.evaluate(()=>{const s=document.querySelector('.boq-side-proj select'); return s?[...s.options].map(o=>o.text):null;});
 console.log(width, JSON.stringify(opts));
 if(width===1280){const q=await p.evaluate(()=>{const s=document.querySelector('.boq-side-proj select'); const r=s.getBoundingClientRect(); return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};});
  await p.screenshot({path:'/downloads/v12-sidebar-1280.png',clip:{x:Math.max(0,q.x-10),y:Math.max(0,q.y-40),width:q.w+20,height:q.h+60}});}
 await p.close();
}
await b.close();
