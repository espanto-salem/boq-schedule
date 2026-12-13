import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
// 390 drawer
let p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:1});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
const before=await p.evaluate(()=>{const s=document.querySelector('.boq-side'); const r=document.querySelector('.boq-railbtn'); return {side:s?{x:Math.round(s.getBoundingClientRect().x),w:Math.round(s.getBoundingClientRect().width),cls:s.className}:null, rail:r?{x:Math.round(r.getBoundingClientRect().x),w:Math.round(r.getBoundingClientRect().width),h:Math.round(r.getBoundingClientRect().height),cls:r.className}:null, selVisible:!!document.querySelector('.boq-side-proj select')&&document.querySelector('.boq-side-proj select').getBoundingClientRect().width>0};});
const clicked=await p.evaluate(()=>{const r=document.querySelector('.boq-railbtn'); if(!r) return 'norail'; r.click(); return 'ok';});
await W(900);
const after=await p.evaluate(()=>{const s=document.querySelector('.boq-side'); return {side:s?{x:Math.round(s.getBoundingClientRect().x),w:Math.round(s.getBoundingClientRect().width),cls:s.className}:null, selVisible:!!document.querySelector('.boq-side-proj select')&&document.querySelector('.boq-side-proj select').getBoundingClientRect().width>0};});
console.log('DRAWER before',JSON.stringify(before)); console.log('DRAWER clicked='+clicked,'after',JSON.stringify(after));
await p.screenshot({path:'/downloads/drawer-390.png'});
await p.close();
// 1024 delay form
p=await b.newPage(); await p.setViewport({width:1024,height:900,deviceScaleFactor:1});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='المتابعة'); el&&el.click();}); await W(1800);
console.log('1024 follow', JSON.stringify(await p.evaluate(()=>{const f=document.querySelector('.boq-delay-add'); const det=[...document.querySelectorAll('details')].map(d=>({sum:(d.querySelector('summary')?.textContent||'').trim().slice(0,40),open:d.open,hasDelay:!!d.querySelector('.boq-delay-add')}));
 return {hasForm:!!f, dets:det.slice(0,6)};})));
await b.close();
