"""Procedural pictures and surface textures for the rooms, all drawn here with numpy.

Every function returns an (h, w, 4) sRGB array, row 0 at the top. For surfaces the
alpha channel is height, used for bump. get(name) turns one into a Blender image;
names may carry a seed: "landscape:3".
"""
import numpy as np

_cache = {}


def hexc(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def fbm(h, w, beta=1.6, sx=1., sy=1., seed=0):
    """Tileable noise 0..1; sx / sy stretch it along x / y."""
    rng = np.random.default_rng(seed)
    f = np.fft.rfft2(rng.standard_normal((h, w)))
    fy = np.fft.fftfreq(h)[:, None] * h * sy
    fx = np.fft.rfftfreq(w)[None, :] * w * sx
    k = np.sqrt(fx * fx + fy * fy)
    k[0, 0] = 1
    f /= k ** beta
    f[0, 0] = 0
    g = np.fft.irfft2(f, s=(h, w))
    lo, hi = np.percentile(g, [1, 99])
    return np.clip((g - lo) / (hi - lo + 1e-9), 0, 1)


def grid(h, w):
    """u right 0..1, v down 0..1"""
    v, u = np.mgrid[0:h, 0:w]
    return (u + .5) / w, (v + .5) / h


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lay(img, mask, col):
    """Paint colour col through mask."""
    m = np.clip(mask, 0, 1)[..., None]
    img[..., :3] = img[..., :3] * (1 - m) + np.asarray(col) * m


def soft(img, sig):
    """Gaussian blur, wrapped at the edges."""
    h, w = img.shape[:2]
    k = np.exp(-2 * (np.pi * sig) ** 2 * (np.fft.fftfreq(h)[:, None] ** 2 + np.fft.rfftfreq(w)[None, :] ** 2))
    return np.stack([np.fft.irfft2(np.fft.rfft2(img[..., c]) * k, s=(h, w)) for c in range(img.shape[2])], -1)


def rgba(rgb, a=None):
    h, w = rgb.shape[:2]
    out = np.ones((h, w, 4))
    out[..., :3] = np.clip(rgb, 0, 1)
    if a is not None:
        out[..., 3] = np.clip(a, 0, 1)
    return out


def tone(t, warm=.06):
    """Grey multiplier with darker parts slightly redder, like wood."""
    return np.stack([t, t * (1 - warm * (1 - t)), t * (1 - 2 * warm * (1 - t))], -1)


# ---- surfaces ---------------------------------------------------------------

def wood(seed=0):
    a = fbm(512, 512, 1.3, 14, 1, seed)
    b = fbm(512, 512, .8, 40, 1, seed + 1)
    t = .62 + .38 * (.6 * a + .4 * b)
    return rgba(tone(t, .12), t)


def boards(seed=0, rows=16):
    n = 1024
    u, v = grid(n, n)
    rng = np.random.default_rng(seed)
    row = (v * rows).astype(int)
    off = rng.random(rows)
    uu = (u + off[row]) % 1
    seg = (uu * 2).astype(int)
    val = .72 + .28 * rng.random((rows, 2))
    a = fbm(n, n, 1.3, 14, 1, seed + 3)
    b = fbm(n, n, .7, 40, 1, seed + 4)
    t = val[row, seg] * (.74 + .26 * (.6 * a + .4 * b))
    fv = (v * rows) % 1
    fu = (uu * 2) % 1
    edge = np.minimum(np.minimum(fv, 1 - fv) / .035, np.minimum(fu, 1 - fu) / .0035)
    g = ss(0, 1, edge)
    return rgba(tone(t * (.42 + .58 * g), .14), .5 * g + .3 * t)


def herring(seed=0, n=5):
    s = 960
    u, v = grid(s, s)
    x, y = u * 2 * n, v * 2 * n
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    k = (ix - iy) % (2 * n)
    hor = k < n
    bx = np.where(hor, ix - k, ix) % (2 * n)
    by = np.where(hor, iy, iy - (2 * n - 1 - k)) % (2 * n)
    lu = np.where(hor, x - (ix - k), y - (iy - (2 * n - 1 - k)))
    lv = np.where(hor, y - iy, x - ix)
    rng = np.random.default_rng(seed)
    val = .70 + .30 * rng.random((2 * n, 2 * n))
    a = fbm(s, s, 1.2, 12, 1, seed + 1)
    b = fbm(s, s, 1.2, 1, 12, seed + 2)
    t = val[by, bx] * np.where(hor, .8 + .2 * a, .74 + .2 * b)
    e = np.minimum(np.minimum(lu, n - lu), np.minimum(lv, 1 - lv))
    g = ss(0, .05, e)
    return rgba(tone(t * (.5 + .5 * g), .14), .5 * g + .3 * t)


def tiles(seed=0, nx=6, ny=12, bond=.5, grout=.03, var=.10, base='#ffffff', joint='#8d8a84', asp=2.):
    """nx by ny tiles; asp is a tile's width over its height."""
    s = 768
    u, v = grid(s, s)
    y = v * ny
    row = np.floor(y).astype(int)
    x = u * nx + bond * (row % 2)
    col = np.floor(x).astype(int) % nx
    fx, fy = x % 1, y % 1
    rng = np.random.default_rng(seed)
    val = 1 - var * rng.random((ny, nx))
    e = np.minimum(np.minimum(fx, 1 - fx) * asp, np.minimum(fy, 1 - fy))
    g = ss(grout * .5, grout * 1.6, e)
    tilt = rng.random((ny, nx))
    img = hexc(base) * val[row, col][..., None] * (.97 + .03 * fbm(s, s, 1.4, seed=seed)[..., None])
    img = hexc(joint) * (1 - g[..., None]) + img * g[..., None]
    return rgba(img, g * (.55 + .4 * (tilt[row, col] - .5) * (fx - .5)))


def metro(seed=0):
    return tiles(seed, 6, 12, .5, .035, .07, '#f4f2ea', '#8f8b82', 2)


def squares(seed=0):
    return tiles(seed, 8, 8, 0, .028, .07, '#ffffff', '#aaa69c', 1)


def checker(seed=0):
    s = 768
    u, v = grid(s, s)
    k = (np.floor(u * 4) + np.floor(v * 4)).astype(int) % 2
    vein = np.exp(-np.abs(fbm(s, s, 1.7, seed=seed) - .5) / .02)
    vein2 = np.exp(-np.abs(fbm(s, s, 1.7, seed=seed + 1) - .5) / .02)
    a = hexc('#e9e5da') - .18 * vein[..., None]
    b = hexc('#1d1c1d') + .22 * vein2[..., None]
    e = np.minimum(np.minimum((u * 4) % 1, 1 - (u * 4) % 1), np.minimum((v * 4) % 1, 1 - (v * 4) % 1))
    g = ss(0, .012, e)[..., None]
    return rgba(np.where(k[..., None] == 0, a, b) * (.55 + .45 * g), g[..., 0])


def brick(seed=0):
    s = 1024
    nx, ny = 8, 24
    u, v = grid(s, s)
    wob = (fbm(s, s, 1.5, seed=seed) - .5) * .10
    y = v * ny + wob
    row = np.floor(y).astype(int) % ny
    x = u * nx + .5 * (row % 2) + wob * .3
    col = np.floor(x).astype(int) % nx
    fx, fy = x % 1, y % 1
    rng = np.random.default_rng(seed)
    pal = np.array([hexc(c) for c in ('#a4683f', '#98582f', '#b07a4d', '#8a4a30', '#b98b5b', '#6f4431', '#a87048')])
    cols = pal[rng.integers(0, len(pal), (ny, nx))] * (.82 + .3 * rng.random((ny, nx, 1)))
    n = fbm(s, s, .9, seed=seed + 2)
    e = np.minimum(np.minimum(fx, 1 - fx) * 3, np.minimum(fy, 1 - fy))
    g = ss(.05, .16, e + (n - .5) * .08)
    img = cols[row, col] * (.72 + .5 * n[..., None])
    mort = hexc('#b3a68f') * (.7 + .4 * fbm(s, s, 1., seed=seed + 4)[..., None])
    return rgba(mort * (1 - g[..., None]) + img * g[..., None], g * .7 + n * .3)


def marble(seed=0, base='#ebe7de', vein='#8f8a86', amt=.6):
    s = 768
    f1 = fbm(s, s, 1.8, 1, 1.6, seed)
    f2 = fbm(s, s, 1.6, 1.3, 1, seed + 1)
    v1 = np.exp(-np.abs(f1 - .5) / .012) * fbm(s, s, 1.5, seed=seed + 2)
    v2 = np.exp(-np.abs(f2 - .47) / .03) * .5 * fbm(s, s, 1.5, seed=seed + 3)
    img = np.ones((s, s, 3)) * hexc(base) * (.92 + .1 * fbm(s, s, 1.9, seed=seed + 5)[..., None])
    lay(img, amt * (v1 + v2), hexc(vein))
    return rgba(img)


def ashlar(seed=0):
    """Large pale stone slabs with fine joints."""
    s = 768
    u, v = grid(s, s)
    y = v * 4
    row = np.floor(y).astype(int)
    x = u * 2 + .5 * (row % 2)
    col = np.floor(x).astype(int) % 2
    rng = np.random.default_rng(seed)
    val = .9 + .1 * rng.random((4, 2))
    e = np.minimum(np.minimum(x % 1, 1 - x % 1) * 2, np.minimum(y % 1, 1 - y % 1))
    g = ss(.004, .014, e)
    m = marble(seed + 7, '#ddd3c0', '#a99a83', .35)[..., :3]
    return rgba(m * val[row, col][..., None] * (.6 + .4 * g[..., None]), g)


def terrazzo(seed=0):
    s = 768
    img = np.ones((s, s, 3)) * hexc('#cfc8ba')
    for i, c in enumerate(('#8d8478', '#efe9dc', '#a56f52', '#5d5a58')):
        lay(img, ss(.70, .74, fbm(s, s, .55, seed=seed + i)), hexc(c))
    return rgba(img * (.93 + .07 * fbm(s, s, 1.6, seed=seed + 9)[..., None]))


def ceiling_grid(seed=0):
    """Suspended ceiling: 4 x 4 tiles of 600 mm."""
    s = 768
    u, v = grid(s, s)
    fx, fy = (u * 4) % 1, (v * 4) % 1
    e = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy))
    rng = np.random.default_rng(seed)
    val = .90 + .10 * rng.random((4, 4))
    val[1, 2] = .80
    t = val[(v * 4).astype(int), (u * 4).astype(int)] * (1 - .16 * ss(.62, .7, fbm(s, s, .4, seed=seed)))
    stain = ss(.80, .95, fbm(s, s, 2., seed=seed + 4))
    img = np.ones((s, s, 3)) * t[..., None] * hexc('#efeee6')
    lay(img, stain * .22, hexc('#b99f74'))
    bar = 1 - ss(.018, .024, e)
    lay(img, bar, hexc('#ffffff') * .96)
    lay(img, ss(.018, .024, e) * (1 - ss(.028, .045, e)), hexc('#7d7b74'))
    return rgba(img, 1 - .5 * bar)


