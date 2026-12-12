import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2500);
const setDl = async (dl, extra) => p.evaluate(({dl, extra})=>{
  const k='boq.projects.v1'; const o=JSON.parse(localStorage.getItem(k)||'{}');
  const rec=(o.list||[]).find(r=>r.id===o.current)||(o.list||[])[0];
  rec.project.deadline=dl;
  if(extra){ if(extra.weekend!==undefined) rec.project.weekend=extra.weekend; if(extra.holidays!==undefined) rec.project.holidays=extra.holidays; }
  localStorage.setItem(k,JSON.stringify(o)); return {cloudId:rec.cloudId||null};
},{dl, extra});
const shot = async (name) => {
  await p.reload({waitUntil:'networkidle2'});await W(2200);
  await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim()==='الجدول');b?.click();});await W(1800);
  const txt = await p.evaluate(()=>({late:(document.body.innerText.match(/الجدول بيتأخر بـ[^.]{0,40}/)||[''])[0], ok:(document.body.innerText.match(/الجدول داخل ميعاد التسليم[^.]{0,30}/)||[''])[0], strip:(document.querySelector('.boq-calstrip')||{}).innerText||''}));
  console.log(name, JSON.stringify(txt));
  await p.evaluate(()=>{const el=document.querySelector('.boq-calstrip')||document.body; el.scrollIntoView({block:'start'});});
  await W(500);
  await p.screenshot({path:`/downloads/mobile/${name}.png`});
};
await setDl('2028-12-31', null);
await shot('dl-far');
await setDl('2026-12-31', null);
await shot('dl-near');
await setDl('2026-12-31', {weekend:[], holidays:[]});
await shot('dl-cal-warn');
await b.close();
