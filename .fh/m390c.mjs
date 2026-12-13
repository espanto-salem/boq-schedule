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
// افتح الأكورديون اللي فيه الجدول
for (let i=0;i<4;i++){ await p.evaluate(()=>{document.querySelectorAll('details.boq-mobacc').forEach(d=>{ if(!d.open && /الجدول|قائمة|مهام|رسم/.test(d.textContent||'')) d.open=true; });}); await W(600); if(await p.evaluate(()=>document.querySelectorAll('.boq-glrow').length>0)) break; }
const base=await p.evaluate(()=>({list:document.querySelectorAll('.boq-glrow').length, btn:(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')==='أسماء كاملة'); if(!b) return null; const q=b.getBoundingClientRect(); return {w:Math.round(q.width),h:Math.round(q.height)};})(), clip:[...document.querySelectorAll('.boq-glname')].filter(n=>n.scrollHeight>n.clientHeight+1).length, total:document.querySelectorAll('.boq-glname').length}));
// كل البنود عشان أطول اسم
await p.evaluate(()=>{[...document.querySelectorAll('.boq-glist .boq-gtool')].find(b=>b.textContent.trim()==='كل البنود')?.click();}); await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')==='أسماء كاملة')?.click();}); await W(900);
const after=await p.evaluate(()=>{const rows=[...document.querySelectorAll('.boq-glrow')]; const names=rows.map(r=>({n:r.querySelector('.boq-glname'),r})); const longest=names.reduce((a,b)=>((b.n.textContent||'').length>(a.n.textContent||'').length?b:a),names[0]);
 const btn=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')==='أسماء كاملة'); const q=btn.getBoundingClientRect();
 longest.r.scrollIntoView({block:'center'});
 return {btn:{w:Math.round(q.width),h:Math.round(q.height),pressed:btn.getAttribute('aria-pressed')}, clip:[...document.querySelectorAll('.boq-glname')].filter(n=>n.scrollHeight>n.clientHeight+1).length, total:document.querySelectorAll('.boq-glname').length, longestLen:(longest.n.textContent||'').length, ell:/…/.test(longest.n.textContent||''), rowH:Math.round(longest.r.getBoundingClientRect().height), nameH:Math.round(longest.n.getBoundingClientRect().height)};});
await W(500);
await p.screenshot({path:'/downloads/mobile-fullnames-390.png'});
console.log(JSON.stringify({base,after}));
await b.close();
