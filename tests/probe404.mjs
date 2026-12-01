import puppeteer from 'puppeteer-core';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
p.on('response',r=>{if(r.status()>=400)console.log('HTTP',r.status(),r.url())});
p.on('requestfailed',r=>console.log('FAIL',r.url(),r.failure()?.errorText));
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle0'});
await b.close();
