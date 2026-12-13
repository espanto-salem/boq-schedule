import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const width=Number(process.argv[2]||390);
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width,height:900,isMobile:width<700,deviceScaleFactor:1});
const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,100));}); p.on('pageerror',e=>errs.push('PE:'+String(e).slice(0,100)));
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
const read=async()=>p.evaluate(()=>{
 const el=[...document.querySelectorAll('*')].find(x=>/اتولّد \d+ علاقة/.test(x.textContent||'') && x.children.length<12);
 const txt=(el?.innerText||'').replace(/\s+/g,' ').trim();
 const rows=[...document.querySelectorAll('.boq-linkrow, .boq-relrow, .boq-rel, .boq-lkrow')].length;
 const sec=[...document.querySelectorAll('.boq-sec, .boq-card, .boq-links')].find(x=>/علاقات محتاجة مراجعة/.test(x.textContent||''));
 const secTxt=(sec?.innerText||'').replace(/\s+/g,' ').slice(0,400);
 return {gen:txt.slice(0,220), rows, secTxt};});
const boot=async()=>{await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(700);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
 const ok=await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); if(!el) return false; el.click(); return true;}); await W(1800); return ok;};
console.log('nav1',await boot());
const a=await read(); console.log('A', JSON.stringify(a));
await p.screenshot({path:`/downloads/relA-${width}.png`});
// open the review panel
const open=await p.evaluate(()=>{const el=[...document.querySelectorAll('button,a')].find(x=>/مراجعة العلاقات/.test(x.textContent||'')); if(!el) return false; el.click(); return true;}); await W(1600);
const c=await read(); console.log('C(after open)', JSON.stringify(c));
await p.screenshot({path:`/downloads/relC-${width}.png`});
// reload, no reseed
await p.reload({waitUntil:'networkidle2'}); await W(2600);
const ok2=await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); if(!el) return false; el.click(); return true;}); await W(1800);
const d=await read(); console.log('D(after reload)', JSON.stringify(d), 'same='+(JSON.stringify(a)===JSON.stringify(d)));
console.log('ERRS',errs.length,errs.slice(0,2).join(' || '));
await b.close();