def damask(seed=0, a='#ffffff', b='#c4c4c4'):
    """Palmettes inside an ogee trellis, half-dropped."""
    n = 512
    u, v = grid(n, n)

    def motif(x, y):
        x = np.abs(x)
        q, t = np.hypot(x, y + .06), np.arctan2(x, -(y + .06))
        fan = q < .36 * (.62 + .38 * np.abs(np.cos(t * 3.6))) * (1 - .10 * t)
        fan &= ~((q > .13) & (q < .155)) & ~((np.abs(np.cos(t * 3.6)) < .16) & (q > .15))
        q2, t2 = np.hypot(x, y - .20), np.arctan2(x, y - .20)
        tail = (q2 < .20 * (.5 + .5 * np.abs(np.cos(t2 * 2.6)))) & (t2 < 1.7)
        curl = np.abs(np.hypot(x - .17, y - .13) - .075) < .016
        return (fan | tail | curl) & (np.abs(x) < .33)
    f = np.zeros((n, n), bool)
    for dx, dy in ((.5, .5), (0, 0), (1, 0), (0, 1), (1, 1)):
        f |= motif((u - dx) * 1.0, (v - dy) * 1.0)
    o = np.cos(2 * np.pi * u) + np.cos(2 * np.pi * v)
    f = np.maximum(f.astype(float), 1 - ss(.05, .11, np.abs(np.abs(o) - .10)))
    f = np.clip(f * (.8 + .4 * fbm(n, n, .8, seed=seed)), 0, 1)
    return rgba(hexc(a) * (1 - f[..., None]) + hexc(b) * f[..., None], f)


