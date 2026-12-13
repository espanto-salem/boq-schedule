import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const out={};
for (const theme of ['light','dark']) {
 const p=await b.newPage(); await p.setViewport({width:1280,height:844,deviceScaleFactor:2});
 await p.evaluateOnNewDocument((s,t)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1',t); localStorage.setItem('boq.gantt.fullnames.v1','0'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}), theme);
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
 for (let i=0;i<6;i++) { await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(1500); const ok=await p.evaluate(()=>!!document.querySelector('.boq-gbody .boq-glabel.is-item')); if(ok) break; }
 const has=await p.evaluate(()=>!!document.querySelector('.boq-gbody .boq-glabel.is-item'));
 const offShot=async()=>{const q=await p.evaluate(()=>{const btn=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='أسماء كاملة'); if(!btn) return null; const r=btn.getBoundingClientRect(); return {x:Math.max(0,Math.round(r.x-16)),y:Math.max(0,Math.round(r.y-10)),w:Math.round(r.width+32),h:Math.round(r.height+20)};}); if(q) await p.screenshot({path:`/downloads/btn-${theme}-${await p.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='أسماء كاملة').getAttribute('aria-pressed'))}.png`,clip:{x:q.x,y:q.y,width:q.w,height:q.h}});};
 await offShot();
 await p.evaluate(()=>{[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='أسماء كاملة')?.click();}); await W(900);
 await offShot();
 const clip=await p.evaluate(()=>{const cells=[...document.querySelectorAll('.boq-gbody .boq-glabel.is-item > *')]; const v=cells.filter(c=>c.scrollHeight>c.clientHeight+1); const h=cells.filter(c=>c.scrollWidth>c.clientWidth+1); const wbs=[...document.querySelectorAll('.boq-gbody .boq-glabel.is-item > .boq-gnum.is-wbs')]; return {total:cells.length,vert:v.length,vertCls:[...new Set(v.map(c=>(c.className||'').toString().slice(0,18)))],horz:h.length,horzCls:[...new Set(h.map(c=>(c.className||'').toString().slice(0,18)))],wbsWorst:Math.max(0,...wbs.map(c=>c.scrollWidth-c.clientWidth))};});
 out[theme]={ganttLoaded:has,clip};
 await p.close();
}
console.log(JSON.stringify(out));
await b.close();
