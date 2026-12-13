import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1280,height:900});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1200);
await p.evaluate(()=>{document.querySelector('.boq-demolink')?.click();});await W(800);
await p.evaluate(()=>{const m=document.querySelector('.boq-modal'); const go=[...(m?.querySelectorAll('button')||[])].find(x=>/افتح التجريبي/.test(x.textContent||'')); go&&go.click();});await W(3500);
// export modal
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/تصدير/.test(x.textContent||'')); b&&b.click()});await W(1200);
const exp=await p.evaluate(()=>{const m=document.querySelector('.boq-modal'); return m? m.innerText.split('\n').filter(l=>/قرار|معلّق|الاعتماد/.test(l)).slice(0,4):['nomodal'];});
await p.evaluate(()=>{document.querySelector('.boq-modal .boq-x')?.click()});await W(800);
// simulation
const sim=await p.evaluate(()=>{
  const inp=[...document.querySelectorAll('input[aria-label="التأخير بالأيام"]')][0];
  const btn=[...document.querySelectorAll('button')].find(x=>/احسب التأثير/.test(x.textContent||''));
  if(!btn) return 'nobtn'; btn.click(); return 'clicked';
});
await W(2500);
const kpi=await p.evaluate(()=>{const cards=[...document.querySelectorAll('.boq-kpi')]; const c=cards.find(x=>/مدة المشروع/.test(x.textContent||'')); return c? c.innerText.replace(/\n/g,' | '):'nokpi';});
const note=await p.evaluate(()=>{const t=document.body.innerText; return (t.match(/«[^»]{0,40}» \+[\s\S]{0,160}/)||[])[0];});
console.log(JSON.stringify({exp,sim,kpi,note},null,1));
await p.evaluate(()=>{const c=[...document.querySelectorAll('.boq-kpi')].find(x=>/مدة المشروع/.test(x.textContent||'')); c&&c.scrollIntoView({block:'center'});});await W(600);
await p.screenshot({path:'/downloads/fix3-sim.png'});
await b.close();
