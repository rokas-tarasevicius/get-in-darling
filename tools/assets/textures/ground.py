"""Ground materials: carriageway, footway, stone setts, kerbs and planting."""
import numpy as np

from lib import (F, cover, fit_mean, from_sets, grey, lin, material, mix, random_courses, running, split_lengths, step,
                 tint, warmth)
from walls import granite_face


# ---------------------------------------------------------------- asphalt

def chippings(t, size, share, spread, tones, jitter=1.0):
    """Stones bedded in binder. Returns stone id tone, mask and domed height (0-1)."""
    pts = t.scatter(size, jitter)
    ids, dist, edge = t.cells(pts, size * 0.16 * t.noise(size * 1.6, size / 4), size * 0.16 * t.noise(size * 1.6, size / 4))
    r = t.rng.random(len(pts)).astype(F)
    kind = t.rng.choice(len(tones), len(pts), p=[w for _, w in tones])
    keep = (r < share)[ids]
    inset = size * (0.05 + spread * t.rng.random(len(pts)).astype(F))[ids]
    mask = step(0, size * 0.10, edge - inset) * keep
    dome = np.sqrt(np.clip((edge - inset) / (size * 0.20), 0, 1)) * keep   # flat-topped: worn by tyres
    pal = np.stack([lin(*c) for c, _ in tones])
    tone = np.exp(0.20 * t.rng.standard_normal(len(pts)).astype(F))[ids]
    tilt = t.rng.standard_normal((2, len(pts))).astype(F)
    lx = np.mod(t.x - pts[ids, 0] + t.mm / 2, t.mm) - t.mm / 2
    ly = np.mod(t.y - pts[ids, 1] + t.mm / 2, t.mm) - t.mm / 2
    lean = (tilt[0][ids] * lx + tilt[1][ids] * ly).astype(F) / size
    return tint(pal[kind[ids]], tone), mask, dome, lean, r[ids]


STONE_TONES = [((126, 124, 121), 0.34), ((108, 107, 106), 0.28), ((142, 138, 131), 0.16), ((90, 90, 92), 0.14), ((128, 112, 100), 0.08)]


def tarmac(t, scan, metres, cell, colour, keep, dark=0.0):
    """A photographed road in our colour. keep: how much of the difference between its stones and
    its binder stays. dark: nothing gets darker than this share of the average, for scans with
    holes in them. Returns colour, height in mm and how pale each point is around 1."""
    f, h = t.grain(scan, metres, cell, sharp=0.35, big=140)
    g = grey(f)[..., None]
    f = np.maximum(g + (f - g) * 0.6, 0.02) ** keep
    if dark:
        f = np.maximum(f, dark + 0.375 * f)   # bends off gently instead of being cut
        h = np.maximum(h, -2.2 * h.std())
    return lin(*colour) * f, h, g[..., 0]


@material("asphalt", 4.0, (0.96, 0.72), q=(82, 82), span=3.0)
def asphalt(t):
    # 10 mm stone in a dark binder, its crowns polished pale by tyres
    c, h, g = tarmac(t, "asphalt_pit_lane", 2.0, 620, (72, 71, 70), 0.85)
    worn = cover(t.noise(700, 40, 1.2), 0.6, 1.0)             # polish varies across the road
    crown = step(0.0, 0.9, h / max(float(h.std()), 1e-6))
    c = mix(c, c * 1.5 + lin(60, 59, 57) * 0.3, 0.55 * crown * (0.3 + 0.7 * worn))
    c = tint(c, 1 - 0.13 * cover(t.noise(420, 24, 1.3), 0.3, 0.9))
    c = mix(c, lin(96, 92, 86), 0.10 * cover(t.noise(500, 14, 1.1), 0.4, 0.9))
    return fit_mean(c, 0.060), h * (0.8 / max(float(h.std()), 1e-6)) + 0.16 * t.noise(600, 60)


