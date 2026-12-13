import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:3});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('https://gadwal.web.app/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(1800);
await p.evaluate(()=>{const s=[...document.querySelectorAll('summary')].find(x=>/اعرض الجدول التفصيلي/.test(x.textContent||'')); s&&s.click();}); await W(2500);
const m=await p.evaluate(()=>{
  const row=document.querySelector('.boq-tr');
  const cs=row?getComputedStyle(row):null;
  const cells=[...document.querySelectorAll('.boq-tr > span[data-label]')];
  const clipped=cells.filter(el=>el.scrollWidth>el.clientWidth+2);
  return {cols:cs?cs.gridTemplateColumns:'', children:row?row.children.length:0, cells:cells.length, clipped:clipped.length,
    first5:cells.slice(0,5).map(el=>({t:(el.textContent||'').slice(0,16), w:Math.round(el.getBoundingClientRect().width), sw:el.scrollWidth}))};
});
// صف فيه أطول اسم
await p.evaluate(()=>{const names=[...document.querySelectorAll('.boq-tr > span.is-name')]; const el=names.map(x=>({x,len:(x.textContent||'').length})).sort((a,b)=>b.len-a.len)[0]?.x; if(el){ el.scrollIntoView({block:'center'}); }}); await W(900);
await p.screenshot({path:'/downloads/dt-names-390.png'});
console.log(JSON.stringify(m));
await b.close();
