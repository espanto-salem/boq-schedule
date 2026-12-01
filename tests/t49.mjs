import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
for (const [name, vp] of [['d',{width:1440,height:900}],['m',{width:390,height:844,isMobile:true,hasTouch:true}]]) {
    const p=await b.newPage(); await p.setViewport(vp);
    p.on('pageerror',e=>console.log(name,'ERR',e.message.slice(0,80)));
    await p.evaluateOnNewDocument(()=>{window.print=()=>{window.__printed=(window.__printed||0)+1}});
    await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle2',timeout:60000});
    const em='qa-'+crypto.randomBytes(4).toString('hex')+'@example.com', pw=crypto.randomBytes(9).toString('base64url');
    await p.type('input[type=email]',em);await p.type('input[type=password]',pw);
    await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('حساب جديد'));x&&x.click()});await sleep(3500);
    await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('مشروع تجريبي'));x&&x.click()});await sleep(1200);
    await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>/تصدير تقرير/.test(b.textContent));x&&x.click()});await sleep(600);
    await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-modal button')].find(b=>/معاينة للطباعة/.test(b.textContent));x&&x.click()});await sleep(2000);
    const st=await p.evaluate(()=>({view:!!document.querySelector('.boq-printview'),pages:document.querySelectorAll('.boq-printpage').length,printed:window.__printed,scrollW:document.querySelector('.boq-printview')?.scrollWidth,clientW:document.documentElement.clientWidth}));
    console.log(name,'printview:',JSON.stringify(st));
    await p.screenshot({path:`/downloads/t49-${name}-printview.png`});
    await p.close();
}
await b.close();
