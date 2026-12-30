"""Toolkit for seamlessly tiling material maps.

Every field wraps at the tile edge by construction (FFT noise, periodic cells, periodic
bond layouts), so nothing needs a seam fix afterwards. Lengths are millimetres, colours
are linear light, heights are millimetres until save().
"""
import json
import pathlib
import subprocess
import tempfile
import zlib
from types import SimpleNamespace

import numpy as np
import scipy.fft as sfft
import scipy.ndimage as ndi
from PIL import Image
from scipy.spatial import cKDTree
from scipy.special import ndtr

F = np.float32
OUT = 2048
SIZES = (2048, 1024, 512)
MATERIALS = {}


def material(name, metres, rough, q=(78, 88), n=4096, even=0.65, span=0.0):
    """Register a generator. It gets a Tile and returns (linear albedo, height in mm).

    even: how much tile-sized light and dark cloud to take out (macro.webp adds that back
    without a 3 m period). span: smallest height range in mm, so that nearly flat
    materials do not spend the whole 8-bit range, and the file size, on grain. q: no longer
    used, kept so that old recipes still read.
    """
    def wrap(fn):
        MATERIALS[name] = SimpleNamespace(name=name, metres=metres, rough=rough, q=q, n=n, even=even, span=span, fn=fn)
        return fn
    return wrap


# ---------------------------------------------------------------- colour and small maths

def lin(*rgb):
    """sRGB 0-255 to linear light."""
    c = np.asarray(rgb, F) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(F)


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def mix(a, b, t):
    """Blend colours (or scalars) by a scalar field."""
    if np.ndim(t) == 2 and (np.ndim(a) in (1, 3) or np.ndim(b) in (1, 3)):
        t = t[..., None]
    return a + (b - a) * t


def tint(c, k):
    """Multiply a colour field by a scalar field."""
    return c * (k[..., None] if np.ndim(k) == 2 else k)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cover(noise, amount, soft=0.08):
    """Mask that covers `amount` (0-1) of a unit-variance noise field."""
    return step(1 - amount - soft / 2, 1 - amount + soft / 2, ndtr(noise))


def grey(c):
    return c @ np.array([0.2126, 0.7152, 0.0722], F)


def warmth(c, k):
    """Push a colour field warmer (k > 0) or cooler, the only way stone and clay vary."""
    return c * np.exp(np.stack([0.55 * k, 0 * k, -k], -1))


def fit_mean(c, target):
    """Scale so the mean linear albedo (average of the three channels) hits the target."""
    for _ in range(4):
        c = np.clip(c * (target / float(c.mean())), 0, 0.95)
    return c


# ---------------------------------------------------------------- the tile

