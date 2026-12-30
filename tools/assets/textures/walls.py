"""Wall materials: brick, render, stone, tile, timber and metal."""
import numpy as np

from lib import (F, brick_faces, cover, fit_mean, flemish, grey, lin, material, mix, random_courses, running, split_lengths, step, tint,
                 warmth)


# ---------------------------------------------------------------- brick

def brickwork(t, courses, joint, palette, weights, *, soot, mortar, mortar_dirty, recess, relief=1.0, arris=5.0,
              smear=0.35, specks=0.03, wobble=1.5, patchy=1.0, vary=0.14, rough_face=1.0, walls=(), depth=1.0):
    """Hand-laid brick. Each brick gets two colours from the palette, mixed in clouds, and a
    photographed face (`walls`: scan, metres across, share of its contrast), then soot and lime smears. `soot` = (typical, spread, share of near-black bricks).
    Returns albedo, height and the brick mask."""
    rng = t.rng
    wav = t.noise(1400, 300) * 1.3 * relief, t.noise(1400, 300) * 1.6 * relief
    p = t.layout(courses, *wav)
    d = t.face(p, joint, arris * 1.1, rot=0.004 * relief, slack=1.1 * relief)
    d = d + t.per(p, 0, 1) ** 3 * 1.6 * relief            # a few bricks are badly worn back
    chips = np.maximum(t.noise(45, 6), 0.4) - 0.4
    d = d + t.noise(60, 5, 1.0) * wobble * 0.55 + chips * wobble * 1.6
    brick = step(1.2, -1.4, d)

    # colour of the clay
    pal = np.stack([lin(*c) for c in palette])
    pick = rng.choice(len(pal), (2, p.count), p=np.array(weights) / np.sum(weights))
    a, b = pal[pick[0]][p.id], pal[pick[1]][p.id]
    # most bricks are nearly one colour, some are strongly mixed
    clay = mix(a, b, cover(t.noise(150, 14, 1.4) + t.per(p, 0, 0.9, True), 0.42, 0.9) * patchy * t.per(p, 0.1, 1) ** 1.6)
    burnt = t.per(p, 0, 1) < 0.22  # stacking marks: a darker, purpler heart
    heart = step(0.1, -0.35, (np.abs(p.v) / p.h[p.id] - 0.18) + t.noise(60, 10) * 0.09) * burnt
    clay = tint(clay, 1 - 0.38 * heart)
    clay = warmth(tint(clay, np.exp(np.clip(t.per(p, 0, vary, True), -2 * vary, 1.5 * vary))), t.per(p, 0, 0.05, True))
    mottle = t.noise(26, 6, 1.0)
    grain = t.noise(7, 2.6, 0.4)
    face, face_h = t.faces(p, [tuple((np.maximum(c, 1e-3) ** k, h * k) for c, h in brick_faces(t.scans, n, m)) for n, m, k in walls], joint)
    clay = clay * face
    clay = tint(clay, np.exp(rough_face * (0.04 * mottle + 0.03 * grain)))
    ash = cover(t.noise(7, 3.6, 0.2), specks, 0.03)
    lime = cover(t.noise(8, 4, 0.2), specks * 0.35, 0.02)
    clay = mix(clay, clay * 0.28, ash * 0.9)
    clay = mix(clay, lin(196, 184, 160), lime * 0.55)

    # mortar
    dirt = cover(t.noise(700, 30, 1.3), 0.5, 0.9)
    lay = mix(lin(*mortar), lin(*mortar_dirty), dirt)
    lay = tint(lay, np.exp(0.12 * t.noise(9, 2.6, 0.3) + 0.10 * t.noise(3.5, 1.4, 0.2) + 0.10 * t.noise(60, 12)))
    lap = cover(t.noise(70, 7, 1.2), smear, 0.35) * step(-9, -0.5, d + t.noise(30, 6) * 1.8)
    clay = mix(clay, lay, lap * 0.6)

    # two hundred years of coal smoke
    s0, spread, black = soot
    per = s0 + t.per(p, 0, spread, True) + (t.per(p, 0, 1) < black) * 0.45
    veil = np.clip(per + 0.12 * t.noise(420, 60, 1.6) + 0.09 * t.noise(50, 8, 1.2) - 0.05 * mottle - 0.05 * grain, 0, 0.95)
    clay = mix(clay, lin(38, 35, 32) * np.exp(0.12 * grain)[..., None], veil)
    lay = mix(lay, lin(46, 43, 39), np.clip(s0 * 0.75 + 0.16 * t.noise(420, 60, 1.6), 0, 0.9))
    cavity = 1 - 0.32 * np.exp(-np.maximum(d, 0) / 1.6) * (recess > 1.5)
    alb = mix(tint(lay, cavity), clay, brick)

    # relief
    top = (t.per(p, 0, 0.75, True) + t.per(p, 0, 0.7, True) * p.u / p.w[p.id] * 2
           + t.per(p, 0, 0.55, True) * p.v / p.h[p.id] * 2) * relief
    pits = cover(t.noise(14, 5, 0.6), 0.05, 0.05)
    top = top + relief * (0.30 * t.noise(75, 14, 1.2) + 0.08 * t.noise(13, 3.4, 0.7) - 0.7 * pits - 0.5 * ash) + depth * face_h
    r = np.clip((d + arris) / arris, 0, 1)
    top = top - arris * 0.42 * (1 - np.sqrt(np.maximum(1 - r * r, 0)))
    bed = -recess + 0.7 * relief * t.noise(70, 9, 1.0) + 0.22 * t.noise(8, 3, 0.4) + 0.12 * t.noise(3.5, 1.4, 0.2)
    hgt = mix(np.minimum(bed, top + 0.6), top, brick)
    return alb, hgt, brick, d, p


