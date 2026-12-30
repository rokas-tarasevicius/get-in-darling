// Local acceptance test while the city renderer is being built. Nothing here runs in a production build.
// Inject this survey into the existing city worker and use its real single-channel text atlas.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { ready, withChrome } from '../../../scripts/chrome.mjs';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const book = read('content/brands.json');
const tiles = ['-1_-4', '-2_-4', '-1_-5', '-2_-5', '-3_-4', '-3_-5'];
const ids = new Set([157771376, 157779526, 157771295, 157771406, 157771352, 157779667, 280985122, 157771315]);
const styles = {}, replace = {}, pictures = {}, measured = {};
const faces = { serif: 1, sans: 3, script: 8, condensed: 5, wide: 4, hand: 13, deco: 10, gothic: 7, slab: 11 };
const rgb = hex => hex.slice(1).match(/../g).map(v => (parseInt(v, 16) / 255) ** 2.2);
for (const tile of tiles) {
  const data = read('public/textures/signs/' + tile + '.json');
  for (const { building, edge, shops } of data.fronts) {
    const units = [];
    for (const s of shops) {
      const brand = book.brands[s.brand];
      const board = s.fascia ?? (brand?.operator ? null : brand?.shop.fascia);
      const sign = board?.signs[0];
      const name = sign?.text || s.name;
      units.push({ name, kind: s.kind, edge, from: s.x0, to: s.x1 });
      if (sign) {
        const ink = rgb(sign.colour);
        styles[name] = { bg: rgb(board.colour), ink, glow: ink, caps: sign.caps ? 'upper' : 'title', tracking: .03,
          font: faces[sign.face] ?? 4, lit: s.lit ?? brand?.lit ?? 'spot' };
        if (s.fascia) {
          measured[name] = {
            board: board.y1-board.y0, width: sign.x1-sign.x0, height: sign.y1-sign.y0,
            centre: ((sign.x0+sign.x1)/2-s.x0)/(s.x1-s.x0),
            shade: s.awning && rgb(s.awning.colour),
          };
        }
        if (sign.picture) pictures[name] = { tile, ...data.pictures[sign.picture], dark: ink[0] < styles[name].bg[0] };
      }
    }
    (replace[building] ??= {})[edge] = units;
  }
}

const patch = {
  name: 'test-london-signs', enforce: 'pre',
  transform(code, path) {
    const name = path.split('?')[0];
    if (name.endsWith('/src/map/tiles.ts')) {
      return code.replace('return { i, j, ground:', `
        const overlays = ${JSON.stringify(replace)};
        for (const b of buildings) if (overlays[b.id]) {
          b.shops = b.shops.filter(s => !overlays[b.id][s.edge]).concat(Object.values(overlays[b.id]).flat());
        }
        return { i, j, ground:`);
    }
    if (name.endsWith('/view/city/signs/style.ts')) {
      return 'const survey = '+JSON.stringify(styles)+';\n'+code.replace('const recipe = RECIPE[kind];','if (survey[name]) return survey[name]; const recipe = RECIPE[kind];');
    }
    if (name.endsWith('/view/city/build/shop.ts')) {
      // Exercise the supplied measurements on the procedural shopfront, retaining its piers and floor height.
      return 'const measured = '+JSON.stringify(measured)+';\n'+code
        .replace('const fh = Math.min(.62,', 'const m = measured[name], fh = m ? Math.min(m.board, top-2.1) : Math.min(.62,')
        .replace('th = neon ? fh', 'th = m ? Math.min(m.height,fh*.93) : neon ? fh')
        .replace('tw = Math.max(.5,', 'tw = m ? Math.min(m.width,(b-a)*.97) : Math.max(.5,')
        .replace('cx = trad ||', 'cx = m ? Math.min(b-tw/2,Math.max(a+tw/2,x0+m.centre*w)) : trad ||')
        .replace('awning = lod < 2 &&', 'awning = m ? lod < 2 && !!m.shade : lod < 2 &&')
        .replace('tint = R5.pick(', 'tint = m?.shade ?? R5.pick(');
    }
    if (name.endsWith('/view/city/build/scribe.ts')) {
      return `
        const rects = ${JSON.stringify(pictures)}, atlases = {};
        async function loadSigns(){
          await Promise.all([...new Set(Object.values(rects).map(r=>r.tile))].map(async tile=>{
            atlases[tile] = await createImageBitmap(await (await fetch('/textures/signs/'+tile+'.webp')).blob());
          }));
        }
        function surveyInk(ctx,j) {
          const r = rects[j.text];
          if (!r || !['fascia','neon'].includes(j.kind) || !atlases[r.tile]) return false;
          const f = Math.min(j.w/r.w, j.h/r.h), w = Math.round(r.w*f), h = Math.round(r.h*f);
          ctx.save();
          ctx.filter = (r.dark ? 'invert(1) ' : '')+'grayscale(1) contrast(215%)';
          ctx.drawImage(atlases[r.tile],r.x,r.y,r.w,r.h,Math.round((j.w-w)/2),Math.round((j.h-h)/2),w,h);
          ctx.restore(); console.log('survey ink',j.text); return true;
        }
      ` + code.replace('await loadSignFonts(q.fonts);','await Promise.all([loadSignFonts(q.fonts), loadSigns()]);')
        .replace('try { paintSign(ctx,','try { if(!surveyInk(ctx,j)) paintSign(ctx,');
    }
  }
};

