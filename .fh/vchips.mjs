import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const runs=[[360,'light'],[390,'light'],[390,'dark'],[390,'blue'],[390,'earth'],[1280,'light'],[1280,'dark']];
for (const [width,theme] of runs) {
 const p=await b.newPage(); await p.setViewport({width,height:844,isMobile:width<700,deviceScaleFactor:2});
 const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,60));});
 await p.evaluateOnNewDocument((s,t)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1',t); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}), theme);
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
 await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(1700);
 const r=await p.evaluate(()=>{const cs=document.querySelector('.boq-kpis');
  const cards=[...cs.querySelectorAll('.boq-kpi')].map(c=>{const q=c.getBoundingClientRect(); const g=(s)=>{const e=c.querySelector(s); if(!e) return null; const r=e.getBoundingClientRect(); const st=getComputedStyle(e); return {t:Math.round(r.top-q.top), b:Math.round(r.bottom-q.top), h:Math.round(r.height), disp:st.display};};
   const lab=g('.boq-kpi-label'), val=g('.boq-kpi-value'), note=g('.boq-kpi-note');
   const bad=[]; if(lab&&val&&lab.b>val.t+1) bad.push('label/value overlap'); if(val&&note&&note.disp!=='none'&&val.b>note.t+1) bad.push('value/note overlap'); if(val&&val.b>Math.round(q.height)) bad.push('value past card'); if(note&&note.disp!=='none'&&note.b>Math.round(q.height)) bad.push('note past card');
   return {w:Math.round(q.width), h:Math.round(q.height), over:c.scrollHeight-c.clientHeight, lab, val, note, bad};});
  return {sw:document.documentElement.scrollWidth, vw:innerWidth, n:cards.length, cards};});
 const allbad=r.cards.flatMap(c=>c.bad);
 console.log(width,theme,'overflowX='+(r.sw>r.vw),'cards='+r.n,'heights='+r.cards.map(c=>c.h).join(','),'notes='+r.cards.map(c=>c.note?c.note.disp:'-').join(','),'BAD='+(allbad.length?allbad.join('|'):'none'),'errs='+errs.length);
 await p.screenshot({path:`/downloads/vc-${width}-${theme}-gantt.png`,clip:{x:0,y:150,width:width,height:width<700?300:260}});
 await p.close();
}
await b.close();
