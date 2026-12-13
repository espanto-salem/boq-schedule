import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
for (const width of [390,1280]) {
 const p=await b.newPage(); await p.setViewport({width,height:900,isMobile:width<700,deviceScaleFactor:1});
 await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj,savedAt:Date.now()}]}));
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
 const opened=await p.evaluate(()=>{const el=[...document.querySelectorAll('button,a')].find(x=>/مكتبة المشاريع/.test(x.textContent||'')); if(!el) return false; el.click(); return true;});
 await W(1600);
 const r=await p.evaluate(()=>{const names=['نسخة في حسابي','حفظ باسم','مسح'];
  return names.map(n=>{const el=[...document.querySelectorAll('button,a')].find(x=>(x.textContent||'').trim().startsWith(n)); if(!el) return {n,missing:true}; const q=el.getBoundingClientRect(); return {n, w:Math.round(q.width), h:Math.round(q.height), cls:el.className.toString().slice(0,26)};});});
 console.log(width,'opened='+opened, JSON.stringify(r));
 await p.screenshot({path:`/downloads/lib-${width}.png`});
 await p.close();
}
await b.close();
