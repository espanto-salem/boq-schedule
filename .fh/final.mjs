import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/p266.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,100)));
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2300);
const out={};
// 4) زرار تحديث
out.verupd=await p.evaluate(()=>{const b=document.querySelector('.boq-verupd'); if(!b) return null; const q=b.getBoundingClientRect(); return {w:Math.round(q.width),h:Math.round(q.height)};});
// 1) التحليل: كارت الدرجة أول حاجة
await p.evaluate(()=>{const m=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').includes('المزيد')); m&&m.click();});await W(900);
await p.evaluate(()=>{const btn=[...document.querySelectorAll('button,a')].find(b=>(b.textContent||'').trim()==='التحليل'); btn&&btn.click();});await W(3200);
await p.evaluate(()=>{const d=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||'')==='إغلاق'||(b.textContent||'').trim()==='×'); d&&d.click();});await W(900);
out.score=await p.evaluate(()=>{const c=document.querySelector('.boq-scorecard'); if(!c) return null; const q=c.getBoundingClientRect(); return {top:Math.round(q.top),bottom:Math.round(q.bottom),txt:(c.innerText||'').replace(/\s+/g,' '),inFirstScreen:q.bottom<=844};});
await p.screenshot({path:'/downloads/v390-24-analysis-score.png'});
// 2) الطابور/المراجعة
await p.evaluate(()=>{const m=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').includes('المزيد')); m&&m.click();});await W(800);
await p.evaluate(()=>{const btn=[...document.querySelectorAll('button,a')].find(b=>(b.textContent||'').trim()==='المتابعة'); btn&&btn.click();});await W(3000);
out.queue=await p.evaluate(()=>{const h=document.querySelector('.boq-queue-head'); const t=document.body.innerText.replace(/\s+/g,' '); const i=t.indexOf('مانع'); return {head:h?(h.innerText||'').replace(/\s+/g,' '):null, around:i>=0?t.slice(Math.max(0,i-90),i+120):null};});
// 3) البنود: 3 سطور + ارتفاع الصف
await p.evaluate(()=>{const m=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').includes('المزيد')); m&&m.click();});await W(800);
await p.evaluate(()=>{const btn=[...document.querySelectorAll('.boq-tabbar button,button,a')].find(b=>(b.textContent||'').trim()==='البنود'); btn&&btn.click();});await W(2800);
out.items=await p.evaluate(()=>{const rows=[...document.querySelectorAll('.boq-irow')].filter(r=>r.getBoundingClientRect().height>0);
  const hs=rows.map(r=>Math.round(r.getBoundingClientRect().height));
  const b=rows[0]?.querySelector('.boq-icell.is-name b'); const cs=b?getComputedStyle(b):null;
  return {n:rows.length, maxH:Math.max(...hs), firstH:hs[0], clamp:cs?cs.webkitLineClamp:null, clipped:rows.filter(r=>{const x=r.querySelector('.boq-icell.is-name b'); return x&&x.scrollHeight>x.clientHeight+1;}).length};});
await p.screenshot({path:'/downloads/v390-25-items3lines.png'});
out.errs=errs;
console.log(JSON.stringify(out,null,1));
await b.close();
