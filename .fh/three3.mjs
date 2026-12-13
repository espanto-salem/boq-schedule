import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const seed=JSON.parse(readFileSync('/tmp/p266.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true});
await p.evaluateOnNewDocument((s)=>{ try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('boq.projects.v1', s); sessionStorage.setItem('seeded','1'); } } catch(e){} }, JSON.stringify(seed));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='البنود'); t&&t.click();});await W(2200);
// (1) اسم بند
await p.evaluate(()=>{const rows=[...document.querySelectorAll('.boq-irow')].filter(r=>r.getBoundingClientRect().height>0); (rows.find(r=>r.getAttribute('data-iid')!=='__finish'))?.querySelector('.boq-icell.is-name')?.click();});await W(800);
await p.evaluate(()=>{document.querySelector('.boq-idetail .boq-tools button')?.click();});await W(700);
await p.evaluate(()=>{const inp=[...document.querySelectorAll('.boq-idetail input[type=text]')].find(i=>(i.value||'').length>5); if(!inp) return; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(inp,'اسم-١'); inp.dispatchEvent(new Event('input',{bubbles:true}));});
await W(1200);
// (2) كمية بند تاني
await p.evaluate(()=>{document.querySelector('.boq-idetail .boq-x')?.click();});await W(600);
await p.evaluate(()=>{const rows=[...document.querySelectorAll('.boq-irow')].filter(r=>r.getBoundingClientRect().height>0); const r=rows.filter(x=>x.getAttribute('data-iid')!=='__finish')[3]; r?.querySelector('.boq-icell.is-name')?.click();});await W(800);
await p.evaluate(()=>{document.querySelector('.boq-idetail .boq-tools button')?.click();});await W(700);
await p.evaluate(()=>{const inp=[...document.querySelectorAll('.boq-idetail input[type=number]')][0]; if(!inp) return; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(inp,'777'); inp.dispatchEvent(new Event('input',{bubbles:true})); inp.dispatchEvent(new Event('change',{bubbles:true}));});
await W(1400);
const before=await p.evaluate(()=>{const j=JSON.parse(localStorage.getItem('boq.projects.v1')); const pr=j.list[0].project;
 return {name:pr.items.some(i=>i.name==='اسم-١'), qty:pr.items.some(i=>Math.abs((i.qty||0)-777)<0.001)};});
await p.reload({waitUntil:'networkidle2'});await W(3200);
const after=await p.evaluate(()=>{const j=JSON.parse(localStorage.getItem('boq.projects.v1')); const pr=j.list[0].project;
 return {name:pr.items.some(i=>i.name==='اسم-١'), qty:pr.items.some(i=>Math.abs((i.qty||0)-777)<0.001)};});
console.log(JSON.stringify({before,after},null,1));
await b.close();