# Courses counted in the scans, not the sizes on their labels: 8, 14, 19 and 16 of 75 mm.
YELLOW, OLD_RED, PRESSED, SOOTY = ("brown_brick_02", 0.6), ("brick_4", 1.05), ("red_brick", 1.4), ("brick_wall_005", 1.2)

STOCK = [(166, 146, 113), (152, 133, 105), (140, 123, 100), (129, 115, 97), (117, 100, 89), (143, 123, 92), (101, 89, 79)]


@material("brick-stock", 2.7, (0.93, 0.84), q=(86, 87))
def brick_stock(t):
    alb, hgt, *_ = brickwork(
        t, flemish(36, 8, 225, 112.5, 75), 10, STOCK, [0.17, 0.22, 0.19, 0.16, 0.10, 0.08, 0.08],
        soot=(0.25, 0.14, 0.15), mortar=(166, 158, 141), mortar_dirty=(104, 97, 85), recess=2.4,
        walls=[(*YELLOW, 0.8), (*OLD_RED, 0.9), (*SOOTY, 0.45)], depth=1.6)
    return fit_mean(alb, 0.165), hgt


@material("brick-red", 2.7, (0.93, 0.80), q=(80, 86))
def brick_red(t):
    alb, hgt, *_ = brickwork(
        t, flemish(36, 8, 225, 112.5, 75), 7,
        [(142, 84, 65), (132, 76, 60), (122, 70, 57), (146, 94, 74), (104, 63, 55), (134, 84, 69)],
        [0.24, 0.27, 0.19, 0.09, 0.09, 0.12],
        soot=(0.22, 0.10, 0.03), mortar=(146, 138, 125), mortar_dirty=(88, 82, 74), recess=2.0, relief=0.6,
        arris=3.2, smear=0.2, specks=0.018, wobble=0.9, patchy=0.8, vary=0.10,
        walls=[(*OLD_RED, 0.8), (*PRESSED, 1.0)], depth=0.9)
    return fit_mean(alb, 0.098), hgt


@material("brick-dark", 2.7, (0.94, 0.82), q=(82, 86))
def brick_dark(t):
    alb, hgt, *_ = brickwork(
        t, flemish(36, 8, 225, 112.5, 75), 10, STOCK, [0.1, 0.2, 0.2, 0.2, 0.15, 0.05, 0.1],
        soot=(0.78, 0.10, 0.12), mortar=(120, 113, 101), mortar_dirty=(74, 69, 62), recess=2.8,
        walls=[(*YELLOW, 0.8), (*OLD_RED, 0.9), (*SOOTY, 0.45)], depth=1.6)
    return fit_mean(alb, 0.040), hgt


