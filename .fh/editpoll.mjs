import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/musong.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1440,height:1000});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate((proj)=>{
  localStorage.setItem('boq.projects.v1',JSON.stringify({current:'a1',list:[
    {id:'a1',name:'مشروع متلوّث',project:proj},
    {id:'b1',name:'مشروع نضيف',project:{...proj,name:'نضيف'}}]}));
  // a1: تعديل حقيقي 9 ديسمبر + نسخة فاضية 13 ديسمبر (نفس المحتوى)
  localStorage.setItem('boq.versions.v1:a1',JSON.stringify([
    {at:'2026-12-09T12:00:00Z',project:{...proj,name:'قديم'}},
    {at:'2026-12-13T02:02:14Z',project:{...proj,name:'اسم مختلف تمامًا'}}]));
  // b1: نسخة واحدة حقيقية 10 ديسمبر
  localStorage.setItem('boq.versions.v1:b1',JSON.stringify([{at:'2026-12-10T09:00:00Z',project:{...proj,name:'نضيف'}}]));
},proj);
await p.reload({waitUntil:'networkidle2'});await W(3500);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='مكتبة المشاريع'); b&&b.click()});await W(1500);
const out=await p.evaluate(()=>[...document.querySelectorAll('.boq-librow')].map(r=>({name:(r.querySelector('input')||{}).value, last:(r.textContent||'').replace(/\s+/g,' ').trim().slice(0,120)})));
console.log(JSON.stringify(out,null,1));
await b.close();
