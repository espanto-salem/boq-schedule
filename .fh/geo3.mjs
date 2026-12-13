import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const out={};
for (const w of [390,360,480]) {
 const p=await b.newPage(); await p.setViewport({width:w,height:844,isMobile:true,deviceScaleFactor:1});
 await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
 const r={};
 for (const t of ['الجدول','البنود','التكلفة','الإنتاجية','المتابعة']) {
  await p.evaluate((t)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()===t); el&&el.click();},t); await W(1400);
  r[t]=await p.evaluate(()=>{const k=document.querySelector('.boq-kpis'); if(!k) return 'none'; const kq=k.getBoundingClientRect(); const nx=k.nextElementSibling?.getBoundingClientRect();
   const cs=[...k.querySelectorAll('.boq-kpi')]; const bot=Math.max(...cs.map(c=>c.getBoundingClientRect().bottom));
   return {h:Math.round(kq.height),cardH:[...new Set(cs.map(c=>Math.round(c.getBoundingClientRect().height)))],bot:Math.round(bot),nextTop:nx?Math.round(nx.top):null,overlap:nx?Math.round(bot-nx.top):0,out:cs.filter(c=>{const q=c.getBoundingClientRect(); return q.left<-1||q.right>innerWidth+1;}).length,docSW:document.documentElement.scrollWidth};});
 }
 out['w'+w]=r; await p.close();
}
console.log(JSON.stringify(out));
await b.close();
