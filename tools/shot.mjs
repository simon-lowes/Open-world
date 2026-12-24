// Take screenshots with a headless browser. Serves the project folder itself, so nothing else has to run.
//   node tools/shot.mjs <page-and-query> <out.png> [<page-and-query> <out.png> ...] [--size=1280x720] [--scale=1]
// The page must set window.__ready = true when it is worth looking at. Exits with 1 if the page logged an error.

import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };

export async function serve(port = 0) {
  const server = createServer(async (req, res) => {
    try {
      const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
      const file = join(root, path.endsWith('/') ? `${path}index.html` : path);
      if (!file.startsWith(root)) throw new Error('outside');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((done) => server.listen(port, '127.0.0.1', done));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

export async function openBrowser() {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  return chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
  const [width, height] = (opt.size ?? '1280x720').split('x').map(Number);
  const web = await serve();
  const browser = await openBrowser();
  let failed = false;
  for (let i = 0; i + 1 < args.length; i += 2) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(opt.scale ?? 1) });
    const say = (kind, text) => {
      if (/GPU stall due to ReadPixels|GL Driver Message/.test(text)) return;
      failed = true;
      console.log(`[${kind}] ${text}`);
    };
    page.on('console', (m) => (['error', 'warning'].includes(m.type()) ? say(m.type(), m.text()) : opt.verbose && console.log(m.text())));
    page.on('pageerror', (e) => say('page error', e.stack ?? e.message));
    const start = Date.now();
    await page.goto(web.url + args[i]);
    try {
      await page.waitForFunction('window.__ready === true', null, { timeout: Number(opt.timeout ?? 90000) });
    } catch {
      say('timeout', 'the page never set window.__ready');
    }
    const out = resolve(args[i + 1]);
    await mkdir(dirname(out), { recursive: true });
    await page.screenshot({ path: out });
    const info = await page.evaluate('window.__info ?? null');
    console.log(`${args[i + 1]} in ${((Date.now() - start) / 1000).toFixed(1)} s`, info ? JSON.stringify(info) : '');
    await page.close();
  }
  await browser.close();
  web.close();
  process.exitCode = failed ? 1 : 0;
}
