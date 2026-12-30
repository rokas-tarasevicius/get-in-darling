"""Covers and grates in the road, as relief: white stands up, black is a hole, alpha is the outline."""
import math

import numpy as np
from scipy import ndimage as ndi

from kit import arc_text, noise, region, size_for, smooth, svg, text

BASE, HIGH, HIGHER, HOLE, GAP = '#5c5c5c', '#c9c9c9', '#e6e6e6', '#050505', '#161616'


def cast(im, seed, soft=1.3, pit=0.5, wear=0.5):
    """Rounds the edges like sand casting, pits the iron with rust and rubs the high spots flat where wheels run."""
    h, w = im.shape[:2]
    big = min(h, w)
    z = ndi.gaussian_filter(im[..., 0], soft) * 0.7 + ndi.gaussian_filter(im[..., 0], soft * 3) * 0.3
    n = noise((h, w), 26, seed, 4)
    m = noise((h, w), big * 0.6, seed + 1, 3)
    solid = smooth(0.12, 0.3, z)
    z = z + solid * (0.045 * n * pit - 0.10 * pit * smooth(1.0, 1.9, noise((h, w), 12, seed + 2, 2)))
    z = np.where(z > 0.62, z - 0.10 * wear * smooth(-0.6, 1.2, m), z)
    # Road grime packs into the corners.
    z = np.maximum(z, (0.10 + 0.05 * n) * smooth(0.1, 1.0, m) * (z < 0.2))
    out = np.repeat(np.clip(z, 0, 1)[..., None], 4, 2)
    out[..., 3] = im[..., 3]
    return out


def ring(cx, cy, r, wide, fill):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{fill}" stroke-width="{wide}"/>'


def spokes(cx, cy, r0, r1, n, wide, fill, turn=0.0):
    out = []
    for i in range(n):
        a = 2 * math.pi * (i + turn) / n
        out.append(f'M{cx + r0 * math.cos(a):.2f} {cy + r0 * math.sin(a):.2f} L{cx + r1 * math.cos(a):.2f} {cy + r1 * math.sin(a):.2f}')
    return f'<path d="{" ".join(out)}" stroke="{fill}" stroke-width="{wide}" fill="none"/>'


def iron(name, w, h, vw, vh, body, seed, **kw):
    @region(name, w, h)
    def draw(w, h):
        return cast(svg(body() if callable(body) else body, vw, vh, w, h), seed, **kw)
    return draw


def round_cover():
    b = f'<circle cx="100" cy="100" r="99" fill="{BASE}"/>' + ring(100, 100, 95.5, 6, HIGH) + ring(100, 100, 89.6, 2.2, HOLE) + ring(100, 100, 85.6, 3.2, HIGH)
    b += arc_text('grotblack', 'PETTIFER & SONS', 100, 100, 70.5, 12.5, HIGHER, -90, 0.10) + arc_text('grotblack', 'IRONFOUNDERS LAMBETH', 100, 100, 79.4, 12.5, HIGHER, 90, 0.045, True)
    b += ring(100, 100, 65, 2.6, HIGH)
    for i in range(24):
        a = 2 * math.pi * i / 24
        b += f'<circle cx="{100 + 57 * math.cos(a):.2f}" cy="{100 + 57 * math.sin(a):.2f}" r="4.3" fill="{HIGHER}"/>'
    b += ring(100, 100, 49, 2.6, HIGH)
    petal = 'M100 100 m0 -19 Q11 -30 0 -45 Q-11 -30 0 -19'
    for i in range(12):
        x = i * 30
        b += f'<g transform="rotate({x} 100 100)"><path d="M100 81 C109 73 107 63 100 54.5 C93 63 91 73 100 81 Z" fill="none" stroke="{HIGHER}" stroke-width="2.6"/><circle cx="100" cy="68" r="2.4" fill="{HIGHER}"/></g>'
    b += ring(100, 100, 17, 3, HIGH)
    for i in range(8):
        b += f'<path transform="rotate({i * 45} 100 100)" d="M100 98 L103 86 H97 Z" fill="{HIGHER}"/>'
    for x in (39, 161):
        b += f'<rect x="{x - 3}" y="94" width="6" height="12" rx="1.5" fill="{HOLE}"/>'
    return b


