import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const seed=JSON.parse(readFileSync('/tmp/p266.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true});
await p.evaluateOnNewDocument((s)=>{ try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('boq.projects.v1', s); sessionStorage.setItem('seeded','1'); } } catch(e){} }, JSON.stringify(seed));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='البنود'); t&&t.click();});await W(2200);
const openRow=async(idx)=>{await p.evaluate((i)=>{const rows=[...document.querySelectorAll('.boq-irow')].filter(r=>r.getBoundingClientRect().height>0).filter(r=>r.getAttribute('data-iid')!=='__finish'); rows[i]?.querySelector('.boq-icell.is-name')?.click();},idx);await W(700);
  await p.evaluate(()=>{const bt=document.querySelector('.boq-idetail .boq-tools button'); if(bt && !document.querySelector('.boq-idetail input[type=number]')) bt.click();});await W(600);};
// (1) اسم
await openRow(0);
await p.evaluate(()=>{const inp=[...document.querySelectorAll('.boq-idetail input[type=text]')].find(i=>(i.value||'').length>5); if(!inp) return; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(inp,'اسم-١-بعد'); inp.dispatchEvent(new Event('input',{bubbles:true}));});
await W(1200);
// (2) كمية البند التاني (خانة «الكمية» بالنص)
await p.evaluate(()=>{document.querySelector('.boq-idetail .boq-x')?.click();});await W(600);
await openRow(1);
const qtyDone=await p.evaluate(()=>{const lab=[...document.querySelectorAll('.boq-idetail label')].find(l=>/الكمية/.test(l.textContent||'')&&!/إنتاج/.test(l.textContent||''));
 const inp=lab?lab.querySelector('input'):null; if(!inp) return false; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(inp,'321'); inp.dispatchEvent(new Event('input',{bubbles:true})); inp.dispatchEvent(new Event('change',{bubbles:true})); return true;});
await W(1400);
// (3) اعتماد رابط مقترح
await p.evaluate(()=>{document.querySelector('.boq-idetail .boq-x')?.click();});await W(500);
await p.evaluate(()=>{const bt=[...document.querySelectorAll('button,a')].find(b=>(b.textContent||'').trim()==='مراجعة العلاقات'); bt&&bt.click();});await W(2500);
await p.evaluate(()=>{const el=document.querySelector('.boq-queue, .review-panel'); if(el) el.scrollIntoView({block:'start'});});await W(800);
const linkDone=await p.evaluate(()=>{const btns=[...document.querySelectorAll('button')].filter(x=>(x.textContent||'').trim()==='اعتمد' && x.getBoundingClientRect().width>0);
 if(!btns.length) return 'none'; btns[0].click(); return 'clicked';});
await W(1800);
const before=await p.evaluate(()=>{const j=JSON.parse(localStorage.getItem('boq.projects.v1')); const pr=j.list[0].project;
 const accepted=pr.items.reduce((s,i)=>s+(i.preds||[]).filter(x=>x.status==='accepted').length,0);
 return {name:pr.items.some(i=>i.name==='اسم-١-بعد'), qty:pr.items.some(i=>Math.abs((i.qty||0)-321)<0.001), accepted};});
await p.reload({waitUntil:'networkidle2'});await W(3200);
const after=await p.evaluate(()=>{const j=JSON.parse(localStorage.getItem('boq.projects.v1')); const pr=j.list[0].project;
 const accepted=pr.items.reduce((s,i)=>s+(i.preds||[]).filter(x=>x.status==='accepted').length,0);
 return {name:pr.items.some(i=>i.name==='اسم-١-بعد'), qty:pr.items.some(i=>Math.abs((i.qty||0)-321)<0.001), accepted};});
console.log(JSON.stringify({qtyDone,linkDone,before,after},null,1));
await b.close();
