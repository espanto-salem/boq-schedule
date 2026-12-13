import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(2500);
// جرّب تحديث القواعد الجديدة لو موجود
const upd=await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/حدّث الجدول بالقواعد/.test(x.textContent||'')); if(b){b.click(); return true;} return false;});
await W(4000);
const after=await p.evaluate((upd)=>{
  const lib=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}');
  const prj=(lib.list||[]).find(e=>e.id===(lib.current||'l1'))?.project||{};
  let sug=0,acc=0,file=0,tot=0;
  (prj.items||[]).forEach(it=>(it.preds||[]).forEach(pr=>{tot++; if(pr.status==='suggested'||pr.status==='proposed')sug++; else if(pr.status==='accepted')acc++; else file++;}));
  return {upd, preds:{tot,sug,acc,file}, toast:(document.querySelector('.boq-toast')?.innerText||'').slice(0,200)};
}, upd);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='مراجعة العلاقات')?.click();}); await W(2000);
const panel=await p.evaluate(()=>{const c=document.querySelector('.boq-callout'); return {text:(c?.innerText||'').slice(0,900), btns:[...new Set([...(c?c.querySelectorAll('button'):[])].map(b=>(b.textContent||'').trim()))].slice(0,20)};});
console.log(JSON.stringify({after,panel},null,1));
await b.close();
