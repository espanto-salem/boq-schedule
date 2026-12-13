import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); localStorage.setItem('boq.gantt.fullnames.v1','0'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(2200);
const info=await p.evaluate(()=>{const t=document.querySelector('.boq-gtools'); const btn=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='أسماء كاملة');
 const vg=document.querySelector('.boq-gviewtog');
 return {hasTools:!!t, toolsDisp:t?getComputedStyle(t).display:null, toolsRect:t?JSON.stringify(t.getBoundingClientRect()):null, hasBtn:!!btn, btnRect:btn?JSON.stringify(btn.getBoundingClientRect()):null,
  viewTog:vg?getComputedStyle(vg).display:null, gantt:!!document.querySelector('.boq-gantt'), rows:document.querySelectorAll('.boq-gbody .boq-glabel.is-item').length,
  pills:[...document.querySelectorAll('.boq-pills .boq-pill')].map(x=>x.textContent.trim()).slice(0,8)};});
console.log(JSON.stringify(info));
await b.close();
