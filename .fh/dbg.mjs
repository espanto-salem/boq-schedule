import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true});
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='البنود'); t&&t.click();});await W(2800);
const d=await p.evaluate(()=>{
  const rows=[...document.querySelectorAll('.boq-irow')];
  const it=document.querySelector('.boq-itable'); const ir=it?it.getBoundingClientRect():null;
  return {n:rows.length, itable:ir?{top:Math.round(ir.top),h:Math.round(ir.height)}:null,
    sample:rows.slice(0,3).map(r=>{const b=r.getBoundingClientRect(); return {t:Math.round(b.top),h:Math.round(b.height),txt:(r.textContent||'').replace(/\s+/g,' ').slice(0,35)};})};
});
console.log(JSON.stringify(d,null,1));
await b.close();
