import puppeteer from 'puppeteer-core';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1366,height:900});
p.on('pageerror',e=>console.log('pageerror',e.message));
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle0'});
const clickT=async t=>{await p.evaluate(t=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes(t)); if(x)x.click()},t);await sleep(800)};
await clickT('ادخل كضيف'); await clickT('مشروع تجريبي');
const side=async t=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e[e.length-1].click()},t);await sleep(700)};
const tabs=['البنود','الإنتاجية','الجدول','التحليل','التكلفة','المتابعة','الإعدادات'];
let fails=0,checks=0;
const widths=[320,360,390,768,1024,1366,1920,390,1366];
for(const w of widths){
  await p.setViewport({width:w,height:800,isMobile:w<700,hasTouch:w<700});await sleep(500);
  for(const t of tabs){
    await side(t);
    const r=await p.evaluate(()=>{
      const out=[];const de=document.documentElement;
      if(de.scrollWidth>de.clientWidth+1)out.push('H-OVERFLOW '+(de.scrollWidth-de.clientWidth));
      document.querySelectorAll('body *').forEach(el=>{
        const cs=getComputedStyle(el); if(cs.display==='none'||el.closest('.is-off'))return;
        const r=el.getBoundingClientRect(); if(!r.width||!r.height)return;
        const txt=(el.childNodes.length&&[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()));
        if(!txt)return;
        if((cs.overflowX==='hidden'||cs.overflowX==='clip'||cs.textOverflow==='ellipsis')&&el.scrollWidth>el.clientWidth+1&&!el.closest('.boq-scroll,.boq-gantt,svg')) out.push('CLIP '+el.tagName+'.'+el.className+' "'+el.textContent.trim().slice(0,30)+'" '+el.scrollWidth+'>'+el.clientWidth);
        // text outside viewport
        if(r.left<-1||r.right>window.innerWidth+1){ if(!el.closest('.boq-scroll,.boq-gantt,.boq-table2,table,svg'))out.push('OFFSCREEN '+el.tagName+'.'+el.className+' "'+el.textContent.trim().slice(0,30)+'"');}
      });
      document.querySelectorAll('input:not([type=checkbox]):not([type=file]):not([type=date]),select,textarea').forEach(el=>{
        if(el.closest('.is-off'))return; const r=el.getBoundingClientRect(); if(!r.width)return;
        const cs=getComputedStyle(el); const c=document.createElement('canvas').getContext('2d'); c.font=cs.font;
        const v=el.tagName==='SELECT'?el.options[el.selectedIndex]?.text||'':el.value;
        const w=c.measureText(v).width; const avail=el.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)-(el.tagName==='SELECT'?22:0);
        if(w>avail+1)out.push('INPUT-CLIP '+(el.getAttribute('aria-label')||el.className)+' "'+v.slice(0,20)+'" '+Math.round(w)+'>'+Math.round(avail));
      });
      return out.slice(0,8);
    });
    checks++; if(r.length){fails++;console.log(w,t,r)}
  }
}
console.log('checks',checks,'fails',fails);
await b.close();
