import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); localStorage.setItem('boq.gantt.fullnames.v1','1'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(2500);
const out=await p.evaluate(()=>{
 const vb=document.querySelector('button[aria-label="نوع العرض والدليل"]');
 if(!vb) return {none:true};
 const chain=[]; let e=vb;
 for(let i=0;i<5&&e;i++){ const cs=getComputedStyle(e); const r=e.getBoundingClientRect();
   chain.push({tag:e.tagName, cls:typeof e.className==='string'?e.className:'', w:Math.round(r.width), h:Math.round(r.height), disp:cs.display, ov:cs.overflow, flex:cs.flex, minw:cs.minWidth, pos:cs.position, txt:(e.textContent||'').trim().slice(0,30)});
   e=e.parentElement; }
 const zooms=document.querySelector('.gm-zooms');
 const kids=zooms?[...zooms.children].map(k=>{const r=k.getBoundingClientRect();return {cls:(k.className||'').split(' ').slice(0,3).join('.'), w:Math.round(r.width), h:Math.round(r.height), l:Math.round(r.left), t:Math.round(r.top), txt:(k.textContent||'').trim().slice(0,18)};}):[];
 const zr=zooms?zooms.getBoundingClientRect():null;
 return {chain, zoomsRect:zr?{w:Math.round(zr.width),h:Math.round(zr.height),l:Math.round(zr.left),t:Math.round(zr.top)}:null, kids};
});
console.log(JSON.stringify(out,null,1));
await b.close();
