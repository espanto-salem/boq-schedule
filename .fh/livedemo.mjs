import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('https://gadwal.web.app/?r='+Date.now(),{waitUntil:'networkidle2'});await W(2500);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1500);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(3500);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim()==='المزيد');b?.click();});await W(1200);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>/التحليل/.test(x.textContent||''));b?.click();});await W(3000);
const t=await p.evaluate(()=>{
  const txt=document.body.innerText;
  return {score:(txt.match(/(\d+(?:\.\d+)?)\s*\/\s*100/)||[])[0]||'', verdict:(txt.match(/(صالح مبدئيًا|غير صالح للاعتماد|صالح للاعتماد)/)||[])[0]||'', build:(document.querySelector('meta[name=boq-build]')||{}).content||''};
});
console.log('LIVEDEMO', JSON.stringify(t));
await p.screenshot({path:'/downloads/mobile/live-demo-quality.png'});
await b.close();