def stripes(seed=0):
    u, _ = grid(64, 512)
    k = ss(.45, .47, u % 1) - ss(.93, .95, u % 1)
    fine = np.maximum(1 - ss(.0, .012, np.abs(u - .40)), 1 - ss(.0, .012, np.abs(u - .98)))
    t = 1 - .13 * k - .2 * fine
    return rgba(np.stack([t] * 3, -1))


def leaves(seed=0, ground='#23382f', cols=('#4c6a45', '#6f7f4a', '#8d9a63', '#a4553a', '#c9b47c'), n=150):
    """Dense leaf-and-berry wallpaper."""
    s = 512
    rng = np.random.default_rng(seed)
    img = np.ones((s, s, 3)) * hexc(ground)
    yy, xx = np.mgrid[0:s, 0:s]
    for i in range(n):
        cx, cy, a = rng.random() * s, rng.random() * s, rng.random() * 6.283
        ln = rng.uniform(26, 60)
        wd = ln * rng.uniform(.28, .42)
        dx = (xx - cx + s / 2) % s - s / 2
        dy = (yy - cy + s / 2) % s - s / 2
        p = (dx * np.cos(a) + dy * np.sin(a)) / ln
        q = (-dx * np.sin(a) + dy * np.cos(a)) / wd
        d = np.abs(q) - (1 - p * p) * .62
        c = hexc(cols[rng.integers(0, 3)]) * rng.uniform(.8, 1.15)
        body = (np.abs(p) < 1) * (1 - ss(-.06, .02, d))
        lay(img, body, c)
        lay(img, body * (1 - ss(.02, .07, np.abs(q))) * .7, hexc(cols[4]) * .9)
    for i in range(26):
        cx, cy = rng.random(2) * s
        dx = (xx - cx + s / 2) % s - s / 2
        dy = (yy - cy + s / 2) % s - s / 2
        lay(img, 1 - ss(7, 9, np.hypot(dx, dy)), hexc(cols[3]))
    return rgba(img)


