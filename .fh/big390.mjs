import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1200);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2500);
// نكبّر المشروع لـ119 بند بأسماء طويلة (نسخة تجريبية على الجهاز بس)
await p.evaluate(()=>{
  const k='boq.projects.v1'; const o=JSON.parse(localStorage.getItem(k)||'{}');
  const rec=(o.list||[]).find(r=>r.id===o.current)||(o.list||[]).find(r=>r.project&&r.project.items);
  const base=rec.project.items.filter(x=>!x.adjust);
  const out=[];
  for(let i=0;i<119;i++){const s=structuredClone(base[i%base.length]);s.id='X'+i;s.code='X'+String(i+1).padStart(3,'0');s.name=s.name+' — تفاصيل تنفيذية ومواصفات فنية واعتمادات ومقاسات وكميات إضافية للبند رقم '+(i+1);out.push(s);}
  rec.project.items=out; rec.project.demoSeed=undefined; rec.project.log=[{at:Date.now(),kind:'edit'}];
  localStorage.setItem(k,JSON.stringify(o));
});
await p.reload({waitUntil:'networkidle2'});await W(3500);
const nav=await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>/^البنود/.test((x.textContent||'').trim()));if(b){b.click();return true}return false;});
await W(2500);
const m=await p.evaluate(()=>{
  const rows=[...document.querySelectorAll('.boq-irow')].filter(x=>!x.classList.contains('is-head'));
  const hs=rows.map(r=>Math.round(r.getBoundingClientRect().height));
  const kpis=document.querySelector('.boq-kpis'); const k0=document.querySelector('.boq-kpi');
  const cs=k0?getComputedStyle(k0):null;
  const gaps=[];for(let i=1;i<Math.min(rows.length,6);i++)gaps.push(Math.round(rows[i].getBoundingClientRect().top-rows[i-1].getBoundingClientRect().bottom));
  return {rows:rows.length,heights:hs.slice(0,6),pageH:Math.round(document.body.scrollHeight),sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,
    kpiW:kpis?Math.round(kpis.getBoundingClientRect().width):0,kpiSW:kpis?kpis.scrollWidth:0,kpiCols:kpis?getComputedStyle(kpis).gridTemplateColumns:'',kpiWide:(()=>{if(!kpis)return [];return [...kpis.querySelectorAll('*')].filter(x=>x.getBoundingClientRect().width>kpis.clientWidth+2).slice(0,6).map(x=>x.className+'='+Math.round(x.getBoundingClientRect().width))})(),kpiCardW:k0?Math.round(k0.getBoundingClientRect().width):0,kpiCardX:k0?Math.round(k0.getBoundingClientRect().left):0,
    gaps,nameClamp:rows[0]?getComputedStyle(rows[0].querySelector('.boq-icell.is-name b')||rows[0]).webkitLineClamp:'',nameDisp:rows[0]?getComputedStyle(rows[0].querySelector('.boq-icell.is-name')||rows[0]).display:'',row0Text:(rows[0]?.innerText||'').replace(/\n+/g,' | ').slice(0,200)};
});
console.log(JSON.stringify(m,null,1));
await p.screenshot({path:'/downloads/mobile/big390-items.png'});
await p.evaluate(()=>window.scrollTo(0,0));await W(300);
await p.screenshot({path:'/downloads/mobile/big390-top.png'});
await b.close();
