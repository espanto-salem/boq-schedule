import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='البنود'); t&&t.click();});await W(2800);
const pre=await p.evaluate(()=>{const rows=[...document.querySelectorAll('.boq-irow')].filter(r=>r.getBoundingClientRect().height>0); return rows.map(r=>({t:Math.round(r.getBoundingClientRect().top),b:Math.round(r.getBoundingClientRect().bottom),h:Math.round(r.getBoundingClientRect().height),c:r.className.includes('is-crit'),txt:(r.textContent||'').replace(/\s+/g,' ').slice(0,40)})).slice(0,4);});
// دوس على اسم البند التاني (تسليم المشروع)
await p.evaluate(()=>{const rows=[...document.querySelectorAll('.boq-irow')].filter(r=>r.getBoundingClientRect().height>0); const c=rows[1]?.querySelector('.boq-icell.is-name'); c&&c.click();});await W(1300);
const sheet=await p.evaluate(()=>{const e=document.querySelector('.boq-idetail'); if(!e) return null; const ed=e.querySelector('.boq-editor');
  return {readMode: ed?ed.className.includes('is-read'):null, inputs:e.querySelectorAll('input,select,textarea').length,
   head:(e.querySelector('.boq-editor-head strong')?.textContent||'').trim().slice(0,70),
   grid:(e.querySelector('.boq-readgrid')?.innerText||'').replace(/\s+/g,' ').slice(0,140),
   btn:(e.querySelector('.boq-tools button')?.textContent||'').trim()};});
await p.evaluate(()=>{document.querySelector('.boq-idetail')?.scrollIntoView({block:'center'});});await W(600);
await p.screenshot({path:'/downloads/v390-16-itemread.png'});
const after=await p.evaluate(()=>{const bt=document.querySelector('.boq-idetail .boq-tools button'); bt&&bt.click(); return null;});
await W(1000);
const post=await p.evaluate(()=>({inputs:document.querySelectorAll('.boq-idetail input,.boq-idetail select').length, readMode:(document.querySelector('.boq-idetail .boq-editor')?.className||'')}));
console.log(JSON.stringify({pre,sheet,post},null,1));
await b.close();
