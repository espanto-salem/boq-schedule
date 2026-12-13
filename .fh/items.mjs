import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const port=process.argv[2], width=Number(process.argv[3]||390), theme=process.argv[4]||'light', tag=process.argv[5]||'x';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width,height:844,isMobile:width<700,deviceScaleFactor:2});
const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,70));});
await p.evaluateOnNewDocument((s,t)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1',t); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}), theme);
await p.goto(`http://127.0.0.1:${port}/?r=`+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2600);
// click exact bottom-nav button
const clickTab=async(t)=>{const ok=await p.evaluate((txt)=>{const cands=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120 && q.width>30 && q.height>30;}); const el=cands.find(x=>(x.textContent||'').trim()===txt); if(!el) return false; el.click(); return true;},t); await W(1500); return ok;};
console.log('clicked البنود:', await clickTab('البنود'));
const m=()=>p.evaluate(()=>{const cs=document.querySelector('.boq-kpis'); const main=document.querySelector('.boq-main');
 const pills=[...document.querySelectorAll('button')].filter(x=>['يومي','أسبوعي','شهري','جانت'].includes((x.textContent||'').trim())).map(x=>(x.textContent||'').trim()+(x.className.includes('is-on')?'*':''));
 return {main:main?.className, pills, n:cs?.querySelectorAll('.boq-kpi').length,
  cards:[...(cs?.querySelectorAll('.boq-kpi')||[])].map(c=>{const q=c.getBoundingClientRect(); const note=c.querySelector('.boq-kpi-note'); const lab=c.querySelector('.boq-kpi-label'); const val=c.querySelector('.boq-kpi-value');
   return {h:Math.round(q.height), over:c.scrollHeight-c.clientHeight, note:note?getComputedStyle(note).display:'-', labB:lab?Math.round(lab.getBoundingClientRect().bottom-q.top):null, valT:val?Math.round(val.getBoundingClientRect().top-q.top):null, valB:val?Math.round(val.getBoundingClientRect().bottom-q.top):null, valF:val?getComputedStyle(val).fontSize:null};})};});
console.log(JSON.stringify(await m()));
await p.screenshot({path:`/downloads/it-${tag}-${width}-${theme}.png`,clip:undefined});
// gantt view pill if present
const gp=await p.evaluate(()=>{const el=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='جانت'); if(!el) return false; el.click(); return true;}); await W(1500);
console.log('gantt pill:',gp, JSON.stringify(await m()));
await p.screenshot({path:`/downloads/it-${tag}-${width}-${theme}-gantt.png`});
console.log('errs',errs.length);
await b.close();
