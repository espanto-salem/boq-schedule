import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:950});
const lib={current:'a',list:[{id:'a',name:'مشروع أ',project:proj},{id:'b',name:'مشروع اختبار',project:{...proj,name:'اختبار'}}]};
await p.evaluateOnNewDocument((s)=>{try{ if(!localStorage.getItem('__sd')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('__sd','1'); } }catch(e){}},JSON.stringify(lib));
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(1000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1600);
const names=()=>p.evaluate(()=>{const l=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}'); return (l.list||[]).map(x=>x.name);});
const del=()=>p.evaluate(()=>localStorage.getItem('boq.deleted.v1'));
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/مكتبة المشاريع/.test(x.textContent||'')); b&&b.click()});await W(1200);
await p.evaluate(()=>{const rows=[...document.querySelectorAll('.boq-librow')]; const row=rows.find(r=>/اختبار/.test(r.textContent||''))||rows[1]; const btn=row&&[...row.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='مسح'); btn&&btn.click();});
await W(1500);
await p.evaluate(()=>{const m=[...document.querySelectorAll('.boq-modal-back')].find(x=>/هتمسح/.test(x.innerText||'')); const btn=m&&[...m.querySelectorAll('button')].find(x=>/أيوه، امسح/.test(x.textContent||'')); btn&&btn.click();});
await W(1500);
const afterDel={names:await names(), deleted:await del()};
// تراجع فورًا (قبل ما التوست يختفي)
const undo=await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='تراجع'); if(!b) return 'noundo'; b.click(); return 'ok';});
await W(1200);
const afterUndo={names:await names(), deleted:await del()};
// محاكاة «الصف اتشال من المكتبة لأي سبب» — نمسحه من التخزين مباشرة ونسيب سجل نسخة، والاسترجاع لازم يرجّعه
await p.evaluate(()=>{
  const l=JSON.parse(localStorage.getItem('boq.projects.v1'));
  const row=l.list.find(x=>x.id==='b');
  localStorage.setItem('boq.versions.v1:b', JSON.stringify([{at:new Date().toISOString(), project:row.project}]));
  l.list=l.list.filter(x=>x.id!=='b'); l.current='a';
  localStorage.setItem('boq.projects.v1', JSON.stringify(l));
});
await p.reload({waitUntil:'networkidle2'});await W(4000);
const afterSimulatedLoss={names:await names(), deleted:await del()};
console.log(JSON.stringify({afterDel,undo,afterUndo,afterSimulatedLoss},null,1));
await b.close();
