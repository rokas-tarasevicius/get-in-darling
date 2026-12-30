// Rehearse real changes of passengers, costume and luggage without loading London.
// node tools/assets/people/mirrors.mjs /tmp/cast 2:laurie 1:dougie,eileen:lamp,mattress 12:dougie,julian
import { mkdirSync } from 'node:fs';
import { devServer, withChrome } from '../../../scripts/chrome.mjs';

const [out, ...scenes] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const server = await devServer();
try {
  await withChrome({ width: 600, height: 188 }, async (page, { problems }) => {
    await page.route('**/rehearsal.html', (r) =>
      r.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:black"></body>' })
    );
    await page.goto(server.url + 'rehearsal.html');
    const gpu = await page.evaluate(async () => {
      const T = await import('/tools/assets/people/stage.mjs');
      const { CabinView } = await import('/src/view/cabin/index.ts');
      const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true });
      renderer.setSize(600, 188);
      document.body.append(renderer.domElement);
      const mirror = new CabinView(undefined, 960, 300);
      mirror.texture.type = T.HalfFloatType;
      const gl = renderer.getContext(),
        info = gl.getExtension('WEBGL_debug_renderer_info');
      const screen = new T.Scene(),
        camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
      camera.position.z = 1;
      screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ map: mirror.texture })));
      const f = {
        time: 2,
        dt: 0.75,
        clock: { month: 1, minutes: 720 },
        focus: { x: 0, y: 0, z: 0 },
        weather: { rain: 0.48 },
        cab: { speed: 0, gLong: 0, gLat: 0, brake: 0, kit: {} },
      };
      window.__bl = {
        gpu: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
        async seat(ids) {
          await mirror.setPassengers(ids);
        },
        draw(month, minutes, props, scarf, direction, t = 2, dt = 0.75) {
          f.clock = { month, minutes };
          f.cab.kit = { props, scarf };
          f.time = t;
          f.dt = dt;
          mirror.render(renderer, f, direction);
          const { calls, triangles } = renderer.info.render;
          renderer.render(screen, camera);
          return { calls, triangles };
        },
        async time(id) {
          const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
          if (!ext) return 'GPU timer unavailable';
          const queries = [];
          // Submit the following draw before yielding. ANGLE can defer the end
          // timestamp until the next render pass, even across a frame boundary.
          for (let i = 0; i < 36; i++) {
            await new Promise(requestAnimationFrame);
            f.dt = 1 / 60;
            f.time += f.dt;
            f.cab.gLong = i > 12 && i < 20 ? -0.72 : 0;
            const q = gl.createQuery();
            gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
            mirror.render(renderer, f, { [id]: { emotion: 'happy', level: 0.63, gaze: 'driver' } });
            gl.endQuery(ext.TIME_ELAPSED_EXT);
            renderer.render(screen, camera);
            gl.flush();
            queries.push(q);
          }
          f.cab.gLong = 0;
          for (let i = 0; i < 60 && !gl.getQueryParameter(queries.at(-1), gl.QUERY_RESULT_AVAILABLE); i++)
            await new Promise(requestAnimationFrame);
          const ms = queries
            .flatMap((q) => {
              const value = gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)
                ? [gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6]
                : [];
              gl.deleteQuery(q);
              return value;
            })
            .slice(6)
            .sort((a, b) => a - b);
          if (gl.getParameter(ext.GPU_DISJOINT_EXT) || !ms.length) return 'no valid timings';
          return { medianMs: ms[Math.floor(ms.length / 2)], p90Ms: ms[Math.floor(ms.length * 0.9)] };
        },
        dispose() {
          mirror.dispose();
          renderer.dispose();
        },
      };
      return window.__bl.gpu;
    });
    console.log(gpu);
    let last = '';
    for (const spec of scenes) {
      const [m, who, items, scarf, mood = 'neutral', advance = '0'] = spec.split(':');
      const ids = who.split(','),
        props = items ? items.split(',') : [];
      if (last !== who) await page.evaluate((ids) => window.__bl.seat(ids), ids);
      last = who;
      // Additional seconds with the same roster and luggage, for the heater
      // and snowman between two script markers.
      if (+advance)
        await page.evaluate(
          ([m, props, dt]) => window.__bl.draw(m, 720, props, undefined, {}, dt, dt),
          [+m, props, +advance]
        );
      for (const minutes of [720, 1410]) {
        const stats = await page.evaluate(
          ([month, minutes, props, scarf, id, emotion]) =>
            window.__bl.draw(month, minutes, props, scarf, {
              [id]: { emotion, gaze: 'driver', level: 0.42, elapsed: 0.55 },
            }),
          [+m, minutes, props, scarf, ids[0], mood || 'neutral']
        );
        const file = spec.replaceAll(':', '-') + '-' + minutes;
        await page.screenshot({ path: out + '/' + file + '.jpg', quality: 94 });
        if (minutes === 720) console.log(spec, stats.calls, stats.triangles);
      }
      if (process.env.TIMING) console.log(await page.evaluate((id) => window.__bl.time(id), ids[0]));
    }
    await page.evaluate(() => window.__bl.dispose());
    if (problems.length) throw Error(problems.join('\n'));
  });
} finally {
  await server.stop();
}
