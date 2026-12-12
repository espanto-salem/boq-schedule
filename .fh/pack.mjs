import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2500);
const read=async(tag)=>{
  await p.reload({waitUntil:'networkidle2'});await W(2200);
  const t=await p.evaluate(()=>{
    const k=document.querySelector('.boq-kpi .boq-kpi-value');
    const txt=document.body.innerText;
    const dur=(txt.match(/(\d+) يوم عمل/)||[])[0]||'';
    const cal=(txt.match(/(\d+) يوم تقويمي/)||[])[0]||'';
    const end=(txt.match(/تاريخ الانتهاء\s*\n?\s*([0-9]{2}\/[0-9]{2}\/[0-9]{4})/)||[])[1]||'';
    const strip=(document.querySelector('.boq-calstrip')||{}).innerText||'';
    return {dur, cal, end, strip:strip.replace(/\n/g,' | ')};
  });
  console.log(tag, JSON.stringify(t));
};
const setPack=async(v)=>p.evaluate((v)=>{
  const k='boq.projects.v1'; const o=JSON.parse(localStorage.getItem(k)||'{}');
  const rec=(o.list||[]).find(r=>r.id===o.current)||(o.list||[])[0];
  rec.project.holidayPack = v;
  localStorage.setItem(k,JSON.stringify(o)); return rec.project.holidayPack;
}, v);
console.log('pack ON ->', await setPack(true)); await read('ON ');
console.log('pack OFF ->', await setPack(false)); await read('OFF');
console.log('pack ON ->', await setPack(true)); await read('ON2');
await b.close();