def tread(x0, y0, x1, y1, pitch, fill):
    """Raised bars in a basket weave."""
    out = []
    ny, nx = round((y1 - y0) / pitch), round((x1 - x0) / pitch)
    py, px = (y1 - y0) / ny, (x1 - x0) / nx
    for j in range(ny):
        for i in range(nx):
            cx, cy = x0 + (i + 0.5) * px, y0 + (j + 0.5) * py
            w, h = (px * 0.78, py * 0.30) if (i + j) % 2 else (px * 0.30, py * 0.78)
            out.append(f'<rect x="{cx - w / 2:.2f}" y="{cy - h / 2:.2f}" width="{w:.2f}" height="{h:.2f}" rx="0.8" fill="{fill}"/>')
    return ''.join(out)


def square_cover():
    b = f'<rect width="200" height="200" rx="5" fill="{BASE}"/><rect x="4" y="4" width="192" height="192" rx="3" fill="none" stroke="{HIGH}" stroke-width="7"/><rect x="10.5" y="10.5" width="179" height="179" rx="2" fill="none" stroke="{HOLE}" stroke-width="2.6"/>'
    b += tread(16, 16, 184, 184, 14, HIGHER)
    b += f'<rect x="52" y="82" width="96" height="36" rx="2" fill="{BASE}"/><rect x="54" y="84" width="92" height="32" rx="2" fill="none" stroke="{HIGH}" stroke-width="2.6"/>'
    b += text('grotblack', 'WATER', 100, 108.6, size_for('grotblack', 'WATER', 74), HIGHER, 0.02, 1, 'c')
    for x, y in ((25, 100), (175, 100)):
        b += f'<rect x="{x - 9}" y="{y - 9}" width="18" height="18" rx="2" fill="{BASE}"/><path d="M{x - 2.4} {y - 6} H{x + 2.4} V{y + 1} H{x + 4.4} V{y + 6} H{x - 4.4} V{y + 1} H{x - 2.4} Z" fill="{HOLE}"/>'
    return b


def double_cover():
    b = f'<rect width="300" height="200" rx="5" fill="{BASE}"/><rect x="4" y="4" width="292" height="192" rx="3" fill="none" stroke="{HIGH}" stroke-width="7"/><rect x="10.5" y="10.5" width="279" height="179" rx="2" fill="none" stroke="{HOLE}" stroke-width="2.6"/>'
    b += f'<path d="M150 10 V190" stroke="{HOLE}" stroke-width="3"/>'
    for ox, flip in ((14, False), (153, True)):
        clip = f'c{ox}'
        b += f'<g clip-path="url(#{clip})">'
        for j in range(16):
            for i in range(12):
                x, y = ox + 5 + i * 12, 20 + j * 12
                b += f'<rect x="{x - 4}" y="{y - 4}" width="8" height="8" rx="1.6" fill="{HIGHER}"/>'
        x0, x1 = (ox, ox + 133) if not flip else (ox + 133, ox)
        b += f'<path d="M{x0} 13 L{x1} 187" stroke="{BASE}" stroke-width="13"/><path d="M{x0} 13 L{x1} 187" stroke="{HOLE}" stroke-width="2.6"/></g>'
        cx = ox + (96 if not flip else 37)
        b += f'<rect x="{cx - 28}" y="45" width="56" height="20" rx="2" fill="{BASE}"/>' + text('grotblack', 'CABLES' if flip else 'D400', cx, 60.4, 14.5, HIGHER, 0.02, 1, 'c')
        for kx, ky in ((ox + 14, 176), (ox + 119, 24)) if not flip else ((ox + 119, 176), (ox + 14, 24)):
            b += f'<rect x="{kx - 8}" y="{ky - 8}" width="16" height="16" rx="2" fill="{BASE}"/><rect x="{kx - 5}" y="{ky - 2.6}" width="10" height="5.2" rx="2" fill="{HOLE}"/>'
    return f'<clipPath id="c14"><rect x="13" y="13" width="134" height="174"/></clipPath><clipPath id="c153"><rect x="152.5" y="13" width="134" height="174"/></clipPath>' + b