@material("brick-painted", 2.7, (0.62, 0.45), q=(78, 86))
def brick_painted(t):
    _, raw, brick, d, p = brickwork(
        t, flemish(36, 8, 225, 112.5, 75), 10, STOCK, [1] * 7, soot=(0, 0, 0), mortar=(170, 160, 140),
        mortar_dirty=(120, 110, 95), recess=2.6, relief=0.8, walls=[(*YELLOW, 1.0), (*OLD_RED, 1.0)], depth=1.8)
    plaster, skim = t.grain(*PLASTER, 500)
    hgt = t.blur(raw, 1.8) * 0.92 + 0.6 * skim + 0.09 * t.noise(60, 15)
    joint = step(-3, 2, d)
    paint = np.ones((t.n, t.n, 3), F) * lin(229, 227, 222)
    paint = tint(paint, np.exp(0.035 * t.noise(500, 60) + 0.02 * t.noise(30, 8) + 0.03 * t.per(p, 0, 1, True)))
    paint = paint * plaster ** 0.5
    grime = cover(t.noise(300, 14, 1.3), 0.34, 0.8) * (0.25 + 0.75 * joint)
    paint = mix(paint, lin(150, 143, 130), grime * 0.42)
    hair = t.cracks(420, 1.8, 0.35, patch=900) + cover(t.noise(90, 10, 1.2), 0.10, 0.1) * step(1.6, 0.0, np.abs(d)) * 0.5
    hair = np.clip(hair, 0, 1)
    flake = cover(t.noise(60, 9, 1.4) + 0.8 * step(9, 0, np.abs(d + 2)), 0.0011, 0.0006)
    under = mix(lin(128, 112, 92), lin(96, 86, 74), cover(t.noise(20, 5), 0.5, 0.6))
    alb = mix(paint, lin(92, 86, 78), hair * 0.75)
    alb = mix(alb, under, flake)
    return fit_mean(alb, 0.75), hgt - 0.5 * flake - 0.35 * hair


@material("brick-modern", 2.7, (0.92, 0.80))
def brick_modern(t):
    alb, hgt, *_ = brickwork(
        t, running(36, 12, 225, 75), 10,
        [(184, 176, 162), (174, 166, 153), (192, 182, 165), (164, 157, 148), (180, 167, 152)], [0.3, 0.27, 0.18, 0.13, 0.12],
        soot=(0.05, 0.03, 0.0), mortar=(164, 160, 151), mortar_dirty=(142, 138, 130), recess=5.0, relief=0.5,
        arris=2.6, smear=0.05, specks=0.02, wobble=0.6, patchy=0.7, vary=0.075, rough_face=0.6,
        walls=[(*PRESSED, 0.9), (*OLD_RED, 0.4)], depth=0.7)
    return fit_mean(alb, 0.36), hgt


# ---------------------------------------------------------------- render and stone

PLASTER = ("painted_plaster_wall", 2.0)


@material("stucco", 4.0, (0.70, 0.55), q=(78, 90))
def stucco(t):
    plaster, skim = t.grain(*PLASTER, 700, big=90)
    paint = np.ones((t.n, t.n, 3), F) * lin(228, 226, 220) * plaster ** 0.55
    trowel = t.noise(900, 90, 1.4, sx=2.2)
    wear = cover(t.noise(1500, 90, 1.5), 0.4, 0.9)
    rain = cover(t.noise(260, 16, 1.2, sy=9), 0.35, 0.8) * wear
    alb = tint(paint, np.exp(0.018 * trowel + 0.014 * t.noise(60, 8, 0.8)))
    alb = mix(alb, lin(170, 164, 152), 0.08 * wear + 0.13 * rain)
    hair = t.cracks(800, 2.4, 0.5, patch=1600)
    fine = t.cracks(210, 1.4, 0.16, patch=900)
    lines = np.clip(hair + 0.6 * fine, 0, 1)
    alb = mix(alb, lin(108, 102, 94), 0.62 * lines)
    hgt = 0.55 * trowel + 0.28 * t.noise(1800, 500) + 0.03 * t.noise(24, 8, 0.6) + 0.9 * skim - 0.35 * lines
    return fit_mean(alb, 0.75), hgt


def portland(t, tone=0.0):
    """Portland limestone: cream-white oolite, grey where rain does not reach, shelly."""
    c = mix(lin(218, 212, 198), lin(203, 197, 184), cover(t.noise(900, 30, 1.3), 0.5, 1.0))
    c = tint(c, np.exp(tone + 0.040 * t.noise(60, 9, 1.0) + 0.05 * t.noise(8, 3, 0.4)))
    tooled, rub = t.grain(*PLASTER, 600)
    c = c * tooled ** 0.8
    # soft grey film: runs down the wall, thins to nothing, never a hard-edged patch
    soot = np.clip(0.45 + 0.20 * t.noise(700, 12, 1.15, sy=2.6) + 0.13 * t.noise(160, 6, 0.9), 0, 1)
    c = mix(c, lin(128, 125, 119), 0.52 * soot)
    shell = cover(t.noise(26, 7, 0.9, sx=2.0), 0.035, 0.02)
    pit = cover(t.noise(13, 5, 0.4), 0.022, 0.02)
    c = mix(c, lin(226, 220, 206), shell * 0.35)
    c = mix(c, lin(112, 106, 96), pit * 0.7)
    h = 0.30 * t.noise(240, 40, 1.4) + 0.10 * t.noise(18, 5, 0.9) + 0.04 * t.noise(7, 3, 0.3) + 1.1 * rub + 0.22 * shell - 0.9 * pit
    return c, h, soot


