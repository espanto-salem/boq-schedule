import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:900,isMobile:true,deviceScaleFactor:1});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
const clickTab=async(t)=>{const ok=await p.evaluate((txt)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()===txt); if(!el) return false; el.click(); return true;},t); await W(1600); return ok;};
const small=()=>p.evaluate(()=>[...document.querySelectorAll('button,a,[role=button]')].filter(e=>{const q=e.getBoundingClientRect(); const cs=getComputedStyle(e); return q.width>0&&q.height>0&&cs.visibility!=='hidden'&&(q.height<43.5||q.width<43.5);}).map(e=>{const q=e.getBoundingClientRect(); return {t:((e.textContent||'').trim()||e.getAttribute('aria-label')||'').slice(0,16), cls:e.className.toString().slice(0,30), w:Math.round(q.width), h:Math.round(q.height)};}));
for (const t of ['البنود','التكلفة']) { const ok=await clickTab(t); const s=await small(); console.log(t,'ok='+ok,'n='+s.length, JSON.stringify(s.slice(0,8))); }
await b.close();
