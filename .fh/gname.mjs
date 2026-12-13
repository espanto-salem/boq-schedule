import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:900});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2600);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(2200);
const r=await p.evaluate(()=>{const g=document.querySelector('.boq-gantt'); const nm=document.querySelector('.boq-gname');
 const cells=[...document.querySelectorAll('.boq-gname')]; const longest=cells.map(c=>(c.textContent||'').trim()).sort((a,b)=>b.length-a.length)[0]||'';
 const lc=cells.find(c=>(c.textContent||'').trim()===longest);
 const cs=lc?getComputedStyle(lc):null; const q=lc?lc.getBoundingClientRect():null;
 return {nameVar:g?getComputedStyle(g).getPropertyValue('--boq-name').trim():null, cellW:q?Math.round(q.width):null, cellH:q?Math.round(q.height):null,
  clamp:cs?cs.webkitLineClamp:null, ellipsis:cs?cs.textOverflow:null, longestLen:longest.length, hasEllipsisChar:/…/.test(longest.slice(-3)), scrolled:lc?lc.scrollHeight>lc.clientHeight+2:null};});
console.log(JSON.stringify(r));
await p.screenshot({path:'/downloads/gname-1280.png',clip:{x:0,y:200,width:700,height:320}});
await b.close();
