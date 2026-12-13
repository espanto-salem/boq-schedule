import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:900,deviceScaleFactor:1});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(700);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(2000);
console.log(JSON.stringify(await p.evaluate(()=>{
 const cands=[...document.querySelectorAll('*')].filter(e=>e.children.length===0 && (e.textContent||'').length>60);
 const top=cands.slice(0,6).map(e=>{const q=e.getBoundingClientRect(); const cs=getComputedStyle(e); return {tag:e.tagName,cls:e.className.toString().slice(0,34),w:Math.round(q.width),sw:e.scrollWidth,cw:e.clientWidth,len:(e.textContent||'').length, clamp:cs.webkitLineClamp, ov:cs.overflow, ws:cs.whiteSpace, txt:(e.textContent||'').trim().slice(0,40)};});
 return {n:cands.length, top};}),null,0));
await b.close();
