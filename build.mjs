import { build } from 'esbuild';
import fs from 'node:fs';
const BUILD = 'v' + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
import path from 'node:path';
fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist', { recursive: true });
await build({
  entryPoints: ['src/main.tsx'], bundle: true, splitting: true, format: 'esm', outdir: 'dist', minify: true, platform: 'browser', target: 'es2020', chunkNames: 'chunks/[name]-[hash]',
  loader: { '.woff2': 'file', '.woff': 'file', '.ttf': 'file' }, assetNames: 'assets/[name]-[hash]', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"', global: 'window', __BUILD__: JSON.stringify(BUILD) },
  logLevel: 'info',
});
fs.writeFileSync('dist/index.html', `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>من المقايسة لجدول زمني CPM</title><link rel="icon" type="image/svg+xml" href="favicon.svg"><link rel="stylesheet" href="main.css?v=${BUILD}"></head><body><div id="root"><div style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,#1d2a4a,#7a4a52);font-family:sans-serif"><div style="background:#fff;border-radius:18px;padding:24px;width:min(360px,90vw);box-sizing:border-box"><div style="width:56px;height:56px;border-radius:14px;background:#e0674a;color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center">CPM</div><div style="height:14px;background:#eceff4;border-radius:7px;margin:22px 0 10px"></div><div style="height:44px;background:#f3f5f9;border-radius:10px;margin-bottom:10px"></div><div style="height:44px;background:#f3f5f9;border-radius:10px"></div></div></div></div><script type="module" src="main.js?v=${BUILD}"></script></body></html>`);

fs.writeFileSync('dist/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#e0674a"/><text x="32" y="41" font-family="sans-serif" font-size="22" font-weight="700" fill="#fff" text-anchor="middle">CPM</text></svg>`);
fs.writeFileSync('dist/version.json', JSON.stringify({ v: BUILD }));
