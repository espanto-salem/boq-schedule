import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync(process.env.DATA||'/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const out={};
// mobile pass
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true});
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(x=>(x.textContent||'').trim()==='الجدول'); t&&t.click();});await W(2600);
out.pill=await p.evaluate(()=>{const e=document.querySelector('.boq-sugpill'); return e?(e.textContent||'').trim().replace(/\s+/g,' '):null;});
out.queue=await p.evaluate(async()=>{const e=document.querySelector('.boq-sugpill'); e&&e.click(); await new Promise(r=>setTimeout(r,900)); const h=document.querySelector('.boq-queue-head'); return h?(h.textContent||'').trim().replace(/\s+/g,' ').slice(0,90):null;});
// analysis
await p.evaluate(()=>{const m=[...document.querySelectorAll('.boq-tabbar button')].find(x=>/المزيد/.test(x.textContent||'')); m&&m.click();});await W(600);
await p.evaluate(()=>{const im=[...document.querySelectorAll('.boq-menu button,[role=menu] button')].filter(x=>(x.textContent||'').trim()==='التحليل'); im[0]&&im[0].click();});await W(2800);
out.analysis=await p.evaluate(()=>[...document.querySelectorAll('.boq-main *')].filter(e=>!e.children.length&&/قرار/.test(e.textContent||'')).slice(0,4).map(e=>(e.textContent||'').trim().replace(/\s+/g,' ').slice(0,70)));
out.analysisTouch=await p.evaluate(()=>{const bad=[...document.querySelectorAll('.boq-main button,.boq-main a,.boq-main select,.boq-main summary')].map(e=>({e,r:e.getBoundingClientRect()})).filter(({r})=>r.height>0&&(r.height<43.5||r.width<43.5)).map(({e,r})=>({c:(e.className||e.tagName).toString().slice(0,26),t:(e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,16),w:Math.round(r.width),h:Math.round(r.height)})); return bad.slice(0,10);});
await p.close();
// desktop pass
const d=await b.newPage(); await d.setViewport({width:1200,height:900});
await d.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await d.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await d.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await d.evaluate(()=>{const t=[...document.querySelectorAll('.boq-side button, .boq-nav button, .boq-tabbar button, a')].find(x=>(x.textContent||'').trim()==='الجدول'); t&&t.click();});await W(2600);
out.bar=await d.evaluate(()=>{const e=document.querySelector('.boq-sugbar'); return e?(e.textContent||'').trim().replace(/\s+/g,' ').slice(0,120):null;});
out.exportModal=await d.evaluate(async()=>{const b=[...document.querySelectorAll('button')].find(x=>/تصدير/.test(x.textContent||'')); b&&b.click(); await new Promise(r=>setTimeout(r,900)); const m=[...document.querySelectorAll('.boq-modal *')].filter(e=>!e.children.length&&/قرار/.test(e.textContent||'')).slice(0,2).map(e=>(e.textContent||'').trim().replace(/\s+/g,' ').slice(0,70)); const x=document.querySelector('.boq-modal .boq-x'); x&&x.click(); return m;});
console.log(JSON.stringify(out,null,1));
await b.close();
