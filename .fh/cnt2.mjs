import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1440,height:900,deviceScaleFactor:1});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate((proj)=>{localStorage.setItem('boq.projects.v1',JSON.stringify({current:'p1',list:[{id:'p1',name:'مقايسة الخصوص',project:proj,savedAt:Date.now()}]}))},proj);
await p.reload({waitUntil:'networkidle2'});await W(4000);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='الجدول'); b&&b.click()});await W(2500);
const out=await p.evaluate(()=>{
  const txt=document.body.innerText;
  return {summary:(document.querySelector('#boq-detail-table summary')||{}).textContent,
    crit:[...(txt.match(/[\d,]+ بند حرج[^\n]*/g)||[])],
    kpi:[...document.querySelectorAll('.boq-kpis *')].filter(e=>e.children.length===0&&/بنود حرجة|^[\d,]+$/.test((e.textContent||'').trim())).map(e=>(e.textContent||'').trim()).slice(0,12),
    dashCrit:[...document.querySelectorAll('.boq-critnote,.boq-dash-sub')].map(e=>(e.textContent||'').trim()).slice(0,3),
    milestoneRow: !!document.querySelector('.gm-row')};
});
console.log(JSON.stringify(out,null,1));
await b.close();
