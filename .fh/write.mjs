import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(3000);
// راقب أي كتابة على localStorage أثناء السكون
await p.evaluate(()=>{ window.__writes=[]; const orig=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){ if(/boq\.projects|boq\.versions/.test(k)) window.__writes.push({k, at:Date.now()}); return orig.apply(this,arguments); }; });
const snap=async()=>p.evaluate(()=>{
  const o=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}');
  const rec=(o.list||[]).find(r=>r.id===o.current)||(o.list||[])[0];
  const vs=JSON.parse(localStorage.getItem('boq.versions.v1:'+(o.current||'p1'))||'[]');
  return {savedAt:rec&&rec.savedAt, hasNameKey: rec&&rec.project?Object.prototype.hasOwnProperty.call(rec.project,'name'):null, versions:(Array.isArray(vs)?vs.length:Object.keys(vs||{}).length), writes:(window.__writes||[]).length};
});
const a=await snap(); console.log('T0', JSON.stringify(a));
await W(60000);
const c=await snap(); console.log('T60', JSON.stringify(c));
await W(20000);
const d=await snap(); console.log('T80', JSON.stringify(d));
await b.close();
