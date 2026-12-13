import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const port=process.argv[2], width=Number(process.argv[3]||390), theme=process.argv[4]||'light';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width,height:844,isMobile:width<700,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s,t)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1',t); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}), theme);
await p.goto(`http://127.0.0.1:${port}/?r=`+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2600);
const tabs=await p.evaluate(()=>{const cands=[...document.querySelectorAll('button,a,[role=tab]')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140 && q.width>30;});
 return cands.map(x=>({t:(x.textContent||'').trim().slice(0,14), cls:x.className.toString().slice(0,40)}));});
console.log('TABS',JSON.stringify(tabs));
const measure=()=>p.evaluate(()=>{const cs=document.querySelector('.boq-kpis'); if(!cs) return {none:true};
 return {main:document.querySelector('.boq-main')?.className.replace('boq-main','').trim(), n:cs.querySelectorAll('.boq-kpi').length, h:Math.round(cs.getBoundingClientRect().height),
  cards:[...cs.querySelectorAll('.boq-kpi')].map(c=>{const q=c.getBoundingClientRect(); const note=c.querySelector('.boq-kpi-note'); const lab=c.querySelector('.boq-kpi-label'); const val=c.querySelector('.boq-kpi-value');
   return {h:Math.round(q.height), over:c.scrollHeight-c.clientHeight, note:note?getComputedStyle(note).display:'-', noteH:note?Math.round(note.getBoundingClientRect().height):0, labB:lab?Math.round(lab.getBoundingClientRect().bottom-q.top):null, valT:val?Math.round(val.getBoundingClientRect().top-q.top):null, valB:val?Math.round(val.getBoundingClientRect().bottom-q.top):null};})};});
const out=[];
for (const t of ['البنود','التكلفة','الإنتاجية','الجدول','المتابعة']) {
  await p.evaluate((txt)=>{const cands=[...document.querySelectorAll('button,a,[role=tab]')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140 && q.width>30;}); const el=cands.find(x=>(x.textContent||'').includes(txt)); el&&el.click();},t);
  await W(1600);
  const m=await measure(); out.push({tab:t,...m});
  await p.screenshot({path:`/downloads/sw-${port}-${width}-${theme}-${t}.png`});
}
console.log(JSON.stringify(out));
await b.close();