def gully():
    """Hinged grate with slots across the flow, cut on the slant so that bicycle wheels do not drop in."""
    b = f'<rect width="200" height="200" rx="4" fill="{BASE}"/><rect x="5" y="5" width="190" height="190" rx="3" fill="none" stroke="{HIGH}" stroke-width="8"/><rect x="12" y="12" width="176" height="176" rx="2" fill="none" stroke="{HOLE}" stroke-width="2.6"/>'
    b += f'<rect x="15" y="15" width="170" height="170" rx="3" fill="{HIGH}"/>'
    for half, x0 in ((0, 24), (1, 105)):
        for i in range(8):
            y = 27 + i * 19.6
            d = 9 if half else -9
            b += f'<path d="M{x0 + 5} {y + d / 2 + 5} L{x0 + 66} {y - d / 2 + 5}" stroke="{HOLE}" stroke-width="10.5" stroke-linecap="round"/>'
    b += f'<rect x="97" y="15" width="6" height="170" fill="{HIGHER}"/>'
    for y in (62, 138):
        b += f'<rect x="4" y="{y - 11}" width="15" height="22" rx="2" fill="{BASE}"/><rect x="6" y="{y - 8}" width="11" height="16" rx="2.5" fill="{HIGHER}"/><rect x="6" y="{y - 1.6}" width="11" height="3.2" fill="{GAP}"/>'
    return b


def hydrant():
    b = f'<rect width="152" height="100" rx="4" fill="{BASE}"/><rect x="4" y="4" width="144" height="92" rx="3" fill="none" stroke="{HIGH}" stroke-width="6"/><rect x="9.4" y="9.4" width="133.2" height="81.2" rx="2" fill="none" stroke="{HOLE}" stroke-width="2.4"/>'
    b += text('grotblack', 'FIRE', 76, 45, size_for('grotblack', 'FIRE', 62), HIGHER, 0.06, 1, 'c') + text('grotblack', 'HYDRANT', 76, 78, size_for('grotblack', 'HYDRANT', 108), HIGHER, 0.02, 1, 'c')
    b += f'<rect x="17" y="24" width="13" height="7" rx="2.4" fill="{HOLE}"/><rect x="122" y="24" width="13" height="7" rx="2.4" fill="{HOLE}"/>'
    return b


def stopcock():
    b = f'<rect width="100" height="100" rx="6" fill="{BASE}"/><rect x="4" y="4" width="92" height="92" rx="4" fill="none" stroke="{HIGH}" stroke-width="7"/>'
    b += ring(50, 50, 35.5, 3, HOLE) + f'<circle cx="50" cy="50" r="33.5" fill="{HIGH}"/><circle cx="50" cy="50" r="28" fill="{BASE}"/>'
    b += text('grotblack', 'SV', 50, 60, 27, HIGHER, 0.03, 1, 'c') + f'<rect x="43" y="68" width="14" height="5" rx="2" fill="{HOLE}"/>'
    return b


iron('cover-round', 232, 232, 200, 200, round_cover, 101)
iron('cover-square', 220, 220, 200, 200, square_cover, 102, wear=0.8)
iron('cover-double', 264, 176, 300, 200, double_cover, 103, wear=0.7)
iron('gully', 176, 176, 200, 200, gully, 104, wear=0.4)
iron('hydrant', 146, 96, 152, 100, hydrant, 105)
iron('stopcock', 84, 84, 100, 100, stopcock, 106)
