import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
for (const width of [390,1280]) {
  const p=await b.newPage(); await p.setViewport({width,height:844,isMobile:width<700,deviceScaleFactor:2});
  await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
  await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2600);
  const r=await p.evaluate(()=>{const acts=document.querySelector('.boq-top-acts'); const btns=acts?[...acts.querySelectorAll('button')].map(x=>{const q=x.getBoundingClientRect(); return {t:(x.textContent||'').trim().slice(0,10), x:Math.round(q.left), w:Math.round(q.width), h:Math.round(q.height), inView:q.left>=0&&q.right<=innerWidth};}):[];
   return {btns, vw:innerWidth};});
  console.log(width, JSON.stringify(r));
  await p.close();
}
await b.close();