@material("stone-ashlar", 3.6, (0.92, 0.80), q=(80, 88))
def stone_ashlar(t):
    heights = [375, 450, 330, 420, 375, 450, 300, 450, 450]
    p = t.layout(random_courses(t.rng, t.mm, heights, split_lengths(t.mm, 620, 1180), 170))
    d = t.face(p, 3.2, 1.2, rot=0.0004, slack=0.3) + 0.35 * t.noise(50, 6)
    nick = cover(t.noise(60, 8, 1.2), 0.05, 0.05) * step(-9, -1, d)
    block = step(0.9, -1.3, d) * (1 - nick * 0.8)
    stone, h, soot = portland(t, t.per(p, 0, 0.085, True))
    stone = warmth(stone, t.per(p, 0, 0.022, True))
    edge = step(-55, 0, d + 14 * t.noise(140, 14, 1.2))
    stone = mix(stone, lin(122, 118, 110), edge * 0.20 * cover(t.noise(800, 90), 0.6, 0.8))
    joint = mix(lin(120, 113, 101), lin(84, 79, 72), cover(t.noise(400, 30), 0.5, 0.8))
    alb = mix(joint, stone, block)
    top = h + t.per(p, 0, 0.45, True) + t.per(p, 0, 0.3, True) * p.u / p.w[p.id] * 2 - 0.9 * step(-3.5, 0.5, d)
    return fit_mean(alb, 0.49), mix(np.full_like(h, -3.0) + 0.3 * t.noise(20, 4), top, block)


@material("stone-smooth", 3.0, (0.92, 0.78), q=(80, 86), span=4.5)
def stone_smooth(t):
    c, h, _ = portland(t)
    return fit_mean(c, 0.50), h + 0.35 * t.noise(700, 150)


@material("terracotta", 2.4, (0.90, 0.55), q=(80, 88))
def terracotta(t):
    p = t.layout(running(8, 4, 600, 300))
    d = t.face(p, 4.5, 3.0, rot=0.0012, slack=0.8) + 0.4 * t.noise(60, 8)
    pal = np.stack([lin(*c) for c in [(197, 169, 138), (190, 157, 129), (186, 150, 126), (204, 179, 149), (178, 147, 123)]])
    a, b = pal[t.rng.integers(0, 5, (2, p.count))]
    c = mix(a[p.id], b[p.id], 0.4 * cover(t.noise(300, 14, 1.3), 0.5, 1.0))
    c = tint(c, np.exp(t.per(p, 0, 0.085, True) + 0.045 * t.noise(70, 7, 1.1) + 0.045 * t.noise(9, 3, 0.4)))
    grime = np.clip(0.42 + 0.20 * t.noise(600, 10, 1.2, sy=2.2) + 0.12 * t.noise(120, 6, 0.9), 0, 1)
    c = mix(c, lin(88, 78, 70), 0.50 * grime + 0.20 * step(-40, 0, d + 9 * t.noise(90, 12)))
    pit = cover(t.noise(11, 5, 0.4), 0.015, 0.02)
    c = mix(c, lin(96, 74, 60), pit * 0.7)
    block = step(1.0, -1.2, d)
    alb = mix(mix(lin(150, 134, 112), lin(92, 82, 70), cover(t.noise(300, 20), 0.55, 0.7)), c, block)
    warp = t.per(p, 0, 0.55, True) + t.per(p, 0, 0.6, True) * p.u / 300 + 0.5 * t.noise(420, 120)
    top = warp + 0.10 * t.noise(16, 5, 0.8) - 0.6 * pit - 1.5 * step(-6, 0.5, d)
    return fit_mean(alb, 0.27), mix(np.full_like(d, -3.4) + 0.25 * t.noise(12, 4), top, block)


