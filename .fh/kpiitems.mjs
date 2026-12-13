import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
const out={};
for (const tab of ['البنود','التكلفة','الإنتاجية','المتابعة']) {
 await p.evaluate((t)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()===t); el&&el.click();},tab); await W(1500);
 out[tab]=await p.evaluate(()=>{const k=document.querySelector('.boq-kpis'); if(!k) return null; const cs=getComputedStyle(k);
  const cards=[...k.querySelectorAll('.boq-kpi')].map(c=>{const q=c.getBoundingClientRect(); return {x:Math.round(q.x),right:Math.round(q.right)};});
  return {cw:k.clientWidth,sw:k.scrollWidth,ov:cs.overflowX,clipped:cards.filter(c=>c.x<0||c.right>innerWidth+1).length,cards};});
}
console.log(JSON.stringify(out));
await b.close();
