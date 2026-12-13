import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const FILE=process.argv[2]||'/downloads/his119.xlsx';
const BASE=process.argv[3]||'https://gadwal.web.app/';
const out={};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:900,deviceScaleFactor:2});
const dialogs=[];
p.on('dialog', async d=>{ dialogs.push(d.message().slice(0,200)); await d.accept(); });
await p.evaluateOnNewDocument(()=>{ try{ localStorage.clear(); localStorage.setItem('boq.theme.v1','light'); }catch(e){} });
await p.goto(BASE+'?r='+Date.now(),{waitUntil:'networkidle2'});await W(1000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
const goTab=async(t)=>{await p.evaluate((t)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()===t); el&&el.click();},t); await W(1800);};
await goTab('البنود');
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>{d.open=true;});}); await W(600);
const inputs=await p.$$('input[type=file]');
if(inputs.length) await inputs[0].uploadFile(FILE);
await W(7000);
// (A) مراجعة الاستيراد: السطور المترددة
out.importReview=await p.evaluate(()=>{
  const d=[...document.querySelectorAll('details')].find(x=>/مترددة/.test(x.textContent||''));
  const numMatch=(document.body.innerText.match(/سطور مترددة مش هتتضاف:\s*(\d+)/)||[])[1]||null;
  if(!d) return {found:false,numMatch};
  d.open=true;
  const li=d.querySelectorAll('.boq-issues li');
  return {found:true, numMatch, rendered:li.length, first:(li[0]?.textContent||'').slice(0,60)};
});
// تأكيد الاستيراد
out.confirmBtn=await p.evaluate(()=>{
  const b=[...document.querySelectorAll('button')].find(x=>/^(أكد|تأكيد|استورد|أكد الاستيراد)/.test(x.textContent.trim()));
  if(b){b.click(); return b.textContent.trim();} return null;});
await W(5000);
// (B) الفروق
await goTab('الجدول');
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>{d.open=true;});}); await W(1200);
out.diff=await p.evaluate(()=>{
  const btn=[...document.querySelectorAll('button')].find(x=>/شوف الفروق/.test(x.textContent||''));
  if(!btn) return {found:false};
  btn.click();
  const head=[...document.querySelectorAll('.boq-callout, .boq-note')].map(x=>x.textContent||'').find(t=>/مختلف عن الملف/.test(t))||'';
  return {found:true, head:head.slice(0,90)};
});
await W(1200);
out.diffRows=await p.evaluate(()=>{
  const tbl=[...document.querySelectorAll('table')].find(t=>/بعد الحساب/.test(t.textContent||''));
  if(!tbl) return null;
  const rows=tbl.querySelectorAll('tbody tr');
  const first=rows[0]?.querySelector('td')||null;
  const cs=first?getComputedStyle(first):null;
  const more=[...document.querySelectorAll('button')].find(x=>/عرض المزيد/.test(x.textContent||''));
  return {rows:rows.length, firstCell:first?first.textContent.slice(0,60):'', whiteSpace:cs?cs.whiteSpace:'', moreBtn:more?more.textContent.trim():null};
});
// دوس عرض المزيد
await p.evaluate(()=>{const m=[...document.querySelectorAll('button')].find(x=>/عرض المزيد/.test(x.textContent||'')); m&&m.click();}); await W(1200);
out.diffRows2=await p.evaluate(()=>{const tbl=[...document.querySelectorAll('table')].find(t=>/بعد الحساب/.test(t.textContent||'')); const more=[...document.querySelectorAll('button')].find(x=>/عرض المزيد/.test(x.textContent||'')); return {rows:tbl?tbl.querySelectorAll('tbody tr').length:0, moreBtn:more?more.textContent.trim():null};});
await p.screenshot({path:'/downloads/diff-1280.png'});
// (C) رجّع أرقام الملف + تراجع
out.beforeRestore=await p.evaluate(()=>{const st=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}'); const prj=(st.list||[])[0]?.project||{}; return {pins:(prj.items||[]).filter(x=>x.pin!=null).length, items:(prj.items||[]).length};});
const restoreClicked=await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/رجّع أرقام الملف/.test(x.textContent||'')); if(b){b.click(); return true;} return false;});
await W(1500);
out.restoreClicked=restoreClicked;
out.afterRestore=await p.evaluate(()=>{const st=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}'); const prj=(st.list||[])[0]?.project||{}; const toast=document.querySelector('.boq-toast')?.innerText||''; const undo=[...document.querySelectorAll('.boq-toast button')].map(x=>x.textContent.trim()); return {pins:(prj.items||[]).filter(x=>x.pin!=null).length, toast:toast.slice(0,80), undoBtns:undo};});
const undoClicked=await p.evaluate(()=>{const b=[...document.querySelectorAll('.boq-toast button')].find(x=>/تراجع/.test(x.textContent||'')); if(b){b.click(); return true;} return false;});
await W(1500);
out.undoClicked=undoClicked;
out.afterUndo=await p.evaluate(()=>{const st=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}'); const prj=(st.list||[])[0]?.project||{}; return {pins:(prj.items||[]).filter(x=>x.pin!=null).length, toast:document.querySelector('.boq-toast')?.innerText?.slice(0,70)||''};});
out.dialogs=dialogs;
console.log(JSON.stringify(out,null,1));
await b.close();
