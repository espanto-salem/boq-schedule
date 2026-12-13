import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const mk=async(width)=>{const p=await b.newPage(); await p.setViewport({width,height:844,isMobile:width<700,deviceScaleFactor:2});
 await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500); return p;};
// 1) Gantt 1280
let p=await mk(1280);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(2200);
await p.evaluate(()=>{const nm=document.querySelector('.boq-glabel.is-item'); const r=nm.getBoundingClientRect(); window.scrollBy(0, r.top-120);}); await W(900);
const g=await p.evaluate(()=>{const nm=document.querySelector('.boq-glabel.is-item .boq-gname'); const r=nm.getBoundingClientRect(); return {top:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height),txt:(nm.textContent||'').trim().slice(0,30)};});
await p.screenshot({path:'/downloads/final-gantt-1280.png'});
console.log('gantt', JSON.stringify(g));
await p.close();
// 2) المتابعة 390
p=await mk(390);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='المتابعة'); el&&el.click();}); await W(2000);
await p.evaluate(()=>{const el=document.querySelector('.boq-baseline-state'); const r=el.getBoundingClientRect(); window.scrollBy(0, r.top-180);}); await W(900);
const s=await p.evaluate(()=>{const el=document.querySelector('.boq-baseline-state'); const r=el.getBoundingClientRect(); return {top:Math.round(r.top),txt:el.textContent.slice(0,40)};});
await p.screenshot({path:'/downloads/final-baseline-390.png'});
console.log('baseline', JSON.stringify(s));
await p.close(); await b.close();
