import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync(process.env.DATA||'/tmp/p266.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true});
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await p.evaluate(()=>{const m=[...document.querySelectorAll('.boq-tabbar button')].find(b=>/المزيد/.test(b.textContent||'')); m&&m.click();});await W(700);
await p.evaluate(()=>{const im=[...document.querySelectorAll('.boq-menu button,[role=menu] button')].filter(b=>(b.textContent||'').trim()==='التحليل'); im[0]&&im[0].click();});await W(4500);
const an=await p.evaluate(()=>{
  const empty=document.querySelector('.boq-dash-empty');
  const ap=document.querySelector('.boq-approve');
  return {summary: empty?(empty.innerText||'').replace(/\s+/g,' ').slice(0,160):null,
    approve: ap?(ap.innerText||'').replace(/\s+/g,' ').slice(0,160):null};
});
// export modal
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='الجدول'); t&&t.click();});await W(2500);
const ex=await p.evaluate(async()=>{const b=[...document.querySelectorAll('button')].find(x=>/^تصدير/.test((x.textContent||'').trim())); if(!b) return null; b.click(); await new Promise(r=>setTimeout(r,900)); const t=[...document.querySelectorAll('.boq-modal *')].map(e=>(e.innerText||'').trim()).filter(s=>/قرار/.test(s)).slice(0,1); const x=document.querySelector('.boq-modal .boq-x'); x&&x.click(); return t;});
console.log(JSON.stringify({an,ex},null,1));
await b.close();