def carpet_pub(seed=0):
    s = 512
    u, v = grid(s, s)
    img = np.ones((s, s, 3)) * hexc('#5a1418')

    def sym(sd, b=1.4):
        g = fbm(s, s, b, seed=sd)
        g = g + g[:, ::-1]
        return (g + g[::-1]) / 4
    lay(img, ss(.50, .52, sym(seed)) - ss(.56, .58, sym(seed)), hexc('#b98a3a'))
    lay(img, ss(.585, .60, sym(seed)), hexc('#23324a'))
    lay(img, ss(.60, .615, sym(seed + 5)), hexc('#48552e'))
    lay(img, ss(.64, .655, sym(seed + 5)), hexc('#d0a45c'))
    return rgba(img * (.85 + .15 * fbm(s, s, .3, seed=seed + 3)[..., None]))


def rug(seed=0):
    """A worn Persian-type rug: medallion, field, three borders."""
    h, w = 640, 448
    u, v = grid(h, w)
    x, y = np.abs(u - .5) * 2, np.abs(v - .5) * 2
    pals = [('#6e1f1f', '#1f2a40', '#c2a06a', '#d9cbb0'), ('#23314d', '#6f2622', '#b99a63', '#d8cdb8'),
            ('#7d3a26', '#2c3a38', '#c9ab78', '#e2d6bd')]
    red, navy, gold, cream = [hexc(c) for c in pals[seed % 3]]
    img = np.ones((h, w, 3)) * red

    def sym(sd, b):
        g = fbm(h, w, b, seed=sd)
        g = g + g[:, ::-1]
        return (g + g[::-1]) / 4
    a, b = sym(seed + 1, 1.0), sym(seed + 2, .9)
    lay(img, ss(.56, .58, a), navy)
    lay(img, ss(.58, .60, b), gold)
    lay(img, ss(.64, .66, b), cream)
    d = x / .66 + y / .62
    lay(img, 1 - ss(.98, 1., d), gold)
    lay(img, 1 - ss(.93, .95, d), navy)
    lay(img, (1 - ss(.90, .93, d)) * ss(.54, .56, b), red * 1.2)
    lay(img, (1 - ss(.90, .93, d)) * ss(.60, .62, a), cream)
    lay(img, 1 - ss(.30, .33, d), gold)
    lay(img, 1 - ss(.22, .25, d), red)
    e = np.minimum((1 - x) * w / h, (1 - y))
    lay(img, 1 - ss(.20, .205, e), gold)
    lay(img, 1 - ss(.19, .195, e), navy)
    t = np.where((1 - x) * w / h < (1 - y), v * 22, u * 15)
    lay(img, (1 - ss(.19, .195, e)) * ss(.3, .6, np.cos(6.283 * t) * np.sin(3.1416 * np.clip((e - .06) / .13, 0, 1))), cream)
    lay(img, (1 - ss(.19, .195, e)) * ss(.55, .7, np.sin(6.283 * t) * np.sin(3.1416 * np.clip((e - .06) / .13, 0, 1))), red * 1.3)
    lay(img, 1 - ss(.06, .065, e), gold)
    lay(img, 1 - ss(.045, .05, e), red * .8)
    wear = .80 + .28 * fbm(h, w, 1.4, seed=seed + 8)[..., None]
    return rgba(np.clip(img * wear, 0, 1))


def rug_modern(seed=0):
    h, w = 384, 384
    u, v = grid(h, w)
    img = np.ones((h, w, 3)) * hexc('#d8d0c2')
    k = np.abs(((u * 6) % 1) - .5) + np.abs(((v * 6) % 1) - .5)
    lay(img, 1 - ss(.02, .045, np.abs(k - .5)), hexc('#4b4a4a'))
    return rgba(img * (.88 + .12 * fbm(h, w, .4, seed=seed)[..., None]))


# ---- pictures ---------------------------------------------------------------

def _varnish(img, seed, amt=.16):
    h, w = img.shape[:2]
    img = img * (1 - amt + 2 * amt * fbm(h, w, .8, 3, 1, seed)[..., None])
    return img * np.array([1.0, .95, .84])


def landscape(seed=0):
    h, w = 192, 256
    u, v = grid(h, w)
    rng = np.random.default_rng(seed)
    sky = hexc(['#8fa3ad', '#b7a98a', '#9aa7a6'][seed % 3])
    low = hexc(['#e0cfa6', '#e6c58a', '#d9d2b8'][seed % 3])
    img = sky * (1 - v[..., None] / .6) + low * (v[..., None] / .6)
    lay(img, .7 * ss(.55, .8, fbm(h, w, 1.5, 2.2, 1, seed)), hexc('#efe7d3'))
    lay(img, .5 * ss(.6, .9, fbm(h, w, 1.5, 2.2, 1, seed + 1)), hexc('#6d7478'))
    for i in range(4):
        t = fbm(8, w, 1.6, seed=seed + 10 + i)[0]
        line = .46 + .11 * i + (t - .5) * (.16 - .02 * i)
        c = hexc(['#7c8a78', '#5e6b45', '#4c5230', '#2f3320'][i]) * (.8 + .35 * fbm(h, w, 1., 2, 1, seed + 20 + i)[..., None])
        m = ss(-.004, .004, v - line[None, :])
        img = img * (1 - m[..., None]) + c * m[..., None]
    for i in range(6):
        cx, r = rng.random(), rng.uniform(.05, .11)
        cy = .62 + .1 * rng.random()
        blob = 1 - ss(.7, 1.05, np.hypot((u - cx) / r * 1.2, (v - cy) / r) + .5 * (fbm(h, w, .9, seed=seed + 40 + i) - .5))
        lay(img, blob, hexc('#28301c') * rng.uniform(.8, 1.4))
    return rgba(_varnish(img, seed))


