import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:900,isMobile:true,deviceScaleFactor:1});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(700);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
const tab=async(t)=>{await p.evaluate((txt)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()===txt); el&&el.click();},t); await W(1500);};
const small=()=>p.evaluate(()=>[...document.querySelectorAll('button,[role=button],.boq-userchip')].filter(e=>{const q=e.getBoundingClientRect(); const cs=getComputedStyle(e); return q.width>0&&q.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'&&(q.height<43.5||q.width<43.5);}).map(e=>{const q=e.getBoundingClientRect(); return {t:((e.textContent||'').trim()||e.getAttribute('aria-label')||'').slice(0,14), cls:e.className.toString().slice(0,34), w:Math.round(q.width), h:Math.round(q.height)};}));
for (const t of ['البنود','التكلفة']) { await tab(t); console.log(t, JSON.stringify((await small()).slice(0,10))); }
// settings
const s=await p.evaluate(()=>{const el=[...document.querySelectorAll('button,a')].find(x=>/الإعدادات|خيارات/.test(x.textContent||'')); if(el){el.click(); return true;} return false;});
await W(1500);
console.log('SETTINGS opened='+s, JSON.stringify((await small()).slice(0,10)));
await b.close();
