import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:900,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); localStorage.setItem('boq.gantt.fullnames.v1','0'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
for (let i=0;i<6;i++){ await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(1500); if(await p.evaluate(()=>!!document.querySelector('.boq-gbody .boq-glabel.is-item'))) break; }
const el=await p.$('.boq-gtools'); if(!el) { console.log('no-tools'); } else { await el.screenshot({path:'/downloads/names-off.png'}); }
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='أسماء كاملة')?.click();}); await W(900);
const el2=await p.$('.boq-gtools'); if(el2) await el2.screenshot({path:'/downloads/names-on.png'});
console.log('done');
await b.close();
