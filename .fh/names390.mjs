import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:3});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('https://gadwal.web.app/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
const goTab=async(t)=>{await p.evaluate((t)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()===t); el&&el.click();},t); await W(1800);};
await goTab('الجدول');
// افتح الجدول التفصيلي بالضغط على الـsummary
await p.evaluate(()=>{const s=[...document.querySelectorAll('summary')].find(x=>/اعرض الجدول التفصيلي/.test(x.textContent||'')); s&&s.click();}); await W(2500);
const dt=await p.evaluate(()=>{
  const cells=[...document.querySelectorAll('.boq-tr > span[data-label]')];
  const clipped=cells.filter(el=>el.scrollWidth>el.clientWidth+2);
  const names=[...document.querySelectorAll('.boq-tr > span.is-name')];
  const longest=names.map(el=>({t:(el.textContent||'').trim(), len:(el.textContent||'').trim().length, el})).sort((a,b)=>b.len-a.len)[0];
  return {rows:document.querySelectorAll('.boq-tr').length, cells:cells.length, clipped:clipped.length,
    clippedEx:clipped.slice(0,3).map(el=>({t:(el.textContent||'').slice(0,18), w:Math.round(el.getBoundingClientRect().width), sw:el.scrollWidth, ws:getComputedStyle(el).whiteSpace})),
    longestName:longest?longest.t.slice(0,80):null, longestLen:longest?longest.len:0};
});
await p.evaluate(()=>{const names=[...document.querySelectorAll('.boq-tr > span.is-name')]; const el=names.map(x=>({x,len:(x.textContent||'').length})).sort((a,b)=>b.len-a.len)[0]?.x; if(el) el.scrollIntoView({block:'center'});}); await W(900);
await p.screenshot({path:'/downloads/dt-names-390.png'});
console.log(JSON.stringify(dt,null,1));
await b.close();
