import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(x=>(x.textContent||'').trim()==='الجدول'); t&&t.click();});await W(2600);
const m=await p.evaluate(()=>{
  const nav=document.querySelector('.boq-tabbar').getBoundingClientRect();
  const rows=[...document.querySelectorAll('.gm-row')];
  const kpis=document.querySelector('.boq-kpis');
  const bar=[...document.querySelectorAll('button')].find(x=>/فاضل/.test(x.textContent||''));
  const inter=[...document.querySelectorAll('.boq-main button,.boq-main select,.boq-main summary,.boq-main a')].filter(e=>e.getBoundingClientRect().height>0);
  const small=inter.filter(e=>{const r=e.getBoundingClientRect();return r.height<43.5||r.width<43.5;});
  const sc=document.querySelector('.boq-main'); const app=document.querySelector('.boq-app');
  return {navTop:Math.round(nav.top), rowsAboveNav:rows.filter(r=>r.getBoundingClientRect().bottom<=nav.top-8).length,
    row1Bottom:Math.round(rows[0].getBoundingClientRect().bottom), row2Bottom:Math.round(rows[1].getBoundingClientRect().bottom),
    kpiH:kpis?Math.round(kpis.getBoundingClientRect().height):null, kpiScroll:kpis?{sw:kpis.scrollWidth,cw:kpis.clientWidth}:null,
    bar:bar?{t:(bar.textContent||'').trim().slice(0,24),h:Math.round(bar.getBoundingClientRect().height),bottom:Math.round(bar.getBoundingClientRect().bottom)}:null,
    touchBad:small.length, touchSample:small.slice(0,6).map(e=>({c:(e.className||e.tagName).toString().slice(0,26),t:(e.textContent||'').trim().slice(0,14),w:Math.round(e.getBoundingClientRect().width),h:Math.round(e.getBoundingClientRect().height)})),
    scrollC: sc?{oh:getComputedStyle(sc).overflowY, sh:sc.scrollHeight, ch:sc.clientHeight}:null, docSH:document.documentElement.scrollHeight, docSW:document.documentElement.scrollWidth};
});
await p.screenshot({path:'/downloads/m390-schedule-after1.png'});
console.log(JSON.stringify(m,null,1));
await b.close();
