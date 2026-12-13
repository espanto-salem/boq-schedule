import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,120)));
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('boq.backup.20240101','{"old":1}'); localStorage.setItem('boq.backup.old2','{"old":2}');}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
const bar=await p.evaluate(()=>{const t=document.body.innerText; return {oldBar:/نسخ احتياطي قديمة/.test(t), btn:/امسح البيانات القديمة/.test(t)};});
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='البنود'); t&&t.click();});await W(2500);
const geo=await p.evaluate(()=>{
  const rows=[...document.querySelectorAll('.boq-irow')];
  const r0=rows[0]?.getBoundingClientRect(); const nav=document.querySelector('.boq-tabbar')?.getBoundingClientRect();
  return {n:rows.length, first:r0?{top:Math.round(r0.top),bottom:Math.round(r0.bottom),h:Math.round(r0.height),crit:rows[0].className.includes('is-crit')}:null, navTop:nav?Math.round(nav.top):null};
});
// دوس على الاسم
await p.evaluate(()=>{const c=document.querySelector('.boq-irow .boq-icell.is-name'); c&&c.click();});await W(1200);
const sheet=await p.evaluate(()=>{
  const e=document.querySelector('.boq-idetail'); if(!e) return null;
  const ed=e.querySelector('.boq-editor');
  return {open:true, readMode: ed?ed.className.includes('is-read'):null, inputs:e.querySelectorAll('input,select,textarea').length,
    name:(e.querySelector('.boq-editor-head strong')?.textContent||'').slice(0,60), btn:(e.querySelector('.boq-tools button')?.textContent||'').trim()};
});
await p.screenshot({path:'/downloads/v390-16-itemread.png'});
const edit=await p.evaluate(()=>{const bt=document.querySelector('.boq-idetail .boq-tools button'); bt&&bt.click(); return true;});
await W(900);
const after=await p.evaluate(()=>({inputs:document.querySelectorAll('.boq-idetail input,.boq-idetail select').length, head:(document.querySelector('.boq-idetail .boq-editor-head strong')?.textContent||'').slice(0,40)}));
console.log(JSON.stringify({bar,geo,sheet,after,errs},null,1));
await b.close();
