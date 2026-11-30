import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
import fs from 'fs';
import {execFileSync} from 'child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let pass=0,fail=0;const ok=(n,c,x='')=>{c?(pass++,console.log('PASS',n,x)):(fail++,console.log('FAIL',n,x))};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();await p.setViewport({width:1440,height:900});
p.on('pageerror',e=>console.log('ERR',e.message.slice(0,100)));
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle2',timeout:60000});
const em='qa-'+crypto.randomBytes(4).toString('hex')+'@example.com',pw=crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]',em);await p.type('input[type=password]',pw);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('حساب جديد'));x&&x.click()});await sleep(3500);

const nav=async(t)=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e.length&&e[e.length-1].click()},t);await sleep(900)};

await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-ob-choice')].find(b=>/Demo/.test(b.textContent));x&&x.click()});await sleep(2500);
const client=await p.createCDPSession();
await client.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:'/tmp/dl'});
await p.evaluate((nm)=>{const cand=[...document.querySelectorAll('.boq-side-proj input')];const i=cand[cand.length-1];const proto=Object.getPrototypeOf(i);Object.getOwnPropertyDescriptor(proto,'value').set.call(i,nm);i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));i.blur();},process.env.NAME);await sleep(700);
await nav('تصدير تقرير');await sleep(1200);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>/PDF/.test(b.textContent)&&/تنزيل/.test(b.textContent));x&&x.click()});
await sleep(16000);
await b.close();
