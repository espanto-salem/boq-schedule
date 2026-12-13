import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const mk=async(w,h,mob)=>{const p=await b.newPage(); await p.setViewport({width:w,height:h,isMobile:!!mob,deviceScaleFactor:2});
 await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500); return p;};
const tab=async(p,t)=>{await p.evaluate((t)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()===t); el&&el.click();},t); await W(1800);};
const out={};
for (const [w,mob] of [[390,true],[360,true]]) {
 const p=await mk(w,844,mob); const r={};
 for (const t of ['الجدول','البنود','التكلفة','الإنتاجية','المتابعة']) { await tab(p,t);
  r[t]=await p.evaluate(()=>{const k=document.querySelector('.boq-kpis'); if(!k) return 'none'; const kq=k.getBoundingClientRect(); const nx=k.nextElementSibling?.getBoundingClientRect();
   const cards=[...k.querySelectorAll('.boq-kpi')].map(c=>{const q=c.getBoundingClientRect(); return [Math.round(q.x),Math.round(q.right),Math.round(q.width)];});
   return {h:Math.round(kq.height),cardsBottom:Math.round(Math.max(...[...k.querySelectorAll('.boq-kpi')].map(c=>c.getBoundingClientRect().bottom))),nextTop:nx?Math.round(nx.top):null,out:cards.filter(c=>c[0]<0||c[1]>innerWidth+1),widths:[...new Set(cards.map(c=>c[2]))]};});
 }
 out['w'+w]=r;
 if(w===390){ await tab(p,'المتابعة'); await p.evaluate(()=>{const k=document.querySelector('.boq-kpis'); window.scrollTo(0,k.getBoundingClientRect().top+scrollY-60);}); await W(400); await p.screenshot({path:'/downloads/kpis-390-follow.png'}); }
 await p.close();
}
console.log(JSON.stringify(out));
const d=await mk(1280,844,false); await tab(d,'الجدول');
await d.evaluate(()=>{const g=document.querySelector('.boq-gantt'); window.scrollTo(0, g.getBoundingClientRect().top+scrollY-10);}); await W(600);
console.log('g',JSON.stringify(await d.evaluate(()=>{const g=document.querySelector('.boq-gantt').getBoundingClientRect(); return {top:Math.round(g.top),h:Math.round(g.height)};})));
await d.screenshot({path:'/downloads/gantt-1280-final.png'});
await d.close(); await b.close();
