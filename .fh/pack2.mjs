import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2500);
const set=async(pack)=>p.evaluate((pack)=>{
  const k='boq.projects.v1'; const o=JSON.parse(localStorage.getItem(k)||'{}');
  const rec=(o.list||[]).find(r=>r.id===o.current)||(o.list||[])[0];
  rec.project.holidays=[]; rec.project.holidayPack={on:pack, off:[], opt:[]};
  localStorage.setItem(k,JSON.stringify(o)); return pack;
},pack);
const read=async(tag)=>{
  await p.reload({waitUntil:'networkidle2'});await W(2400);
  const t=await p.evaluate(()=>{
    const txt=document.body.innerText;
    return {dur:(txt.match(/(\d+) يوم عمل/)||[])[1]||(txt.match(/(\d+) يوم عمل/)||[])[0], cal:(txt.match(/(\d+) يوم تقويمي/)||[])[0], end:(txt.match(/(\d{2}\/\d{2}\/\d{4})/)||[])[0], strip:((document.querySelector('.boq-calstrip')||{}).innerText||'').replace(/\n/g,' | ')};
  });
  console.log(tag, JSON.stringify(t));
};
await set(true); await read('PACK-ON ');
await set(false); await read('PACK-OFF');
await b.close();
