import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const FILE=process.argv[2]||'/downloads/his119.xlsx';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:900,deviceScaleFactor:1});
p.on('dialog', async d=>{ console.log('DIALOG:', d.message().slice(0,160)); await d.accept(); });
await p.evaluateOnNewDocument(()=>{ try{ localStorage.clear(); localStorage.setItem('boq.theme.v1','light'); }catch(e){} });
await p.goto('https://gadwal.web.app/?r='+Date.now(),{waitUntil:'networkidle2'});await W(1000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
// رفع الملف في أول input[type=file] بتاع مقايسة
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()==='البنود'); el&&el.click();}); await W(1800);
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>{d.open=true;});}); await W(800);
console.log('fileinputs after items tab:', await p.evaluate(()=>document.querySelectorAll('input[type=file]').length));
await p.evaluate(()=>{const s=[...document.querySelectorAll('summary')].find(x=>/المقايسة|ارفع مقايسة|استيراد/.test(x.textContent||'')); if(s){const d=s.closest('details'); if(d)d.open=true; s.click();}}); await W(800);
const inputs=await p.$$('input[type=file]');
console.log('file inputs:', inputs.length);
if(inputs.length){ await inputs[0].uploadFile(FILE); }
await W(6000);
const state=await p.evaluate(()=>({btns:[...new Set([...document.querySelectorAll('button')].map(b=>b.textContent.trim()).filter(t=>t&&t.length<34))].slice(0,30), body:(document.body.innerText||'').slice(0,600)}));
console.log(JSON.stringify(state,null,1));
await p.screenshot({path:'/downloads/imp-step1.png'});
await b.close();
