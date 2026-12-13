import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:900,isMobile:true,deviceScaleFactor:1});
const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,90));}); p.on('pageerror',e=>errs.push('PE:'+String(e).slice(0,90)));
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
const boot=async()=>{await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(700);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
 await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(1800);};
const state=()=>p.evaluate(()=>{
 const vis=[...document.querySelectorAll('.boq-modal,.boq-sheet,[role=dialog]')].filter(e=>{const q=e.getBoundingClientRect(); return q.width>50&&q.height>50;});
 const txt=document.body.innerText.replace(/\s+/g,' ');
 return {modals:vis.length, modalCls:vis.map(v=>v.className.toString().slice(0,30)), len:txt.length, sh:document.documentElement.scrollHeight,
  has11:/11 ملاحظة/.test(txt), reviewList:document.querySelectorAll('.boq-reviewrow,.boq-noterow,.boq-lkmore').length,
  snippet:txt.slice(0,160)};});
await boot();
const s0=await state(); console.log('BASE',JSON.stringify(s0));
for (const label of ['اعرض الـ11 ملاحظة','فهمت','شوف الفروق','رجّع أرقام الملف']) {
  const found=await p.evaluate((t)=>{const els=[...document.querySelectorAll('button,a')].filter(x=>(x.textContent||'').includes(t)); if(!els.length) return null; const el=els[els.length-1]; const q=el.getBoundingClientRect(); el.click(); return {x:Math.round(q.x),y:Math.round(q.y),w:Math.round(q.width),h:Math.round(q.height),cls:el.className.toString().slice(0,30)};},label);
  await W(1200);
  const s1=await state();
  console.log(label, 'found='+JSON.stringify(found), '->', JSON.stringify({modals:s1.modals,cls:s1.modalCls,len:s1.len,delta:s1.len-s0.len,sh:s1.sh}));
  await p.screenshot({path:`/downloads/ct-${label.replace(/[^\u0600-\u06FFa-z0-9]/gi,'')}.png`});
  // close any modal by Escape
  await p.keyboard.press('Escape'); await W(600);
}
console.log('ERRS',errs.length,errs.slice(0,3).join(' || '));
await b.close();
