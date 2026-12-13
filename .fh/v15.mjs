import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const seed={current:'a',list:[{id:'a',name:'مقايسة الخصوص غير مسعرة',project:proj,savedAt:Date.now()},{id:'b',name:'مقايسة الخصوص غير مسعرة',project:proj,savedAt:Date.now()-86400000},{id:'c',name:'مشروع تجريبي',project:proj,savedAt:Date.now()-2*86400000}]};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
for (const width of [390,1280]) {
 const p=await b.newPage(); await p.setViewport({width,height:900,isMobile:width<700,deviceScaleFactor:2});
 await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify(seed));
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
 // افتح خيارات المشروع
 const tg=await p.evaluate(()=>{const el=document.querySelector('.boq-projtoggle'); if(!el) return 'none'; el.click(); return 'ok';});
 await W(700);
 const r=await p.evaluate(()=>{const s=document.querySelector('.boq-side-proj select'); if(!s) return {none:true};
  const q=s.getBoundingClientRect(); const meta=document.querySelector('.boq-projmeta');
  return {toggle:'', w:Math.round(q.width), h:Math.round(q.height), visible:q.width>0, cur:s.options[s.selectedIndex]?.text, opts:[...s.options].map(o=>o.text), meta:meta?meta.textContent:null, metaW:meta?Math.round(meta.getBoundingClientRect().width):null};});
 console.log(width,'toggle='+tg, JSON.stringify(r));
 const q=await p.evaluate(()=>{const s=document.querySelector('.boq-side-proj'); const r2=s.getBoundingClientRect(); return {x:Math.round(r2.x),y:Math.round(r2.y),w:Math.round(r2.width),h:Math.round(r2.height)};});
 await p.screenshot({path:`/downloads/v15-sidebar-${width}.png`,clip:{x:Math.max(0,q.x-8),y:Math.max(0,q.y-8),width:Math.min(width,q.w+16),height:Math.min(320,q.h+30)}});
 await p.close();
}
await b.close();
