import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const out={};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:900,deviceScaleFactor:2});
const dialogs=[]; p.on('dialog', async d=>{ dialogs.push(d.message().slice(0,200)); await d.accept(); });
await p.evaluateOnNewDocument(()=>{ try{ localStorage.clear(); localStorage.setItem('boq.theme.v1','light'); }catch(e){} });
await p.goto('https://gadwal.web.app/?r='+Date.now(),{waitUntil:'networkidle2'});await W(1000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
const goTab=async(t)=>{await p.evaluate((t)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()===t); el&&el.click();},t); await W(1800);};
const readP=()=>p.evaluate(()=>{const st=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}'); const cur=st.current; const prj=(st.list||[]).find(e=>e.id===cur)?.project||{}; return {name:(st.list||[]).find(e=>e.id===cur)?.name, items:(prj.items||[]).length, pins:(prj.items||[]).filter(x=>x.pin!=null).length, start:prj.start};});
// استيراد
await goTab('البنود');
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>{d.open=true;});}); await W(600);
const inputs=await p.$$('input[type=file]'); await inputs[0].uploadFile('/downloads/his119.xlsx'); await W(7000);
await p.evaluate(()=>{const m=document.querySelector('.boq-modal'); const b=[...m.querySelectorAll('button')].find(x=>/مشروع جديد باسم الملف/.test(x.textContent||'')); b&&b.click();}); await W(7000);
await p.evaluate(()=>{const m=document.querySelector('.boq-modal'); const b=[...m.querySelectorAll('button')].find(x=>/استورد البنود دي/.test(x.textContent||'')); b&&b.click();}); await W(8000);
out.afterImport=await readP();
// غيّر تاريخ بداية المشروع
await goTab('إعدادات المشروع');
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>{d.open=true;});}); await W(800);
out.dateFields=await p.evaluate(()=>[...document.querySelectorAll('input')].map(e=>e.getAttribute('aria-label')||'').filter(x=>/بداية|تاريخ/.test(x)).slice(0,6));
const df=await p.evaluateHandle(()=>{const els=[...document.querySelectorAll('input')].filter(e=>/بداية/.test(e.getAttribute('aria-label')||'')); return els[0]||null;});
const de=df.asElement();
if(de){ await de.click({clickCount:3}); await de.type('01/02/2027'); await p.keyboard.press('Tab'); await W(3000); }
out.startChanged=!!de;
out.afterStart=await readP();
// الفروق
await goTab('الجدول');
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>{d.open=true;});}); await W(1500);
out.diffHead=await p.evaluate(()=>{const t=(document.body.innerText.match(/الجدول بعد الحساب مختلف عن الملف في (\d+) بند/)||[])[1]||null; const btn=[...document.querySelectorAll('button')].find(x=>/شوف الفروق/.test(x.textContent||'')); if(btn) btn.click(); return {count:t, btn:!!btn};});
await W(1500);
const diffState=async()=>p.evaluate(()=>{const tbl=[...document.querySelectorAll('table')].find(t=>/بعد الحساب/.test(t.textContent||'')); if(!tbl) return null; const rows=tbl.querySelectorAll('tbody tr'); const cell=rows[0]?.querySelector('td'); const cs=cell?getComputedStyle(cell):null; const more=[...document.querySelectorAll('button')].find(x=>/عرض المزيد/.test(x.textContent||'')); return {rows:rows.length, ws:cs?cs.whiteSpace:'', more:more?more.textContent.trim():null};});
out.diff1=await diffState();
await p.evaluate(()=>{const m=[...document.querySelectorAll('button')].find(x=>/عرض المزيد/.test(x.textContent||'')); m&&m.click();}); await W(1200);
out.diff2=await diffState();
const tblEl=await p.$('.boq-table-wrap');
if(tblEl){ try{ await tblEl.screenshot({path:'/downloads/diff-table.png'}); }catch(e){} }
// رجّع أرقام الملف
out.before=await readP();
out.restoreClicked=await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/رجّع أرقام الملف/.test(x.textContent||'')); if(b){b.click(); return true;} return false;});
await W(2000);
out.after=await (async()=>{const r=await readP(); const t=await p.evaluate(()=>{const x=document.querySelector('.boq-toast'); return {txt:(x?.innerText||'').slice(0,90), undo:[...(x?.querySelectorAll('button')||[])].map(y=>y.textContent.trim())};}); return {...r,...t};})();
out.undoClicked=await p.evaluate(()=>{const b=[...document.querySelectorAll('.boq-toast button')].find(x=>/تراجع/.test(x.textContent||'')); if(b){b.click(); return true;} return false;});
await W(2000);
out.afterUndo=await (async()=>{const r=await readP(); const t=await p.evaluate(()=>(document.querySelector('.boq-toast')?.innerText||'').slice(0,80)); return {...r,toast:t};})();
out.dialogs=dialogs;
console.log(JSON.stringify(out,null,1));
await b.close();
