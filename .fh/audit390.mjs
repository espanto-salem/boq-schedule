import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const SHOTS=process.env.SHOTS==='1';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{try{ if(!localStorage.getItem('__sd')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('__sd','1'); } }catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(1000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);

const navTo=async(name)=>{
  await p.evaluate((n)=>{
    const tb=[...document.querySelectorAll('.boq-tabbar button')].find(x=>(x.textContent||'').trim().replace(/^⋯/,'')===n);
    if(tb){tb.click();return;}
    const m=[...document.querySelectorAll('.boq-tabbar button')].find(x=>/المزيد/.test(x.textContent||''));
    m&&m.click();
  },name);
  await W(500);
  await p.evaluate((n)=>{
    const inMenu=[...document.querySelectorAll('.boq-menu button, [role=menu] button')].filter(x=>(x.textContent||'').trim()===n);
    if(inMenu.length){inMenu[0].click();return;}
    const tb=[...document.querySelectorAll('.boq-tabbar button')].find(x=>(x.textContent||'').trim().replace(/^⋯/,'')===n);
    tb&&tb.click();
  },name);
  await W(2600);
};

const generic=async()=>await p.evaluate(()=>{
  const nav=document.querySelector('.boq-tabbar'); const nr=nav?nav.getBoundingClientRect():{top:783,height:61,bottom:844};
  const doc=document.documentElement;
  const inter=[...document.querySelectorAll('.boq-main button, .boq-main a, .boq-main select, .boq-main input:not([type=hidden]), .boq-main summary, .boq-modal button, .boq-modal select, .boq-modal input, .boq-side button, .boq-drawer button')]
    .filter(e=>{const r=e.getBoundingClientRect(); return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden';});
  const small=inter.map(e=>({e,r:e.getBoundingClientRect()})).filter(({r})=>r.height<43.5||r.width<43.5)
    .map(({e,r})=>({c:(e.className||e.tagName).toString().split(' ').filter(x=>x.startsWith('boq')||x.startsWith('gm')).slice(0,2).join('.')||e.tagName,t:(e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,20),w:Math.round(r.width),h:Math.round(r.height)}));
  const clip=[];
  document.querySelectorAll('.boq-main *, .boq-modal *').forEach(e=>{ if(e.children.length)return; const t=(e.textContent||'').trim(); if(t.length<5)return;
    if(e.scrollWidth>e.clientWidth+2){const cs=getComputedStyle(e); clip.push({c:(e.className||e.tagName).toString().slice(0,20),t:t.slice(0,18),sw:e.scrollWidth,cw:e.clientWidth,to:cs.textOverflow,lc:cs.webkitLineClamp});}});
  return {docSW:doc.scrollWidth, vw:innerWidth, navTop:Math.round(nr.top),
    touchBad:small.length, touchSample:small.slice(0,6),
    clipBad:clip.length, clipSample:clip.slice(0,6)};
});
const navCover=async()=>await p.evaluate(()=>{
  const nav=document.querySelector('.boq-tabbar').getBoundingClientRect();
  const els=[...document.querySelectorAll('.boq-main button, .boq-main a, .boq-main select, .boq-main input:not([type=hidden]), .boq-main summary')].filter(e=>{const r=e.getBoundingClientRect();return r.height>0;});
  if(!els.length) return {n:0};
  const last=els[els.length-1];
  last.scrollIntoView({block:'end'});
  return new Promise(res=>setTimeout(()=>{const r=last.getBoundingClientRect();
    res({t:(last.textContent||last.tagName).trim().slice(0,20),bottom:Math.round(r.bottom),navTop:Math.round(nav.top),ok:r.bottom<=nav.top-8});},600));
});
const shot=async(n)=>{ if(SHOTS) await p.screenshot({path:`/downloads/m390-${n}.png`}); };

const out={};
// 1 schedule
await navTo('الجدول'); out.schedule={...(await generic())};
out.schedule.spec=await p.evaluate(()=>{
  const nav=document.querySelector('.boq-tabbar').getBoundingClientRect();
  const rows=[...document.querySelectorAll('.gm-row')];
  const full=rows.filter(r=>r.getBoundingClientRect().bottom<=nav.top-8).length;
  const nameCell=document.querySelector('.gm-name');
  const sel=document.querySelector('.boq-main select');
  const kpis=document.querySelector('.boq-kpis');
  const ctrl=document.querySelector('.boq-main > *');
  const bar=[...document.querySelectorAll('button')].find(x=>/فاضل\s*\d/.test(x.textContent||''));
  const gb=document.querySelector('.gm-box');
  const gs=getComputedStyle(gb||document.body);
  return {ganttRowsAboveNav:full, rowH:rows[0]?Math.round(rows[0].getBoundingClientRect().height):null,
    nameCellW:nameCell?Math.round(nameCell.getBoundingClientRect().width):null,
    nameCellLines:nameCell?Math.round(nameCell.getBoundingClientRect().height/ (parseFloat(getComputedStyle(nameCell).lineHeight)||20)):null,
    longestName:(()=>{const t=[...document.querySelectorAll('.gm-name-t')]; const w=t.map(e=>({t:e.textContent||'',sw:e.scrollWidth,cw:e.clientWidth})).sort((a,b)=>(b.t.length)-(a.t.length))[0]; return w?{t:w.t.slice(0,40),len:w.t.length,sw:w.sw,cw:w.cw,clipped:w.sw>w.cw+2}:null})(),
    scaleSelectH:sel?Math.round(sel.getBoundingClientRect().height):null,
    kpiRowH:kpis?Math.round(kpis.getBoundingClientRect().height):null,
    kpiOverflow: kpis?getComputedStyle(kpis).overflowX:null,
    ganttInnerScroll: gb?{sw:gb.scrollWidth,cw:gb.clientWidth,ox:gs.overflowX}:null,
    decisionBar: bar?{t:(bar.textContent||'').trim().slice(0,20),h:Math.round(bar.getBoundingClientRect().height),y:Math.round(bar.getBoundingClientRect().top)}:null};
});
out.schedule.navCover=await navCover(); await shot('1-schedule');
// 2 items
await navTo('البنود'); out.items={...(await generic())}; await shot('2-items');
// 3 cost
await navTo('التكلفة'); out.cost={...(await generic())};
out.cost.spec=await p.evaluate(()=>{
  const tab=document.querySelector('.boq-main table');
  const cards=[...document.querySelectorAll('.boq-main [class*=stmt], .boq-main [class*=kashf], .boq-main [class*=claim]')].length;
  return {tablePresent:!!tab, tableSW:tab?tab.scrollWidth:null, tableCW:tab?tab.clientWidth:null, cardEls:cards};
});
await shot('3-cost');
// 4 progress
await navTo('المتابعة'); out.progress={...(await generic())}; await shot('4-progress');
// 5 analysis
await navTo('التحليل'); out.analysis={...(await generic())};
out.analysis.spec=await p.evaluate(()=>{
  const appr=[...document.querySelectorAll('button')].find(x=>/اعتماد الجدول/.test(x.textContent||''));
  const pend=[...document.querySelectorAll('.boq-main *')].filter(e=>!e.children.length&&/قرار/.test(e.textContent||'')).slice(0,3).map(e=>(e.textContent||'').trim().slice(0,40));
  return {approveBtn: appr?{t:(appr.textContent||'').trim(),disabled:appr.disabled,h:Math.round(appr.getBoundingClientRect().height),y:Math.round(appr.getBoundingClientRect().top)}:null, pendText:pend};
});
await shot('5-analysis');
// 6 sim
await navTo('سلاحك السري'); out.sim={...(await generic())}; await shot('6-sim');
// 7 settings
await navTo('إعدادات المشروع'); out.settings={...(await generic())}; await shot('7-settings');
// 8 library
await navTo('مكتبة المشاريع'); out.library={...(await generic())}; await shot('8-library');
// 9 review queue (from schedule decision bar)
await navTo('الجدول');
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/فاضل\s*\d/.test(x.textContent||'')); b&&b.click();});
await W(1800);
out.queue={...(await generic())};
out.queue.spec=await p.evaluate(()=>{
  const panel=document.querySelector('.review-panel');
  if(!panel) return {panel:false};
  const btns=[...panel.querySelectorAll('button')].filter(x=>/اعتمد|اعتماد|رفض/.test(x.textContent||'')).slice(0,4).map(x=>({t:(x.textContent||'').trim().slice(0,14),w:Math.round(x.getBoundingClientRect().width),h:Math.round(x.getBoundingClientRect().height)}));
  const cnt=[...panel.querySelectorAll('*')].filter(e=>!e.children.length&&/قرار/.test(e.textContent||'')).slice(0,2).map(e=>(e.textContent||'').trim().slice(0,40));
  return {panel:true,panelH:Math.round(panel.getBoundingClientRect().height),btns,cnt};
});
await shot('9-queue');
writeFileSync('/tmp/audit.json',JSON.stringify(out,null,1));
console.log(JSON.stringify(out,null,1));
await b.close();
