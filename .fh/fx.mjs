import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
for (let i=0;i<5;i++){
  await p.goto('http://127.0.0.1:8897/fixture-auth.html?i='+i, {waitUntil:'networkidle2'});
  await W(400);
  const t = await p.evaluate(()=>window.__fx||'');
  console.log(i+1, t.slice(0,120));
  await p.screenshot({path:`/downloads/mobile/authmsg-${i+1}.png`});
}
await b.close();