@material("concrete", 4.0, (0.93, 0.82), q=(78, 88))
def concrete(t):
    # boards about 133 mm, each cast from its own timber, in 2 m lifts with tie holes
    n = 30
    bh = t.mm / n
    p = t.layout([(bh, [(r % 3 * 667 + k * 2000, 2000) for k in range(2)]) for r in range(n)], 0, 1.6 * t.noise(1500, 300))
    d = t.face(p, 0.1, 0.5)
    wood = t.shift(t.noise(90, 7, 1.0, sx=14), t.per(p, 0, 4000), t.per(p, 0, 4000))
    scan, sh = t.scan("Concrete047A", 2.0, 700)
    s = grey_ratio(scan)
    c = lin(158, 153, 141)[None, None] * s[..., None] ** 0.8
    c = tint(c, np.exp(t.per(p, 0, 0.075, True) + 0.06 * wood))
    seam = step(7, 1.5, np.abs(np.mod(t.y + 3 * t.noise(600, 60) + 1000, 2000) - 1000))
    rain = cover(t.noise(230, 18, 1.2, sy=11), 0.38, 0.9)
    c = mix(c, lin(92, 88, 80), 0.27 * rain + 0.25 * seam)
    bloom = cover(t.noise(700, 40, 1.5, sy=2.5), 0.10, 0.25)
    c = mix(c, lin(188, 184, 174), 0.35 * bloom)
    hole_x = np.mod(t.x + 500, 1000) - 500
    hole_y = np.mod(t.y - 1000 + 1000, 1000) - 500
    r = np.hypot(hole_x, hole_y)
    hole = step(15, 11.5, r)
    drip = step(16, 3, np.abs(hole_x + 5 * t.noise(200, 50, sy=5))) * step(420, 30, np.where(hole_y > 0, hole_y, 1e4)) * cover(t.noise(1300, 500), 0.6, 0.5)
    c = mix(c, lin(84, 78, 68), 0.45 * drip)
    c = mix(c, lin(70, 67, 61), 0.8 * hole)
    pop = cover(t.noise(16, 6, 0.4), 0.014, 0.012)
    c = mix(c, lin(74, 70, 64), 0.75 * pop)
    edge = step(-3.0, 0.2, d)
    c = tint(c, 1 - 0.16 * edge)
    hgt = (t.per(p, 0, 1.1, True) + 0.45 * wood + 0.5 * t.noise(900, 200) + (sh - sh.mean()) * 4
           + 0.10 * t.noise(9, 4, 0.5) - 2.2 * pop - 7 * hole + 1.0 * edge * (t.per(p, 0, 1) > 0.5) - 1.6 * seam)
    return fit_mean(c, 0.27), np.maximum(hgt, -7)


def grey_ratio(c):
    g = c.mean(-1)
    return g / g.mean()


def granite_face(t, name="Granite002A", metres=0.6, keep=1.0):
    """Photographed granite as a factor around 1, its crystals 2 to 8 mm across."""
    c = t.stone(name, metres)
    g = grey(c)
    return (c / c.mean((0, 1))) ** keep, g / g.mean()


@material("granite", 2.0, (0.35, 0.14), q=(74, 84), span=1.6)
def granite(t):
    c, g = granite_face(t)
    c = tint(c * lin(142, 141, 140), np.exp(0.05 * t.noise(500, 60)))
    hgt = 0.10 * t.noise(400, 80) + 0.05 * t.noise(8, 4, 0.5) + 0.03 * np.clip(g - 1, -1, 1)
    return fit_mean(c, 0.24), hgt


def crystals(t, size, palette, weights, wander=0.35):
    """Interlocking crystals: colour field and per-crystal random number."""
    pts = t.scatter(size, 1.0)
    w = size * wander
    ids, _, edge = t.cells(pts, w * t.noise(size * 2, size / 3), w * t.noise(size * 2, size / 3))
    pal = np.stack([lin(*c) for c in palette])
    k = t.rng.choice(len(pal), len(pts), p=np.array(weights) / np.sum(weights))
    r = t.rng.standard_normal(len(pts)).astype(F)
    return tint(pal[k[ids]], np.exp(0.13 * r[ids]) * (1 - 0.10 * step(0.6, 0.0, edge))), r[ids]


