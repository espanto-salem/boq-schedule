import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const ctx=await b.createBrowserContext(); const p=await ctx.newPage(); const errs=[];
p.on('pageerror',e=>errs.push('PAGEERROR '+e.message));
const cdp=await p.createCDPSession(); await cdp.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:'/downloads'});
await p.setViewport({width:1280,height:950});
await p.goto('https://gadwal.web.app/?r='+Date.now(),{waitUntil:'domcontentloaded',timeout:90000}); await W(4000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();}); await W(5000);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>15&&q.height>10;}); const el=c.find(x=>(x.textContent||'').trim()==='البنود'); el&&el.click();}); await W(2500);
const xin=await p.$('input[accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]');
await xin.uploadFile('/downloads/big1000.xlsx');
await p.waitForFunction(()=>{const m=document.querySelector('.boq-modal'); return m && /استيراد الملف/.test(m.textContent||'');},{timeout:60000});
await p.evaluate(()=>{const m=document.querySelector('.boq-modal'); const b=m&&[...m.querySelectorAll('button')].find(x=>/مشروع جديد باسم الملف/.test(x.textContent||'')); b&&b.click();});
await p.waitForFunction(()=>{const m=document.querySelector('.boq-modal'); return m && /راجع قبل الاستيراد/.test(m.textContent||'');},{timeout:60000});
await p.evaluate(()=>{const m=document.querySelector('.boq-modal'); const b=m&&[...m.querySelectorAll('button')].find(x=>/البنود دي/.test(x.textContent||'')); b&&b.click();});
let n=0; for(let i=0;i<55;i++){ await W(1000); n=await p.evaluate(()=>{try{const lib=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}'); const e=lib.list.find(x=>x.id===lib.current); return (e.project.items||[]).length;}catch(e){return 0;}}); if(n>=1190) break; }
const toast=await p.evaluate(()=>document.body.innerText.replace(/\s+/g,' ').match(/ماتسجّلتش[^.]{0,60}/)?.[0]||null);
// الجدول: المدة
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>15&&q.height>10;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(4000);
const sched=await p.evaluate(()=>{const t=document.body.innerText.replace(/\s+/g,' '); const m=t.match(/مدة المشروع[^0-9]{0,20}([\d,]{1,8})\s*يوم/); const m2=t.match(/([\d,]{1,8})\s*يوم عمل/); return {projectDays:m?m[1]:null, alt:m2?m2[1]:null};});
// تصدير Excel
const before=new Set(await p.evaluate(()=>[]));
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/تنزيل Excel/.test(x.textContent||'')); if(b) b.click();});
await W(9000);
// نسخة احتياطية
const bak=await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>/نزّل نسخة احتياطية/.test(x.textContent||'')); if(b){b.click(); return 1;} return 0;});
await W(4000);
console.log(JSON.stringify({errs:errs.slice(0,3), items:n, toast, sched, bakClicked:bak}));
await b.close();
