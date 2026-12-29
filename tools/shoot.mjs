// Capturas rápidas para iterar el aspecto visual. Uso: node tools/shoot.mjs [carpeta]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist', 'ascii-3d-sandbox');
const DIR = fs.existsSync(path.join(DIST, 'browser')) ? path.join(DIST, 'browser') : DIST;
const OUT = path.join(ROOT, process.argv[2] ?? 'artifacts/iter');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
fs.mkdirSync(OUT, { recursive: true });

const server = http.createServer((req, res) => {
  const file = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  fs.readFile(path.join(DIR, file), (err, data) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
  args: ['--no-sandbox', '--ignore-gpu-blocklist', '--enable-webgl', '--hide-scrollbars'],
});
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text()));
await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
await page.goto(url, { waitUntil: 'networkidle0' });
await page.waitForFunction('!!window.__asciiSandbox');
await new Promise((r) => setTimeout(r, 1200));

const shoot = async (name, setup) => {
  await page.evaluate(setup);
  await new Promise((r) => setTimeout(r, 1200));
  await page.screenshot({ path: path.join(OUT, name) });
  console.log('captura', name);
};

const hideHud = `document.querySelector('.hud-panel').style.visibility='hidden';document.querySelector('.hud-help').style.visibility='hidden';`;

await shoot('a-inicio.png', `window.__asciiSandbox.setDebugCamera({distance:15.5,elevation:0.56,azimuth:-0.34});window.__asciiSandbox.teleport(6.1,7.5,Math.PI);`);
await shoot('b-casa.png', `${hideHud}window.__asciiSandbox.teleport(5.0,2.6,Math.PI);window.__asciiSandbox.setDebugCamera({distance:16,elevation:0.42,azimuth:0.05});`);
await shoot('c-personaje.png', `${hideHud}window.__asciiSandbox.teleport(6.1,7.5,0);window.__asciiSandbox.setDebugCamera({distance:4.2,elevation:0.42,azimuth:0.0});`);
await shoot('d-arroyo.png', `${hideHud}window.__asciiSandbox.teleport(-4.5,7.4,Math.PI);window.__asciiSandbox.setDebugCamera({distance:15.5,elevation:0.56,azimuth:-0.34});`);
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
await page.reload({ waitUntil: 'networkidle0' });
await page.waitForFunction('!!window.__asciiSandbox');
await new Promise((r) => setTimeout(r, 1200));
await page.evaluate(`window.__asciiSandbox.setDebugCamera({distance:15.5,elevation:0.56,azimuth:-0.34});window.__asciiSandbox.teleport(6.1,7.5,Math.PI);`);
await new Promise((r) => setTimeout(r, 1200));
await page.screenshot({ path: path.join(OUT, 'e-movil.png') });
console.log('captura e-movil.png');
await browser.close();
server.close();
