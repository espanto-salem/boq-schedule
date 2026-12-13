import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const BASE=process.argv[2]||'http://127.0.0.1:8899/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:3});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto(BASE+'?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
const goTab=async(t)=>{await p.evaluate((t)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()===t); el&&el.click();},t); await W(1800);};
await goTab('الجدول');
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/تعديل العلاقات$/.test(x.textContent.trim())); b&&b.click();}); await W(1500);
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>{d.open=true;});}); await W(1500);
console.log('rows now', await p.evaluate(()=>document.querySelectorAll('.boq-linkedit-row').length));
const link=await p.evaluate(()=>{
  const rows=[...document.querySelectorAll('.boq-linkedit-row')];
  const sels=[...document.querySelectorAll('.boq-linkedit-row > select')];
  const pairs=[...document.querySelectorAll('.boq-linkedit-pair')];
  const clippedPairs=pairs.filter(el=>el.scrollWidth>el.clientWidth+2).length;
  const first=sels[0], fp=pairs[0];
  const r=first?first.getBoundingClientRect():null, rp=fp?fp.getBoundingClientRect():null;
  const cs=first?getComputedStyle(first):null;
  return {rows:rows.length, selects:sels.length, selW:r?Math.round(r.width):0, selH:r?Math.round(r.height):0, selText:first?first.options[first.selectedIndex]?.text:'',
    pairs:pairs.length, pairW:rp?Math.round(rp.width):0, pairH:rp?Math.round(rp.height):0, clippedPairs};
});
// دوس أول زوج
const tapped=await p.evaluate(()=>{const b=document.querySelector('.boq-linkedit-pair'); if(!b) return null; b.click(); return b.textContent.trim().slice(0,30);});
await W(700);
const sheet=await p.evaluate(()=>{const m=document.querySelector('.boq-modal'); return m?{title:m.querySelector('h3')?.textContent||'', rows:[...m.querySelectorAll('.boq-issues li')].map(x=>x.textContent.trim().slice(0,70))}:null;});
await p.screenshot({path:'/downloads/linkedit-390.png'});
// الجدول التفصيلي
await goTab('البنود');
await p.evaluate(()=>{const d=document.querySelector('#boq-detail-table'); if(d) d.open=true; document.querySelectorAll('details').forEach(d=>{d.open=true;});}); await W(2000);
console.log('tr rows', await p.evaluate(()=>document.querySelectorAll('.boq-tr').length));
const dt=await p.evaluate(()=>{
  const cells=[...document.querySelectorAll('.boq-tr > span[data-label]')];
  const clipped=cells.filter(el=>el.scrollWidth>el.clientWidth+2);
  return {cells:cells.length, clipped:clipped.length, examples:clipped.slice(0,3).map(el=>({t:(el.textContent||'').slice(0,20), w:Math.round(el.getBoundingClientRect().width), sw:el.scrollWidth}))};
});
await p.screenshot({path:'/downloads/detailtable-390.png'});
console.log(JSON.stringify({link,tapped,sheet,dt},null,1));
await b.close();
