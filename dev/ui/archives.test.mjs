// node --test dev/ui/archives.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lookup } from './archives.mjs';

test('credits the photographer on the record, including Commons mirrors and redirected titles', async t => {
  const commons = 'https://commons.wikimedia.org/', file = commons + 'wiki/File:Street_scene.jpg';
  const id = commons + '?curid=42', direct = 'https://www.geograph.org.uk/photo/17';
  t.mock.method(globalThis, 'fetch', async url => {
    const u = new URL(url);
    if (u.hostname === 'www.geograph.org.uk') return new Response(
      '<a property="cc:attributionName">West end archive</a><a href="https://creativecommons.org/licenses/by-sa/2.0/">Licence</a>');
    assert.equal(u.hostname, 'commons.wikimedia.org');
    const title = u.searchParams.get('titles');
    assert.ok(title === 'File:Street scene.jpg' || u.searchParams.get('pageids') === '42');
    const meta = {
      Artist: { value: '<a>Streets &amp; squares</a>' },
      Credit: { value: title ? 'Source collection' : 'https://www.geograph.org.uk/photo/11' },
      LicenseShortName: { value: title ? 'CC BY 4.0' : 'CC BY-SA 2.0' },
    };
    return Response.json({ query: {
      redirects: title ? [{ from: title, to: 'File:Corner.jpg' }] : [],
      pages: { 42: { title: 'File:Corner.jpg', imageinfo: [{ user: 'Account that uploaded it', extmetadata: meta }] } },
    } });
  });
  const rows = await lookup([file, id, direct, 'https://example.org/?curid=42']);
  assert.equal(rows.size, 3);
  assert.deepEqual(rows.get(file), { name: 'Streets & squares', provider: 'Wikimedia Commons', licence: 'CC BY 4.0' });
  assert.deepEqual(rows.get(id), { name: 'Streets & squares', provider: 'Geograph', licence: 'CC BY-SA 2.0' });
  assert.deepEqual(rows.get(direct), { name: 'West end archive', provider: 'Geograph', licence: 'CC BY-SA 2.0' });
});

test('honours a short catalogue pause and stops on a longer one', async t => {
  const url = 'https://commons.wikimedia.org/?curid=42';
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async () => new Response(null, {
    status: 429, headers: { 'Retry-After': ++requests === 1 ? '0' : '120' },
  }));
  await assert.rejects(lookup([url]), /429/);
  assert.equal(requests, 2);
});
