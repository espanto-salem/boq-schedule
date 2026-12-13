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
// افتح بند فيه «اقتراح تلقائي»
const opened=await p.evaluate(()=>{const rows=[...document.querySelectorAll('.boq-irow')].filter(r=>r.getBoundingClientRect().height>0).filter(r=>r.getAttribute('data-iid')!=='__finish');
 for (const r of rows.slice(0,8)) { r.querySelector('.boq-icell.is-name')?.click(); return r.getAttribute('data-iid'); } return null;});
await W(900);
const chips=await p.evaluate(()=>[...document.querySelectorAll('.boq-idetail button')].map(b=>(b.textContent||'').trim()).slice(0,8));
// دوس «اقتراح تلقائي» لو موجود
const clicked=await p.evaluate(()=>{const b=[...document.querySelectorAll('.boq-idetail button')].find(x=>/اقتراح تلقائي/.test(x.textContent||'')); if(!b) return false; b.click(); return true;});
await W(1200);
const applied=await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/^طبّق$|طبّق الاقتراح|طبّق/.test((x.textContent||'').trim())); if(!b) return null; const t=(b.textContent||'').trim(); b.click(); return t;});
await W(2000);
const before=await p.evaluate(()=>{const j=JSON.parse(localStorage.getItem('boq.projects.v1')); const pr=j.list[0].project; return pr.items.map(i=>[i.id,i.prod,i.crew]).slice(0,3);});
await p.reload({waitUntil:'networkidle2'});await W(3000);
const after=await p.evaluate(()=>{const j=JSON.parse(localStorage.getItem('boq.projects.v1')); const pr=j.list[0].project; return pr.items.map(i=>[i.id,i.prod,i.crew]).slice(0,3);});
console.log(JSON.stringify({opened,chips,clicked,applied,before,after},null,1));
await b.close();
