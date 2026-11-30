import puppeteer from 'puppeteer-core';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(const mode of ['desktop','mobile-slow4g']){
 for(let i=1;i<=3;i++){
  const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
  const ctx=await b.createBrowserContext(); const p=await ctx.newPage();
  const cdp=await p.createCDPSession();
  if(mode!=='desktop'){await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
    await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:1.6*1024*1024/8,uploadThroughput:750*1024/8});
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});}
  const t0=Date.now();
  p.goto('https://boq-schedule.web.app/').catch(()=>{});
  await p.waitForFunction(()=>/ادخل كضيف/.test(document.body.innerText),{timeout:60000});
  const t=Date.now()-t0;
  const sawLoading=await p.evaluate(()=>/لحظة…/.test(document.body.innerText));
  const dup=await p.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>b.textContent.includes('ادخل كضيف')).length+'/'+document.querySelectorAll('.boq-ob-card').length+'/'+document.querySelectorAll('#root').length);
  console.log(mode,i,'login visible after',t,'ms; loading splash?',sawLoading,'guestbtn/card/root',dup);
  await b.close();
 }
}
