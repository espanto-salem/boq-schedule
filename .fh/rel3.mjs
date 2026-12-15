import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const ctx=await b.createBrowserContext(); const p=await ctx.newPage(); const errs=[];
p.on('pageerror',e=>errs.push('PAGEERROR '+e.message));
const cdp=await p.createCDPSession(); await cdp.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:'/tmp/dl3'});
await p.setViewport({width:1280,height:950});
const importFile=async(file)=>{
  await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>15&&q.height>10;}); const el=c.find(x=>(x.textContent||'').trim()==='البنود'); el&&el.click();}); await W(2200);
  const xin=await p.$('input[accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]');
  await xin.uploadFile(file);
  await p.waitForFunction(()=>{const m=document.querySelector('.boq-modal'); return m && /استيراد الملف/.test(m.textContent||'');},{timeout:60000});
  await p.evaluate(()=>{const m=document.querySelector('.boq-modal'); const b=m&&[...m.querySelectorAll('button')].find(x=>/مشروع جديد باسم الملف/.test(x.textContent||'')); b&&b.click();});
  await p.waitForFunction(()=>{const m=document.querySelector('.boq-modal'); return m && /راجع قبل الاستيراد/.test(m.textContent||'');},{timeout:60000});
  await p.evaluate(()=>{const m=document.querySelector('.boq-modal'); const b=m&&[...m.querySelectorAll('button')].find(x=>/البنود دي/.test(x.textContent||'')); b&&b.click();});
};
const count=()=>p.evaluate(()=>{try{const lib=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}'); const e=lib.list.find(x=>x.id===lib.current); return (e.project.items||[]).length;}catch(e){return 0;}});
await p.goto('https://gadwal.web.app/?r='+Date.now(),{waitUntil:'domcontentloaded',timeout:90000}); await W(4000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();}); await W(5000);
await importFile('/downloads/mid240.xlsx');
let n=0; for(let i=0;i<20;i++){ await W(1000); n=await count(); if(n>=240) break; }
const proj1=n;
await importFile('/downloads/big1000.xlsx');
let n2=0; for(let i=0;i<50;i++){ await W(1000); n2=await count(); if(n2>=1190) break; }
const state=await p.evaluate(()=>{const raw=localStorage.getItem('boq.projects.v1')||''; const lib=JSON.parse(raw); return {projects:lib.list.length, rows:lib.list.map(e=>({name:e.name, items:(e.project.items||[]).length})), bytes:raw.length};});
// تصدير Excel
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/^⬇?\s*تصدير$/.test((x.textContent||'').trim())); if(b) b.click();}); await W(1500);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/تنزيل Excel/.test(x.textContent||'')); if(b) b.click();}); await W(12000);
await p.reload({waitUntil:'domcontentloaded'}); await W(7000);
const after=await p.evaluate(()=>{const raw=localStorage.getItem('boq.projects.v1')||''; const lib=JSON.parse(raw); const t=document.body.innerText.replace(/\s+/g,' '); return {projects:lib.list.length, rows:lib.list.map(e=>({name:e.name, items:(e.project.items||[]).length})), banner:/مش محفوظ|رفض يحفظ/.test(t), days:(t.match(/([\d,]{1,8})\s*يوم عمل/)||[])[1]||null};});
console.log(JSON.stringify({errs:errs.slice(0,3), proj1, proj2:n2, state, after}));
await b.close();
