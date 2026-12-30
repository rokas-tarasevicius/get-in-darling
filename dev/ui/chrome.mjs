// BROWSER=webkit or firefox tries another engine than Chrome (`npx playwright-core install webkit`).
// A separate workshop per run. Files changing in other builders' areas must not reload a test halfway through.
import { createServer } from 'vite';
import * as engines from 'playwright-core';
import { gpuArgs } from '../../scripts/chrome.mjs';

export async function workshop(base) {
  const server = base ? null : await createServer({ server: { host: '127.0.0.1', port: 20000 + process.pid % 20000, hmr: false, watch: null }, logLevel: 'error' });
  try {
    await server?.listen();
    const other = process.env.BROWSER, browser = other ? await engines[other].launch({ headless: true }) : await engines.chromium.launch({ channel: 'chrome', headless: true, args: [...gpuArgs] });
    const url = base ?? server.resolvedUrls.local[0].replace(/\/$/, '');
    return { browser, base: url, async stop() { try { await browser.close(); } finally { await server?.close(); } } };
  } catch (error) { await server?.close(); throw error; }
}
