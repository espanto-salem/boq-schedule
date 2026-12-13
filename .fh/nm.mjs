import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='البنود'); t&&t.click();});await W(4500);
const r1=await p.evaluate(()=>{
  const det=document.querySelector('.boq-namemore'); if(!det) return {none:true};
  const sum=det.querySelector('summary'); const sr=sum.getBoundingClientRect();
  const cell=det.closest('.boq-icell'); const row=det.closest('.boq-irow');
  const bEl=cell.querySelector('b'); const cs=bEl?getComputedStyle(bEl):null;
  return {sumW:Math.round(sr.width), sumH:Math.round(sr.height), rowH:Math.round(row.getBoundingClientRect().height), cellW:Math.round(cell.getBoundingClientRect().width), clamp:cs?cs.webkitLineClamp:null, nameLen:(bEl?.textContent||'').length};
});
const r2=await p.evaluate(async()=>{
  const det=document.querySelector('.boq-namemore'); if(!det) return {none:true};
  det.querySelector('summary').click(); await new Promise(r=>setTimeout(r,600));
  const body=det.querySelector('.boq-namemore-b'); const br=body.getBoundingClientRect();
  const bold=body.querySelector('b');
  const cell=det.closest('.boq-icell'); const cs=getComputedStyle(cell); return {open:det.open, bodyH:Math.round(br.height), bodyScroll:body.scrollHeight, cellOverflow:cs.overflow, cellH:Math.round(cell.getBoundingClientRect().height), fullLen:(body.textContent||'').length, boldLen:(bold?.textContent||'').length, boldWords:(bold?.textContent||'').trim().split(' ').length};
});
await p.screenshot({path:'/downloads/v390-14-items-namechip.png'});
console.log(JSON.stringify({closed:r1,opened:r2},null,1));
await b.close();
