import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:950,deviceScaleFactor:1});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()==='التكلفة'); el&&el.click();}); await W(1800);
const info=await p.evaluate(()=>{
  const out=[];
  document.querySelectorAll('input,select,textarea').forEach(el=>{
    const r=el.getBoundingClientRect(); if(r.width<20||r.height<14) return;
    if(getComputedStyle(el).borderTopLeftRadius!=='0px') return;
    const chain=[]; let e=el; for(let i=0;i<4&&e;i++){ chain.push(e.tagName.toLowerCase()+(typeof e.className==='string'&&e.className?'.'+e.className.split(' ').slice(0,2).join('.'):'')); e=e.parentElement; }
    out.push({chain:chain.join(' < '), type:el.type, val:(el.value||'').slice(0,10), w:Math.round(r.width), h:Math.round(r.height), txt:(el.getAttribute('aria-label')||el.getAttribute('placeholder')||'')});
  });
  return out;
});
console.log(JSON.stringify(info,null,1));
await b.close();
