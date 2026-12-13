import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const lib={current:'b',list:[{id:'a',name:'مشروع أ',project:proj},{id:'b',name:'مشروع اختبار',project:{...proj,name:'اختبار'}},{id:'c',name:'مشروع ج',project:{...proj,name:'ج'}}]};
const p=await b.newPage(); await p.setViewport({width:1280,height:950});
await p.evaluateOnNewDocument((s)=>{try{ if(!localStorage.getItem('__sd')){ localStorage.setItem('boq.projects.v1',s);
  localStorage.setItem('boq.versions.v1:b',JSON.stringify([{at:new Date().toISOString(),project:JSON.parse(s).list[1].project}]));
  localStorage.setItem('__sd','1'); } }catch(e){}},JSON.stringify(lib));
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(1000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1600);
const names=async(pg)=>pg.evaluate(()=>{const l=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}'); return (l.list||[]).map(x=>x.name);});
// تاب تاني على نفس المكتبة
const p2=await b.newPage(); await p2.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(3000);
// امسح المشروع الحالي (b) من التاب الأول
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/مكتبة المشاريع/.test(x.textContent||'')); b&&b.click()});await W(1200);
const clicked=await p.evaluate(()=>{const rows=[...document.querySelectorAll('.boq-librow')]; const row=rows.find(r=>/اختبار/.test(r.textContent||''))||rows[1]; const del=row&&[...row.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='مسح'); if(!del) return 'nodel'; del.click(); return 'ok';});
await W(1800);
const confirmed=await p.evaluate(()=>{const backs=[...document.querySelectorAll('.boq-modal-back')]; const m=backs.find(x=>/هتمسح/.test(x.innerText||'')); if(!m) return 'nodlg'; const btn=[...m.querySelectorAll('button')].find(x=>/أيوه، امسح/.test(x.textContent||'')); if(!btn) return 'nobtn'; btn.click(); return 'ok';});
await W(2000);
const afterDelete=await names(p);
// ريفريش مرتين + التاب التاني لسه مفتوح
await p.reload({waitUntil:'networkidle2'});await W(3000);
const r1=await names(p);
await p.reload({waitUntil:'networkidle2'});await W(3000);
const r2=await names(p);
await p2.close();
await p.reload({waitUntil:'networkidle2'});await W(3000);
const r3=await names(p);
const recovered=await p.evaluate(()=>document.body.innerText.includes('مشروع مستعاد'));
// تراجع
const undo=await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='تراجع'); if(!b) return 'noundo'; b.click(); return 'ok';});
await W(1500); const afterUndo=await names(p);
// امسحه تاني
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/مكتبة المشاريع/.test(x.textContent||'')); b&&b.click()});await W(1200);
await p.evaluate(()=>{const rows=[...document.querySelectorAll('.boq-librow')]; const row=rows.find(r=>/اختبار/.test(r.textContent||'')); const del=row&&[...row.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='مسح'); del&&del.click();});
await W(1600);
await p.evaluate(()=>{const m=[...document.querySelectorAll('.boq-modal-back')].find(x=>/هتمسح/.test(x.innerText||'')); const btn=m&&[...m.querySelectorAll('button')].find(x=>/أيوه، امسح/.test(x.textContent||'')); btn&&btn.click();});
await W(1800);
const afterSecond=await names(p);
await p.reload({waitUntil:'networkidle2'});await W(3500);
const finalNames=await names(p);
console.log(JSON.stringify({clicked,confirmed,afterDelete,r1,r2,r3,recovered,undo,afterUndo,afterSecond,finalNames},null,1));
await b.close();
