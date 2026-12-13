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
// control stack above gantt table
const ctl=await p.evaluate(()=>{
  const tb=document.querySelector('.boq-lktable')||document.querySelector('.gm-box');
  const out=[]; let e=tb; const sec=tb?tb.closest('.boq-sec'):null;
  if(sec){[...sec.children].forEach(c=>{const r=c.getBoundingClientRect(); if(r.height>0) out.push({c:(c.className||c.tagName).toString().slice(0,30),y:Math.round(r.top),h:Math.round(r.height),t:(c.textContent||'').trim().slice(0,16)});});}
  return {ganttBoxTop: tb?Math.round(tb.getBoundingClientRect().top):null, sec};
});
// open row editor via chevron
await p.evaluate(()=>{const c=document.querySelector('.gm-chev'); c&&c.click();});await W(900);
await p.screenshot({path:'/downloads/m390-sheet-rowopen.png'});
// open RelEditor via «تعديل» button in links table
const opened=await p.evaluate(()=>{const b=[...document.querySelectorAll('.boq-lktable button')].find(x=>/^تعديل$/.test((x.textContent||'').trim())); if(b){b.click();return true;} return false;});
await W(1200);
const geom=await p.evaluate(()=>{const m=document.querySelector('.boq-modal'); if(!m)return{open:false}; const r=m.getBoundingClientRect(); const nav=document.querySelector('.boq-tabbar').getBoundingClientRect(); const back=document.querySelector('.boq-modal-back');
 return {open:true,label:m.getAttribute('aria-label'),y:Math.round(r.top),h:Math.round(r.height),bottom:Math.round(r.bottom),navTop:Math.round(nav.top),backBg:back?getComputedStyle(back).backgroundColor:null};});
await p.screenshot({path:'/downloads/m390-sheet-releditor.png'});
console.log(JSON.stringify({ctl,opened,geom},null,1));
await b.close();
