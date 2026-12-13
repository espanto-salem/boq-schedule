import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(x=>(x.textContent||'').trim()==='الجدول'); t&&t.click();});await W(2500);
await p.evaluate(()=>{const b=[...document.querySelectorAll('.boq-linkbar button')].find(x=>/تعديل العلاقات/.test(x.textContent||'')); b&&b.click();});await W(1200);
await p.evaluate(()=>{window.scrollTo(0,document.documentElement.scrollHeight);}); await W(900);
const r=await p.evaluate(()=>{
  const nav=document.querySelector('.boq-tabbar').getBoundingClientRect();
  const els=[...document.querySelectorAll('.boq-main button,.boq-main select,.boq-main summary,.boq-main input')].filter(e=>e.getBoundingClientRect().height>0);
  const under=els.filter(e=>{const q=e.getBoundingClientRect(); return q.bottom>nav.top-8 && q.top<nav.bottom;}).map(e=>{const q=e.getBoundingClientRect();return {t:(e.textContent||e.getAttribute('aria-label')||e.tagName).trim().slice(0,22),top:Math.round(q.top),bottom:Math.round(q.bottom)};});
  const last=els[els.length-1]; const lr=last.getBoundingClientRect();
  return {navTop:Math.round(nav.top),scrollY:Math.round(window.scrollY),docH:document.documentElement.scrollHeight,
    lastEl:{t:(last.textContent||'').trim().slice(0,20),bottom:Math.round(lr.bottom),ok:lr.bottom<=nav.top-8},underNav:under.slice(0,8),underCount:under.length};
});
await p.screenshot({path:'/downloads/m390-linkmode-bottom.png'});
console.log(JSON.stringify(r,null,1));
await b.close();
