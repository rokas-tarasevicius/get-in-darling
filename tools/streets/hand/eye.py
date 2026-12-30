"""An ordinary picture of one wall, from whichever panorama sees it best: to understand a corner before measuring it.
  eye.py "<bench>" key[:rank[:pitch[:fov]]] …      several ranks at once: key:0,1,2"""
import math, sys
import numpy as np
from lens import frame, photo
from survey import Street, join
from PIL import ImageDraw

st = Street(sys.argv[1]); ims = []
for w in sys.argv[2:]:
    q = w.split(':'); f = st.front(q[0]); a, t, out = frame(f); m = a + t * f['length'] / 2
    c = sorted(((abs(float((np.array([p['x'], p['z']]) - m) @ t)) * .5 + float((np.array([p['x'], p['z']]) - m) @ out) + p.get('late', 0), p['id'], p) for p in st.shots if float((np.array([p['x'], p['z']]) - m) @ out) > 1), key=lambda r: r[0])
    for r in ([int(x) for x in q[1].split(',')] if len(q) > 1 and q[1] else [0]):
        if r >= len(c): continue
        p = c[r][2]; h = math.degrees(math.atan2(m[0] - p['x'], -(m[1] - p['z']))); im = photo(p, h, float(q[2]) if len(q) > 2 and q[2] else 18, float(q[3]) if len(q) > 3 else 75, 800, 900); g = ImageDraw.Draw(im); g.line([(400, 0), (400, 900)], fill=(255, 0, 0)); g.text((10, 8), f"{f['key']} rank {r} {p['day']} {math.hypot(m[0] - p['x'], m[1] - p['z']):.0f} m off", fill=(255, 0, 0)); ims.append(im)
o = f'{st.dir}/eye.jpg'; join(ims).save(o, quality=88); print(o)
