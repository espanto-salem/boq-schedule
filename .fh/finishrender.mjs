import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1440,height:900});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1000);
await p.evaluate((proj)=>{localStorage.setItem('boq.projects.v1',JSON.stringify({current:'real1',list:[{id:'real1',name:'مقايسة الخصوص غير مسعرة',project:proj,savedAt:Date.now()}]}))},proj);
await p.reload({waitUntil:'networkidle2'});await W(3500);
const m=await p.evaluate(()=>{
  const b=[...document.querySelectorAll('button,a')].find(x=>(x.textContent||'').trim()==='الجدول'); b&&b.click();
  return true;
});
await W(2500);
const d=await p.evaluate(()=>{const el=document.getElementById('boq-detail-table'); if(el&&!el.open) el.open=true; return true});
await W(2000);
const m2=await p.evaluate(()=>{
  const trs=[...document.querySelectorAll('.boq-tr')].slice(1);
  const names=trs.map(t=>(t.innerText||'').split('\n')[0]);
  const fin=trs.find(t=>/تسليم المشروع/.test(t.innerText||''));
  return {rows:trs.length, hasFinish:!!fin, finishRow:fin?(fin.innerText||'').replace(/\n+/g,' | ').slice(0,120):null, kpi:(document.body.innerText.match(/مدة المشروع[^\n]{0,30}/)||[])[0]||''};
});
console.log(JSON.stringify(m2,null,1));
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tr')].find(x=>/تسليم المشروع/.test(x.innerText||'')); t&&t.scrollIntoView({block:'center'})});
await W(600);
await p.screenshot({path:'/downloads/mobile/finish-1440.png'});
await b.close();