@material("asphalt-old", 4.0, (0.97, 0.80), q=(80, 82), span=5.0)
def asphalt_old(t):
    # the binder has worn back and faded, pale stones stand out of it, and it has cracked
    c, h, g = tarmac(t, "asphalt_02", 3.0, 900, (100, 98, 94), 0.8, dark=0.45)
    lost = cover(t.noise(170, 9, 1.1), 0.16, 0.25)
    c = mix(c, lin(52, 50, 48), 0.26 * lost)
    craze = t.cracks(420, 6.0, 0.70, patch=1500)
    fine = t.cracks(135, 3.5, 0.34, patch=900)
    lines = np.clip(craze + 0.7 * fine, 0, 1)
    c = mix(c, lin(34, 32, 30), 0.8 * lines)
    c = mix(c, lin(132, 126, 115), 0.18 * cover(t.noise(700, 20, 1.2), 0.45, 1.0))
    h = h * (0.7 / max(float(h.std()), 1e-6)) - 0.8 * lost + 0.3 * t.noise(700, 70) - 3.2 * lines
    return fit_mean(c, 0.105), h


@material("footway-asphalt", 4.0, (0.93, 0.80), q=(76, 86), span=2.0)
def footway_asphalt(t):
    c, h, g = tarmac(t, "asphalt_04", 4.04, 900, (84, 83, 81), 0.65)
    c = mix(c, lin(108, 104, 97), 0.24 * cover(t.noise(700, 10, 1.1), 0.5, 1.0))
    c = tint(c, 1 - 0.14 * cover(t.noise(300, 12, 1.2), 0.3, 0.9))
    c, gum_h = gum(t, c, 300, 0.45)
    h = np.clip(h * (0.24 / max(float(h.std()), 1e-6)), -1.2, 0.9) + 0.26 * t.noise(800, 120) + 0.12 * t.noise(180, 40, 1.2, sx=2) + gum_h
    return fit_mean(c, 0.080), h


def gum(t, c, spacing, share):
    """Trodden chewing gum: mostly dark grey, a few still pale."""
    pts = t.scatter(spacing, 1.0)
    ids, dist, _ = t.cells(pts, 3 * t.noise(40, 10), 3 * t.noise(40, 10))
    r = t.rng.random((3, len(pts))).astype(F)
    rad = (9 + 9 * r[1] ** 2)[ids]
    m = step(1.0, 0.82, dist / rad) * (r[0] < share)[ids]
    pale = (r[2] < 0.22)[ids]
    dark = c * 0.52
    light = 0.55 * c + 0.45 * lin(168, 164, 156)
    return mix(c, np.where(pale[..., None], light, dark), 0.8 * m), 0.5 * m


# ---------------------------------------------------------------- slabs and setts

@material("paving", 3.6, (0.95, 0.80), q=(90, 90))
def paving(t):
    sets = from_sets([900, 900, 600, 600, 600], [750, 750, 900, 600, 600], [900, 750, 750, 600, 600], [750, 750, 750, 750, 600], [900, 900, 900, 900])
    p = t.layout(random_courses(t.rng, t.mm, [600] * 6, sets, 140))
    d = t.face(p, 8, 3, rot=0.0012, slack=0.9) + 0.45 * t.noise(60, 9)
    nibble = np.maximum(t.noise(40, 8, 1.2), 1.4) - 1.4
    slab = step(1.0, -1.2, d + 2.5 * nibble)
    sand = t.noise(8, 4, 0.3)
    c1, m, dome, _, _ = chippings(t, 9, 0.42, 0.16, STONE_TONES)
    c = warmth(np.ones((t.n, t.n, 3), F) * lin(134, 131, 124), t.per(p, 0, 0.03, True))
    c = tint(c, np.exp(t.per(p, 0, 0.12, True) + 0.13 * sand + 0.045 * t.noise(60, 10, 1.0)))
    c = mix(c, c1, 0.34 * m * step(0.4, 1, dome) * cover(t.noise(700, 80), 0.6, 0.8))
    c = mix(c, lin(82, 79, 74), 0.42 * cover(t.noise(600, 10, 1.2), 0.42, 1.0))
    c = mix(c, lin(160, 156, 146), 0.13 * cover(t.noise(170, 9, 1.0), 0.25, 1.0))
    edge = step(-38, 0, d + 9 * t.noise(120, 14, 1.2))
    c = mix(c, lin(74, 71, 66), 0.34 * edge)
    c, gum_h = gum(t, c, 235, 0.62)
    grit = mix(lin(72, 67, 59), lin(104, 97, 84), cover(t.noise(9, 4, 0.4), 0.5, 0.9))
    grit = mix(grit, lin(66, 72, 42), 0.5 * cover(t.noise(200, 14, 1.2), 0.10, 0.12))
    alb = mix(grit, c, slab)
    top = (t.per(p, 0, 1.0, True) + t.per(p, 0, 1.0, True) * p.u / p.w[p.id] * 2 + t.per(p, 0, 1.0, True) * p.v / 300
           + 0.13 * sand + 0.20 * dome * m + 0.25 * t.noise(300, 60) + gum_h - 1.6 * step(-6, 0.5, d))
    bed = -4.2 + 0.9 * t.noise(140, 12, 1.1) + 0.3 * sand
    return fit_mean(alb, 0.175), mix(bed, top, slab)


