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
  const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='↶ تراجع');
  if(!b) return {none:true};
  const cs=getComputedStyle(b); const chain=[]; let e=b; while(e&&chain.length<6){chain.push((e.className||e.tagName).toString().slice(0,40)); e=e.parentElement;}
  return {h:Math.round(b.getBoundingClientRect().height),minH:cs.minHeight,height:cs.height,padding:cs.padding,font:cs.fontSize,line:cs.lineHeight,box:cs.boxSizing,chain,mq:matchMedia('(max-width: 480px)').matches};
}),null,1));
await b.close();
