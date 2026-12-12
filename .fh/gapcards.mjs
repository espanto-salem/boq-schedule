import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 980, height: 1000, deviceScaleFactor: 2 });
const out = [];
for (const c of ['lag', 'pin', 'demo']) {
    await p.goto(`http://127.0.0.1:8899/gapcards.html?case=${c}&r=${Date.now()}`, { waitUntil: 'networkidle2' });
    await p.waitForSelector('.boq-sim-track');
    await W(600);
    const plan = await p.evaluate(() => window.__plan);
    await p.focus('.boq-sim-track');
    await p.keyboard.press('Home');
    for (let i = 0; i < plan.day; i += 1) await p.keyboard.press('ArrowLeft');
    await W(700);
    const state = await p.evaluate(() => ({
        dayShown: document.querySelector('.boq-sim-daynum')?.textContent?.trim(),
        aria: document.querySelector('.boq-sim-track')?.getAttribute('aria-valuenow'),
        count: document.querySelector('.boq-sim-gap-count')?.textContent?.trim(),
        card: document.querySelector('.boq-sim-gap-line')?.textContent?.trim(),
        cls: document.querySelector('.boq-sim-gap')?.className,
        btn: document.querySelector('.boq-sim-gap button')?.textContent?.trim(),
        btnDisabled: document.querySelector('.boq-sim-gap button')?.disabled ?? null,
        startList: [...document.querySelectorAll('.boq-sim-row .boq-sim-code')].map((e) => e.textContent.trim()),
    }));
    await p.screenshot({ path: `/downloads/gapguard/${c}-card.png` });
    const body = await p.$('.boq-sim-body');
    if (body) await body.screenshot({ path: `/downloads/gapguard/${c}-card-body.png` });
    await p.click('.boq-sim-gap button');
    await W(600);
    const after = await p.evaluate(() => ({
        opened: window.__opened ?? null,
        gapClose: window.__gapClose ?? null,
        count: document.querySelector('.boq-sim-gap-count')?.textContent?.trim(),
    }));
    await p.screenshot({ path: `/downloads/gapguard/${c}-after.png` });
    out.push({ c, plan, state, after });
}
console.log(JSON.stringify(out, null, 1));
await b.close();