@material("yorkstone", 3.6, (0.90, 0.68), q=(88, 90))
def yorkstone(t):
    p = t.layout(random_courses(t.rng, t.mm, [600, 450, 750, 600, 450, 750], split_lengths(t.mm, 480, 1150), 150))
    d = t.face(p, 9, 4, rot=0.0018, slack=1.5) + 1.3 * t.noise(110, 9, 1.1)
    slab = step(1.2, -1.6, d)
    # riven face: thin beds that flake off in broad steps, a different piece for each slab
    lie = t.per(p, 0, 9000), t.per(p, 0, 9000)
    beds = t.shift(t.noise(620, 26, 1.75), *lie)
    warp = t.shift(t.noise(170, 14, 1.7, sx=1.5), *lie)
    q = beds * 3.0 + 0.16 * warp
    fl = np.floor(q)
    riven = fl + step(0.45, 1.0, q - fl)   # worn edges, or it looks like a map with contour lines
    lip = 0.5 * step(0.60, 0.86, q - fl) * step(1.0, 0.9, q - fl)
    worn = step(0, -170, d)
    pal = np.stack([lin(*c) for c in [(148, 137, 117), (138, 131, 116), (129, 124, 113), (142, 126, 105), (119, 113, 103), (132, 120, 103)]])
    c = mix(pal[t.rng.choice(6, p.count, p=[0.22, 0.24, 0.2, 0.12, 0.12, 0.1])][p.id], pal[2], 0.35)
    band = t.shift(t.noise(500, 24, 1.4, sx=2.4), *lie)
    c = mix(c, lin(146, 118, 86), 0.18 * cover(band, 0.28, 0.6))
    c = tint(c, np.exp(t.per(p, 0, 0.12, True) + 0.055 * (riven - riven.mean()) * 0.5 + 0.10 * t.noise(9, 4, 0.4) + 0.05 * t.noise(50, 9)))
    c = mix(c, lin(74, 70, 62), 0.42 * cover(t.noise(600, 10, 1.2), 0.40, 1.0))
    c = mix(c, lin(66, 62, 55), 0.30 * step(-45, 0, d + 10 * t.noise(110, 12, 1.2)) + 0.30 * lip)
    c, gum_h = gum(t, c, 330, 0.4)
    joint = mix(lin(50, 47, 42), lin(78, 72, 62), cover(t.noise(60, 6, 1.0), 0.4, 0.8))
    joint = mix(joint, lin(58, 64, 36), 0.55 * cover(t.noise(180, 12, 1.2), 0.16, 0.2))
    alb = mix(joint, c, slab)
    split, split_h = t.grain("sandstone_cracks", 2.0, 520, big=45)
    c = c * split ** 0.45
    alb = mix(joint, c, slab)
    top = (t.per(p, 0, 1.3, True) + t.per(p, 0, 1.1, True) * p.u / p.w[p.id] * 2 + t.per(p, 0, 1.0, True) * p.v / p.h[p.id] * 2
           + 0.35 * np.clip(split_h, -2, 2) + 1.05 * (riven - riven.mean()) * (0.45 + 0.55 * (1 - worn * 0.5)) + 0.35 * warp + 0.16 * t.noise(9, 4, 0.5) + gum_h
           - 3.2 * step(-16, 1, d) ** 2)
    bed = -7.0 + 1.2 * t.noise(120, 10, 1.1) + 0.3 * t.noise(9, 4, 0.4)
    return fit_mean(alb, 0.165), mix(np.minimum(bed, top), top, slab)