const stock = process.env.STOCK === '1';
const server = await createServer({ server: { host:'127.0.0.1', port: 22000+process.pid%19000 }, plugins: stock ? [] : [patch], logLevel: 'error' });
try {
  await server.listen();
  const sizes = server.config.plugins.find(plugin => plugin.name === 'file-sizes');
  const manifest = await sizes.load(await sizes.resolveId('virtual:file-sizes'));
  if (!manifest.includes('textures/') || manifest.includes('textures/signs/')) {
    throw Error('Check the first-drive manifest. Survey sheets and logos load on demand.');
  }
  await withChrome({width:1280, height:800, args: ['--enable-unsafe-webgpu'], log: msg => console.log(msg.slice(0,160))}, async page => {
    const inked = new Set();
    page.on('console', msg => { if (msg.text().startsWith('survey ink')) inked.add(msg.text()); });
    page.on('pageerror', e => console.error(e.message.slice(0,120)));
    const data = process.env.DATA;
    const walls = read(join(data, 'streets.json')).filter(f => ids.has(f.building) && f.street === 'Old Compton Street');
    await page.goto(server.resolvedUrls.local[0]+'?at=soho&cam=seat&hud=0&weather=clear&time=13:00&q=medium&crowd=0');
    console.log('start', await page.evaluate(() => document.body.innerText.slice(0,120)));
    try { await ready(page, 105); } catch (e) {
      await page.screenshot({path:join(data,'failed.png'), timeout:15000});
      throw e;
    }
    console.log('GPU', await page.evaluate(() => window.__bl.gpu));
    if (stock) return;
    for (const id of process.argv.slice(2).map(Number)) {
      const f = walls.find(r => r.building === id);
      const [x,z] = f.a, dx = (f.b[0]-x)/f.length, dz = (f.b[1]-z)/f.length;
      const back = Number(process.env.BACK || 10), side = 6;
      const camera = [x+dx*(f.length/2-back)-dz*side, z+dz*(f.length/2-back)+dx*side, Math.atan2(dx*back+dz*side, -dz*back+dx*side)];
      await page.evaluate(async at => { await window.__bl.teleport(...at); window.__bl.setCamera('seat'); },camera);
      for (const time of ['13:00','21:30']) {
        await page.evaluate(t => window.__bl.setTime(t), time);
        await page.waitForTimeout(3200);
        console.log(id,time,await page.evaluate(() => window.__bl.state().camera));
        await page.screenshot({path:join(data,id+'-'+time.slice(0,2)+'.png'), timeout:45000});
      }
    }
    console.log('Photo cuts painted:', inked.size);
    if (!inked.size) throw Error('No survey masks reached the game');
  });
} finally { await server.close(); }
