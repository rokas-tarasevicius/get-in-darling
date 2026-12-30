"""Roof materials: slate, clay tile, lead and felt."""
import numpy as np

from lib import F, cover, fit_mean, lin, material, mix, running, step, tint


def shingles(t, courses, gap, thick, edge_wobble, slip):
    """Overlapping rows. The lower edge of each piece stands proud of the row below, so the
    height is a ramp: thickest at the foot, tucked under the next row at the head.
    Returns the layout, height, distance to the foot, open-joint mask, distance from the
    head and distance to the side joint (all mm). Down the slope is +y in the image."""
    p = t.layout(courses)
    foot = t.noise(70, 9, 1.0) * edge_wobble + t.per(p, 0, edge_wobble, True)
    foot = foot + np.where(t.per(p, 0, 1) < slip, t.per(p, 6, 16), 0)
    skew = t.per(p, 0, 0.012, True) * p.u
    v = p.v + p.h[p.id] / 2 - foot - skew          # 0 at the head of the exposed part
    ramp = np.clip(v / p.h[p.id], -0.2, 1)
    side = p.w[p.id] / 2 - np.abs(p.u) - gap / 2 + 0.6 * t.noise(50, 6)
    joint = step(0.9, -0.7, side)
    hgt = thick * ramp + t.per(p, 0, thick * 0.10, True) + t.per(p, 0, thick * 0.10, True) * p.u / p.w[p.id] * 2
    hgt = hgt - thick * 0.75 * joint
    to_foot = p.h[p.id] - v
    return p, hgt, to_foot, joint, v, side


@material("slate", 3.0, (0.80, 0.48), q=(80, 88))
def slate(t):
    # 15 courses do not close on an exact half bond, so each course steps 8/15 of a slate
    p, hgt, foot, joint, v, side = shingles(t, running(15, 12, 250, 200, 8 / 15), 3.0, 8.0, 0.9, 0.035)
    pal = np.stack([lin(*c) for c in [(88, 88, 98), (96, 92, 100), (80, 84, 92), (102, 94, 100), (92, 96, 102), (74, 74, 82)]])
    a = pal[t.rng.choice(6, p.count, p=[0.28, 0.22, 0.2, 0.1, 0.12, 0.08])][p.id]
    riven = t.shift(t.noise(120, 7, 1.3, sy=2.4), t.per(p, 0, 3000), t.per(p, 0, 3000))
    c = tint(a, np.exp(t.per(p, 0, 0.17, True) + 0.07 * riven + 0.05 * t.noise(8, 3, 0.4)))
    soot = cover(t.noise(800, 30, 1.4), 0.4, 0.9)
    c = mix(c, lin(52, 50, 50), 0.35 * soot)
    wash = step(-4, 60, foot) * step(200, 90, foot)
    c = mix(c, lin(132, 130, 126), 0.10 * wash * cover(t.noise(140, 12, 1.2, sy=5), 0.4, 0.8))
    lic = cover(t.noise(40, 7, 1.2), 0.016, 0.016)
    c = mix(c, lin(136, 138, 126), 0.45 * lic)
    moss = cover(t.noise(60, 6, 1.1) + 1.1 * step(16, 0, np.minimum(foot, side * 1.6)) - 0.5, 0.035, 0.03)
    c = mix(c, lin(66, 68, 42), 0.75 * moss)
    lip = step(7, 0, foot)
    c = tint(c, 1 - 0.55 * joint)
    c = tint(c, 1 - 0.42 * step(9, 0, v))          # grime where the slate runs under the next
    c = mix(c, c * 1.18, lip * 0.5)
    hgt = hgt + 0.32 * riven + 0.10 * t.noise(9, 4, 0.5) - 1.3 * step(3.5, -0.5, foot) + 0.9 * moss
    return fit_mean(c, 0.093), hgt


@material("tile-clay", 2.4, (0.92, 0.78), q=(80, 87))
def tile_clay(t):
    # 14 across (171 mm) is the nearest whole number to a 165 mm tile with its side gap
    p, hgt, foot, joint, v, side = shingles(t, running(24, 14, 2400 / 14, 100), 4.0, 12.0, 1.0, 0.012)
    pal = np.stack([lin(*c) for c in [(126, 84, 68), (114, 75, 62), (132, 93, 74), (102, 69, 59), (120, 86, 72), (88, 63, 55)]])
    a, b = pal[t.rng.choice(6, (2, p.count), p=[0.26, 0.24, 0.16, 0.14, 0.12, 0.08])]
    c = mix(a[p.id], b[p.id], cover(t.noise(110, 14, 1.4), 0.4, 0.8))
    c = tint(c, np.exp(t.per(p, 0, 0.15, True) + 0.09 * t.noise(20, 5) + 0.08 * t.noise(7, 3, 0.4)))
    c = mix(c, lin(58, 50, 45), 0.46 * cover(t.noise(700, 25, 1.4), 0.5, 0.9))
    lic = cover(t.noise(32, 7, 1.2), 0.028, 0.025)
    c = mix(c, lin(146, 142, 124), 0.42 * lic)
    near = step(18, 0, np.minimum(foot, side * 1.4))
    moss = cover(t.noise(46, 7, 1.2) + t.noise(500, 120) * 0.35 + 1.3 * near - 0.7, 0.085, 0.06)
    c = mix(c, mix(lin(72, 74, 40), lin(96, 94, 52), cover(t.noise(9, 3, 0.5), 0.5, 0.8)), 0.85 * moss)
    c = tint(c, 1 - 0.62 * joint)
    c = tint(c, 1 - 0.45 * step(8, 0, v))
    camber = -1.6 * (p.u / 85) ** 2
    hgt = hgt + camber + 0.35 * t.noise(24, 5, 0.8) - 2.0 * step(4, -0.5, foot) + moss * (1.8 + 0.7 * t.noise(12, 4))
    return fit_mean(c, 0.080), hgt


