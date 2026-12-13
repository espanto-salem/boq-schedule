import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1280,height:900});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate((x)=>{localStorage.setItem('boq.projects.v1',JSON.stringify({current:'l1',list:[{id:'l1',name:'مقايسة',project:x}]}))},proj);
await p.reload({waitUntil:'networkidle2'});await W(4000);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='الجدول'); b&&b.click()});await W(2000);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/تعديل العلاقات/.test(x.textContent||'')); b&&b.click()});await W(1200);
await p.evaluate(()=>{const d=[...document.querySelectorAll('details')].find(x=>/تعديل العلاقات الموجودة/.test(x.textContent||'')); if(d) d.open=true});await W(1000);
const out=await p.evaluate(()=>{
  const rows=[...document.querySelectorAll('.boq-linkedit-row')];
  const info=(r)=>{const pair=r.querySelector('.boq-linkedit-pair'), src=r.querySelector('.boq-linkedit-src'), sel=r.querySelector('select');
    const pb=pair.getBoundingClientRect(), sb=src.getBoundingClientRect();
    return {pair:pair.textContent.trim().slice(0,40), src:src.textContent.trim(), gap:Math.round(sb.left-pb.right),
      selText:sel.options[sel.selectedIndex].textContent, sw:sel.scrollWidth, cw:sel.clientWidth, clipped:sel.scrollWidth>sel.clientWidth+1,
      border:getComputedStyle(src).borderInlineStartWidth};};
  const r0=rows[0]; const cs=getComputedStyle(r0);
  const box={disp:cs.display, gap:cs.gap, fw:cs.flexWrap, w:Math.round(r0.getBoundingClientRect().width),
    kids:[...r0.children].map(k=>({c:(k.className||k.tagName).toString().slice(0,24), x:Math.round(k.getBoundingClientRect().left), w:Math.round(k.getBoundingClientRect().width), y:Math.round(k.getBoundingClientRect().top)}))};
  return {box, rows:rows.length, first:rows.slice(0,3).map(info), srcVals:[...new Set(rows.map(r=>r.querySelector('.boq-linkedit-src').textContent.trim()))].slice(0,6)};
});
console.log(JSON.stringify(out,null,1));
await p.evaluate(()=>{const r=document.querySelectorAll('.boq-linkedit-row')[1]; if(r) r.scrollIntoView({block:'center'});});await W(600);
await p.screenshot({path:'/downloads/fix1-links.png'});
// analysis page
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/المزيد/.test(x.textContent||'')); b&&b.click()});await W(600);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a,li')].find(x=>(x.textContent||'').trim()==='التحليل'); b&&b.click()});await W(2500);
const an=await p.evaluate(()=>{const t=document.body.innerText;
  return {score:(t.match(/الدرجة[^\n]{0,60}/)||[])[0], sum:(t.match(/مفيش تعارضات[^\n]{0,60}|الجدول سليم[^\n]{0,80}/)||[])[0]};});
console.log('ANALYSIS '+JSON.stringify(an));
await p.evaluate(()=>{const el=[...document.querySelectorAll('.boq-dash-card')].find(x=>/جودة الجدول/.test(x.textContent||'')); if(el) el.scrollIntoView({block:'center'});});await W(600);
await p.screenshot({path:'/downloads/fix1-analysis.png'});
await b.close();
