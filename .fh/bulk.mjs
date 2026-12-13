import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const load=(f)=>JSON.parse(readFileSync(f,'utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const mk=async(proj)=>{const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
  await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
  await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2300); return p;};
const out={};
// (أ) تأكيد + تراجع على 119 بند
{
  const p=await mk(load('/tmp/live_proj.json'));
  await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='البنود'); t&&t.click();});await W(2500);
  const links=()=>p.evaluate(()=>{const raw=localStorage.getItem('boq.projects.v1'); const j=JSON.parse(raw); const pr=j.list.find(x=>x.id==='l1').project; return pr.items.reduce((s,i)=>s+(i.preds||[]).length,0);});
  const before=await links();
  await p.evaluate(()=>{[...document.querySelectorAll('button')].find(b=>/اقترح العلاقات بس/.test(b.textContent||''))?.click();});await W(900);
  const modal=await p.evaluate(()=>{const m=document.querySelector('.boq-modal[aria-label="اقترح العلاقات بس"]'); if(!m) return null;
    return {text:(m.innerText||'').replace(/\s+/g,' ').slice(0,220), buttons:[...m.querySelectorAll('button')].map(b=>(b.textContent||'').trim())};});
  await p.screenshot({path:'/downloads/v390-17-bulkconfirm.png'});
  const afterOpen=await links();
  await p.evaluate(()=>{[...document.querySelectorAll('.boq-modal[aria-label="اقترح العلاقات بس"] button')].find(b=>/أيوه/.test(b.textContent||''))?.click();});await W(2500);
  const afterRun=await links();
  const note=await p.evaluate(()=>{const n=[...document.querySelectorAll('.boq-note')].map(e=>(e.innerText||'').replace(/\s+/g,' ')); return {added:n.find(x=>/اتكتب/.test(x))||null, undo:n.find(x=>/تراجع عن الدفعة/.test(x))||null};});
  await p.evaluate(()=>{[...document.querySelectorAll('button')].find(b=>/تراجع عن الدفعة/.test(b.textContent||''))?.click();});await W(1500);
  const afterUndo=await links();
  out.bulk={before,afterOpen,afterRun,afterUndo,modal,note};
  await p.close();
}
// (ب) ذكر 266 في التحليل والتصدير
{
  const p=await mk(load('/tmp/p266.json'));
  await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='التحليل'); t&&t.click();});await W(3000);
  const dash=await p.evaluate(()=>[...document.querySelectorAll('.boq-note')].map(e=>(e.innerText||'').replace(/\s+/g,' ')).filter(x=>/قرار|اقتراح/.test(x)).slice(0,3));
  await p.screenshot({path:'/downloads/v390-18-dash266.png'});
  await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(b=>/تصدير/.test(b.textContent||'')&&!/إلغاء/.test(b.textContent||'')); t&&t.click();});await W(1500);
  const exp=await p.evaluate(()=>{const m=[...document.querySelectorAll('.boq-export-msg')].map(e=>(e.innerText||'').replace(/\s+/g,' ')); return m;});
  out.counts={dash,exp};
  await p.close();
}
console.log(JSON.stringify(out,null,1));
await b.close();
