import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:900,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
const go=async(t)=>{await p.evaluate((t)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()===t); el&&el.click();},t); await W(1800);};
const clipOf=async(sel)=>p.evaluate((sel)=>{
  let el=null;
  if(sel==='items') el=document.querySelector('.boq-row select')||document.querySelector('select');
  else el=[...document.querySelectorAll('select')].find(x=>/شروط الدفع/.test(x.parentElement?.textContent||''));
  if(!el) return null; const r=el.getBoundingClientRect();
  return {x:Math.max(0,r.left+scrollX-60), y:Math.max(0,r.top+scrollY-140), width:Math.min(900,r.width+420), height:300};
},sel);
await go('البنود');
const c1=await clipOf('items'); if(c1){await p.screenshot({path:'/downloads/radius-items-row.png', clip:c1});}
await go('التكلفة');
const c2=await clipOf('cost'); if(c2){await p.screenshot({path:'/downloads/radius-cost-row.png', clip:c2});}
console.log(JSON.stringify({c1,c2}));
await b.close();
