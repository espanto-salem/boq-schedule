import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const width=Number(process.argv[2]||390);
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width,height:900,isMobile:width<700,deviceScaleFactor:2});
const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,100));}); p.on('pageerror',e=>errs.push('PE:'+String(e).slice(0,100)));
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
// dataset truth
const truth=await p.evaluate(()=>{const raw=localStorage.getItem('boq.projects.v1'); const lib=JSON.parse(raw); const pr=lib.list[0].project;
 const items=pr.items||[]; const links=pr.links||pr.relations||[];
 return {keys:Object.keys(pr).slice(0,30), items:items.length, links:Array.isArray(links)?links.length:null, linkSample:Array.isArray(links)?links.slice(0,2):null};});
console.log('DATA', JSON.stringify(truth));
// open relations review
const clicked=await p.evaluate(()=>{const el=[...document.querySelectorAll('button,a')].find(x=>/مراجعة العلاقات/.test(x.textContent||'')); if(!el) return false; el.click(); return true;});
await W(2000);
const view=await p.evaluate(()=>{const m=document.querySelector('.boq-modal, [role=dialog], .boq-sheet'); const root=m||document.querySelector('.boq-main');
 const txt=(root?.innerText||'').slice(0,1200);
 const nums=[...txt.matchAll(/\d[\d,\.]*/g)].map(x=>x[0]).slice(0,40);
 return {modal:!!m, cls:m?m.className.toString().slice(0,40):null, txt, nums};});
console.log('REVIEW clicked='+clicked, JSON.stringify(view).slice(0,1800));
await p.screenshot({path:`/downloads/rel-${width}.png`});
console.log('ERRS',errs.length, errs.slice(0,3).join(' || '));
await b.close();
