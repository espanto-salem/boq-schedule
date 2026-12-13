import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const out={};
for (const theme of ['light','dark']) {
 const p=await b.newPage(); await p.setViewport({width:1280,height:844,deviceScaleFactor:2});
 await p.evaluateOnNewDocument((s,t)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1',t); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}), theme);
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(700);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
 await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(1800);
 const read=async()=>p.evaluate(()=>{const btn=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='أسماء كاملة'); if(!btn) return 'no-btn'; const s=getComputedStyle(btn); const lbl=btn.querySelector('.boq-icobtn-lbl'); const ls=lbl?getComputedStyle(lbl):null;
  const lum=(c)=>{const m=c.match(/\d+(\.\d+)?/g).map(Number).slice(0,3).map(v=>{v/=255; return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055,2.4);}); return 0.2126*m[0]+0.7152*m[1]+0.0722*m[2];};
  const cr=(a,b)=>{const l1=lum(a),l2=lum(b); return +(((Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)).toFixed(2));};
  const q=btn.getBoundingClientRect();
  return {pressed:btn.getAttribute('aria-pressed'),w:Math.round(q.width),h:Math.round(q.height),bg:s.backgroundColor,color:s.color,lblColor:ls?ls.color:null,contrast:ls?cr(s.backgroundColor,ls.color):null,font:ls?ls.fontSize:null};});
 const off=await read();
 await p.evaluate(()=>{[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='أسماء كاملة')?.click();}); await W(900);
 const on=await read();
 const clipped=await p.evaluate(()=>{const cells=[...document.querySelectorAll('.boq-gbody .boq-glabel.is-item > *')]; const bad=cells.filter(c=>c.scrollHeight>c.clientHeight+1||c.scrollWidth>c.clientWidth+1).slice(0,6).map(c=>({cls:(c.className||'').toString().slice(0,26),ch:c.clientHeight,sh:c.scrollHeight,cw:c.clientWidth,sw:c.scrollWidth,lh:getComputedStyle(c).lineHeight,fs:getComputedStyle(c).fontSize,disp:getComputedStyle(c).display})); return {total:cells.length,bad};});
 out[theme]={off,on,clipped};
 await p.screenshot({path:`/downloads/btn-${theme}-on.png`,clip:{x:520,y:0,width:320,height:70}});
 await p.close();
}
console.log(JSON.stringify(out));
await b.close();
