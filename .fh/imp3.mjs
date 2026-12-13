import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const FILE=process.argv[2]||'/downloads/his119.xlsx';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:900,deviceScaleFactor:1});
p.on('dialog', async d=>{ console.log('DIALOG:', d.message().slice(0,120)); await d.accept(); });
p.on('console', m=>{ const t=m.text(); if(/error|فشل|مش قادر/i.test(t)) console.log('CONSOLE:', t.slice(0,140)); });
await p.evaluateOnNewDocument(()=>{ try{ localStorage.clear(); localStorage.setItem('boq.theme.v1','light'); }catch(e){} });
await p.goto('https://gadwal.web.app/?r='+Date.now(),{waitUntil:'networkidle2'});await W(1000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()==='البنود'); el&&el.click();}); await W(1800);
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>{d.open=true;});}); await W(600);
const labels=await p.evaluate(()=>[...document.querySelectorAll('input[type=file]')].map((el,i)=>{const lab=el.closest('label'); return {i, accept:el.accept, label:(lab?.textContent||'').trim().slice(0,40), visible:!!(el.getBoundingClientRect().width)};}));
console.log('inputs', JSON.stringify(labels));
for(let i=0;i<labels.length;i++){
  const inputs=await p.$$('input[type=file]');
  try{ await inputs[i].uploadFile(FILE); }catch(e){ console.log('upload fail',i,String(e).slice(0,60)); continue; }
  await W(5000);
  const st=await p.evaluate(()=>{const st=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}'); const prj=(st.list||[])[0]?.project||{}; const txt=document.body.innerText||''; const hint=['مراجعة الاستيراد','اتقرأ','مقايسة','استيراد'].map(k=>txt.includes(k)?k:null).filter(Boolean); const err=[...document.querySelectorAll('.boq-note.is-warn,.boq-warn')].map(x=>(x.textContent||'').slice(0,80)).slice(0,2); return {items:(prj.items||[]).length, hints:hint, err};});
  console.log('after input', i, JSON.stringify(st));
}
await p.screenshot({path:'/downloads/imp3.png'});
await b.close();