@material("setts", 2.0, (0.92, 0.45), q=(84, 88))
def setts(t):
    lens = split_lengths(t.mm, 165, 240)
    wav = 2.5 * t.noise(900, 200), 3.0 * t.noise(900, 200)
    p = t.layout(random_courses(t.rng, t.mm, [100] * 20, lens, 42), *wav)
    d = t.face(p, 13, 13, rot=0.014, slack=2.4) + 1.4 * t.noise(50, 7, 1.0)
    stone = step(1.6, -1.8, d)
    grain = lin(124, 123, 121) * granite_face(t, "Granite005A", 0.6, 0.7)[0]
    cast = np.stack([lin(*c) / lin(132, 130, 127) for c in [(132, 130, 126), (127, 127, 127), (138, 129, 123), (117, 116, 114), (137, 132, 124), (121, 122, 124)]])
    c = grain * cast[t.rng.choice(6, p.count, p=[0.34, 0.20, 0.14, 0.14, 0.10, 0.08])][p.id]
    c = tint(c, np.exp(t.per(p, 0, 0.14, True) + 0.06 * t.noise(60, 10)))
    crown = step(-4, -34, d)
    c = mix(c, lin(60, 57, 53), 0.55 * (1 - crown) + 0.25 * cover(t.noise(500, 24, 1.4), 0.4, 0.8))
    joint = mix(lin(40, 37, 33), lin(70, 64, 55), cover(t.noise(26, 5, 0.9), 0.45, 0.8))
    joint = mix(joint, lin(56, 60, 36), 0.45 * cover(t.noise(240, 14, 1.2), 0.16, 0.2))
    r = np.clip((d + 34) / 34, 0, 1)
    top = (6.5 * np.sqrt(np.maximum(1 - r ** 2.2, 0)) - 6.5 + t.per(p, 0, 1.5, True) + t.per(p, 0, 1.1, True) * p.u / 100
           + t.per(p, 0, 1.0, True) * p.v / 50 + 0.8 * t.noise(60, 16, 1.2) + 0.18 * t.noise(8, 4, 0.5))
    bed = -13 + 1.8 * t.noise(70, 12, 1.3) + 0.35 * t.noise(9, 4, 0.4)
    return fit_mean(mix(joint, c, stone), 0.115), mix(np.minimum(bed, top), top, stone)


@material("kerb", 1.8, (0.85, 0.50), q=(78, 84), span=4.0)
def kerb(t):
    c, r = granite_face(t, "Granite002A", 0.8, 0.8)
    c, r = c * lin(158, 156, 153), np.clip(r - 1, -1.5, 1.5)
    c = tint(c, np.exp(0.05 * t.noise(300, 40)))
    pick = t.noise(26, 9, 0.7)
    dent = np.maximum(-pick - 0.5, 0)
    c = mix(c, lin(82, 79, 74), 0.36 * cover(t.noise(500, 18, 1.3), 0.42, 0.85) + 0.20 * np.clip(dent, 0, 1))
    tyre = cover(t.noise(130, 5, 0.9, sx=14), 0.10, 0.25)
    c = mix(c, lin(36, 35, 35), 0.34 * tyre * (1 - 0.6 * np.clip(dent, 0, 1)))
    hgt = 0.20 * pick - 0.42 * dent + 0.05 * r + 0.3 * t.noise(300, 60) + 0.07 * t.noise(6, 3.8, 0.3)
    return fit_mean(c, 0.27), hgt


@material("granite-plaza", 3.6, (0.80, 0.52), q=(80, 88))
def granite_plaza(t):
    p = t.layout(running(12, 6, 600, 300))
    d = t.face(p, 5, 1.0, rot=0.0004, slack=0.35) + 0.2 * t.noise(50, 8)
    slab = step(1.0, -1.0, d)
    grain = lin(136, 135, 135) * granite_face(t, "Granite002A", 0.7, 0.75)[0]
    level = np.array([1.0, 0.80, 1.18, 0.66])[t.rng.choice(4, p.count, p=[0.42, 0.28, 0.20, 0.10])]
    c = tint(grain, level[p.id].astype(F) * np.exp(t.per(p, 0, 0.05, True)))
    c = mix(c, lin(78, 75, 70), 0.30 * cover(t.noise(900, 30, 1.4), 0.4, 0.85) + 0.18 * step(-30, 0, d + 7 * t.noise(110, 12)))
    c, gum_h = gum(t, c, 420, 0.4)
    joint = mix(lin(70, 67, 62), lin(98, 93, 84), cover(t.noise(200, 12), 0.5, 0.8))
    top = (t.per(p, 0, 0.35, True) + t.per(p, 0, 0.3, True) * p.u / 300 + t.per(p, 0, 0.25, True) * p.v / 150
           + 0.09 * t.noise(9, 4.2, 0.4) + 0.05 * t.noise(200, 40, 1, sx=6) + gum_h - 0.7 * step(-3, 0.5, d))
    return fit_mean(mix(joint, c, slab), 0.165), mix(np.full_like(d, -2.4) + 0.3 * t.noise(40, 8), top, slab)


