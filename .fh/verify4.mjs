import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,110)));
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
const out={};
// البنود
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='البنود'); t&&t.click();});await W(2400);
out.items=await p.evaluate(()=>document.querySelectorAll('.boq-irow').length);
// التكلفة
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='التكلفة'); t&&t.click();});await W(2400);
out.costRows=await p.evaluate(()=>document.querySelectorAll('.boq-rows .boq-row:not(.is-head)').length);
// الجدول
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='الجدول'); t&&t.click();});await W(2400);
out.gantt=await p.evaluate(()=>document.querySelectorAll('.boq-gantt .boq-grow, .boq-gantt [data-gid]').length);
// التحليل
await p.evaluate(()=>{const m=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').includes('المزيد')); m&&m.click();});await W(800);
await p.evaluate(()=>{const btn=[...document.querySelectorAll('button,a')].find(b=>(b.textContent||'').trim()==='التحليل'); btn&&btn.click();});await W(3000);
await p.evaluate(()=>{const d=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||'')==='إغلاق'||(b.textContent||'').trim()==='×'); d&&d.click();});await W(700);
out.issues=await p.evaluate(()=>[...document.querySelectorAll('.boq-issues li')].map(li=>({t:(li.querySelector('.boq-issue-text')?.textContent||'').replace(/\s+/g,' ').slice(0,42), b:(li.querySelector('.boq-issue-acts button')?.textContent||'').trim()})));
out.score=await p.evaluate(()=>{const c=document.querySelector('.boq-scorecard'); return c?(c.innerText||'').replace(/\s+/g,' '):null;});
out.errs=errs;
console.log(JSON.stringify(out,null,1));
await b.close();
