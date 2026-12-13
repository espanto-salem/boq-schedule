import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:900,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2600);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(2200);
const d=await p.evaluate(()=>{const g=document.querySelector('.boq-gantt'); if(!g) return {none:true};
 const row=g.querySelector('.boq-grow, .boq-glabel.is-item'); if(row) row.scrollIntoView({block:'center'});
 const cells=[...g.querySelectorAll('.boq-gname')].filter(c=>c.getBoundingClientRect().width>100);
 const longest=cells.map(c=>({c,t:(c.textContent||'').trim()})).sort((a,b)=>b.t.length-a.t.length)[0];
 const cs=longest?getComputedStyle(longest.c):null; const q=longest?longest.c.getBoundingClientRect():null;
 return {nameVar:getComputedStyle(g).getPropertyValue('--boq-name').trim(), n:cells.length,
  cell:{w:q?Math.round(q.width):null,h:q?Math.round(q.height):null}, clamp:cs?cs.webkitLineClamp:null, to:cs?cs.textOverflow:null,
  len:longest?longest.t.length:0, clipped:longest?longest.c.scrollHeight>longest.c.clientHeight+2:null, ellipsisChar:longest?/…$/.test(longest.t):null};});
console.log(JSON.stringify(d));
await p.screenshot({path:'/downloads/gname2-1280.png',clip:{x:0,y:150,width:1280,height:420}});
await b.close();
