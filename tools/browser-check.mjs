// Comprobación real en navegador: sirve la compilación de producción, lanza Edge o Chrome sin
// interfaz con WebGL, juega con el teclado y guarda capturas en artifacts/.
// Uso: npm run build && npm run check:browser
// Variable CHROME_PATH para indicar el navegador si no está en una ruta conocida.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist', 'ascii-3d-sandbox');
const BROWSER_DIR = fs.existsSync(path.join(DIST, 'browser')) ? path.join(DIST, 'browser') : DIST;
const OUT = path.join(ROOT, 'artifacts');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error('No se encuentra Edge ni Chrome. Define CHROME_PATH.');
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let file = decodeURIComponent((req.url ?? '/').split('?')[0]);
      if (file === '/') {
        file = '/index.html';
      }
      const full = path.join(BROWSER_DIR, file);
      if (!full.startsWith(BROWSER_DIR)) {
        res.writeHead(403).end();
        return;
      }
      fs.readFile(full, (error, data) => {
        if (error) {
          res.writeHead(404).end('no encontrado');
          return;
        }
        res.writeHead(200, { 'content-type': MIME[path.extname(full)] ?? 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({ server, url: `http://127.0.0.1:${address.port}/` });
    });
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  if (!fs.existsSync(path.join(BROWSER_DIR, 'index.html'))) {
    throw new Error(`No hay compilación en ${BROWSER_DIR}. Ejecuta "npm run build".`);
  }
  fs.mkdirSync(OUT, { recursive: true });
  const { server, url } = await startServer();
  const executablePath = findBrowser();
  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: [
      '--no-sandbox',
      '--ignore-gpu-blocklist',
      '--enable-webgl',
      '--window-size=1280,720',
      '--hide-scrollbars',
    ],
  });

  const results = { url, screenshots: [], checks: [], consoleErrors: [], errors: [] };
  const record = (name, ok, detail) => {
    results.checks.push({ name, ok, detail });
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  };

  try {
    const page = await browser.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        results.consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => results.errors.push(String(err)));
    await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
    await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
    await page.waitForFunction('!!window.__asciiSandbox', { timeout: 30000 });
    await sleep(1800);

    const shot = async (name, clip) => {
      const file = path.join(OUT, name);
      await page.screenshot({ path: file, clip });
      results.screenshots.push(file);
      return file;
    };

    const state = () => page.evaluate(() => window.__asciiSandbox.inspect());

    // 1. Arranque y captura de la vista de juego.
    let s = await state();
    record('arranca con WebGL y render ASCII', s.cols > 40 && s.rows > 20, `${s.cols}x${s.rows}`);
    await shot('01-inicio-1280x720.png');

    // 2. Caminar hacia delante (W).
    const before = await state();
    await page.keyboard.down('w');
    await sleep(900);
    const walking = await state();
    await shot('02-caminando.png');
    await page.keyboard.up('w');
    await sleep(500);
    record('W avanza al personaje', walking.z < before.z - 0.5, `z ${before.z.toFixed(2)} -> ${walking.z.toFixed(2)}`);
    record('animación de caminar', walking.state === 'walk' || walking.state === 'run', `estado ${walking.state}`);

    // 3. Correr con SHIFT.
    await page.evaluate(() => {
      window.__asciiSandbox.teleport(6.1, 9.4);
      window.__asciiSandbox.setDebugCamera({ azimuth: 0 });
    });
    await sleep(300);
    await page.keyboard.down('Shift');
    await page.keyboard.down('w');
    await sleep(800);
    const running = await state();
    await shot('03-corriendo.png');
    await page.keyboard.up('w');
    await page.keyboard.up('Shift');
    await sleep(500);
    record('SHIFT corre más rápido', running.state === 'run' && running.speed > 5, `velocidad ${running.speed.toFixed(2)}`);
    await page.evaluate(() => window.__asciiSandbox.setDebugCamera({ azimuth: -0.34 }));

    // 4. Salto (ESPACIO).
    await page.evaluate(() => window.__asciiSandbox.teleport(1.5, 8.5));
    await sleep(300);
    const ground = await state();
    await page.keyboard.press('Space');
    await sleep(180);
    const jumping = await page.evaluate(() => window.__asciiSandbox.inspect());
    await shot('04-saltando.png');
    await sleep(1100);
    const landed = await state();
    record('ESPACIO salta con gravedad', !jumping.onGround && jumping.y > ground.y + 0.15 && landed.onGround, `y ${ground.y.toFixed(2)} -> ${jumping.y.toFixed(2)} -> ${landed.y.toFixed(2)}`);

    // 5. Colisión con la casa: mantener W contra la fachada.
    await page.evaluate(() => window.__asciiSandbox.teleport(5.0, 1.5));
    await sleep(250);
    await page.keyboard.down('w');
    await sleep(2500);
    const wall = await state();
    await page.keyboard.up('w');
    record('no atraviesa la casa', wall.z > -3.0, `z final ${wall.z.toFixed(2)} (fachada en -3.25)`);

    // 6. La cámara sigue al personaje.
    record('la cámara sigue al personaje', Math.abs(wall.camera.z - wall.z) < 16, `cámara z ${wall.camera.z.toFixed(1)}, jugador z ${wall.z.toFixed(1)}`);

    // 7. Captura elevada tipo referencia 1 (personaje delante de la casa).
    await page.evaluate(() => {
      const rt = window.__asciiSandbox;
      rt.teleport(4.4, 1.9, Math.PI);
      rt.setDebugCamera({ distance: 13.5, elevation: 0.68, azimuth: -0.34 });
    });
    await sleep(900);
    await shot('05-referencia-casa.png');

    // 8. Primer plano del personaje tipo referencia 2 (sin HUD para comparar).
    await page.evaluate(() => {
      const rt = window.__asciiSandbox;
      rt.teleport(0.5, 8.5, Math.PI);
      rt.setDebugCamera({ distance: 4.4, elevation: 0.22, azimuth: 0.3 });
      document.querySelector('.hud-panel').style.visibility = 'hidden';
      document.querySelector('.hud-help').style.visibility = 'hidden';
    });
    await sleep(1000);
    await shot('06-referencia-personaje.png');
    await page.evaluate(() => {
      document.querySelector('.hud-panel').style.visibility = 'visible';
      document.querySelector('.hud-help').style.visibility = 'visible';
    });

    // 9. Vista del estanque y la colina.
    await page.evaluate(() => {
      const rt = window.__asciiSandbox;
      rt.setDebugCamera({ distance: 15, elevation: 0.74, azimuth: -0.3 });
      rt.teleport(-4.5, 7.4, Math.PI);
    });
    await sleep(900);
    await shot('07-estanque.png');

    // 10. Panel y ayuda ocultables con P y H.
    await page.evaluate(() => window.__asciiSandbox.teleport(6.1, 7.5, Math.PI));
    await sleep(300);
    await page.keyboard.press('p');
    await page.keyboard.press('h');
    await sleep(300);
    const hidden = await page.evaluate(() => ({
      panel: getComputedStyle(document.querySelector('.hud-panel')).display,
      help: getComputedStyle(document.querySelector('.hud-help')).display,
    }));
    record('panel y ayuda se ocultan', hidden.panel === 'none' && hidden.help === 'none', JSON.stringify(hidden));
    await page.keyboard.press('p');
    await page.keyboard.press('h');

    // 11. Adaptación al cambiar el tamaño de la ventana.
    await page.setViewport({ width: 900, height: 1200, deviceScaleFactor: 1 });
    await sleep(700);
    const tall = await state();
    record('la rejilla ASCII se adapta al tamaño', tall.cols !== s.cols || tall.rows !== s.rows, `${tall.cols}x${tall.rows}`);
    await shot('08-ventana-900x1200.png');

    // 12. Vista móvil vertical.
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await sleep(900);
    const mobile = await state();
    record('se adapta a móvil vertical', mobile.cols >= 24 && mobile.cols <= 48 && mobile.rows > mobile.cols, `${mobile.cols}x${mobile.rows}`);
    await shot('09-movil-390x844.png');

    // 13. Rendimiento: FPS medios durante 4 s en escritorio.
    await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
    await sleep(2500);
    const perf = await page.evaluate(async () => {
      const rt = window.__asciiSandbox;
      let frames = 0;
      const start = performance.now();
      await new Promise((resolve) => {
        const tick = () => {
          frames++;
          if (performance.now() - start >= 4000) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      const elapsed = (performance.now() - start) / 1000;
      const info = rt.inspect();
      return { fps: frames / elapsed, cols: info.cols, rows: info.rows, animated: info.animated, reportedFps: info.fps };
    });
    results.performance = perf;
    record('FPS medidos (headless, sin GPU)', perf.fps > 0, `${perf.fps.toFixed(1)} fps a ${perf.cols}x${perf.rows}`);

    // Arrastrar y soltar en la palanca táctil no se prueba aquí; se comprueba que el DOM existe.
    const touch = await page.evaluate(() => !!document.querySelector('.touch-ui'));
    record('controles táctiles presentes', touch);

    await page.close();
  } finally {
    await browser.close();
    server.close();
  }

  if (results.consoleErrors.length) {
    console.log('Errores de consola:', results.consoleErrors);
  }
  if (results.errors.length) {
    console.log('Errores de página:', results.errors);
  }
  fs.writeFileSync(path.join(OUT, 'browser-check.json'), JSON.stringify(results, null, 2));
  const failed = results.checks.filter((c) => !c.ok);
  console.log(`\n${results.checks.length - failed.length}/${results.checks.length} comprobaciones en verde. Capturas en ${OUT}`);
  if (failed.length || results.errors.length || results.consoleErrors.length) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
