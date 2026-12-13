import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:3});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('https://gadwal.web.app/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='المتابعة'); el&&el.click();}); await W(2200);
const h=await p.evaluateHandle(()=>{const f=document.querySelector('.boq-delay-add'); if(!f) return null; const sub=[...document.querySelectorAll('.boq-sub')].find(e=>/سجل التأخيرات/.test(e.textContent||'')); return sub?sub.parentElement:f;});
const el=h.asElement();
if(el){ await el.screenshot({path:'/downloads/delay-390-row.png'}); const bb=await el.boundingBox(); console.log('box',JSON.stringify(bb)); }
const m=await p.evaluate(()=>{const f=document.querySelector('.boq-delay-add'); const r=f.getBoundingClientRect(); const btn=f.querySelector('.boq-cal-btn').getBoundingClientRect(); const inp=f.querySelector('.boq-datef input').getBoundingClientRect(); return {rowH:Math.round(r.height), datef:Math.round(f.querySelector('.boq-datef').getBoundingClientRect().height), input:Math.round(inp.width)+'x'+Math.round(inp.height), cal:Math.round(btn.width)+'x'+Math.round(btn.height), sha:document.querySelector('meta[name=boq-sha]')?.content};});
console.log(JSON.stringify(m));
await b.close();