@material("tiles-glazed", 1.2, (0.40, 0.08), q=(80, 88))
def tiles_glazed(t):
    p = t.layout(running(16, 8, 150, 75))
    d = t.face(p, 2.6, 2.2, rot=0.0022, slack=0.35) + 0.12 * t.noise(30, 5)
    tile = step(0.5, -0.6, d)
    glaze = lin(231, 229, 222)[None, None] * np.exp(t.per(p, 0, 0.032, True) + 0.018 * t.noise(60, 12))[..., None]
    glaze = warmth(glaze, t.per(p, 0, 0.012, True))
    pool = np.exp(-np.maximum(-d - 0.4, 0) / 1.5)  # glaze runs thin on the arris
    glaze = mix(glaze, lin(168, 158, 140), 0.40 * pool)
    craze = t.cracks(17, 0.42, 0.30, patch=160)
    glaze = mix(glaze, lin(132, 124, 110), 0.30 * craze)
    speck = cover(t.noise(5, 2, 0.2), 0.004, 0.004)
    glaze = mix(glaze, lin(96, 88, 78), 0.6 * speck)
    chip = cover(t.noise(16, 3, 1.0) + 0.5 * t.per(p, 0, 1, True), 0.02, 0.01) * step(-5, -1, d)
    glaze = mix(glaze, lin(150, 128, 104), 0.85 * chip)
    joint = lin(70, 66, 60)[None, None] * np.exp(0.18 * t.noise(8, 2.5, 0.4) + 0.2 * t.noise(200, 30))[..., None]
    alb = mix(joint, glaze, tile)
    r = np.clip((d + 7) / 7, 0, 1)
    top = (0.28 * t.per(p, 0, 1, True) * p.u / 75 + 0.22 * t.per(p, 0, 1, True) * p.v / 37 + 0.16 * t.per(p, 0, 1, True)
           + 0.05 * t.noise(45, 14) - 1.0 * (1 - np.sqrt(np.maximum(1 - r * r, 0))) - 0.5 * chip)
    return fit_mean(alb, 0.74), mix(np.full_like(d, -1.7) + 0.08 * t.noise(8, 3), top, tile)


# ---------------------------------------------------------------- timber

@material("wood-paint", 1.0, (0.50, 0.22), q=(78, 90), span=2.0)
def wood_paint(t):
    grain = t.noise(46, 2.2, 1.0, sy=26)
    brush = t.noise(9, 1.6, 0.6, sy=60)
    pores = cover(t.noise(4, 1.6, 0.3, sy=22), 0.05, 0.05)
    c = lin(230, 228, 223)[None, None] * np.exp(0.012 * grain + 0.016 * brush + 0.02 * t.noise(400, 60))[..., None]
    grime = cover(t.noise(260, 9, 1.3, sy=3), 0.22, 0.6)
    c = mix(c, lin(158, 150, 136), 0.13 * grime)
    chip = cover(t.noise(24, 3, 1.2, sy=2.4), 0.0022, 0.0012)
    rim = np.clip(t.blur(chip, 1.6) * 2 - chip, 0, 1)
    wood = mix(lin(150, 118, 84), lin(108, 88, 68), cover(grain, 0.5, 0.8))
    crack = cover(t.noise(16, 1.4, 0.9, sy=40), 0.006, 0.008)
    c = mix(c, lin(120, 108, 94), 0.55 * crack)
    c = mix(c, lin(196, 188, 176), 0.4 * rim)
    c = mix(c, wood, chip)
    hgt = 0.10 * grain + 0.05 * brush + 0.10 * t.noise(260, 50, sy=2) - 0.05 * pores - 0.42 * chip - 0.22 * crack + 0.015 * t.noise(5, 2, 0.3)
    return fit_mean(c, 0.75), hgt


