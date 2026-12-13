import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const lib={current:'a',list:[{id:'a',name:'مشروع أ',project:proj},{id:'b',name:'مشروع اختبار',project:{...proj,name:'اختبار'}}]};
const seed=JSON.stringify(lib);
async function openTab(first){
  const p=await b.newPage(); await p.setViewport({width:1280,height:950});
  if(first) await p.evaluateOnNewDocument((s)=>{try{ if(!localStorage.getItem('__sd')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('__sd','1'); } }catch(e){}},seed);
  await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(1000);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1800);
  return p;
}
const t1=await openTab(true);
const t2=await openTab(false);
const names=(pg=t2)=>pg.evaluate(()=>{const l=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}'); return (l.list||[]).map(x=>x.name);});
// في التاب الجديد: امسح «مشروع اختبار»
await t2.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/مكتبة المشاريع/.test(x.textContent||'')); b&&b.click()});await W(1200);
await t2.evaluate(()=>{const rows=[...document.querySelectorAll('.boq-librow')]; const row=rows.find(r=>/اختبار/.test(r.textContent||''))||rows[1]; const btn=row&&[...row.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='مسح'); btn&&btn.click();});
await W(1500);
await t2.evaluate(()=>{const m=[...document.querySelectorAll('.boq-modal-back')].find(x=>/هتمسح/.test(x.innerText||'')); const btn=m&&[...m.querySelectorAll('button')].find(x=>/أيوه، امسح/.test(x.textContent||'')); btn&&btn.click();});
await W(1500);
const afterDelete=await names(t2);
// التاب القديم: عدّل اسم المشروع (ده بيعمل pending write) — المفروض يترفض لأنه بقى قديم
const t1ListBefore=await t1.evaluate(()=>[...document.querySelectorAll('.boq-side select option')].map(o=>o.textContent.trim()));
const rename=await t1.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/تغيير اسم المشروع/.test(x.textContent||'')); if(!b) return 'nobtn'; b.click(); return 'ok';});
await W(700);
const typed=await t1.evaluate(()=>{const i=document.querySelector('input[aria-label="اسم المشروع"]'); if(!i) return 'noinput'; i.focus(); const setter=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; setter.call(i,'مشروع أ معدّل'); i.dispatchEvent(new Event('input',{bubbles:true})); i.blur(); return 'typed';});
await W(2000);
const afterOldTabEdit=await names(t2);
const t1Msg=await t1.evaluate(()=>{const t=document.body.innerText; const i=t.indexOf('مش محفوظ'); return i>=0? t.slice(Math.max(0,i-120), i+60).replace(/\n/g,' | ') : null;});
// اقفل التاب القديم
await t1.close(); await W(1500);
const afterClose=await names(t2);
await t2.reload({waitUntil:'networkidle2'});await W(3500);
const finalNames=await names(t2);
console.log(JSON.stringify({afterDelete,t1ListBefore,rename,typed,afterOldTabEdit,t1Msg,afterClose,finalNames},null,1));
await b.close();
