import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,100)));
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
// (1) سطر الطابور على الجدول
const sugbar=await p.evaluate(()=>{const e=document.querySelector('.boq-sugbar'); return e?(e.innerText||'').replace(/\s+/g,' '):null;});
// (3) التحليل: الملخص + (2) راجعهم
await p.evaluate(()=>{const m=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').includes('المزيد')); m&&m.click();});await W(800);
await p.evaluate(()=>{const btn=[...document.querySelectorAll('button,a')].find(b=>(b.textContent||'').trim()==='التحليل'); btn&&btn.click();});await W(3000);
await p.evaluate(()=>{const d=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||'')==='إغلاق'||(b.textContent||'').trim()==='×'); d&&d.click();});await W(700);
const summary=await p.evaluate(()=>{const t=document.body.innerText.replace(/\s+/g,' '); const i=t.indexOf('في الجدول'); return i>=0?t.slice(i,i+170):null;});
const note=await p.evaluate(()=>{const n=[...document.querySelectorAll('.boq-note.is-err')].find(e=>/قبل الاعتماد/.test(e.innerText||'')); return n?(n.innerText||'').replace(/\s+/g,' '):null;});
const clicked=await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='راجعهم'); if(!b) return null; b.click(); return true;});
await W(2000);
const after=await p.evaluate(()=>{const on=[...document.querySelectorAll('.boq-tabbar button')].find(b=>b.className.includes('is-on')); const openRow=document.querySelector('.boq-irow.is-open'); const detail=document.querySelector('.boq-idetail');
 return {tab:on?(on.textContent||'').trim():null, openRowName:openRow?(openRow.querySelector('.boq-icell.is-name')?.textContent||'').trim().slice(0,40):null, hasDetail:!!detail};});
console.log(JSON.stringify({sugbar,summary,note,clicked,after,errs},null,1));
await b.close();