@material("plywood", 2.4, (0.88, 0.70), q=(78, 92))
def plywood(t):
    # two sheets 1.2 m wide, rotary-cut face with the grain running up the sheet
    sheet = (t.x > t.mm / 2).astype(int)
    out_c = np.zeros((t.n, t.n, 3), F)
    out_h = np.zeros((t.n, t.n), F)
    for k in range(2):
        wander = 120 * t.noise(1600, 220, 2.0, sy=2.6) + 22 * t.noise(300, 60, 1.6, sy=3)
        rings = np.mod((t.x + wander) / (t.mm / 34), 1)      # pale early wood darkens to a sharp late line
        rings = rings ** 3 * step(1.0, 0.93, rings)
        fibre = t.noise(18, 2.4, 0.6, sy=26)
        flame = t.noise(300, 30, 1.4, sy=7)
        c = mix(lin(196, 162, 116), lin(160, 118, 74), np.clip(0.62 * rings + 0.12 * flame + 0.10 * fibre, 0, 1))
        c = tint(c, np.exp(0.10 * fibre + (0.03 if k else -0.04)))
        out_c = np.where((sheet == k)[..., None], c, out_c)
        out_h = np.where(sheet == k, 0.16 * fibre + 0.22 * rings + 0.05 * t.noise(8, 3), out_h)
    # boat-shaped repairs and knots
    pts = t.scatter(480, 0.9)
    ids, _, _ = t.cells(pts)
    lx = np.mod(t.x - pts[ids, 0] + t.mm / 2, t.mm) - t.mm / 2
    ly = np.mod(t.y - pts[ids, 1] + t.mm / 2, t.mm) - t.mm / 2
    kind = t.rng.random(len(pts))[ids]
    rr = np.hypot(lx / 17, ly / 34)
    plug = step(1.03, 0.98, rr) * (kind < 0.22)
    ring = step(0.10, 0.0, np.abs(rr - 1)) * (kind < 0.22)
    knot = step(1.0, 0.55, np.hypot(lx / 13, ly / 17) + 0.05 * t.noise(30, 9)) * (kind > 0.82)
    halo = step(3.2, 1.0, np.hypot(lx / 13, ly / 22)) * (kind > 0.82)
    out_c = mix(out_c, lin(188, 150, 104)[None, None] * np.exp(0.06 * t.noise(16, 3, sy=16))[..., None], plug)
    out_c = mix(out_c, lin(112, 78, 48), 0.55 * ring + 0.35 * halo)
    out_c = mix(out_c, lin(74, 48, 30), 0.85 * knot)
    # weather: grey bloom, runs, dirty feet of the sheets, screws every 300
    grey_c = lin(142, 132, 116)
    out_c = mix(out_c, grey_c, 0.30 + 0.22 * cover(t.noise(500, 14, 1.2, sy=6), 0.5, 1.0))
    out_c = mix(out_c, lin(88, 76, 60), 0.35 * cover(t.noise(200, 14, 1.2, sy=10), 0.22, 0.6))
    seam = np.minimum(np.abs(np.mod(t.x + t.mm / 4, t.mm / 2) - t.mm / 4), np.minimum(t.y, t.mm - t.y))
    gap = step(2.6, 1.2, seam)
    out_c = tint(out_c, 1 - 0.18 * step(24, 0, seam + 5 * t.noise(60, 8)))
    sx = np.abs(np.mod(t.x + t.mm / 4, t.mm / 2) - t.mm / 4) - 24
    sy = np.mod(t.y, 300) - 150
    screw = step(4.6, 3.4, np.hypot(sx, sy))
    rust = step(1, 0, np.hypot(sx, np.maximum(np.abs(sy - 9) - 9, 0)) / 10 + 0.2 * t.noise(20, 5))
    out_c = mix(out_c, lin(96, 62, 40), 0.35 * rust)
    out_c = mix(out_c, lin(82, 74, 66), screw)
    out_c = mix(out_c, lin(30, 24, 19), 0.9 * gap)
    hgt = out_h - 3.0 * gap - 0.6 * screw - 0.25 * ring - 0.3 * knot
    return fit_mean(out_c, 0.235), hgt


# ---------------------------------------------------------------- metal

@material("metal-paint", 1.0, (0.62, 0.26), q=(78, 86), span=2.4)
def metal_paint(t):
    peel = t.noise(11, 4.5, 0.6)
    lumps = t.noise(120, 20, 1.3)
    c = lin(229, 227, 223)[None, None] * np.exp(0.02 * lumps + 0.012 * peel)[..., None]
    grime = cover(t.noise(200, 7, 1.3), 0.26, 0.7)
    c = mix(c, lin(150, 143, 131), 0.11 * grime)
    where = t.noise(24, 3, 1.3)
    chip = cover(where, 0.0018, 0.0008)
    rim = cover(where, 0.0045, 0.003)
    rust = mix(lin(122, 74, 44), lin(66, 44, 34), cover(t.noise(9, 2, 0.8), 0.5, 0.6))
    stain = np.clip(t.shift(t.blur(chip, 5), 0, -7) * 2.4, 0, 1)
    c = mix(c, lin(156, 108, 72), 0.45 * stain)
    c = mix(c, lin(176, 168, 156), 0.6 * rim)
    c = mix(c, rust, chip)
    pin = cover(t.noise(6, 2.4, 0.3), 0.0012, 0.0012)
    c = mix(c, lin(122, 80, 52), 0.8 * pin)
    hgt = 0.075 * peel + 0.20 * lumps + 0.012 * t.noise(4, 1.6, 0.2) - 0.38 * rim * (1 - 0.4 * chip) - 0.12 * chip * t.noise(6, 2)
    return fit_mean(c, 0.75), hgt


