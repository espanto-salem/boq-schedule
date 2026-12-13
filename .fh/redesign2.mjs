import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const run=async(width,theme)=>{
  const p=await b.newPage(); await p.setViewport({width,height:844,isMobile:width<700,deviceScaleFactor:2});
  await p.evaluateOnNewDocument((s,th)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1', th); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}), theme);
  await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2600);
  if (width<700) { await p.evaluate(()=>{const m=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').includes('المزيد')); m&&m.click();}); await W(700);
    await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>(x.textContent||'').trim()==='التحليل'); b&&b.click();}); await W(2400);
    await p.evaluate(()=>{const d=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||'')==='إغلاق'||(b.textContent||'').trim()==='×'); d&&d.click();}); await W(800);
  } else { await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>(x.textContent||'').trim()==='التحليل'); b&&b.click();}); await W(2600); }
  await p.screenshot({path:`/downloads/rz2-${width}-${theme}-analysis.png`});
  const toggle=await p.evaluate(()=>{const b=document.querySelector('.boq-theme-toggle'); if(!b) return null; const r=b.getBoundingClientRect(); return {w:Math.round(r.width),h:Math.round(r.height),visible:r.width>0&&r.height>0,txt:(b.textContent||'').trim()};});
  await p.close(); return toggle;
};
const a=await run(390,'light'); const c=await run(1280,'light'); const d=await run(390,'dark');
console.log(JSON.stringify({toggle390:a,toggle1280:c,toggle390dark:d},null,1));
await b.close();