# ---------------------------------------------------------------- planting, from scans

@material("grass", 4.0, (0.95, 0.80), q=(76, 82))
def grass(t):
    c, h = t.scan("Grass004", 1.4, 520)
    c2, h2 = t.scan("Grass001", 1.4, 520)
    # bring both swards to one brightness, then let clumps of each run through the other
    c2 = c2 * (c.mean((0, 1)) / c2.mean((0, 1))) ** 0.7
    k = cover(t.noise(260, 16, 1.1), 0.45, 0.6)
    c = mix(c, c2, k)
    h = mix(h, h2, k)
    # a park in winter: duller, browner, some thin worn ground
    g = grey(c)[..., None]
    c = g + (c - g) * 0.62
    c = mix(c, c * np.array([1.18, 1.0, 0.92], F), 0.5 + 0.5 * cover(t.noise(350, 20, 1.2), 0.4, 1.0))
    bare = cover(t.noise(300, 14, 1.2), 0.07, 0.16) * step(0.75, 0.35, h)
    c = mix(c, lin(82, 70, 52)[None, None] * np.exp(0.2 * t.noise(12, 5))[..., None], 0.75 * bare)
    hgt = 15 * (h - h.mean()) + 3 * t.noise(500, 90) - 5 * bare
    return fit_mean(c, 0.062), hgt


@material("gravel", 3.0, (0.95, 0.78), q=(76, 82))
def gravel(t):
    c, h = t.scan("Gravel022", 1.5, 520)
    # Thames ballast and Breedon-type path gravel is buff to ginger, not grey
    g = grey(c)[..., None]
    c = mix(c, g * lin(196, 172, 136) / grey(lin(196, 172, 136)[None])[0], 0.45)
    fines = cover(t.noise(700, 18, 1.35), 0.32, 0.3) * step(0.62, 0.30, h)
    c = mix(c, lin(132, 114, 88)[None, None] * np.exp(0.16 * t.noise(9, 4, 0.4))[..., None], 0.75 * fines)
    c = mix(c, c * 0.62, 0.5 * cover(t.noise(900, 90, 1.5), 0.35, 0.8))
    hgt = 15 * (h - h.mean()) * (1 - 0.45 * fines) + 2 * t.noise(600, 120)
    return fit_mean(c, 0.17), hgt


@material("bark", 1.5, (0.95, 0.72), q=(78, 84))
def bark(t):
    c, h = t.scan("japanese_sycamore", 1.5, 480, sharp=0.75)
    # London plane is greener than sycamore: olive on the old flakes, cream on the new
    g = grey(c)
    young = step(0.22, 0.42, g)
    olive = lin(120, 118, 84) / grey(lin(120, 118, 84)[None])[0]
    cream = lin(204, 198, 160) / grey(lin(204, 198, 160)[None])[0]
    warm = np.clip((c[..., 0] - c[..., 1]) / np.maximum(g, 0.02) * 3, 0, 1)
    k = cover(t.noise(300, 22, 1.3), 0.5, 0.3)
    c = mix(c, g[..., None] * olive, (1 - young) * (0.45 + 0.45 * k) * (1 - 0.4 * warm))
    c = mix(c, 1.12 * g[..., None] * cream, 0.55 * young)
    c = tint(c, 0.86 + 0.14 * young)
    c = mix(c, c * 0.55, 0.35 * cover(t.noise(400, 14, 1.3, sy=3), 0.3, 0.7))
    hgt = 7 * (h - h.mean()) - 1.6 * (young - 0.5) + 0.25 * t.noise(9, 3, 0.6) + 1.6 * t.noise(260, 50, 1.4, sy=2)
    return fit_mean(c, 0.20), hgt
