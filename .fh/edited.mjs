import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1440,height:900});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
// A: savedAt = الآن، وسجل نسخ فيه لقطة بتاريخ 10 ديسمبر
// B: savedAt = الآن، ومفيش نسخ
await p.evaluate((proj)=>{
  const now=Date.now();
  localStorage.setItem('boq.projects.v1',JSON.stringify({current:'a1',list:[
    {id:'a1',name:'مشروع فيه سجل',project:proj,savedAt:now},
    {id:'b1',name:'مشروع من غير سجل',project:{...proj,name:'x'},savedAt:now}]}));
  localStorage.setItem('boq.versions.v1:a1',JSON.stringify([{at:'2026-12-10T20:00:00Z',project:proj}]));
},proj);
await p.reload({waitUntil:'networkidle2'});await W(3500);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='المكتبة'); b&&b.click()});await W(2500);
const rows=await p.evaluate(()=>[...document.querySelectorAll('.boq-crow, .boq-librow, li, div')].map(e=>(e.textContent||'').trim()).filter(t=>/مشروع فيه سجل|مشروع من غير سجل/.test(t)&&t.length<200).slice(0,6));
console.log(JSON.stringify(rows,null,1));
await b.close();
