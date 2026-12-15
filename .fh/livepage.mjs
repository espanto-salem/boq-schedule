import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const ctx = await b.createBrowserContext();
const p = await ctx.newPage();
await p.setViewport({ width: 390, height: 844 });
await p.goto('https://gadwal.web.app/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(5000);
const out = await p.evaluate(() => {
    const t = document.body.innerText;
    const grab = (re) => { const m = t.match(re); return m ? m[0].slice(0, 160) : null; };
    return {
        len: t.length,
        trial: grab(/14 يوم[^\n]{0,120}/),
        renew: grab(/[^\n]{0,80}بيتجدد[^\n]{0,80}/),
        projects: grab(/[^\n]{0,80}مشاريع[^\n]{0,80}/g),
        price: grab(/2,?400[^\n]{0,80}/),
        hasLp: !!document.querySelector('[class*="lp-"]'),
        head: t.slice(0, 400).replace(/\s+/g, ' '),
    };
});
console.log(JSON.stringify(out));
await b.close();
