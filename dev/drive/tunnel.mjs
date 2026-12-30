// Check the composited game picture. The camera can pass its geometry checks and still be hidden by the HUD.
import assert from 'node:assert/strict';
import { devServer, ready, withChrome } from '../../scripts/chrome.mjs';

const server = await devServer();
try {
  await withChrome({ width: 860, height: 480 }, async page => {
    await page.goto(server.url + '?at=soho&q=low&clock=manual&crowd=0', { timeout: 120000 });
    await ready(page);
    console.log(await page.evaluate(() => window.__bl.gpu));
    await page.evaluate(async () => {
      const bl = window.__bl;
      await bl.teleport(636.23, -930.71, 0.238);
      bl.setMonth(12); bl.setTime('23:49'); bl.setWeather('snow'); bl.setCamera('seat');
      Object.assign(bl.session.world.cab.kit, { darkTunnel: true, mirrorUp: true, lightsOff: true });
      bl.step(0.04);
    });
    for (const [width, height] of [[860, 480], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => { window.__bl.step(0.04); window.__bl.step(0.04); });
      await page.waitForSelector('[data-tunnel="dark"] .tunnel-pause');
      const shot = await page.screenshot({ path: process.argv[2] && process.argv[2] + '-' + width + '.png' });
      const counts = await page.evaluate(async data => {
        const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
        const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
        const w = canvas.width = image.width, h = canvas.height = image.height;
        ctx.drawImage(image, 0, 0); image.close();
        const pixels = ctx.getImageData(0, 0, w, h).data, red = [0, 0];
        let black = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i] > 210 && pixels[i + 1] < 130 && pixels[i + 2] < 85) red[(i / 4) % w < w / 2 ? 0 : 1]++;
          if (pixels[i] + pixels[i + 1] + pixels[i + 2] < 6) black++;
        }
        return { red, darkness: black / (w * h) };
      }, shot.toString('base64'));
      console.log(width, height, counts);
      assert.ok(counts.red.every(n => n > 10), 'a tail lamp is missing');
      assert.ok(counts.darkness > 0.75, 'too much of the city is visible');
    }
    await page.evaluate(() => { window.__bl.session.world.cab.kit.darkTunnel = false; window.__bl.step(0.04); });
    await page.waitForSelector('[data-tunnel="lit"] .hud');
    assert.equal(await page.evaluate(() => window.__bl.state().camera), 'driver');
  });
} finally { await server.stop(); }
