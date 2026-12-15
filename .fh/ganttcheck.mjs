import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); const errs=[];
p.on('pageerror',e=>errs.push('PAGEERROR '+e.message));
await p.setViewport({width:1280,height:950});
await p.goto('http://localhost:8899/?r='+Date.now(),{waitUntil:'domcontentloaded',timeout:60000}); await W(3000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();}); await W(5000);
const goTab=async(n)=>{ await p.evaluate((name)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()===name); el&&el.click();},n); };
await goTab('الجدول'); await W(2500);
const pill=await p.evaluate(()=>{const el=[...document.querySelectorAll('button,a')].find(x=>/^جانت$/.test((x.textContent||'').trim())); if(el){el.click(); return 'clicked';} return 'no-pill';});
const t0=Date.now(); let rows=0, skel=false, series=[];
for(let i=0;i<20;i++){
  await W(1000);
  const st=await p.evaluate(()=>({
    rows:document.querySelectorAll(".boq-gname").length,
    bars:document.querySelectorAll(".boq-gtrack").length,
    skel:!!document.querySelector('[class*=skel], .boq-sp'),
    text:document.body.innerText.replace(/\s+/g,' ').slice(0,120)
  }));
  series.push({t:Math.round((Date.now()-t0)/1000), rows:st.rows, bars:st.bars, skel:st.skel});
  if(st.rows>0 && !st.skel){ rows=st.rows; break; }
  rows=st.rows; skel=st.skel;
}
await p.screenshot({path:'/downloads/gantt-check-1280.png'});
console.log(JSON.stringify({pill, errs:errs.slice(0,3), finalRows:rows, stillSkeleton:skel, series:series.slice(-6), first:series[0]}));
await b.close();
