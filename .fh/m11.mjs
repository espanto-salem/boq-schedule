import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true});
await p.evaluateOnNewDocument((s)=>{try{ if(!localStorage.getItem('__sd')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('__sd','1'); } }catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(1000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2000);
const R={};
// --- schedule page, link mode on
await p.evaluate(()=>{const map={schedule:'الجدول'};const b=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')==='schedule'); if(b)b.click(); else {const m=[...document.querySelectorAll('button,a,li')].find(x=>(x.textContent||'').trim()==='الجدول'); m&&m.click();}});
await W(2500);
R.beforeLinkMode=await p.evaluate(()=>{
  const nav=document.querySelector('.boq-tabbar').getBoundingClientRect();
  const out=[];
  document.querySelectorAll('.boq-linkbar button').forEach(bt=>{const r=bt.getBoundingClientRect(); out.push({t:(bt.textContent||'').trim().slice(0,26),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)});});
  return {navTop:Math.round(nav.top),navH:Math.round(nav.height),btns:out};
});
await p.evaluate(()=>{const b=[...document.querySelectorAll('.boq-linkbar button')].find(x=>/تعديل العلاقات/.test(x.textContent||'')); b&&b.click();});
await W(1500);
R.linkModeOn=await p.evaluate(()=>{
  const nav=document.querySelector('.boq-tabbar').getBoundingClientRect();
  const btns=[...document.querySelectorAll('.boq-linkbar button')].map(bt=>{const r=bt.getBoundingClientRect(); return {t:(bt.textContent||'').trim().slice(0,26),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};});
  // overlaps between sibling buttons
  const ov=[]; for(let i=0;i<btns.length;i++)for(let j=i+1;j<btns.length;j++){const a=btns[i],c=btns[j];
    if(a.x<c.x+c.w&&c.x<a.x+a.w&&a.y<c.y+c.h&&c.y<a.y+a.h) ov.push([a.t,c.t]);}
  // interactive under nav
  const under=[...document.querySelectorAll('.boq-main button, .boq-main a, .boq-main input, .boq-main select, .boq-main summary')]
    .map(e=>({e,r:e.getBoundingClientRect()})).filter(({r})=>r.bottom>nav.top+1&&r.top<nav.bottom)
    .map(({e,r})=>({t:(e.textContent||e.getAttribute('aria-label')||e.tagName).trim().slice(0,24),y:Math.round(r.top),h:Math.round(r.height)}));
  return {navTop:Math.round(nav.top),btns,overlaps:ov,underNav:under.slice(0,12),underCount:under.length};
});
// can the critical buttons be scrolled above nav?
R.scrollTest=await p.evaluate(()=>{
  const nav=document.querySelector('.boq-tabbar').getBoundingClientRect();
  const res=[];
  ['افصل العلاقات المحددة','إلغاء التحديد'].forEach(t=>{
    const b=[...document.querySelectorAll('.boq-main button')].find(x=>(x.textContent||'').trim()===t);
    if(!b){res.push({t,found:false});return;}
    b.scrollIntoView({block:'center'}); const r=b.getBoundingClientRect();
    res.push({t,found:true,y:Math.round(r.top),h:Math.round(r.height),clearOfNav:r.bottom<=nav.top});
  });
  const d=document.querySelector('.boq-linkedit summary');
  if(d){d.scrollIntoView({block:'center'}); const r=d.getBoundingClientRect(); res.push({t:'summary',y:Math.round(r.top),h:Math.round(r.height),clearOfNav:r.bottom<=nav.top});}
  return res;
});
// touch targets
R.touch=await p.evaluate(()=>{
  const g={}; const small=[];
  document.querySelectorAll('.boq-main button, .boq-main a, .boq-main select, .boq-main summary').forEach(e=>{
    const r=e.getBoundingClientRect(); if(r.height===0) return;
    if(r.height<43.5){ const c=(e.className||e.tagName).toString().split(' ').filter(x=>x.startsWith('boq')||x.startsWith('gm')).slice(0,2).join('.')||e.tagName;
      g[c]=(g[c]||0)+1; if(small.length<8) small.push({c,t:(e.textContent||'').trim().slice(0,18),w:Math.round(r.width),h:Math.round(r.height)});}
  });
  return {groups:g,sample:small};
});
// clipped text with styles
R.clip=await p.evaluate(()=>{
  const out=[];
  document.querySelectorAll('.boq-main *').forEach(e=>{
    if(e.children.length) return;
    const t=(e.textContent||'').trim(); if(t.length<6) return;
    if(e.scrollWidth>e.clientWidth+2){const cs=getComputedStyle(e);
      out.push({c:(e.className||e.tagName).toString().slice(0,24),sw:e.scrollWidth,cw:e.clientWidth,t:t.slice(0,20),to:cs.textOverflow,ws:cs.whiteSpace,lc:cs.webkitLineClamp});}
  });
  return out.slice(0,14);
});
// inner scroll wrappers
R.innerScroll=await p.evaluate(()=>[...document.querySelectorAll('.boq-main *')].filter(e=>{const cs=getComputedStyle(e);return /auto|scroll/.test(cs.overflowX)&&e.scrollWidth>e.clientWidth+2;}).slice(0,8).map(e=>({c:(e.className||e.tagName).toString().slice(0,24),sw:e.scrollWidth,cw:e.clientWidth})));
// open RelEditor from a row
R.releditor=await p.evaluate(async()=>{
  const b=[...document.querySelectorAll('.boq-main button')].find(x=>/^تعديل$/.test((x.textContent||'').trim()));
  if(!b) return {found:false};
  b.click(); return {found:true};
});
await W(1200);
R.releditorGeom=await p.evaluate(()=>{
  const m=document.querySelector('.boq-modal'); if(!m) return {open:false};
  const r=m.getBoundingClientRect(); const nav=document.querySelector('.boq-tabbar').getBoundingClientRect();
  const tbl=document.querySelector('.boq-lktable')||document.querySelector('table');
  const tr=tbl?tbl.getBoundingClientRect():null;
  const back=document.querySelector('.boq-modal-back');
  return {open:true,label:m.getAttribute('aria-label'),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),
    navTop:Math.round(nav.top),tableVisiblePx: tr?Math.max(0,Math.round(Math.min(tr.bottom,nav.top)-Math.max(tr.top,0))):null,
    backBg:back?getComputedStyle(back).backgroundColor:null};
});
console.log(JSON.stringify(R,null,1));
await b.close();