class Tile:
    def __init__(self, name, metres, n=2048, scans=None):
        self.name, self.n, self.mm, self.scans = name, n, metres * 1000.0, scans
        self.px = self.mm / n
        self.rng = np.random.default_rng(zlib.crc32(name.encode()))
        ax = ((np.arange(n) + 0.5) * self.px).astype(F)
        self.x, self.y = np.meshgrid(ax, ax)

    def noise(self, big, small=0, slope=1.5, sx=1.0, sy=1.0):
        """Unit-variance noise with wavelengths from `big` down to `small` mm.

        slope 0 is white, 1 has equal energy per octave, 2 is cloudy. sx / sy stretch
        the features along x / y.
        """
        n, small = self.n, max(small, 2.2 * self.px)
        fx = sfft.rfftfreq(n, 1 / n).astype(F)[None, :] * sx
        fy = sfft.fftfreq(n, 1 / n).astype(F)[:, None] * sy
        f = np.hypot(fx, fy) / self.mm
        f[0, 0] = 1
        amp = f ** -slope / np.sqrt(1 + (1 / (big * f)) ** 8) * np.exp(-0.7 * (f * small) ** 2)
        amp[0, 0] = 0
        z = sfft.rfft2(self.rng.standard_normal((n, n), dtype=F), workers=2)
        out = sfft.irfft2(z * amp, s=(n, n), workers=2).astype(F)
        return out / out.std()

    def blur(self, a, mm):
        return ndi.gaussian_filter(a, mm / self.px, mode="wrap")

    def shift(self, a, dx, dy):
        """Sample `a` at (x + dx, y + dy) mm."""
        n = self.n
        i = (self.y + dy) / self.px - 0.5
        j = (self.x + dx) / self.px - 0.5
        if a.ndim == 3:
            return np.stack([ndi.map_coordinates(a[..., k], [i, j], order=1, mode="grid-wrap")
                             for k in range(3)], -1)
        return ndi.map_coordinates(a, [i, j], order=1, mode="grid-wrap")

    # -- scattered cells -----------------------------------------------------

    def scatter(self, spacing, jitter=0.95):
        """Jittered-grid points, about one every `spacing` mm."""
        k = max(2, int(round(self.mm / spacing)))
        g = np.stack(np.meshgrid(np.arange(k), np.arange(k)), -1).reshape(-1, 2)
        p = (g + 0.5 + (self.rng.random((k * k, 2)) - 0.5) * jitter) * self.mm / k
        return np.mod(p, self.mm)

    def cells(self, pts, dx=0, dy=0):
        """Nearest-cell id, distance to it, and distance to the border with the next cell."""
        L = self.mm
        q = np.stack([np.mod(self.x + dx, L).ravel(), np.mod(self.y + dy, L).ravel()], -1).astype(np.float64)
        q[q >= L] = 0
        d, i = cKDTree(pts, boxsize=L).query(q, k=2, workers=4)
        gap = pts[i[:, 1]] - pts[i[:, 0]]
        gap = np.hypot(*(np.mod(gap + L / 2, L) - L / 2).T)
        edge = (d[:, 1] ** 2 - d[:, 0] ** 2) / (2 * np.maximum(gap, 1e-6))
        s = (self.n, self.n)
        return (i[:, 0].reshape(s).astype(np.int32), d[:, 0].reshape(s).astype(F), edge.reshape(s).astype(F))

    def cracks(self, spacing, width, keep=0.5, wander=0.10, patch=None):
        """Broken-up crack lines, 1 on the crack. `keep` is how much of the net survives.
        A crack finer than a pixel is drawn a pixel wide and correspondingly fainter."""
        # broad bends plus a fine tremble; any stronger and the lines fold back on themselves
        bend = [spacing * (wander * self.noise(spacing * 1.3, spacing / 2, 2.2)
                           + 0.0045 * self.noise(spacing / 7, spacing / 24, 1.0)) for _ in range(2)]
        _, _, e = self.cells(self.scatter(spacing), *bend)
        patch = patch or spacing * 2.5
        alive = cover(self.noise(patch, patch / 3, 2.0), keep, 0.3)
        drawn = max(width, 2.4 * self.px)
        return step(drawn, drawn * 0.2, e) * alive * min(1.0, 0.35 + 0.65 * width / drawn)

    # -- coursed work --------------------------------------------------------

    def layout(self, courses, dx=0, dy=0):
        """courses = [(height, [(start, length), ...]), ...] and each course must fill the
        tile width. Returns per-pixel piece id, local u, v from the piece centre, and the
        per-piece module size (joint included)."""
        L = self.mm
        x, y = np.mod(self.x + dx, L), np.mod(self.y + dy, L)
        ys = np.cumsum([0.0] + [h for h, _ in courses])
        assert abs(ys[-1] - L) < 0.01, (self.name, ys[-1])
        row = np.clip(np.searchsorted(ys, y, "right") - 1, 0, len(courses) - 1)
        keys, ids, cx, cy, w, h = [], [], [], [], [], []
        for r, (ch, pieces) in enumerate(courses):
            assert abs(sum(l for _, l in pieces) - L) < 0.01, (self.name, r)
            first = len(cx)
            for s, l in pieces:
                cx.append(s + l / 2), cy.append(ys[r] + ch / 2), w.append(l), h.append(ch)
            order = sorted((s % L, first + k) for k, (s, _) in enumerate(pieces))
            keys.append(r * 2 * L), ids.append(order[-1][1])  # wraps in from the right edge
            for s, k in order:
                keys.append(r * 2 * L + s), ids.append(k)
        idx = np.searchsorted(np.array(keys), row * 2 * L + x, "right") - 1
        pid = np.array(ids, np.int32)[idx]
        cx, cy = np.array(cx), np.array(cy)
        u = np.mod(x - cx[pid] + L / 2, L) - L / 2
        v = np.mod(y - cy[pid] + L / 2, L) - L / 2
        return SimpleNamespace(id=pid, u=u.astype(F), v=v.astype(F), w=np.array(w, F), h=np.array(h, F),
                               count=len(cx), row=row)

    def per(self, p, lo=0.0, hi=1.0, normal=False):
        """One random number per piece, spread over its pixels. The normal spread is clipped:
        a single far-out piece is what gives a repeating tile away."""
        r = np.clip(self.rng.standard_normal(p.count), -1.7, 1.7) * hi + lo if normal else self.rng.uniform(lo, hi, p.count)
        return r.astype(F)[p.id]

    def face(self, p, joint, radius, rot=0.0, slack=0.0):
        """Signed distance (mm) to each piece's rounded-rectangle outline, negative inside.
        `rot` (radians) and `slack` (mm) are the spread of laying errors."""
        a = self.per(p, 0, rot, True) if rot else 0
        sx = self.per(p, 0, slack, True) if slack else 0
        sy = self.per(p, 0, slack * 0.5, True) if slack else 0
        u, v = p.u + p.v * a - sx, p.v - p.u * a - sy
        less = self.per(p, 0, slack) if slack else 0
        hw = p.w[p.id] / 2 - joint / 2 - less - radius
        hh = p.h[p.id] / 2 - joint / 2 - less * 0.5 - radius
        qx, qy = np.abs(u) - hw, np.abs(v) - hh
        return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - radius

    # -- scans ---------------------------------------------------------------

    def scan(self, name, metres, mix_cells=None, sharp=0.5):
        """A scan (linear colour, height 0-1) laid over this tile at its true size."""
        d = pathlib.Path(self.scans) / name
        return self.lay(picture(d / "col.jpg"), np.asarray(Image.open(d / "hgt.jpg").convert("L"), F) / 255, metres, mix_cells, sharp)

    def grain(self, name, metres, mix_cells=None, sharp=0.5, big=60.0):
        """What a photographed surface adds to a plain one: a colour factor around 1 and a height
        in true millimetres, both without anything broader than `big` mm."""
        # broad light and height go before the patches are cut, or they would meet in steps
        col, hgt = photo(self.scans, name, metres)
        k = big * hgt.shape[1] / (metres * 1000)
        soft = lambda a: ndi.zoom(ndi.gaussian_filter(halve(a, a.shape[0] // 8), k / 8, mode="wrap"), 8, order=1, mode="grid-wrap", grid_mode=True).astype(F)
        col = np.stack([col[..., c] / np.maximum(soft(col[..., c]), 1e-4) for c in range(3)], -1)
        return self.lay(col, hgt - soft(hgt), metres, mix_cells, sharp)

    def stone(self, name, metres, cell=260):
        """The colour of a scanned stone without joints, cut together from irregular patches."""
        col = picture(pathlib.Path(self.scans) / name / "col.jpg")
        g = grey(col)
        return self.lay(col, g, metres, cell, 0.3)[0]

    def lay(self, col, hgt, metres, mix_cells=None, sharp=0.5):
        """The scan's own period rarely divides ours, so irregular patches with random
        offsets are cut together where the winning patch stands highest: the cut runs
        along stones and blades instead of across them.
        """
        sh, sw = hgt.shape
        k = sw / (metres * 1000.0)
        blur = max(0.0, self.px * k / 2 - 0.35)  # keep the resample free of aliasing
        if blur > 0.05:
            col = ndi.gaussian_filter(col, (blur, blur, 0), mode="wrap")
            hgt = ndi.gaussian_filter(hgt, blur, mode="wrap")
        rank = (hgt - hgt.min()) / max(float(np.ptp(hgt)), 1e-6)
        cell = mix_cells or metres * 1000 * 0.45
        pts = self.scatter(cell, 0.8)
        L = self.mm
        wob = self.noise(cell, cell / 20) * cell * 0.08, self.noise(cell, cell / 20) * cell * 0.08
        off = self.rng.random((len(pts), 2)) * (sh, sw)
        tree = cKDTree(pts, boxsize=L)
        out_c, out_h = np.empty((self.n, self.n, 3), F), np.empty((self.n, self.n), F)
        for top in range(0, self.n, 512):  # in strips: 4096 pixels at once take 8 GB
            sl = slice(top, top + 512)
            x, y = self.x[sl].ravel(), self.y[sl].ravel()
            q = np.stack([np.mod(x + wob[0][sl].ravel(), L), np.mod(y + wob[1][sl].ravel(), L)], -1).astype(np.float64)
            q[q >= L] = 0
            dist, idx = tree.query(q, k=3, workers=2)
            best = oc = oh = 0
            for c in range(3):
                o = off[idx[:, c]]
                # local coordinates from the cell centre so a cell crossing the seam stays whole
                lx = np.mod(x - pts[idx[:, c], 0] + L / 2, L) - L / 2
                ly = np.mod(y - pts[idx[:, c], 1] + L / 2, L) - L / 2
                at = [ly * k + o[:, 0], lx * k + o[:, 1]]
                h = ndi.map_coordinates(hgt, at, order=1, mode="grid-wrap")
                r = ndi.map_coordinates(rank, at, order=1, mode="grid-wrap")
                rgb = np.stack([ndi.map_coordinates(col[..., b], at, order=1, mode="grid-wrap") for b in range(3)], -1)
                w = np.exp(-((dist[:, c] - dist[:, 0]) / (cell * 0.06)) + r * 4 * sharp)[:, None] ** (1 + 5 * sharp)
                best, oc, oh = best + w, oc + rgb * w, oh + h[:, None] * w
            out_c[sl] = (oc / best).reshape(-1, self.n, 3)
            out_h[sl] = (oh / best).reshape(-1, self.n)
        return out_c, out_h

    def faces(self, p, sets, joint=10.0):
        """Photographed faces, one for each brick: a colour factor around 1 and a height in mm.
        sets: results of `brick_faces`. A brick gets a face at random, turned over or not, so a
        few dozen faces make hundreds of bricks."""
        rng, out_c, out_h = self.rng, np.ones((self.n, self.n, 3), F), np.zeros((self.n, self.n), F)
        fx, fy = np.where(rng.random((2, p.count)) < 0.5, -1, 1)
        W, H = p.w - joint, p.h - joint
        for k, whose in enumerate((p.w > 150, p.w <= 150)):
            some = [s[k] for s in sets if len(s[k][0])]
            if not some or not whose.any():
                continue
            col, hgt = (np.concatenate([s[j] for s in some]) for j in (0, 1))
            n, fh, fw = hgt.shape
            pick = rng.integers(0, n, p.count)
            for top in range(0, self.n, 512):
                sl = slice(top, top + 512)
                i = p.id[sl]
                here = whose[i]
                j = i[here]
                u, v = p.u[sl][here] * fx[j] / W[j] + 0.5, p.v[sl][here] * fy[j] / H[j] + 0.5
                at = [pick[j], np.clip(v, 0, 1) * (fh - 1), np.clip(u, 0, 1) * (fw - 1)]
                out_h[sl][here] = ndi.map_coordinates(hgt, at, order=1, mode="nearest")
                for c in range(3):
                    out_c[sl][..., c][here] = ndi.map_coordinates(col[..., c], at, order=1, mode="nearest")
        return out_c, out_h


# ---------------------------------------------------------------- photographs

def picture(path):
    a = np.asarray(Image.open(path).convert("RGB"), F) / 255
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4).astype(F)


def photo(scans, name, metres):
    """Linear colour and height in millimetres. The height is added up from the scan's normals,
    which hold far finer relief than its eight-bit height map."""
    d = pathlib.Path(scans) / name
    col = picture(d / "col.jpg")
    n = np.asarray(Image.open(d / "nor.jpg").convert("RGB"), F) / 127.5 - 1
    z = np.maximum(n[..., 2], 0.25)
    sx, sy = -n[..., 0] / z, n[..., 1] / z      # OpenGL normals point up, our rows run down
    sx, sy = sx - sx.mean(), sy - sy.mean()
    h, w = sx.shape
    fx, fy = sfft.rfftfreq(w)[None, :] * 2 * np.pi, sfft.fftfreq(h)[:, None] * 2 * np.pi
    k = fx * fx + fy * fy
    k[0, 0] = 1
    f = -1j * (fx * sfft.rfft2(sx, workers=2) + fy * sfft.rfft2(sy, workers=2)) / k
    f[0, 0] = 0
    return col, (sfft.irfft2(f, s=(h, w), workers=2) * metres * 1000 / w).astype(F)


def brick_faces(scans, name, metres, tone=0.8, chroma=0.35):
    """Cuts the bricks out of a photographed wall: (long faces, short faces).

    What stands proud of the mortar and has about the size of a brick is one; its face without
    the outer few millimetres is stretched to a full brick. Each is (colour factors around 1,
    heights in mm). tone: how much of a face's own clouds stay. chroma: how much of the colour
    of its spots; the clay's own colour comes from the recipe. metres: count the courses, 75 mm
    each, rather than believe the label.
    """
    col, hgt = photo(scans, name, metres)
    d = pathlib.Path(scans) / name
    disp = Image.open(d / "hgt.jpg").convert("L")
    k = 1.0  # one pixel a millimetre is enough to find them
    disp = np.asarray(disp.resize((int(metres * 1000),) * 2, Image.LANCZOS), F)
    rel = ndi.gaussian_filter(disp, 1.5, mode="wrap")
    lo, hi = ndi.minimum_filter(rel, 110, mode="wrap"), ndi.maximum_filter(rel, 110, mode="wrap")
    mask = rel > ndi.gaussian_filter(lo + 0.42 * (hi - lo), 30, mode="wrap")
    mask = ndi.binary_fill_holes(ndi.binary_opening(mask, iterations=5))
    lab, _ = ndi.label(mask)
    K = col.shape[0] / disp.shape[0]
    found = {True: ([], []), False: ([], [])}
    for i, box in enumerate(ndi.find_objects(lab), 1):
        bh, bw = ((s.stop - s.start) / k for s in box)
        long = 165 < bw < 265
        if not (44 < bh < 85) or not (long or 70 < bw < 135) or (lab[box] == i).mean() < 0.78:
            continue
        out = (100, 330 if long else 157)
        y0, y1, x0, x1 = ((box[0].start + 5) * K, (box[0].stop - 5) * K, (box[1].start + 6) * K, (box[1].stop - 6) * K)
        at = np.meshgrid(np.linspace(y0, y1, out[0]), np.linspace(x0, x1, out[1]), indexing="ij")
        c = np.stack([ndi.map_coordinates(col[..., b], at, order=1) for b in range(3)], -1)
        h = ndi.map_coordinates(hgt, at, order=1)
        g = grey(c)
        ratio = c / c.mean((0, 1))
        one = g / g.mean()
        ratio = one[..., None] + (ratio - one[..., None]) * chroma
        low = ndi.gaussian_filter(one, 16, mode="nearest")
        ratio = ratio * (low ** (tone - 1))[..., None]
        y, x = np.mgrid[-1:1:out[0] * 1j, -1:1:out[1] * 1j]
        A = np.stack([x.ravel(), y.ravel(), np.ones(x.size)], -1)
        h = h - (A @ np.linalg.lstsq(A, h.ravel(), rcond=None)[0]).reshape(h.shape)
        found[long][0].append(np.clip(ratio, 0.15, 2.6)), found[long][1].append(np.clip(h, -4, 2.5))
    return tuple((np.array(c, F), np.array(h, F)) for c, h in (found[True], found[False]))


# ---------------------------------------------------------------- bonds and course patterns

def flemish(courses, repeats, stretcher, header, height):
    """Alternate stretchers and headers, each header centred over a stretcher. Module sizes."""
    rep = stretcher + header
    return [(height, [p for k in range(repeats) for p in
                      ((k * rep + (r % 2) * rep / 2, stretcher), (k * rep + stretcher + (r % 2) * rep / 2, header))])
            for r in range(courses)]


def running(courses, across, length, height, shift=0.5):
    return [(height, [((k + (r * shift) % 1) * length, length) for k in range(across)]) for r in range(courses)]


def random_courses(rng, L, heights, lengths, min_gap):
    """Courses of random-length pieces whose upright joints stay `min_gap` apart.
    `lengths(rng)` returns one course's list of lengths, summing to L."""
    out, prev = [], None
    first = None
    for r, h in enumerate(heights):
        best = None
        for _ in range(400):
            ls = lengths(rng)
            s = np.cumsum([rng.random() * L] + list(ls[:-1])) % L
            gap = 1e9
            for other in (prev, first if r == len(heights) - 1 else None):
                if other is not None:
                    d = np.abs(np.mod(s[:, None] - other[None] + L / 2, L) - L / 2)
                    gap = min(gap, d.min())
            if best is None or gap > best[0]:
                best = (gap, s, ls)
            if gap >= min_gap:
                break
        _, prev, ls = best
        first = prev if first is None else first
        out.append((h, list(zip(prev, ls))))
    return out


def split_lengths(L, lo, hi):
    """Random lengths between lo and hi that sum to L."""
    def pick(rng):
        for _ in range(1000):
            n = rng.integers(int(np.ceil(L / hi)), int(L // lo) + 1)
            ls = rng.uniform(lo, hi, n)
            ls = ls * L / ls.sum()
            if ls.min() >= lo * 0.98 and ls.max() <= hi * 1.02:
                return ls
        return np.full(int(round(L / ((lo + hi) / 2))), L / round(L / ((lo + hi) / 2)))
    return pick


def from_sets(*sets):
    """Pick one of the given length sets and shuffle it."""
    def pick(rng):
        ls = np.array(sets[rng.integers(len(sets))], float)
        rng.shuffle(ls)
        return ls
    return pick


# ---------------------------------------------------------------- output

def halve(a, n):
    k = a.shape[0] // n
    return a.reshape(n, k, n, k, *a.shape[2:]).mean((1, 3)) if k > 1 else a


def webp(img, path, q, sharp=False, lossless=False):
    with tempfile.NamedTemporaryFile(suffix=".png") as f:
        img.save(f.name, compress_level=1)
        opt = ["-lossless", "-z", "9"] if lossless else ["-q", str(q), "-m", "6"] + (["-sharp_yuv"] if sharp else [])
        subprocess.run(["cwebp", "-quiet", *opt, f.name, "-o", str(path)], check=True)


def save(spec, alb, hgt, masters):
    """Write the masters, colour and relief at every size, and return the materials.json entry.

    alb: colour, averaged in linear light, with the height as its alpha. nrm: the slope to the
    right as grey, the slope upwards as alpha. The code packs colour and alpha apart from each
    other, so each picture carries things that have nothing to do with one another without harm.
    Rows run upwards, the way the graphics chip counts them.
    """
    rng = np.random.default_rng(1)
    a = halve(alb.astype(np.float64), OUT)
    if spec.even:
        low = ndi.gaussian_filter(a.mean(-1), OUT / 9, mode="wrap")
        a = a * ((low.mean() / low) ** spec.even)[..., None]
    a = np.clip(a, 0, 1)
    h = halve(hgt.astype(np.float64), OUT)
    lo, hi = np.percentile(h, [0.05, 99.95])
    span = max(hi - lo, spec.span, 1e-6)
    lo -= (span - (hi - lo)) / 2
    h = np.clip((h - lo) / span, 0, 1)
    k = span / (2 * spec.metres * 1000 / OUT)
    sx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k
    sy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k   # rows run down here: the one above is up
    z = 1 / np.sqrt(sx * sx + sy * sy + 1)
    sx, sy = sx * z * 0.5 + 0.5, sy * z * 0.5 + 0.5
    d = masters / spec.name
    d.mkdir(parents=True, exist_ok=True)
    byte = lambda c: np.clip(c * 255 + rng.random(c.shape) - 0.5, 0, 255).round().astype(np.uint8)[::-1]
    for n in SIZES:
        up = byte(halve(h, n))
        Image.fromarray(np.dstack([byte(srgb(halve(a, n))), up])).save(d / f"alb-{n}.png", compress_level=1)
        x, y = byte(halve(sx, n)), byte(halve(sy, n))
        Image.fromarray(np.dstack([x, x, x, y])).save(d / f"nrm-{n}.png", compress_level=1)
    return {"metres": spec.metres, "heightMm": round(float(span), 2), "rough": list(spec.rough),
            "mean": [round(float(m), 4) for m in a.mean((0, 1))]}


def write_json(path, entries):
    path.write_text("{\n" + ",\n".join(f"  {json.dumps(k)}: {json.dumps(v)}" for k, v in entries.items()) + "\n}\n")
