import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

// ================= 1) تجهيز بروفايل بحجم شغله الحقيقي =================
const p1 = await b.newPage();
await p1.setViewport({ width: 1440, height: 900 });
await p1.setUserAgent(UA);
await p1.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(1200);
await p1.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(1200);
await p1.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /مشروع تجريبي/.test(x.textContent || ''))?.click(); });
await W(800);
await p1.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'افتح')?.click(); });
await W(2000);
const seedInfo = await p1.evaluate(() => {
  const raw = localStorage.getItem('boq.projects.v1');
  const lib = JSON.parse(raw);
  const proj = lib.list[0].project;
  // نكبّر المشروع لحجم مقايسة حقيقية (~119 بند) ونقيس الحجم
  const base = JSON.parse(JSON.stringify(proj));
  const items = base.items || [];
  const grow = (n) => {
    const out = [];
    for (let i = 0; i < n; i += 1) {
      const src = items[i % items.length];
      const copy = JSON.parse(JSON.stringify(src));
      copy.id = 'it' + i;
      copy.code = 'C' + String(i + 1).padStart(2, '0');
      copy.name = (src.name || 'بند') + ' ' + (i + 1);
      out.push(copy);
    }
    return out;
  };
  let n = 119;
  let proj2 = { ...base, items: grow(n) };
  // نضبط العدد لحد ما الحجم يقرب من 189KB
  for (let k = 0; k < 12; k += 1) {
    const size = JSON.stringify(proj2).length;
    if (size > 189 * 1024 * 0.99) break;
    n += 20;
    proj2 = { ...base, items: grow(n) };
  }
  const oneSize = JSON.stringify(proj2).length;
  const rows = [];
  for (let i = 1; i <= 11; i += 1) {
    const pj = JSON.parse(JSON.stringify(proj2));
    pj.name = 'مشروع ' + i;
    rows.push({ id: 'proj' + i, name: 'مشروع ' + i, project: pj });
  }
  const libOut = { current: 'proj11', list: rows };
  try { localStorage.setItem('boq.probe.v1', 'x'.repeat(10)); localStorage.removeItem('boq.probe.v1'); } catch (e) { void e; }
  localStorage.setItem('boq.projects.v1', JSON.stringify(libOut));
  // سجل نسخ لـ4 مشاريع، لقطتين لكل واحد (زي الواقع)
  const vErr = [];
  for (let i = 1; i <= 11; i += 1) {
    try { localStorage.setItem('boq.versions.proj' + i, JSON.stringify([{ at: new Date(Date.now() - 3600e3).toISOString(), project: rows[i - 1].project }])); } catch (e) { vErr.push(i); }
  }
  // نسخة احتياطية ~844KB
  const bakRows = rows.slice(0, 5);
  let bak = { at: new Date().toISOString(), lib: { current: 'proj11', list: bakRows } };
  const bakSize = () => JSON.stringify(bak).length;
  let bakErr = null;
  try { localStorage.setItem('boq.backup.v1', JSON.stringify(bak)); } catch (e) { bakErr = String(e).slice(0, 60); }
  let total = 0;
  const keys = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const k = localStorage.key(i);
    const sz = (localStorage.getItem(k) || '').length;
    total += sz;
    keys.push({ k, kb: Math.round(sz / 1024) });
  }
  return { oneKB: Math.round(oneSize / 1024), rows: rows.length, itemsPer: (proj2.items || []).length, bakKB: Math.round(bakSize() / 1024), totalKB: Math.round(total / 1024), vErr, bakErr, keys: keys.map((x) => x.k + ':' + x.kb) };
});
const padInfo = await p1.evaluate(() => {
  let i = 0; let last = null;
  for (; i < 40; i += 1) {
    try { localStorage.setItem('boq.pad.' + i, 'x'.repeat(200 * 1024)); } catch (e) { last = String(e).slice(0, 50); break; }
  }
  let total = 0;
  for (let k = 0; k < localStorage.length; k += 1) total += (localStorage.getItem(localStorage.key(k)) || '').length;
  return { pads: i, err: last, totalKB: Math.round(total / 1024) };
});
await p1.close();
console.log('SEED ' + JSON.stringify(seedInfo));
console.log('PAD ' + JSON.stringify(padInfo));

