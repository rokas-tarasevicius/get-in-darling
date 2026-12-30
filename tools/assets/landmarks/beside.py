"""Street photographs of a place, cut from Mapillary spheres through the same lens as the game. beside.mjs puts the two next to each other.

  beside.py near X Z [RADIUS] [LOOK_X LOOK_Z]    spheres round a point in game metres, newest and sharpest first
  beside.py round X Z H NEAR FAR [FOV]           the best sphere in each direction round a point, NEAR to FAR metres off: prints arguments for `cut`
  beside.py cut OUT.json ID:X,Z,H[,FOV] ...      one crop per sphere, looking at game point X, Z, H metres above the road there.
                                                 Writes the pictures next to OUT.json and the cameras into it

Needs STREETS and MAPILLARY_KEY_FILE. Pictures stay in /tmp: they are for looking and measuring (CC BY-SA 4.0).
"""
import gzip, json, math, os, sys, time
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'streets/twin'))
STREETS = Path(os.environ['STREETS']); CACHE = Path('/tmp/get-in-darling-landmarks')


def spheres():
    f = CACHE / 'spheres.npz'
    if not f.exists():
        from pyproj import Transformer
        rows = [r for r in json.load(gzip.open(STREETS / 'mly_zone1.json.gz')) if r['is_pano']]
        e, n = Transformer.from_crs(4326, 27700, always_xy=True).transform([r['lon'] for r in rows], [r['lat'] for r in rows])
        tmp = CACHE / f'spheres.{os.getpid()}.npz'
        np.savez(tmp, x=np.array(e) - 530000, z=180000 - np.array(n), id=[r['id'] for r in rows], t=[r['captured_at'] for r in rows], q=[r['quality_score'] or 0 for r in rows], foot=[bool(r['foot']) for r in rows])
        tmp.rename(f)
    return np.load(f)


def near(x, z, radius=40, look=None):
    s = spheres(); d = np.hypot(s['x'] - x, s['z'] - z); i = np.flatnonzero(d < radius)
    year = np.array([time.gmtime(t / 1000).tm_year + time.gmtime(t / 1000).tm_yday / 366 for t in s['t'][i]])
    order = i[np.argsort(-(year + 1.5 * s['q'][i] - d[i] / radius))] if len(i) else i
    for j in order[:24]:
        t = time.gmtime(s['t'][j] / 1000); print(f"{s['id'][j]:>18}  x {s['x'][j]:8.1f} z {s['z'][j]:8.1f}  {d[j]:4.0f} m  {time.strftime('%Y-%m-%d %H:%M', t)}  quality {s['q'][j]:.2f}{'  on foot' if s['foot'][j] else ''}")
    print(len(i), 'spheres')


def around(x, z, h, lo, hi, fov=80, sectors=8):
    s = spheres(); dx, dz = s['x'] - x, s['z'] - z; d = np.hypot(dx, dz); i = np.flatnonzero((d > lo) & (d < hi)); part = ((np.degrees(np.arctan2(dx[i], -dz[i])) + 360 + 180 / sectors) % 360 // (360 / sectors)).astype(int); got = []
    for k in range(sectors):
        j = i[part == k]
        if len(j): got.append(j[np.argmax(s['t'][j] / 3.15e10 + 4 * s['q'][j] - 1.5 * d[j] / hi)])
    print(' '.join(f"{s['id'][j]}:{x:g},{z:g},{h:g},{fov:g}" for j in got))
    for j in got: print(f"  {s['id'][j]}  {time.strftime('%Y-%m', time.gmtime(s['t'][j] / 1000))}  {math.degrees(math.atan2(s['x'][j] - x, -(s['z'][j] - z))) % 360:3.0f} deg from it, {d[j]:.0f} m", file=sys.stderr)


def put_right():
    f = CACHE / 'cams.json'; return json.loads(f.read_text()) if f.exists() else {}


def cut(out, shots):
    import cv2, photos
    done = []
    for k, s in enumerate(shots):
        id, at = s.split(':'); x, z, h, *fov = map(float, at.split(',')); fov = fov[0] if fov else 75
        m, pano = photos.fetch(id); c = photos.freeze(dict(key=id, group='', name='', landmark='', id=id, foot=False, yaw=0), m)
        # A camera put right by known corners (tools/assets/landmarks/lay.py solve): x, z, height, and how far its north was off.
        px, pz, ph, turn = put_right().get(id, (c['x'], c['z'], c['height'], 0.)); c.update(x=px, z=pz, height=ph)
        if turn: t = math.radians(-turn); c['R'] = np.array(c['R']) @ np.array([[math.cos(t), 0, -math.sin(t)], [0, 1, 0], [math.sin(t), 0, math.cos(t)]])
        dx, dz = x - c['x'], z - c['z']; yaw = math.degrees(math.atan2(dx, -dz)); pitch = math.degrees(math.atan2(h - c['height'], math.hypot(dx, dz)))
        f = Path(out).with_suffix(f'.{k}.jpg'); cv2.imwrite(str(f), photos.perspective(pano, np.array(c['R']), yaw, pitch, fov=fov), [cv2.IMWRITE_JPEG_QUALITY, 93])
        _, month, day = map(int, c['date'].split('-')); done.append(dict(photo=str(f), id=id, date=c['date'], who=m['creator']['username'], how=c['registration'], x=c['x'], z=c['z'], height=c['height'], yaw=yaw, pitch=pitch, fov=fov, month=month, day=day))
        print(f"{id}  {c['date']}  {m['creator']['username']}  {c['registration']}  {math.hypot(dx, dz):.0f} m away")
    Path(out).write_text(json.dumps(done))


if __name__ == '__main__':
    cmd, *a = sys.argv[1:] or ['help']
    if cmd == 'near': near(*map(float, a[:3]))
    elif cmd == 'round': around(*map(float, a))
    elif cmd == 'cut': cut(a[0], a[1:])
    else: print(__doc__)
