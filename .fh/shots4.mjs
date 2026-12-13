import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:900,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
const go=async(t)=>{await p.evaluate((t)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()===t); el&&el.click();},t); await W(1800);};
await go('البنود');
const el1=await p.evaluateHandle(()=>{const s=document.querySelector('.boq-row select'); if(!s) return null; let e=s; for(let i=0;i<6;i++){ if(!e.parentElement) break; e=e.parentElement; const r=e.getBoundingClientRect(); if(r.height>60&&r.height<420&&r.width>300) return e; } return s.parentElement;});
const h1=el1.asElement(); if(h1){ const bb=await h1.boundingBox(); console.log('items box', JSON.stringify(bb)); await h1.screenshot({path:'/downloads/radius-items-row.png'}); }
await go('التكلفة');
const el2=await p.evaluateHandle(()=>{const s=[...document.querySelectorAll('select')].find(x=>/شروط الدفع/.test(x.parentElement?.textContent||'')); if(!s) return null; let e=s; for(let i=0;i<6;i++){ if(!e.parentElement) break; e=e.parentElement; const r=e.getBoundingClientRect(); if(r.height>40&&r.height<400&&r.width>300) return e; } return s.parentElement;});
const h2=el2.asElement(); if(h2){ const bb=await h2.boundingBox(); console.log('cost box', JSON.stringify(bb)); await h2.screenshot({path:'/downloads/radius-cost-row.png'}); }
await b.close();
