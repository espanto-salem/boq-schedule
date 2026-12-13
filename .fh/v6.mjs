import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:900,deviceScaleFactor:1});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(700);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
console.log(JSON.stringify(await p.evaluate(()=>{
 const lum=(c)=>{const m=c.match(/\d+/g).map(Number).slice(0,3).map(v=>{v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);}); return 0.2126*m[0]+0.7152*m[1]+0.0722*m[2];};
 const ratio=(a,b)=>{const l1=lum(a),l2=lum(b); return +(((Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)).toFixed(2));};
 const pick=(txt)=>{const el=[...document.querySelectorAll('*')].find(e=>e.children.length===0&&(e.textContent||'').trim()===txt); if(!el) return null; const cs=getComputedStyle(el); let bg='rgb(255,255,255)'; let n=el; while(n&&n!==document.body){const b2=getComputedStyle(n).backgroundColor; if(b2&&b2!=='rgba(0, 0, 0, 0)'){bg=b2;break;} n=n.parentElement;}
  return {txt, color:cs.color, ratio:ratio(cs.color,bg)};};
 const caps=[...document.querySelectorAll('.boq-caption,.boq-kpi-note,.boq-muted')].slice(0,4).map(e=>{const cs=getComputedStyle(e); let bg='rgb(255,255,255)'; let n=e; while(n&&n!==document.body){const b2=getComputedStyle(n).backgroundColor; if(b2&&b2!=='rgba(0, 0, 0, 0)'){bg=b2;break;} n=n.parentElement;} return {t:(e.textContent||'').trim().slice(0,18), color:cs.color, ratio:ratio(cs.color,bg)};});
 return {main:[pick('المشروع الحالي'), pick('من المقايسة للجدول الزمني')].filter(Boolean), caps};})));
await b.close();
