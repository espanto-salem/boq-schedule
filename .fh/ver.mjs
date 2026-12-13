import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:900});
const lib={current:'a',list:[{id:'a',name:'مشروع أ',project:proj},{id:'b',name:'el ezz',project:{...proj,name:'el ezz'}}]};
await p.evaluateOnNewDocument((s)=>{try{ if(!localStorage.getItem('__seeded')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('__seeded','1'); } }catch(e){}},JSON.stringify(lib));
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(1000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1500);
const before=await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('boq.versions.v1:')).map(k=>[k,(JSON.parse(localStorage.getItem(k))||[]).length]));
// افتح المشروع التاني من المكتبة

const opened=await p.evaluate(()=>{const s=document.querySelector('.boq-side select'); if(!s) return 'nosel'; const o=[...s.options].find(x=>/el ezz/.test(x.textContent)); if(!o) return 'noopt'; s.value=o.value; s.dispatchEvent(new Event('change',{bubbles:true})); return 'switched';});
await W(3000);
const after=await p.evaluate(()=>({vers:Object.keys(localStorage).filter(k=>k.startsWith('boq.versions.v1:')).map(k=>[k,(JSON.parse(localStorage.getItem(k))||[]).length]), cur:(JSON.parse(localStorage.getItem('boq.projects.v1'))||{}).current}));
console.log(JSON.stringify({before,opened,after}));
await b.close();
