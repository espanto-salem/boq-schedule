import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1440,height:1000});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1500);
const steps=await p.evaluate(()=>{const t=document.body.innerText; return t.split('\n').slice(0,25)});
// اختار المشروع التجريبي
await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>/مشروع تجريبي/.test(x.textContent||'')); b&&b.click();});await W(2500);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='المتابعة'); b&&b.click()});await W(2500);
const after=await p.evaluate(()=>{const t=document.body.innerText; return {hasBad:/غير صالح/.test(t), line:(t.match(/[^\n]*غير صالح[^\n]*/)||[''])[0].slice(0,160), score:(t.match(/الدرجة[^\n]{0,40}/)||[''])[0], title:(document.querySelector('.boq-top h1')||{}).textContent}});
console.log(JSON.stringify({steps:steps.slice(0,8), after},null,1));
await b.close();
