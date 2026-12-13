import puppeteer from 'puppeteer-core';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage(); await p.goto('https://gadwal.web.app/?r='+Date.now(),{waitUntil:'networkidle2'});
console.log(JSON.stringify(await p.evaluate(()=>({sha:document.querySelector('meta[name=boq-sha]')?.content||'',build:document.querySelector('meta[name=boq-build]')?.content||''}))));
await b.close();
