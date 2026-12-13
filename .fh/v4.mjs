import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const mk=async(width,theme='light')=>{const p=await b.newPage(); await p.setViewport({width,height:900,isMobile:width<700,deviceScaleFactor:1});
 await p.evaluateOnNewDocument((s,t)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1',t); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}), theme);
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(700);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400); return p;};
const tab=async(p,t)=>{await p.evaluate((txt)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()===txt); el&&el.click();},t); await W(1500);};
for (const [w,th] of [[390,'light'],[360,'dark']]) {
 const p=await mk(w,th); await tab(p,'المتابعة');
 const d=await p.evaluate(()=>{const el=document.querySelector('.boq-delay-add'); const q=el.getBoundingClientRect();
  const kids=[...el.querySelectorAll('input,select,textarea,button,.boq-datef')].map(k=>{const r=k.getBoundingClientRect(); return {tag:k.tagName,w:Math.round(r.width),x:Math.round(r.x),right:Math.round(r.right)};});
  return {w:Math.round(q.width),x:Math.round(q.x),right:Math.round(q.right),vw:innerWidth,ovfX:document.documentElement.scrollWidth>innerWidth+1,kids, bad:kids.filter(k=>k.x<0||k.right>innerWidth+1)};});
 console.log('DELAY',w,th,JSON.stringify(d));
 await p.screenshot({path:`/downloads/v4-delay-${w}-${th}.png`}); await p.close();
}
const p=await mk(1280); await tab(p,'الإنتاجية');
console.log('HINT1280', JSON.stringify(await p.evaluate(()=>{const el=[...document.querySelectorAll('.boq-cellhint')].slice(0,3).map(e=>{const q=e.getBoundingClientRect(); return {t:(e.textContent||'').trim().slice(0,14),w:Math.round(q.width),h:Math.round(q.height)};}); return el;})));
await p.screenshot({path:'/downloads/v4-prod-1280.png',clip:{x:400,y:420,width:520,height:120}});
await p.close(); await b.close();
