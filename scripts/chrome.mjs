// Real Chrome with the real graphics chip, and something to serve the game to it. Shared by the scripts that play, film and measure.
import { createServer } from 'vite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

/** `--name value` and bare `--flags`, as an object. */
export function options(argv = process.argv.slice(2)) {
  const o = {}; for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? '1' : argv[++i];
  return o;
}
/** Vite's own server on a free port. Resolves to its address and a way to stop it. `still`: files that change meanwhile do not reload the page, for work that takes minutes. */
export async function devServer({ still = false } = {}) {
  const server = await createServer({ server: { host: '127.0.0.1', port: 20000 + process.pid % 20000, ...(still ? { hmr: false, watch: null } : {}) }, logLevel: 'error' });
  await server.listen();
  return { url: server.resolvedUrls.local[0], stop: () => server.close() };
}

// ANGLE's GL backends fall back to SwiftShader on displayless Linux, even with --enable-gpu.
export const gpuArgs = [
  ...(process.platform === 'linux' ? ['--use-angle=vulkan'] : process.platform === 'darwin' ? ['--use-angle=metal'] : []),
  '--enable-gpu', '--ignore-gpu-blocklist',
];
/**
 * One browser, closed again whatever happens. A normal profile rather than an incognito one: macOS then reuses compiled shaders.
 * `log` hears errors from the page.
 */
export async function withChrome({ width = 1512, height = 982, scale = 1, args = [], headless = true, log = console.log, profile: keep, /** A phone: fingers and no mouse. */ touch = false }, use) {
  const profile = keep ?? mkdtempSync(join(tmpdir(), 'bl-chrome-')), browser = await chromium.launchPersistentContext(profile, {
    channel: 'chrome', headless, viewport: { width, height }, deviceScaleFactor: scale, ...(touch ? { hasTouch: true, isMobile: true } : {}),
    args: [...gpuArgs, '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...args],
  });
  const problems = [], quit = () => void browser.close().catch(() => undefined); process.once('SIGINT', quit); process.once('SIGTERM', quit);
  try {
    const page = browser.pages()[0] ?? await browser.newPage();
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { const t = `${m.type()}: ${m.text().slice(0, 400)}`; if (m.type() === 'error') problems.push(t); log(`  page ${t}`); } });
    page.on('pageerror', (e) => { const t = `uncaught: ${String(e.stack ?? e).slice(0, 700)}`; problems.push(t); log(`  page ${t}`); });
    return await use(page, { browser, problems });
  } finally { process.off('SIGINT', quit); process.off('SIGTERM', quit); await browser.close().catch(() => undefined); if (!keep) rmSync(profile, { recursive: true, force: true }); }
}
/** Waits for `window.__bl.ready`, and says what the page was doing if it never comes. */
export async function ready(page, seconds = 120) {
  try { await page.waitForFunction(() => window.__bl?.ready, null, { timeout: seconds * 1000 }); } catch (e) { throw new Error(`Not ready after ${seconds} s: ${await page.evaluate(() => document.querySelector('.trouble')?.textContent ?? document.querySelector('.fetch-words')?.textContent ?? document.body.innerText.slice(0, 200)).catch(() => String(e))}`); }
}
