import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const out={};
const shoot=async(width,theme)=>{
  const p=await b.newPage(); await p.setViewport({width,height:844,isMobile:width<700,deviceScaleFactor:2});
  const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,90)));
  p.on('console',m=>{ if(m.type()==='error') errs.push('console:'+String(m.text()).slice(0,90)); });
  await p.evaluateOnNewDocument((s,th)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1', th); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}), theme);
  await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2600);
  const tag=`${width}-${theme}`;
  const shot=async(name)=>{ await p.screenshot({path:`/downloads/rz-${tag}-${name}.png`}); };
  const nav=async(label)=>{ await p.evaluate((l)=>{const b=[...document.querySelectorAll('button,a')].find(x=>(x.textContent||'').trim()===l); b&&b.click();},label); await W(2200); };
  const more=async(label)=>{ await p.evaluate(()=>{const m=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').includes('المزيد')); m&&m.click();}); await W(700);
    await p.evaluate((l)=>{const b=[...document.querySelectorAll('button,a')].find(x=>(x.textContent||'').trim()===l); b&&b.click();},label); await W(2200); };
  // items
  if (width<700) await nav('البنود'); else await nav('البنود');
  await shot('items');
  // gantt
  await nav('الجدول'); await shot('gantt');
  // cost
  if (width<700) await nav('التكلفة'); else await nav('التكلفة');
  await shot('cost');
  // prod
  await nav('الإنتاجية'); await shot('prod');
  // analysis
  if (width<700) await more('التحليل'); else await nav('التحليل');
  await shot('analysis');
  // modal: export
  await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/تصدير/.test(x.textContent||'')); b&&b.click();}); await W(1200);
  await shot('modal');
  const overflow=await p.evaluate(()=>document.documentElement.scrollWidth);
  const attr=await p.evaluate(()=>document.documentElement.getAttribute('data-boq-theme'));
  const bg=await p.evaluate(()=>getComputedStyle(document.body).backgroundColor);
  out[tag]={errs,overflow,attr,bg};
  await p.close();
};
for (const w of [390,1280]) for (const th of ['light','dark']) await shoot(w,th);
console.log(JSON.stringify(out,null,1));
await b.close();