@material("lead", 3.0, (0.70, 0.46), q=(78, 90))
def lead(t):
    bay = np.floor(t.x / 600).astype(int) % 5
    u = np.mod(t.x + 1.5 * t.noise(900, 200, sy=2), 600) - 300
    r = 300 - np.abs(u)                              # distance to the roll centre line
    roll = np.sqrt(np.maximum(1 - (r / 24) ** 2, 0))
    drop = t.rng.uniform(0.1, 0.9, 5) * t.mm         # one lapped joint per bay, staggered
    at = np.mod(t.y - drop[bay].astype(F) + 2.5 * t.noise(400, 60) + t.mm / 2, t.mm) - t.mm / 2
    lap = step(-1.5, 1.5, at) * step(150, 60, at)
    c = mix(lin(130, 132, 134), lin(110, 111, 113), cover(t.noise(700, 30, 1.3, sy=2), 0.5, 1.0))
    c = tint(c, np.exp(0.05 * t.rng.standard_normal(5)[bay] + 0.04 * t.noise(9, 3, 0.5) + 0.06 * t.noise(70, 7, 1.0)))
    white = cover(t.noise(170, 6, 1.0, sy=16) * 0.9 + t.noise(500, 100, sy=3) * 0.45, 0.17, 0.7)
    # chalky bloom: broken up by the patina under it, not a clean painted stripe
    c = mix(c, lin(184, 186, 187), np.clip(white * (0.32 + 0.12 * t.noise(16, 4, 0.7, sy=3) + 0.08 * t.noise(60, 9, 1.0)), 0, 1))
    dark = cover(t.noise(260, 12, 1.2, sy=8), 0.22, 0.7)
    c = mix(c, lin(74, 74, 73), 0.32 * dark)
    c = mix(c, lin(74, 74, 73), 0.5 * step(30, 23, r) * step(16, 24, r))
    c = tint(c, 1 - 0.4 * step(5, 0, np.abs(at + 2)))
    dress = t.noise(130, 24, 1.1)
    hgt = 24 * roll + 0.55 * dress + 1.3 * t.noise(700, 200) * (1 - roll) + 2.4 * lap + 0.06 * t.noise(8, 4, 0.4)
    hgt = hgt + 1.6 * step(60, 24, r) * (1 - roll)
    return fit_mean(c, 0.24), hgt


@material("roof-felt", 4.0, (0.95, 0.86), q=(76, 84))
def roof_felt(t):
    u = np.mod(t.x + 4 * t.noise(1500, 300, sy=1.5), 1000)
    strip = np.floor(np.mod(t.x + 4, t.mm) / 1000).astype(int) % 4
    lap = step(4, 0, np.abs(u - 4))
    raised = step(110, 100, u) * step(0, 6, u)
    grit = t.noise(6, 4.3, 0.1)
    ids, _, _ = t.cells(t.scatter(8.5, 1.0))
    tone = t.rng.standard_normal(int(ids.max()) + 1).astype(F)[ids]
    c = lin(112, 113, 109)[None, None] * np.exp(0.26 * tone + 0.05 * grit + 0.07 * t.rng.standard_normal(4)[strip])[..., None]
    pond = cover(t.noise(1500, 160, 1.8), 0.32, 0.25)
    tide = np.exp(-((t.noise(1500, 160, 1.8) - 0.4) / 0.10) ** 2)
    c = mix(c, lin(70, 69, 64), 0.26 * pond)
    c = mix(c, lin(148, 144, 132), 0.22 * tide)
    c = mix(c, lin(62, 60, 57), 0.45 * cover(t.noise(900, 40, 1.4), 0.4, 0.8))
    bald = cover(t.noise(120, 8, 1.3), 0.05, 0.06)
    c = mix(c, lin(44, 43, 42), 0.75 * bald)
    ooze = step(26, 6, np.abs(u - 4) + 8 * t.noise(70, 12))
    c = mix(c, lin(38, 37, 37), 0.7 * ooze)
    moss = cover(t.noise(70, 8, 1.1) + 1.2 * step(40, 0, np.abs(u - 4)) - 0.4, 0.03, 0.04)
    c = mix(c, lin(82, 84, 50), 0.6 * moss)
    hgt = 0.55 * tone * (1 - bald) + 2.4 * raised + 1.4 * t.noise(700, 160) + 0.2 * grit - 0.6 * bald + 0.8 * moss
    return fit_mean(c, 0.105), hgt - 0.6 * lap
