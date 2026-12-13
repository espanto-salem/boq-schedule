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
 const dump=(el,d=0)=>{ if(!el||d>4) return null; const r=el.getBoundingClientRect(); const cs=getComputedStyle(el);
  return {tag:el.tagName.toLowerCase(), cls:(typeof el.className==='string'?el.className:'').slice(0,60), w:Math.round(r.width),h:Math.round(r.height),l:Math.round(r.left),t:Math.round(r.top), disp:cs.display, flexw:cs.flexWrap, ov:cs.overflow, kids:d<4?[...el.children].map(c=>dump(c,d+1)):null};};
 const zooms=document.querySelector('.gm-zooms');
 let bar=zooms; while(bar&&!/gm-bar|gm-tools|gm-top/.test(bar.className||'')) bar=bar.parentElement;
 return {zooms:dump(zooms), bar:dump(bar)};
});
console.log(JSON.stringify(out));
await b.close();
