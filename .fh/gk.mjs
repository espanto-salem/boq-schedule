import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const port=process.argv[2], width=Number(process.argv[3]||390), theme=process.argv[4]||'light';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width,height:844,isMobile:width<700,deviceScaleFactor:2});
const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,80));});
await p.evaluateOnNewDocument((s,t)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1',t); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}), theme);
await p.goto(`http://127.0.0.1:${port}/?r=`+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2600);
const nav=async(txt)=>{await p.evaluate((t)=>{const el=[...document.querySelectorAll('button,a,[role=tab]')].find(x=>(x.textContent||'').trim()===t||(x.textContent||'').includes(t)); el&&el.click();},txt); await W(1400);};
const kpis=()=>p.evaluate(()=>{const cs=document.querySelector('.boq-kpis'); if(!cs) return {none:true};
 return {cls:cs.className, h:Math.round(cs.getBoundingClientRect().height), cards:[...cs.querySelectorAll('.boq-kpi')].map(c=>{const q=c.getBoundingClientRect(); const note=c.querySelector('.boq-kpi-note'); const lab=c.querySelector('.boq-kpi-label'); const val=c.querySelector('.boq-kpi-value');
  return {h:Math.round(q.height), ch:c.clientHeight, sh:c.scrollHeight, over:c.scrollHeight-c.clientHeight, noteDisplay:note?getComputedStyle(note).display:'none', noteH:note?Math.round(note.getBoundingClientRect().height):0, labBottom:lab?Math.round(lab.getBoundingClientRect().bottom-q.top):null, valTop:val?Math.round(val.getBoundingClientRect().top-q.top):null};})};});
// Gantt tab
await nav('الجدول'); const g=await kpis();
await p.screenshot({path:`/downloads/gk-${port}-${width}-${theme}-gantt.png`});
// items tab + gap
await nav('البنود'); await W(600);
const gap=await p.evaluate(()=>{const all=[...document.querySelectorAll('div,section')]; const card=all.find(x=>/قواعد الجدولة اتجدت/.test(x.textContent||'') && x.textContent.length<400); const cap=all.find(x=>/الحساب كله على جهازك/.test(x.textContent||'') && x.textContent.length<300);
 if(!card||!cap) return {found:false};
 const cr=card.getBoundingClientRect(), pr=cap.getBoundingClientRect();
 return {found:true, cardBottom:Math.round(cr.bottom), capTop:Math.round(pr.top), gap:Math.round(pr.top-cr.bottom), cardH:Math.round(cr.height), capTag:cap.tagName+'.'+cap.className};});
await p.screenshot({path:`/downloads/gk-${port}-${width}-${theme}-items.png`});
console.log(JSON.stringify({port,width,theme,errs:errs.length,gantt:g,gap}));
await b.close();
