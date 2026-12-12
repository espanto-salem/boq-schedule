import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const out={};
for(const w of [390,600]){
  const p=await b.newPage();
  await p.setViewport({width:w,height:844,deviceScaleFactor:2,isMobile:w<700,hasTouch:true});
  await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
  await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1200);
  await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2500);
  out['w'+w+'_home']=await p.evaluate(()=>({rows:document.querySelectorAll('.boq-irow').length,sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth}));
  await p.screenshot({path:`/downloads/mobile/m${w}-home.png`});
  // افتح صفحة البنود
  const ok=await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>/^البنود|بنود المشروع/.test((x.textContent||'').trim()));if(b){b.click();return true}return false;});
  await W(1800);
  out['w'+w+'_items']=await p.evaluate(()=>{
    const rows=[...document.querySelectorAll('.boq-irow')];
    const r0=rows.find(x=>!x.classList.contains('is-head'));
    return {clicked:true,rows:rows.length,firstRowText:r0?(r0.innerText||'').replace(/\n+/g,' | ').slice(0,160):'',firstRowH:r0?Math.round(r0.getBoundingClientRect().height):0,sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth};
  });
  out['w'+w+'_items'].clicked=ok;
  await p.screenshot({path:`/downloads/mobile/m${w}-items.png`,fullPage:false});
  await p.close();
}
console.log(JSON.stringify(out,null,1));
await b.close();
