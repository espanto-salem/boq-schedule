import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/p266.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true});
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2300);
const grab=async(label)=>{const r=await p.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>/^تحديث$|تحديث/.test((b.textContent||'').trim())).map(b=>{const q=b.getBoundingClientRect(); return {t:(b.textContent||'').trim().slice(0,20), w:Math.round(q.width), h:Math.round(q.height), cls:b.className, vis:q.width>0};}));console.log(label, JSON.stringify(r));};
await grab('schedule');
for (const tab of ['التكلفة','التحليل','المتابعة','الجدول']){
  const ok=await p.evaluate((t)=>{const btn=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()===t); if(btn){btn.click(); return true;} return false;},tab);
  if(!ok){ await p.evaluate(()=>{const m=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').includes('المزيد')); m&&m.click();}); await W(800); await p.evaluate((t)=>{const btn=[...document.querySelectorAll('button,a')].find(b=>(b.textContent||'').trim()===t); btn&&btn.click();},tab); }
  await W(2200); await grab(tab);
}
await b.close();
