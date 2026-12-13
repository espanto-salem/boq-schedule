import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true});
await p.evaluateOnNewDocument((s)=>{try{ if(!localStorage.getItem('__sd')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('__sd','1'); } }catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(1000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1800);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='البنود'); b&&b.click()});await W(2500);
const out=await p.evaluate(()=>{
  const vals=[...document.querySelectorAll('.boq-kpi-value')].slice(0,4);
  return vals.map(v=>{const r=v.getBoundingClientRect(); const par=v.parentElement; const pr=par.getBoundingClientRect(); let chain=[]; let e=par; for(let i=0;i<5&&e;i++){chain.push((e.className||e.tagName).toString().slice(0,28)+':'+Math.round(e.getBoundingClientRect().width)); e=e.parentElement;}
    return {txt:v.textContent.trim().slice(0,20), w:Math.round(r.width), sw:v.scrollWidth, cw:v.clientWidth, fs:getComputedStyle(v).fontSize,
      chain};});
});
console.log(JSON.stringify(out,null,1));
await p.screenshot({path:'/downloads/items390.png'});
await b.close();
