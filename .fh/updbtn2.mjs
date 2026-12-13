import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/p266.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true});
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2300);
await p.evaluate(()=>{const m=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').includes('المزيد')); m&&m.click();});await W(900);
await p.evaluate(()=>{const btn=[...document.querySelectorAll('button,a')].find(b=>(b.textContent||'').trim()==='التحليل'); btn&&btn.click();});await W(3000);
const r=await p.evaluate(()=>{
  const out={aria:[],small:[]};
  document.querySelectorAll('button,a,[role=button]').forEach(b=>{
    const lbl=((b.getAttribute('aria-label')||'')+' '+(b.getAttribute('title')||'')+' '+(b.textContent||'')).trim();
    const q=b.getBoundingClientRect();
    if(q.width===0) return;
    if(/تحديث/.test(lbl)) out.aria.push({txt:(b.textContent||'').trim().slice(0,18), aria:(b.getAttribute('aria-label')||'').slice(0,30), w:Math.round(q.width),h:Math.round(q.height),cls:(b.className||'').slice(0,50)});
    if((q.width<44||q.height<44)&&/تحديث|refresh/i.test(lbl)) out.small.push({w:Math.round(q.width),h:Math.round(q.height),cls:(b.className||'').slice(0,40)});
  });
  return out;});
console.log(JSON.stringify(r,null,1));
await b.close();
