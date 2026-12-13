import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const mk=async(w,h,mob)=>{const p=await b.newPage(); await p.setViewport({width:w,height:h,isMobile:!!mob,deviceScaleFactor:2});
 await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500); return p;};
const tab=async(p,t)=>{await p.evaluate((t)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()===t); el&&el.click();},t); await W(1600);};
const clean=async(p)=>{await p.keyboard.press('Escape'); await W(300);
 await p.evaluate(()=>{document.querySelectorAll('.boq-sheet, .boq-sheet-back, .boq-iscard, .boq-modal, .boq-overlay').forEach(e=>{ if(e.getBoundingClientRect().height>120 && !e.classList.contains('boq-gantt')) e.style.display='none'; });}); await W(200);};

const p=await mk(390,844,true); await tab(p,'المتابعة'); await clean(p);
await p.evaluate(()=>{const k=document.querySelector('.boq-kpis'); if(k) window.scrollTo(0, k.getBoundingClientRect().top+scrollY-8);}); await W(500);
console.log('390',JSON.stringify(await p.evaluate(()=>{const k=document.querySelector('.boq-kpis'); const cs=[...k.querySelectorAll('.boq-kpi')].map(c=>{const q=c.getBoundingClientRect(); return {w:Math.round(q.width),x:Math.round(q.x),right:Math.round(q.right),t:(c.textContent||'').replace(/\s+/g,' ').slice(0,24),sw:c.scrollWidth,cw:c.clientWidth};}); return {kpis:{x:Math.round(k.getBoundingClientRect().x),w:Math.round(k.getBoundingClientRect().width),sw:k.scrollWidth,cw:k.clientWidth},cs};})));
await p.screenshot({path:'/downloads/kpis-390-follow.png'});
await p.close();

const d=await mk(1280,844,false); await tab(d,'الجدول'); await clean(d);
await d.evaluate(()=>{const g=document.querySelector('.boq-gantt'); g.scrollIntoView({block:'center'});}); await W(600);
console.log('1280',JSON.stringify(await d.evaluate(()=>{const g=document.querySelector('.boq-gantt'); const gq=g.getBoundingClientRect();
 const rows=[...document.querySelectorAll('.boq-gbody .boq-glabel.is-item')].slice(0,3).map(r=>{const q=r.getBoundingClientRect(); const n=r.querySelector('.boq-gname'); return {h:Math.round(q.height),w:Math.round(n.getBoundingClientRect().width),clamp:getComputedStyle(n).webkitLineClamp,n:Math.round(n.getBoundingClientRect().height)};});
 return {gx:Math.round(gq.x),gy:Math.round(gq.y),gw:Math.round(gq.width),gh:Math.round(gq.height),rows};})));
await d.screenshot({path:'/downloads/gantt-1280-final.png'});
await d.close(); await b.close();
