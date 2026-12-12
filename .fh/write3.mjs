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
  return {n:(o.list||[]).length, savedAt:rec&&rec.savedAt, items: rec&&rec.project?rec.project.items.length:0};
});
console.log('T0', JSON.stringify(await snap()));
// تعديل حقيقي: احذف بند من صفحة البنود ثم تراجع
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim()==='البنود');b?.click();});await W(2000);
try {
  const r = await p.evaluate(()=>{ const b=document.querySelector('.boq-irow:not(.is-head) .boq-idel'); if(!b) return 'no-btn'; b.click(); return 'clicked'; });
  console.log('DEL', r);
  await W(2000);
  const s2 = await p.evaluate(()=>{ const t=document.body.innerText; return (t.match(/اتحذف[^.\n]{0,40}|حذف البند[^.\n]{0,30}/)||[''])[0]; });
  console.log('NOTE', JSON.stringify(s2));
} catch(e) { console.log('ERR', String(e).slice(0,80)); }
console.log('AFTER-DELETE', JSON.stringify(await snap()));
await b.close();
