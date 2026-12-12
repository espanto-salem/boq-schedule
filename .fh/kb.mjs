import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1440,height:900,deviceScaleFactor:1});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2500);
const r = await p.evaluate(async ()=>{
  const btn=[...document.querySelectorAll('button')].find(x=>/اقترح العلاقات بس/.test(x.textContent||''));
  if(!btn) return {noBtn:true};
  btn.click();
  await new Promise(r=>setTimeout(r,3000));
  const t=document.body.innerText;
  return {note:(t.match(/(ضفنا \d+ رابط جديد|مفيش اقتراحات جديدة)[^.]{0,60}/)||[''])[0]};
});
console.log('KB', JSON.stringify(r));
await b.close();
