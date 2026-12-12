import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
p.on('console',m=>{const t=m.text();if(t.includes('[mig]'))console.log('C',t)});
p.on('pageerror',e=>console.log('ERR',String(e).slice(0,200)));
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2500);
// نعمل نسخة «قديمة»: seed قديم + C01 من غير entry + سجل فاضي
const made=await p.evaluate(()=>{
  const k='boq.projects.v1'; const o=JSON.parse(localStorage.getItem(k)||'{}');
  const rec=(o.list||[]).find(r=>r.id===o.current)||(o.list||[])[0];
  rec.project.demoSeed='demo-2026-11-v0';
  rec.project.log=[{at:Date.now(),kind:'edit',note:'لمسة المستخدم'}];
  const c01=rec.project.items.find(x=>(x.code||'')==='C01'); if(c01) delete c01.entry;
  localStorage.setItem(k,JSON.stringify(o));
  return {seed:rec.project.demoSeed, entry:!!(c01&&c01.entry)};
});
console.log('MADE', JSON.stringify(made));
await p.reload({waitUntil:'networkidle2'});await W(1500);
const g=await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''));if(b){b.click();return true}return false;});
console.log('GUEST',g);await W(2500);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim()==='المزيد');b?.click();});await W(1000);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>/التحليل/.test(x.textContent||''));b?.click();});await W(3000);
const after=await p.evaluate(()=>{
  const k='boq.projects.v1'; const o=JSON.parse(localStorage.getItem(k)||'{}');
  const rec=(o.list||[]).find(r=>r.id===o.current)||(o.list||[])[0];
  const c01=rec.project.items.find(x=>(x.code||'')==='C01');
  const txt=document.body.innerText;
  return {seed:rec.project.demoSeed, entry:!!(c01&&c01.entry), log:(rec.project.log||[]).length, score:(txt.match(/(\d+(?:\.\d+)?)\s*\/\s*100/)||[])[0]||'', verdict:(txt.match(/(صالح مبدئيًا|غير صالح للاعتماد|صالح للاعتماد)/)||[])[0]||''};
});
console.log('AFTER', JSON.stringify(after), 'CUE', await p.evaluate(()=>/حدّث النسخة التجريبية/.test(document.body.innerText)));
await p.screenshot({path:'/downloads/mobile/demo-edited-guard.png',fullPage:false});
await b.close();
