"""Contact sheets for judging the materials by eye.

    python3 sheet.py out.jpg brick-stock paving ...

One row each: tiled 3 x 3, a 1:1 crop, the same crop lit from the side, and a last panel:
walls tiled 2 x 2 in raking light, ground seen at a grazing angle, wet, under street lamps.
"""
import argparse
import json

import numpy as np
import scipy.ndimage as ndi
from PIL import Image, ImageDraw

from build import CITY
from lib import F, lin, srgb

GROUND = {"asphalt", "asphalt-old", "footway-asphalt", "paving", "yorkstone", "setts", "kerb", "granite-plaza", "grass", "gravel", "roof-felt"}


def load(name, city):
    spec = json.loads((city / "materials.json").read_text())[name]
    a = np.moveaxis(np.asarray(Image.open(city / "alb" / f"{name}.webp").convert("RGB"), F), -1, 0)
    h = np.asarray(Image.open(city / "hgt" / f"{name}.webp").convert("L"), F) / 255
    return spec, np.moveaxis(lin(*a), 0, -1), h


def slopes(h, spec):
    k = spec["heightMm"] / (spec["metres"] * 1000 / h.shape[0]) / 2
    return (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k


def shade(alb, gx, gy, rough, L, V, light, ambient):
    """Lambert plus GGX. Vectors are (x right, y down the texture, z out of the surface)."""
    N = np.stack([-gx, -gy, np.ones_like(gx)], -1)
    N /= np.linalg.norm(N, axis=-1, keepdims=True)
    nl = np.clip((N * L).sum(-1), 0, 1)
    nv = np.clip((N * V).sum(-1), 0.02, 1)
    H = L + V
    H = H / np.linalg.norm(H, axis=-1, keepdims=True)
    nh = np.clip((N * H).sum(-1), 0, 1)
    vh = np.clip((V * H).sum(-1), 0, 1)
    a2 = np.clip(rough, 0.05, 1) ** 4
    D = a2 / (np.pi * (nh * nh * (a2 - 1) + 1) ** 2)
    k = (np.clip(rough, 0.05, 1) + 1) ** 2 / 8
    G = 1 / ((nl * (1 - k) + k) * (nv * (1 - k) + k)) / 4
    spec = D * G * (0.04 + 0.96 * (1 - vh) ** 5)
    return alb * ((nl / np.pi)[..., None] * light + ambient) + (spec * nl)[..., None] * light


def rough_of(spec, h):
    return spec["rough"][0] + (spec["rough"][1] - spec["rough"][0]) * h


def flat_view(spec, alb, h, size, tiles, light=(0.78, 0.40, 0.42)):
    n = int(round(1024 * tiles)) if tiles >= 1 else size
    reps = int(np.ceil(n / 1024))
    gx, gy = slopes(h, spec)
    L = np.array(light, F) * (-1, -1, 1)
    L /= np.linalg.norm(L)
    img = shade(alb, gx, gy, rough_of(spec, h), L, np.array([0, 0, 1], F), np.array([3.4, 3.3, 3.1], F), np.array([0.26, 0.28, 0.31], F))
    return Image.fromarray((srgb(np.tile(img, (reps, reps, 1))[:n, :n]) * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS)


def grazing(spec, alb, h, W, H, wet=0.75, eye=1.35, pitch=0.16, ss=3):
    """Street-level view down the road at night: two lamps ahead, damp surface."""
    w, hh = W * ss, H * ss
    f = 0.95 * w
    X, Y = np.meshgrid((np.arange(w) + 0.5 - w / 2) / f, (np.arange(hh) + 0.5) / f - 0.02)
    dy, dz = Y * np.cos(pitch) + np.sin(pitch), np.cos(pitch) - Y * np.sin(pitch)
    hit = dy > 0.012
    dist = np.where(hit, eye / np.maximum(dy, 0.012), 0)
    px, pz = X * dist, dz * dist
    level = np.quantile(h, 0.35)
    film = np.clip((level + 0.10 - h) / 0.10, 0, 1) * wet
    gx, gy = slopes(h, spec)
    m = spec["metres"]
    foot = np.sqrt((dist / f) * (dist * dist / eye / f)) * 1024 / m
    lod = np.clip(np.log2(np.maximum(foot, 1)), 0, 6)
    stack = np.concatenate([alb, h[..., None], gx[..., None], gy[..., None], film[..., None], (gx ** 2 + gy ** 2)[..., None]], -1)
    out = np.zeros((hh, w, 8), F)
    for lv in range(7):
        weight = np.clip(1 - np.abs(lod - lv), 0, 1) * hit
        if weight.max() == 0:
            continue
        s = stack if lv == 0 else stack.reshape(1024 >> lv, 1 << lv, 1024 >> lv, 1 << lv, 8).mean((1, 3))
        n = s.shape[0]
        i, j = np.mod(-pz / m, 1) * n - 0.5, np.mod(px / m, 1) * n - 0.5
        for c in range(8):
            out[..., c] += weight * ndi.map_coordinates(s[..., c], [i, j], order=1, mode="grid-wrap")
    a, hs, sx, sy, fl, var = out[..., :3], out[..., 3], out[..., 4], out[..., 5], out[..., 6], out[..., 7]
    rough = rough_of(spec, hs) * (1 - 0.45 * wet)
    rough = np.sqrt(np.clip(rough ** 2 + np.clip(var - sx ** 2 - sy ** 2, 0, 1) * 0.5, 0, 1)) * (1 - 0.72 * fl)
    a = a * (1 - 0.40 * wet)
    sx, sy = sx * (1 - 0.9 * fl), sy * (1 - 0.9 * fl)
    P = np.stack([px, -pz, np.zeros_like(px)], -1)
    V = np.array([0, 0, eye], F) - P
    V /= np.linalg.norm(V, axis=-1, keepdims=True) + 1e-6
    img = np.zeros((hh, w, 3), F)
    for pos, col in (((-3.2, -9.0, 6.5), (150, 118, 72)), ((3.6, -21.0, 7.0), (170, 160, 142)), ((0.8, -30.0, 0.8), (22, 4, 2))):
        Lv = np.array(pos, F) - P
        r2 = (Lv ** 2).sum(-1, keepdims=True)
        img += shade(a, sx, sy, rough, Lv / np.sqrt(r2), V, np.array(col, F) / r2, np.array([0.010, 0.012, 0.016], F))
    img = np.where(hit[..., None], img, 0.004)
    img = img.reshape(H, ss, W, ss, 3).mean((1, 3)) * 2.2
    img = img * (1 + img / 6) / (1 + img)
    return Image.fromarray((srgb(img) * 255).astype(np.uint8))


def row(name, city, s):
    spec, alb, h = load(name, city)
    im = Image.new("RGB", (s * 4 + 18, s + 16), (24, 24, 24))
    tex = Image.fromarray((srgb(alb) * 255).astype(np.uint8))
    third = tex.resize((s // 3 + 1, s // 3 + 1), Image.LANCZOS)
    for i in range(9):
        im.paste(third, (i % 3 * (s // 3), i // 3 * (s // 3)))
    im.paste(Image.fromarray((srgb(alb[:s, :s]) * 255).astype(np.uint8)), (s + 6, 0))
    im.paste(flat_view(spec, alb, h, s, 0.5), (2 * s + 12, 0))
    last = grazing(spec, alb, h, s, s) if name in GROUND else flat_view(spec, alb, h, s, 2, (0.9, 0.25, 0.25))
    im.paste(last, (3 * s + 18, 0))
    ImageDraw.Draw(im).text((4, s + 2), f"{name}  {spec['metres']} m  {spec['heightMm']} mm  mean {spec['mean']}", fill=(255, 255, 255))
    return im


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("names", nargs="+")
    ap.add_argument("--size", type=int, default=480)
    ap.add_argument("--city", type=type(CITY), default=CITY)
    a = ap.parse_args()
    rows = [row(n, a.city, a.size) for n in a.names]
    im = Image.new("RGB", (rows[0].width, sum(r.height for r in rows)))
    y = 0
    for r in rows:
        im.paste(r, (0, y))
        y += r.height
    im.save(a.out, quality=92)


if __name__ == "__main__":
    main()