@material("metal-shutter", 1.0, (0.60, 0.38), q=(78, 88))
def metal_shutter(t):
    pitch = t.mm / 13
    y = np.mod(t.y, pitch) / pitch
    slat = np.floor(t.y / pitch).astype(int) % 13
    bow = np.sqrt(np.maximum(1 - ((y - 0.46) / 0.47) ** 2, 0))
    lock = step(0.045, 0.0, np.minimum(y, 1 - y))
    r = t.rng.standard_normal(13).astype(F)
    ids, _, _ = t.cells(t.scatter(16, 1.0), 5 * t.noise(30, 5), 5 * t.noise(30, 5))
    span = t.rng.standard_normal(int(ids.max()) + 1).astype(F)[ids]
    c = lin(158, 161, 162)[None, None] * np.exp(0.045 * span + 0.05 * r[slat] + 0.02 * t.noise(6, 2, 0.5, sx=12))[..., None]
    dirt = cover(t.noise(330, 12, 1.35), 0.42, 0.85)
    ledge = step(0.55, 0.98, y) + step(0.10, 0.0, y)
    c = mix(c, lin(86, 80, 71), np.clip(0.30 * dirt + 0.34 * ledge * cover(t.noise(180, 9, 1.2), 0.62, 0.7), 0, 1))
    runs = cover(t.noise(70, 5, 1.1, sy=9), 0.24, 0.5)
    c = mix(c, lin(98, 90, 78), 0.30 * runs)
    white = cover(t.noise(60, 4, 1.2, sy=2), 0.10, 0.25)
    c = mix(c, lin(186, 188, 186), 0.22 * white)
    scr = cover(t.noise(30, 1.4, 0.6, sx=24), 0.012, 0.01)
    c = mix(c, lin(192, 194, 194), 0.4 * scr)
    c = tint(c, 1 - 0.62 * lock)
    hgt = 9.0 * bow - 3.0 * lock + 0.10 * t.noise(120, 30, sx=2) + 0.03 * span + 0.05 * t.noise(9, 3)
    return fit_mean(c, 0.27), hgt


@material("metal-panel", 3.0, (0.50, 0.32), q=(76, 88))
def metal_panel(t):
    p = t.layout([(750, [(0, 1500), (1500, 1500)]) for _ in range(4)])
    d = t.face(p, 12, 1.0)
    pan = step(0.8, -0.8, d)
    c = lin(228, 228, 226)[None, None] * np.exp(t.per(p, 0, 0.03, True) + 0.010 * t.noise(700, 100) + 0.008 * t.noise(8, 3, 0.4))[..., None]
    # dirt runs down from each joint, washes thin, and settles again along the foot
    low = step(0.2, 1.0, p.v / p.h[p.id] + 0.5)
    runs = cover(t.noise(130, 10, 1.2, sy=14), 0.32, 0.8)
    top = step(0.75, 0.0, p.v / p.h[p.id] + 0.5)
    c = mix(c, lin(150, 145, 134), 0.24 * runs * top + 0.10 * low * cover(t.noise(300, 14), 0.5, 0.8))
    c = mix(c, lin(140, 135, 125), 0.30 * step(-16, 0, d + 4 * t.noise(60, 9)))
    speck = cover(t.noise(8, 4, 0.3), 0.004, 0.004)
    c = mix(c, lin(130, 124, 114), 0.4 * speck)
    alb = mix(lin(34, 33, 32), c, pan)
    oil = 0.9 * t.noise(900, 260, 1.8) * step(0, -260, d)
    top_h = oil + t.per(p, 0, 0.35, True) + 0.05 * t.noise(9, 4, 0.4) - 0.9 * step(-2.5, 0.5, d)
    return fit_mean(alb, 0.74), mix(np.full_like(d, -9.0) + 0.2 * t.noise(30, 5), top_h, pan)


@material("plain", 1.0, (0.60, 0.45), q=(76, 84), span=1.6)
def plain(t):
    c = lin(228, 228, 227)[None, None] * np.exp(0.012 * t.noise(5, 2.4, 0.3) + 0.008 * t.noise(200, 30))[..., None]
    return fit_mean(c, 0.75), 0.05 * t.noise(6, 2.6, 0.4) + 0.02 * t.noise(160, 30)
