import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(3000);
const snap=async()=>p.evaluate(()=>{
  const o=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}');
  const rec=(o.list||[]).find(r=>r.id===o.current)||(o.list||[])[0];
  const vs=JSON.parse(localStorage.getItem('boq.versions.v1:'+(o.current||'p1'))||'[]');
  return {savedAt:rec&&rec.savedAt, versions:(Array.isArray(vs)?vs.length:Object.keys(vs||{}).length)};
});
const a=await snap(); console.log('T0', JSON.stringify(a));
await W(45000);
const c=await snap(); console.log('T45', JSON.stringify(c));
// تعديل حقيقي: غيّر ميعاد التسليم من كارت الجدول
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim()==='الجدول');b?.click();});await W(1800);
const input = await p.$('input[type="date"], input[placeholder*="/"]');
if (input) { await input.click({clickCount:3}); await input.type('2027-06-30'); await p.keyboard.press('Enter'); }
await W(2500);
const d=await snap(); console.log('AFTER-EDIT', JSON.stringify(d), 'changed=', d.savedAt!==c.savedAt);
await b.close();
