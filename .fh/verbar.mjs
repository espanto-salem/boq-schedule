import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:900});
await p.goto('http://localhost:8899/?r='+Date.now(),{waitUntil:'domcontentloaded',timeout:60000}); await W(3000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();}); await W(4500);
const res=await p.evaluate(()=>{
  const out={};
  for(const th of ['midnight','light']){
    document.documentElement.setAttribute('data-boq-theme', th);
    let el=document.querySelector('.boq-verbar');
    if(!el){ el=document.createElement('div'); el.className='boq-verbar'; el.textContent='نسخة جديدة متاحة — تحديث'; document.body.appendChild(el); }
    out[th]={bg:getComputedStyle(el).backgroundColor, color:getComputedStyle(el).color, border:getComputedStyle(el).borderColor};
  }
  document.documentElement.setAttribute('data-boq-theme','midnight');
  return out;
});
console.log(JSON.stringify(res));
await b.close();
