import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1100, height: 1200, deviceScaleFactor: 2 });
const log = {};
await p.goto('http://127.0.0.1:8898/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(1200);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(1500);
let lib = await p.evaluate(() => localStorage.getItem('boq.projects.v1'));
if (!lib) {
    await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /^مشروع تجريبي/.test((x.textContent || '').trim()))?.click(); });
    await W(2000);
    lib = await p.evaluate(() => localStorage.getItem('boq.projects.v1'));
}
log.libHad = !!lib;
if (!lib) { console.log(JSON.stringify(log)); await b.close(); process.exit(0); }
await p.evaluate((raw) => {
    const L = JSON.parse(raw);
    const e = L.list.find((x) => x.id === L.current) || L.list[0];
    const tpl = e.project.items[0];
    const mk = (id, code, name, dur) => ({ ...tpl, id, code, name, sec: tpl.sec, manual: dur, manualSet: true, pin: 0, preds: [] });
    const items = [mk('a', 'T01', 'حفر الأساسات', 3), mk('b', 'T02', 'تجهيز الموقع', 1), mk('c', 'T03', 'خرسانة مسلحة للقواعد', 3)];
    items[2].preds = [{ id: 'b', type: 'FS', lag: 6, src: 'user' }];
    const project = { ...e.project, items, name: 'تجربة محلية — فراغ مقصود', whatIf: null };
    L.list = L.list.map((x) => (x.id === e.id ? { ...x, project } : x));
    localStorage.setItem('boq.projects.v1', JSON.stringify(L));
}, lib);
await p.reload({ waitUntil: 'networkidle2' });
await W(1800);
const labels = await p.evaluate(() => [...document.querySelectorAll('button,a')].map((x) => (x.textContent || '').trim()).filter(Boolean));
for (const t of [...new Set(labels)].slice(0, 60)) {
    if (!/مساعد|الذكاء|AI|اسأل|محادثة|شات/.test(t)) continue;
    await p.evaluate((t) => { [...document.querySelectorAll('button,a')].find((x) => (x.textContent || '').trim() === t)?.click(); }, t);
    await W(1200);
    if (await p.$('.boq-sim-track')) { log.tab = t; break; }
}
if (!log.tab) for (const t of [...new Set(labels)].slice(0, 60)) {
    await p.evaluate((t) => { [...document.querySelectorAll('button,a')].find((x) => (x.textContent || '').trim() === t)?.click(); }, t);
    await W(400);
    if (await p.$('.boq-sim-track')) { log.tab = t; break; }
}
log.hasSim = !!(await p.$('.boq-sim-track'));
if (log.hasSim) {
    await p.evaluate(() => document.querySelector('.boq-sim-track')?.scrollIntoView({ block: 'center' }));
    await p.focus('.boq-sim-track');
    await p.keyboard.press('Home');
    for (let i = 0; i < 3; i += 1) await p.keyboard.press('ArrowLeft');
    await W(700);
    const read = () => p.evaluate(() => ({
        day: document.querySelector('.boq-sim-daynum')?.textContent?.trim(),
        count: document.querySelector('.boq-sim-gap-count')?.textContent?.trim(),
        card: document.querySelector('.boq-sim-gap-line')?.textContent?.trim(),
        btn: document.querySelector('.boq-sim-gap button')?.textContent?.trim(),
        toast: document.querySelector('.boq-toast')?.textContent?.trim() || '',
        store: localStorage.getItem('boq.projects.v1'),
    }));
    const before = await read();
    await p.screenshot({ path: '/downloads/gapguard/app-lag-card.png' });
    await p.click('.boq-sim-gap button');
    await W(900);
    const after = await read();
    await p.screenshot({ path: '/downloads/gapguard/app-lag-after.png' });
    const projOf = (s) => { const L = JSON.parse(s); const e = L.list.find((x) => x.id === L.current); return e.project; };
    const pb = projOf(before.store); const pa = projOf(after.store);
    log.before = { day: before.day, count: before.count, card: before.card, btn: before.btn };
    log.after = { count: after.count, toast: after.toast, card: after.card };
    log.projectUnchanged = JSON.stringify(pb) === JSON.stringify(pa);
    log.pins = pa.items.map((i) => [i.code, i.pin || 0]);
    log.lags = pa.items.flatMap((it) => it.preds.map((q) => [it.code, q.id, q.lag]));
}
console.log(JSON.stringify(log, null, 1));
await b.close();
