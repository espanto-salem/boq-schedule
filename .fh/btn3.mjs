import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const out={};
for (const theme of ['light','dark']) {
 const p=await b.newPage(); await p.setViewport({width:1280,height:844,deviceScaleFactor:2});
 await p.evaluateOnNewDocument((s,t)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1',t); localStorage.setItem('boq.gantt.fullnames.v1','0'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}), theme);
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(700);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
 await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(1800);
 const read=async()=>p.evaluate(()=>{const btn=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='أسماء كاملة'); const s=getComputedStyle(btn); const lbl=btn.querySelector('.boq-icobtn-lbl'); const ls=getComputedStyle(lbl);
  const parse=(c)=>{const m=c.match(/[\d.]+/g).map(Number); return {r:m[0],g:m[1],b:m[2],a:m.length>3?m[3]:1};};
  let bg=parse(s.backgroundColor), el=btn.parentElement;
  while (bg.a<0.99 && el) { const e=parse(getComputedStyle(el).backgroundColor); if(e.a>0) { bg={r:e.r*e.a+bg.r*(1-e.a), g:e.g*e.a+bg.g*(1-e.a), b:e.b*e.a+bg.b*(1-e.a), a:1}; } el=el.parentElement; }
  const toCss=(c)=>`rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`;
  const lum=(c)=>{const f=(v)=>{v/=255; return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055,2.4);}; return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b);};
  const fg=parse(ls.color); const l1=lum(fg), l2=lum(bg); const cr=+(((Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)).toFixed(2));
  const q=btn.getBoundingClientRect(); return {pressed:btn.getAttribute('aria-pressed'),w:Math.round(q.width),h:Math.round(q.height),bg:toCss(bg),fg:ls.color,contrast:cr};});
 const off=await read();
 await p.screenshot({path:`/downloads/btn-${theme}-off.png`,clip:{x:520,y:8,width:340,height:64}});
 await p.evaluate(()=>{[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='أسماء كاملة').click();}); await W(900);
 const on=await read();
 await p.screenshot({path:`/downloads/btn-${theme}-on.png`,clip:{x:520,y:8,width:340,height:64}});
 const clip=await p.evaluate(()=>{const cells=[...document.querySelectorAll('.boq-gbody .boq-glabel.is-item > *')]; const v=cells.filter(c=>c.scrollHeight>c.clientHeight+1).length; const h=cells.filter(c=>c.scrollWidth>c.clientWidth+1); const wbs=[...document.querySelectorAll('.boq-gbody .boq-glabel.is-item > .boq-gnum.is-wbs')]; const worst=Math.max(0,...wbs.map(c=>c.scrollWidth-c.clientWidth)); return {total:cells.length,vert:v,horz:h.length,horzCls:[...new Set(h.map(c=>(c.className||'').toString().slice(0,18)))],wbsWorstOverflow:worst};});
 out[theme]={off,on,clip};
 await p.close();
}
console.log(JSON.stringify(out));
await b.close();
