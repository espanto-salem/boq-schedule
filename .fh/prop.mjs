import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2000);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim()==='الجدول');b?.click();});await W(3000);
const info=await p.evaluate(()=>{
  const cards=[...document.querySelectorAll('.boq-propcard')];
  return cards.slice(0,3).map(c=>{
    const bEl=c.querySelector('b');
    const badge=c.querySelector('.boq-proprec');
    return {head:(bEl?.textContent||'').trim(), badge:(badge?.textContent||'').trim()||null,
      badgeLeft: badge?Math.round(badge.getBoundingClientRect().left):null,
      titleRight: bEl?Math.round(bEl.getBoundingClientRect().right):null,
      badgeW: badge?Math.round(badge.getBoundingClientRect().width):null,
      ms: badge?getComputedStyle(badge).marginInlineStart:null};
  });
});
console.log('CARDS', JSON.stringify(info,null,1).slice(0,1200));
const el=await p.$('.boq-propcard');
if(el){await el.evaluate(e=>e.scrollIntoView({block:'start'}));await W(400);}
await p.screenshot({path:'/downloads/mobile/prop-390.png'});
await b.close();
