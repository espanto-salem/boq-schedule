import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:950});
const lib={current:'a',list:[{id:'a',name:'مشروع أ',project:proj},{id:'b',name:'مشروع ب',project:{...proj,name:'ب'}}]};
await p.evaluateOnNewDocument((s)=>{try{ if(!localStorage.getItem('__sd')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('__sd','1'); } }catch(e){}},JSON.stringify(lib));
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(1000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1800);
// تغيير مباشر في التخزين من نفس التاب (مفيش storage event) — بيحاكي كتابة تاب تاني وصلت متأخر
await p.evaluate(()=>{const l=JSON.parse(localStorage.getItem('boq.projects.v1')); l.list=l.list.filter(x=>x.id!=='b'); localStorage.setItem('boq.projects.v1', JSON.stringify(l));});
// دلوقتي نعمل تعديل في التطبيق — المفروض يترفض ويطلع تحذير
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/تغيير اسم المشروع/.test(x.textContent||'')); b&&b.click();});
await W(600);
await p.evaluate(()=>{const i=document.querySelector('input[aria-label="اسم المشروع"]'); if(!i) return; i.focus(); const s=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; s.call(i,'اسم جديد'); i.dispatchEvent(new Event('input',{bubbles:true})); i.blur();});
await W(2500);
const out=await p.evaluate(()=>{
  const l=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}');
  const t=document.body.innerText; const i=t.indexOf('مش محفوظ');
  return {stored:(l.list||[]).map(x=>x.name), msg:i>=0?t.slice(Math.max(0,i-160),i+40).replace(/\n/g,' | '):null};
});
console.log(JSON.stringify(out,null,1));
await p.screenshot({path:'/downloads/conflict.png'});
await b.close();