def seascape(seed=0):
    h, w = 192, 288
    u, v = grid(h, w)
    img = hexc('#7e8c94') * (1 - v[..., None]) + hexc('#d9c7a0') * v[..., None]
    lay(img, .8 * ss(.5, .85, fbm(h, w, 1.5, 2, 1, seed)), hexc('#e8dfca'))
    sea = hexc('#4a5f62') * (.65 + .6 * fbm(h, w, .9, 7, 1, seed + 2)[..., None])
    m = ss(.58, .585, v)[..., None]
    img = img * (1 - m) + sea * m
    for cx, s in ((.35, 1.), (.68, .6)):
        lay(img, ((np.abs(u - cx) < .05 * s * (1 - (.60 - v) / (.3 * s))) & (v < .60) & (v > .60 - .3 * s)) * .9, hexc('#cbb894'))
        lay(img, (np.abs(u - cx) < .07 * s) * (np.abs(v - .61) < .018 * s), hexc('#2c2620'))
    return rgba(_varnish(img, seed))


def portrait(seed=0):
    """Half-length sitter in oils, lit from the left."""
    h, w = 256, 208
    u, v = grid(h, w)
    bg = hexc(['#4a3c2a', '#3d4238', '#52332a'][seed % 3])
    img = np.ones((h, w, 3)) * bg * (.75 + .8 * np.exp(-((u - .30) ** 2 + (v - .3) ** 2) * 5))[..., None]
    coat = hexc(['#1b1a20', '#6a2420', '#26384e'][(seed // 2) % 3])

    def spot(x, y, rx, ry, c, k=1., e=.10):
        lay(img, k * (1 - ss(1 - e, 1 + e, np.hypot((u - x) / rx, (v - y) / ry))), c)
    spot(.50, 1.02, .46, .50, coat)
    spot(.30, .86, .14, .26, coat * 1.7, .5, .6)
    spot(.50, .57, .060, .10, hexc('#8a5c44'))
    spot(.50, .655, .075, .045, hexc('#ddd3bf'))
    spot(.49, .73, .035, .07, hexc('#cfc4ae'), .9, .3)
    spot(.51, .345, .150, .165, hexc(['#cfc6b4', '#3a2616', '#6b4a2c'][seed % 3]))
    spot(.49, .385, .100, .135, hexc('#c4957a'))
    spot(.545, .40, .055, .12, hexc('#7a4c36'), .55, .5)
    for x in (.455, .53):
        spot(x, .37, .017, .010, hexc('#2a1a12'), .8, .4)
    spot(.49, .465, .030, .008, hexc('#7a3428'), .8, .4)
    return rgba(_varnish(img, seed))


def botanical(seed=0):
    h, w = 256, 192
    u, v = grid(h, w)
    rng = np.random.default_rng(seed)
    img = np.ones((h, w, 3)) * hexc('#ece3cd') * (.94 + .06 * fbm(h, w, 1.5, seed=seed)[..., None])
    stem = .5 + .05 * np.sin(v * 5 + seed)
    lay(img, (np.abs(u - stem) < .008) * (v > .18) * (v < .85), hexc('#55613a'))
    for i in range(12):
        t = .2 + .05 * i
        side = 1 if i % 2 else -1
        cx, cy = .5 + side * .15, t + .02
        a = side * .5
        p = ((u - cx) * np.cos(a) + (v - cy) * np.sin(a)) / .15
        q = (-(u - cx) * np.sin(a) + (v - cy) * np.cos(a)) / .035
        lay(img, (np.abs(p) < 1) * (1 - ss(-.1, .1, np.abs(q) - (1 - p * p))), hexc('#5f7446') * rng.uniform(.7, 1.3))
    lay(img, 1 - ss(.8, 1., np.hypot((u - .5) / .11, (v - .15) / .07)), hexc(['#b4533c', '#c98a3c', '#7a5a8a'][seed % 3]))
    return rgba(img)


def photo(seed=0):
    """Monochrome street photograph."""
    h, w = 192, 256
    u, v = grid(h, w)
    rng = np.random.default_rng(seed)
    g = .85 - .3 * v + .12 * (fbm(h, w, 1.6, 2, 1, seed) - .5)
    x = 0.
    while x < 1:
        bw = rng.uniform(.08, .2)
        top = rng.uniform(.25, .6)
        m = (u >= x) & (u < x + bw) & (v > top)
        g = np.where(m, rng.uniform(.12, .5), g)
        win = m & (((u - x) / bw * 4) % 1 > .5) & ((v * 18) % 1 > .5)
        g = np.where(win, g * .5, g)
        x += bw
    g = np.where(v > .8, .35 + .2 * fbm(h, w, 1., 3, 1, seed + 1), g)
    return rgba(np.stack([g, g * .985, g * .95], -1))


def abstract(seed=0):
    """Large confident abstract painting."""
    h, w = 384, 576
    u, v = grid(h, w)
    pals = [('#e6dfd0', '#b5452a', '#1f2f46', '#d79a35', '#191717', '#8fa39a'),
            ('#ded6c8', '#26443f', '#c86f4a', '#e3b75e', '#201d22', '#7b8fa6'),
            ('#e9e4d8', '#7d2230', '#33506b', '#c9a24d', '#16161a', '#b9b0a0')]
    p = [hexc(c) for c in pals[seed % 3]]
    img = np.ones((h, w, 3)) * p[0]
    n = [fbm(h, w, 2.0, seed=seed * 10 + i) for i in range(6)]
    lay(img, ss(.60, .62, n[0] * .5 + (1 - u) * .55), p[1])
    lay(img, ss(.62, .64, n[1] * .45 + u * .5 - .1 * v), p[2])
    lay(img, 1 - ss(.95, 1., np.hypot((u - .60) / .17, (v - .36) / .27) + .3 * (n[2] - .5)), p[3])
    lay(img, 1 - ss(.0, .012, np.abs(v - .72 - .12 * np.sin(u * 5 + seed) - .05 * n[3]) - .022), p[4])
    lay(img, ss(.70, .73, n[4]) * .8, p[5])
    lay(img, 1 - ss(.0, .008, np.abs(u - .30 - .06 * np.sin(v * 7)) - .008), p[4])
    brush = fbm(h, w, .7, 9, 1, seed + 5) * .6 + fbm(h, w, .7, 1, 9, seed + 6) * .4
    return rgba(img * (.82 + .26 * brush[..., None]))


def poster(seed=0):
    h, w = 288, 208
    u, v = grid(h, w)
    rng = np.random.default_rng(seed)
    pal = ['#d8472b', '#17324d', '#efe6d2', '#e2a52c', '#1b1b1e', '#3f7a6a', '#c9738a', '#6d83a8']
    rng.shuffle(pal)
    a, b, c, d = [hexc(x) for x in pal[:4]]
    img = np.ones((h, w, 3)) * a
    k = seed % 5
    if k == 0:
        lay(img, 1 - ss(.98, 1., np.hypot((u - .5) / .36, (v - .4) / .26)), b)
        lay(img, (1 - ss(.98, 1., np.hypot((u - .5) / .36, (v - .4) / .26))) * (((v * 24) % 1) > .5), c)
    elif k == 1:
        lay(img, ((u + v * .7) * 7 % 1 > .5), b)
        lay(img, (v > .62), c)
    elif k == 2:
        lay(img, (v < .66), b)
        lay(img, (1 - ss(.95, 1.02, np.hypot((u - .5) / .2, (v - .34) / .17))), c)
        lay(img, (1 - ss(.95, 1.02, np.hypot((u - .5) / .42, (v - .78) / .3))) * (v < .66), d)
    elif k == 3:
        for i in range(5):
            lay(img, np.abs(u - .15 - .175 * i) < .06, [b, c, d][i % 3])
        lay(img, v > .72, a)
    else:
        g = fbm(h, w, 1.7, seed=seed)
        lay(img, ss(.5, .52, g) * (v < .7), b)
        lay(img, ss(.66, .68, g) * (v < .7), c)
    y = .78
    for i in range(4):
        ln = rng.uniform(.3, .8)
        hh = [.045, .02, .015, .015][i]
        lay(img, (np.abs(v - y) < hh / 2) * (u > .1) * (u < .1 + ln * .8) * ((u * 26 + i) % 1 > .22), d if k != 1 else a)
        y += hh + .025
    return rgba(img)


def tv(seed=0):
    """A film still in cold light."""
    h, w = 180, 320
    u, v = grid(h, w)
    img = np.ones((h, w, 3)) * hexc('#1b3a63') * (.4 + 1.1 * np.exp(-((u - .7) ** 2 * 7 + (v - .35) ** 2 * 9)))[..., None]
    lay(img, .9 * (1 - ss(.7, 1.1, np.hypot((u - .72) / .16, (v - .33) / .26))), hexc('#bfe2ff'))
    lay(img, 1 - ss(.95, 1.05, np.hypot((u - .32) / .10, (v - .42) / .2)), hexc('#0b1420'))
    lay(img, 1 - ss(.95, 1.05, np.hypot((u - .32) / .22, (v - 1.02) / .42)), hexc('#0b1420'))
    lay(img, .5 * (np.abs(u - .235) < .008) * (v > .3) * (v < .55), hexc('#9cc8ee'))
    lay(img, ss(.84, .86, v) * .5, hexc('#28507c'))
    return rgba(img)


def ui(seed=0):
    """Something on a monitor: code, a sheet, a document or a mail list."""
    h, w = 180, 320
    u, v = grid(h, w)
    rng = np.random.default_rng(seed)
    k = seed % 4
    dark = k == 0
    img = np.ones((h, w, 3)) * hexc('#16191f' if dark else '#eef1f4')
    ink = hexc('#8fa3b8' if dark else '#6d7680')
    if k in (0, 2):
        for i in range(22):
            y = .08 + i * .041
            x0 = .2 + .04 * rng.integers(0, 4)
            for _ in range(rng.integers(1, 4)):
                ln = rng.uniform(.05, .2)
                c = [ink, hexc('#d08a4e'), hexc('#5fa38c'), hexc('#7f8fd0')][rng.integers(0, 4 if dark else 1)]
                lay(img, (np.abs(v - y) < .009) * (u > x0) * (u < x0 + ln), c)
                x0 += ln + .02
        lay(img, u < .15, hexc('#20252d' if dark else '#dfe4ea'))
    elif k == 1:
        lay(img, ((u * 12) % 1 < .04) | ((v * 22) % 1 < .07), hexc('#c4ccd4'))
        cells = rng.random((22, 12))[(v * 22).astype(int), (u * 12).astype(int)]
        lay(img, (cells > .55) * ((v * 22) % 1 > .35) * ((v * 22) % 1 < .75) * ((u * 12) % 1 > .2) * ((u * 12) % 1 < .8), ink)
        lay(img, (cells > .93), hexc('#8fc7a5'))
    else:
        for i in range(9):
            lay(img, (np.abs(v - .14 - i * .095) < .034) * (u > .03) * (u < .32), hexc('#dbe5f0' if i % 3 else '#b4cdea'))
        lay(img, (u > .36) * (v > .1) * (v < .5) * (u < .96), hexc('#5b87b5') * .9)
        lay(img, (u > .36) * (v > .56) * ((v * 24) % 1 > .5) * (u < .9 - .2 * ((v * 7) % 1)), ink)
    lay(img, v < .045, hexc('#2f3a48' if not dark else '#2a2f38'))
    return rgba(img)


def slide(seed=0):
    h, w = 216, 384
    u, v = grid(h, w)
    img = np.ones((h, w, 3)) * hexc('#f2f4f5')
    lay(img, (np.abs(v - .12) < .03) * (u > .06) * (u < .55), hexc('#24384f'))
    for i, t in enumerate((.35, .5, .42, .66, .78, .7)):
        lay(img, (np.abs(u - .12 - i * .07) < .024) * (v < .82) * (v > .82 - t * .72), hexc('#3d7ea6') if i < 5 else hexc('#d9822b'))
    lay(img, (np.abs(v - .825) < .004) * (u > .07) * (u < .52), hexc('#53616e'))
    for i in range(6):
        lay(img, (np.abs(v - .3 - i * .085) < .013) * (u > .6) * (u < .92 - .05 * (i % 3)), hexc('#7f8a94'))
    return rgba(img)


def chalkboard(seed=0):
    h, w = 256, 384
    u, v = grid(h, w)
    rng = np.random.default_rng(seed)
    n = fbm(h, w, 1.3, seed=seed)
    img = np.ones((h, w, 3)) * hexc('#20231f') * (.8 + .6 * n[..., None])
    chalk = .55 + .45 * fbm(h, w, .3, seed=seed + 1)
    lay(img, (np.abs(v - .13) < .045) * (np.abs(u - .5) < .27) * (((u * 22) % 1) > .25) * chalk, hexc('#f0ead8'))
    for cx in (.06, .55):
        for i in range(8):
            y = .3 + .083 * i
            ln = rng.uniform(.14, .27)
            lay(img, (np.abs(v - y) < .016) * (u > cx) * (u < cx + ln) * (((u * 60 + i * 3) % 1) > .3) * chalk, hexc('#e9e4d4'))
            lay(img, (np.abs(v - y) < .016) * (u > cx + .33) * (u < cx + .385) * chalk, hexc('#e6c069'))
    return rgba(img)


def menu(seed=0):
    """Back-lit takeaway menu panel: dishes as soft blobs, bars for words and prices."""
    h, w = 224, 288
    u, v = grid(h, w)
    rng = np.random.default_rng(seed)
    head = [('#b3201c', '#f3e9cf'), ('#d99a1c', '#f7f0dc'), ('#1f5a3a', '#f4eedb'), ('#a81d1a', '#f2d9a0')][seed % 4]
    img = np.ones((h, w, 3)) * hexc(head[1])
    lay(img, v < .19, hexc(head[0]))
    lay(img, (np.abs(v - .095) < .045) * (u > .1) * (u < .75) * (((u * 13) % 1) > .2), hexc('#fff6df'))
    foods = ['#a8622a', '#c98434', '#8a3f1e', '#d7a647', '#7c8a35', '#b8482a']
    for j in range(2):
        for i in range(3):
            cx, cy = .18 + i * .32, .40 + j * .40
            lay(img, 1 - ss(.92, 1.02, np.hypot((u - cx) / .135, (v - cy) / .13)), hexc('#e9e6df'))
            blob = np.hypot((u - cx) / .11, (v - cy) / .10) + .7 * (fbm(h, w, 1., seed=seed * 9 + i + 3 * j) - .5)
            c = hexc(foods[rng.integers(0, 6)]) * (.65 + .8 * fbm(h, w, .7, seed=seed + i * 5 + j)[..., None])
            m = (1 - ss(.85, 1., blob))[..., None]
            img = img * (1 - m) + c * m
            lay(img, (np.abs(v - cy - .17) < .013) * (np.abs(u - cx + .03) < .07), hexc('#3a2a20'))
            lay(img, (np.abs(v - cy - .17) < .016) * (np.abs(u - cx - .09) < .03), hexc('#b3201c'))
    return rgba(img)


def backlight(seed=0):
    """A lit back panel: strongest along the shelf below, fading up and to the sides."""
    h, w = 96, 192
    u, v = grid(h, w)
    g = .16 + .84 * v ** 1.8
    g = g * (.62 + .38 * np.sin(np.pi * u) ** .6)
    return rgba(np.stack([g, g ** 1.12, g ** 1.35], -1))


def dance(seed=0):
    """Through the curtain: haze, moving lights, a crowd."""
    h, w = 256, 128
    u, v = grid(h, w)
    rng = np.random.default_rng(seed + 5)
    img = hexc('#4a2468') * (.35 + .5 * v[..., None]) + hexc('#24407a') * (.55 * np.exp(-((u - .7) ** 2 * 6 + (v - .3) ** 2 * 5)))[..., None]
    for i in range(5):                       # beams from above
        x0, sl = rng.uniform(.1, .9), rng.uniform(-.5, .5)
        lay(img, .45 * np.exp(-((u - x0 - sl * v) / (.03 + .10 * v)) ** 2) * (1 - .7 * v), hexc(['#f0a0d0', '#90b0f0', '#f0d0b0'][i % 3]))
    for i in range(9):
        r = rng.uniform(.02, .05)
        lay(img, .8 * (1 - ss(.7, 1., np.hypot((u - rng.random()) / (2 * r), (v - rng.uniform(.03, .28)) / r))), hexc(['#ffd0e8', '#b0c8ff', '#ffe0c0'][i % 3]))
    for j in range(4):                       # rows of heads, nearest darkest
        for i in range(5):
            cx, cy = rng.uniform(-.05, 1.05), .50 + .10 * j + rng.uniform(-.03, .03)
            s = .06 + .02 * j
            c = hexc('#2a1a3a') * (1.0 - .27 * j)
            lay(img, 1 - ss(.9, 1.05, np.hypot((u - cx) / (1.5 * s), (v - cy) / s)), c)
            lay(img, (1 - ss(.9, 1.05, np.hypot((u - cx) / (3.4 * s), (v - cy - 2.6 * s) / (1.6 * s)))), c)
            lay(img, (v > cy + 2.4 * s) * (np.abs(u - cx) < 3.2 * s), c)
            if rng.random() < .3:
                lay(img, (np.abs(u - cx - 2 * s) < .7 * s) * (v < cy + s) * (v > cy - 1.9 * s), c)
        img = soft(img, 4.5 - j)
    return rgba(img * (.75 + .5 * fbm(h, w, 1.8, seed=seed)[..., None]))


def shopfront(seed=0):
    """What a room sees when it looks back at its own window: dark glass, a few street lights."""
    h, w = 128, 192
    img = np.ones((h, w, 3)) * hexc('#0c0d10')
    u, v = grid(h, w)
    rng = np.random.default_rng(seed)
    for i in range(14):
        c = hexc(['#ffb765', '#ff5040', '#dfe8ff', '#ffcf90'][rng.integers(0, 4)])
        lay(img, .8 * np.exp(-(((u - rng.random()) * 1.5) ** 2 + (v - rng.uniform(.4, .8)) ** 2) * 2500), c)
    return rgba(img)


FN = {k: f for k, f in list(globals().items()) if callable(f) and not k.startswith('_')}


def array(name):
    base, *arg = name.split(':')
    return FN[base](*[int(a) for a in arg])


def get(name):
    """The named texture as a packed Blender image."""
    import bpy
    if name in _cache:
        return _cache[name]
    a = array(name)
    h, w = a.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=True)
    im.alpha_mode = 'CHANNEL_PACKED'
    im.pixels.foreach_set(a[::-1].astype('f').ravel())
    im.update()
    im.use_fake_user = True
    _cache[name] = im
    return im
