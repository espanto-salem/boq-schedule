import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true});
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(x=>(x.textContent||'').trim()==='الجدول'); t&&t.click();});await W(2500);
console.log(JSON.stringify(await p.evaluate(()=>{
  const tbl=document.querySelector('.boq-lktable')||document.querySelector('.gm-box');
  const sec=tbl?tbl.closest('.boq-sec'):null;
  const walk=(el,d)=>{const r=el.getBoundingClientRect(); const o={c:(el.className||el.tagName).toString().slice(0,32),y:Math.round(r.top),h:Math.round(r.height),kids:[]};
    if(d<3) [...el.children].forEach(k=>{const kr=k.getBoundingClientRect(); if(kr.height>0) o.kids.push(walk(k,d+1));});
    return o;};
  return {secTop:sec?Math.round(sec.getBoundingClientRect().top):null, tree:sec?walk(sec,0):null};
}),null,1).slice(0,6000));
await b.close();
