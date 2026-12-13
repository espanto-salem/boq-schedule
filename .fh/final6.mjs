import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const seed={current:'a',list:[{id:'a',name:'مقايسة الخصوص غير مسعرة',project:proj,savedAt:Date.now()},{id:'b',name:'مقايسة الخصوص غير مسعرة',project:proj,savedAt:Date.now()-86400000},{id:'c',name:'مشروع تجريبي',project:proj,savedAt:Date.now()-2*86400000}]};
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify(seed));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
const tab=async(t)=>{await p.evaluate((txt)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()===txt); el&&el.click();},t); await W(1800);};
const shot=async(sel,path,extra=0)=>{await p.evaluate((s,ex)=>{const el=document.querySelector(s); if(!el) return; const r=el.getBoundingClientRect(); window.scrollBy(0, r.top-60+ex);},sel,extra); await W(800); await p.screenshot({path});};
// sidebar first (top of page)
await shot('.boq-side-proj','/downloads/fin-sidebar-390.png');
console.log('sidebar', JSON.stringify(await p.evaluate(()=>{const s=document.querySelector('.boq-side-proj select'); return [...s.options].map(o=>o.text);})));
// schedule KPIs
await tab('الجدول'); await shot('.boq-kpis','/downloads/fin-kpis-390.png');
console.log('kpis', JSON.stringify(await p.evaluate(()=>{const k=document.querySelector('.boq-kpis'); const q=k.getBoundingClientRect(); return {top:Math.round(q.top),cw:k.clientWidth,sw:k.scrollWidth,eq:k.clientWidth===k.scrollWidth};})));
// items list long name
await tab('البنود'); await shot('.boq-itable','/downloads/fin-items-390.png',120);
console.log('items', JSON.stringify(await p.evaluate(()=>{const c=[...document.querySelectorAll('.boq-icell.is-name > b')].find(x=>(x.textContent||'').trim().length>150); return c?{len:c.textContent.trim().length,clamp:getComputedStyle(c).webkitLineClamp,top:Math.round(c.getBoundingClientRect().top)}:{none:true};})));
// delay form
await tab('المتابعة'); await shot('.boq-delay-add','/downloads/fin-delay-390.png');
console.log('delay', JSON.stringify(await p.evaluate(()=>{const f=document.querySelector('.boq-delay-add'); const q=f.getBoundingClientRect(); return {top:Math.round(q.top),w:Math.round(q.width),cw:f.clientWidth,sw:f.scrollWidth};})));
// stale banner
await p.evaluate(()=>window.scrollTo(0,0)); await W(400);
await p.evaluate(()=>window.dispatchEvent(new Event('boq:writeblocked'))); await W(700);
await p.screenshot({path:'/downloads/fin-stale-390.png'});
console.log('stale', JSON.stringify(await p.evaluate(()=>{const el=document.querySelector('.boq-offlinebar.is-stale'); const q=el.getBoundingClientRect(); return {y:Math.round(q.y),h:Math.round(q.height)};})));
await b.close();
