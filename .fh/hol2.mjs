import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,isMobile:true});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate((x)=>{localStorage.setItem('boq.projects.v1',JSON.stringify({current:'l1',list:[{id:'l1',name:'مقايسة',project:x}]}))},proj);
await p.reload({waitUntil:'networkidle2'});await W(4000);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/المزيد/.test(x.textContent||'')); b&&b.click()});await W(700);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a,li')].find(x=>(x.textContent||'').trim()==='إعدادات المشروع'); b&&b.click()});await W(2500);
const out=await p.evaluate(()=>{
  const man=[...document.querySelectorAll('.boq-chips2 > span')];
  const eg=[...document.querySelectorAll('.boq-egchips .boq-pill')];
  return {man:man.length, manTag:man.filter(s=>s.querySelector('.boq-holin')).length,
    eg:eg.length, egTag:eg.filter(s=>s.querySelector('.boq-holin')).length,
    manSample:man.slice(0,3).map(s=>s.textContent.trim()),
    egSample:eg.slice(0,2).map(s=>s.textContent.trim()),
    packOn:(document.querySelector('.boq-egcal .boq-switch')||{}).getAttribute?.('aria-checked')};
});
console.log(JSON.stringify(out,null,1));
await p.screenshot({path:'/downloads/hol-local.png'});
await b.close();
