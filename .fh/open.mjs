import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:1,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2500);
const snap=async()=>p.evaluate(()=>{const raw=localStorage.getItem('boq.projects.v1');const o=JSON.parse(raw||'{}');const r=(o.list||[]).find(e=>e.id===o.current)||(o.list||[])[0];return {keys:Object.keys(o), n:(o.list||[]).length, row:r?Object.keys(r):null, savedAt:r&&r.savedAt};});
const before=await snap(); console.log('AFTER-SEED', JSON.stringify(before));
await W(3000);
// اقفل وافتح المشروع تاني (فتح من غير تعديل)
await p.reload({waitUntil:'networkidle2'});await W(3000);
const after=await snap(); console.log('AFTER-REOPEN', JSON.stringify(after), 'changed=', after.savedAt!==before.savedAt);
await b.close();
