import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1280,height:900});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate((x)=>{localStorage.setItem('boq.projects.v1',JSON.stringify({current:'l1',list:[{id:'l1',name:'مقايسة',project:x}]}))},proj);
await p.reload({waitUntil:'networkidle2'});await W(3600);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='الجدول'); b&&b.click()});await W(2000);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/تعديل العلاقات/.test(x.textContent||'')); b&&b.click()});await W(1200);
await p.evaluate(()=>{const d=[...document.querySelectorAll('details')].find(x=>/تعديل العلاقات الموجودة/.test(x.textContent||'')); if(d) d.open=true});await W(900);
const out=await p.evaluate(()=>{
  const rows=[...document.querySelectorAll('.boq-linkedit-row')];
  const first=rows[0];
  return {rows:rows.length, cells:first?[...first.children].map(c=>c.className+':'+(c.textContent||'').trim().slice(0,18)):null,
    emptySrc:rows.filter(r=>{const s=r.querySelector('.boq-linkedit-src'); return s && !s.textContent.trim()}).length,
    sampleSrc:rows.slice(0,5).map(r=>(r.querySelector('.boq-linkedit-src')||{}).textContent)};
});
console.log(JSON.stringify(out,null,1));
await b.close();