// ================= 2) قياس الفتح الأول (بارد) مع بروفايل =================
const p2 = await b.newPage();
await p2.setViewport({ width: 1440, height: 900 });
await p2.setUserAgent(UA);
await p2.evaluateOnNewDocument(() => {
  const stats = { get: {}, parse: {}, set: {}, parseCount: 0, parseMs: 0 };
  const g = Storage.prototype.getItem;
  Storage.prototype.getItem = function (k) {
    const t = performance.now();
    const v = g.call(this, k);
    const d = performance.now() - t;
    const sz = v ? v.length : 0;
    const row = stats.get[k] || (stats.get[k] = { n: 0, ms: 0, kb: 0 });
    row.n += 1; row.ms += d; row.kb = Math.round(sz / 1024);
    return v;
  };
  const s = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    const t = performance.now();
    try { s.call(this, k, v); } catch (e) { stats.setErr = (stats.setErr || 0) + 1; }
    const d = performance.now() - t;
    const row = stats.set[k] || (stats.set[k] = { n: 0, ms: 0, kb: Math.round(String(v).length / 1024) });
    row.n += 1; row.ms += d;
  };
  const jp = JSON.parse;
  JSON.parse = function (t, rev) {
    const st = performance.now();
    const out = jp(t, rev);
    const d = performance.now() - st;
    stats.parseCount += 1; stats.parseMs += d;
    return out;
  };
  window.__boot = { stats, marks: [], t0: performance.now() };
  const push = (label) => window.__boot.marks.push({ label, t: Math.round(performance.now()) });
  push('doc-start');
  const obs = () => {
    if (document.querySelector('.boq-tabbar, .boq-kpis')) { push('ui-up'); return true; }
    const el = document.getElementById('boq-boot-msg');
    if (el) { const tx = (el.textContent || '').slice(0, 40); const last = window.__boot.marks[window.__boot.marks.length - 1]; if (!last || last.label !== 'boot:' + tx) push('boot:' + tx); }
    return false;
  };
  const iv = setInterval(() => { if (obs()) clearInterval(iv); }, 100);
  document.addEventListener('DOMContentLoaded', () => push('dom'));
});
p2.on('console', (m) => { const t = m.text(); if (/error|Error|quota|Quota/i.test(t)) console.log('CONSOLE ' + t.slice(0, 160)); });
p2.on('pageerror', (e) => console.log('PAGEERR ' + String(e).slice(0, 200)));
const cdp = await p2.target().createCDPSession();
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 300 });
await cdp.send('Profiler.start');
const tCold = Date.now();
await p2.goto('http://127.0.0.1:8897/?r=' + Date.now() + 'a', { waitUntil: 'domcontentloaded' });
let upMs = null;
for (let i = 0; i < 400; i += 1) {
  const ok = await p2.evaluate(() => !!document.querySelector('.boq-tabbar, .boq-kpis')).catch(() => false);
  if (ok) { upMs = Date.now() - tCold; break; }
  await W(100);
}
const prof = await cdp.send('Profiler.stop');
const boot = await p2.evaluate(() => ({ setErr: window.__boot.stats.setErr || 0, marks: window.__boot.marks, get: window.__boot.stats.get, set: window.__boot.stats.set, parseCount: window.__boot.stats.parseCount, parseMs: Math.round(window.__boot.stats.parseMs), paint: performance.getEntriesByType('paint').map((e) => ({ n: e.name, t: Math.round(e.startTime) })), nav: (() => { const n = performance.getEntriesByType('navigation')[0]; return n ? { domInteractive: Math.round(n.domInteractive), loadEnd: Math.round(n.loadEventEnd), dcl: Math.round(n.domContentLoadedEventEnd) } : null; })() }));
// أعلى الدوال استهلاكًا للوقت (self time)
const byId = new Map(prof.profile.nodes.map((n) => [n.id, n]));
const self = new Map();
const dt = prof.profile.timeDeltas;
const samples = prof.profile.samples;
for (let i = 0; i < samples.length; i += 1) {
  const n = byId.get(samples[i]);
  if (!n) continue;
  const f = n.callFrame;
  const key = `${f.functionName || '(anon)'} @${(f.url || '').split('/').pop()}:${f.lineNumber}`;
  self.set(key, (self.get(key) || 0) + (dt[i] || 0));
}
const top = [...self.entries()].sort((a, b2) => b2[1] - a[1]).slice(0, 18).map(([k, v]) => ({ k, ms: Math.round(v / 1000) }));
await p2.screenshot({ path: '/downloads/mobile/90-cold-open.png' });
console.log('COLD ' + JSON.stringify({ upMs, setErr: boot.setErr, parseMs: boot.parseMs, parseCount: boot.parseCount, marks: boot.marks, paint: boot.paint, nav: boot.nav, get: Object.entries(boot.get).map(([k,v])=>({k, ...v, ms: Math.round(v.ms)})), set: Object.entries(boot.set).map(([k,v])=>({k, ...v, ms: Math.round(v.ms)})), top: top.slice(0,10) }, null, 1));

// ================= 3) الفتح التاني (نفس البروفايل) =================
const tWarm = Date.now();
await p2.reload({ waitUntil: 'domcontentloaded' });
let warmMs = null;
for (let i = 0; i < 400; i += 1) {
  const ok = await p2.evaluate(() => !!document.querySelector('.boq-tabbar, .boq-kpis')).catch(() => false);
  if (ok) { warmMs = Date.now() - tWarm; break; }
  await W(100);
}
console.log('WARM ' + JSON.stringify({ warmMs }));
await b.close();
