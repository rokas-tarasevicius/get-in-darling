// Exercise the local file directly, the same way its readers use it.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { withChrome } from '../../../scripts/chrome.mjs';

const root = process.env.TWIN_DIR ?? resolve(process.env.STREETS ?? 'data/work', 'twin');
await withChrome({ width: 1360, height: 970 }, async (page, { problems }) => {
  await page.goto(pathToFileURL(resolve(root, 'index.html')).href);
  const card = page.locator('article').first();
  await card.locator('img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
  const scores = await page.locator('.score').evaluateAll(nodes => nodes.map(n => parseInt(n.textContent)));
  assert.ok(scores.length && scores.every((v, i) => !i || scores[i-1] <= v));
  if (process.argv[2]) await page.screenshot({ path: resolve(process.argv[2], 'board.png') });
  for (const text of ['Left', 'Right', 'Forward']) {
    await card.getByRole('button', { name: text }).click();
    const names = await card.locator('img').evaluateAll(images => Promise.all(images.map(async img => {
      await img.decode();
      return img.src.split('/').pop();
    })));
    assert.deepEqual(names, Array(2).fill(text.toLowerCase()+'.jpg'));
  }
  await page.locator('#group').selectOption('soho');
  assert.ok((await page.locator('article').count()) > 0);
  assert.equal(await page.locator('article:not([id^=soho-])').count(), 0);
  for (const crew of ['fronts', 'signs', 'ground', 'map', 'look']) {
    await page.locator('#crew').selectOption(crew);
    assert.ok((await page.locator('li b').allTextContents()).every(t => t === crew));
  }
  await page.locator('#crew').selectOption('');
  await page.locator('#search').fill('soho-01');
  assert.equal(await page.locator('article').count(), 1);
  await page.setViewportSize({ width: 390, height: 844 });
  await card.locator('img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.argv[2]) await page.screenshot({ path: resolve(process.argv[2], 'mobile.png') });
  assert.deepEqual(problems, []);
  console.log(scores.length, 'places. Order, directions, images, search, areas, crews and phone width passed.');
});
