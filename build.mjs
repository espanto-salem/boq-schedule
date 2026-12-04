import { build } from 'esbuild';
import fs from 'node:fs';
const BUILD = 'v' + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
import path from 'node:path';
fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist', { recursive: true });
await build({
  entryPoints: ['src/main.tsx'], bundle: true, splitting: true, format: 'esm', outdir: 'dist', minify: true, platform: 'browser', target: 'es2020', chunkNames: 'chunks/[name]-[hash]',
  loader: { '.woff2': 'file', '.woff': 'file', '.ttf': 'file', '.png': 'file', '.webp': 'file' }, assetNames: 'assets/[name]-[hash]', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"', global: 'window', __BUILD__: JSON.stringify(BUILD) },
  logLevel: 'info',
});
fs.writeFileSync('dist/index.html', `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>جدول | من المقايسة للجدول الزمني</title><meta name="description" content="جدول: حوّل مقايستك لجدول زمني بالمسار الحرج (CPM) — بنود، علاقات، تكلفة، ومتابعة تنفيذ. بالعربي وببلاش."><link rel="icon" type="image/png" sizes="32x32" href="icon-32.png"><link rel="icon" type="image/png" sizes="192x192" href="icon-192.png"><link rel="apple-touch-icon" href="icon-180.png"><link rel="mask-icon" href="icon-192.png" color="#123"><link rel="stylesheet" href="main.css?v=${BUILD}"></head><body><div id="root"><div style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,#1d2a4a,#7a4a52);font-family:sans-serif"><div style="background:#fff;border-radius:18px;padding:24px;width:min(360px,90vw);box-sizing:border-box"><div style="width:56px;height:56px;border-radius:14px;background:#fff;display:flex;align-items:center;justify-content:center;border:1px solid #e6eaf2"><img src="icon-192.png" width="40" height="40" alt=""></div><div style="height:14px;background:#eceff4;border-radius:7px;margin:22px 0 10px"></div><div style="height:44px;background:#f3f5f9;border-radius:10px;margin-bottom:10px"></div><div style="height:44px;background:#f3f5f9;border-radius:10px"></div></div></div></div><script type="module" src="main.js?v=${BUILD}"></script></body></html>`);

fs.writeFileSync('dist/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e36d42"/><stop offset="1" stop-color="#c95f5b"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#g)"/><rect x="13" y="15" width="36" height="9" rx="4.5" fill="#fff"/><rect x="19" y="28" width="32" height="9" rx="4.5" fill="#fff" opacity=".78"/><rect x="13" y="41" width="24" height="9" rx="4.5" fill="#fff" opacity=".58"/></svg>`);
for (const [src, dst] of [['src/assets/icon-32.png', 'icon-32.png'], ['src/assets/icon-180.png', 'icon-180.png'], ['src/assets/icon-192.png', 'icon-192.png'], ['src/assets/icon-512.png', 'icon-512.png']]) fs.copyFileSync(src, 'dist/' + dst);
fs.writeFileSync('dist/version.json', JSON.stringify({ v: BUILD }));
