import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const seed={current:'a',list:[{id:'a',name:'مقايسة الخصوص غير مسعرة',project:proj,savedAt:Date.now()},{id:'b',name:'مقايسة الخصوص غير مسعرة',project:proj,savedAt:Date.now()-86400000},{id:'c',name:'مشروع تجريبي',project:proj,savedAt:Date.now()-2*86400000}]};
const mk=async(width=390)=>{const p=await b.newPage(); await p.setViewport({width,height:844,isMobile:width<700,deviceScaleFactor:2});
 await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify(seed));
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500); return p;};
const tab=async(p,t)=>{const ok=await p.evaluate((txt)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()===txt); if(!el) return false; el.click(); return true;},t); await W(1700); return ok;};
// 1) delay form
let p=await mk(); await tab(p,'المتابعة');
const d1=await p.evaluate(()=>{const f=document.querySelector('.boq-delay-add'); f.scrollIntoView({block:'center'}); const q=f.getBoundingClientRect(); return {x:Math.round(q.x),y:Math.round(q.y),w:Math.round(q.width),h:Math.round(q.height),cw:f.clientWidth,sw:f.scrollWidth};});
await W(600);
await p.screenshot({path:'/downloads/fin-delay-390.png',clip:{x:0,y:Math.max(0,d1.y-70),width:390,height:Math.min(520,d1.h+120)}});
console.log('delay',JSON.stringify(d1));
// 2) KPI row
const d2=await p.evaluate(()=>{const k=document.querySelector('.boq-kpis'); k.scrollIntoView({block:'start'}); const q=k.getBoundingClientRect(); return {y:Math.round(q.y),cw:k.clientWidth,sw:k.scrollWidth,h:Math.round(q.height)};});
await W(500);
await p.screenshot({path:'/downloads/fin-kpis-390.png',clip:{x:0,y:Math.max(0,d2.y-10),width:390,height:d2.h+30}});
console.log('kpis',JSON.stringify(d2));
// 3) sidebar selector
const d3=await p.evaluate(()=>{const s=document.querySelector('.boq-side-proj'); s.scrollIntoView({block:'center'}); const q=s.getBoundingClientRect(); const sel=s.querySelector('select'); return {y:Math.round(q.y),opts:sel?[...sel.options].map(o=>o.text):null};});
await W(500);
await p.screenshot({path:'/downloads/fin-sidebar-390.png',clip:{x:0,y:Math.max(0,d3.y-20),width:390,height:220}});
console.log('sidebar',JSON.stringify(d3.opts));
// 4) items list with a long name
await tab(p,'البنود'); await W(800);
const d4=await p.evaluate(()=>{const cells=[...document.querySelectorAll('.boq-icell.is-name > b')]; const long=cells.find(c=>(c.textContent||'').trim().length>150)||cells[0]; if(!long) return {none:true};
 long.scrollIntoView({block:'center'}); const q=long.getBoundingClientRect(); return {y:Math.round(q.y),len:(long.textContent||'').trim().length,clamp:getComputedStyle(long).webkitLineClamp,h:Math.round(q.height)};});
await W(600);
await p.screenshot({path:'/downloads/fin-items-390.png',clip:{x:0,y:Math.max(0,d4.y-40),width:390,height:Math.min(600,d4.h+160)}});
console.log('items',JSON.stringify(d4));
// 5) stale banner
await p.evaluate(()=>window.dispatchEvent(new Event('boq:writeblocked'))); await W(600);
await p.screenshot({path:'/downloads/fin-stale-390.png',clip:{x:0,y:0,width:390,height:260}});
console.log('stale', JSON.stringify(await p.evaluate(()=>{const el=document.querySelector('.boq-offlinebar.is-stale'); const q=el.getBoundingClientRect(); return {y:Math.round(q.y),h:Math.round(q.height),btn:[...el.querySelectorAll('button')].map(x=>x.textContent.trim())};})));
await p.close(); await b.close();
