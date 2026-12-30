"""Top-down pictures drawn from the shipped files only, so what you see is what the game gets.

python -m bake.preview --at 529606,180640 --size 260 --scale 5 --out /tmp/x.png [--show ground,marks,buildings,props,trees,lanes,names,solids]
`--at` is an easting and northing. Several `--at` values draw side by side processes, one picture each (`--out` gets a number).
"""
from __future__ import annotations
import argparse, gzip, json, math, struct
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from .common import OUT, TILE
from .tiles import MARKS, MAT, PROPS, ROOFS, SHOPS, SPECIES, STYLES

COL = {0: (74, 76, 82), 1: (128, 62, 58), 2: (62, 92, 128), 3: (196, 190, 180), 4: (132, 122, 112), 5: (212, 200, 178), 6: (126, 158, 96), 7: (200, 180, 140), 8: (92, 132, 164), 9: (160, 160, 160), 10: (178, 172, 160)}
STYLE = {"georgian-brick": (176, 142, 104), "georgian-stucco": (232, 226, 208), "victorian-brick": (170, 96, 74), "victorian-stucco": (226, 214, 190), "mansion-block": (186, 84, 66), "portland-commercial": (214, 208, 192), "edwardian-baroque": (204, 192, 160), "warehouse": (150, 104, 72), "interwar-stone": (198, 194, 182),
         "estate-brick": (158, 116, 96), "postwar-concrete": (150, 150, 146), "postwar-office": (164, 174, 178), "glass-tower": (110, 160, 190), "modern-glass": (140, 184, 200), "modern-brick": (186, 134, 108), "mews": (206, 170, 130), "pub": (70, 120, 84), "church": (160, 140, 180), "station": (130, 130, 170), "industrial": (140, 130, 116), "landmark": (232, 196, 96)}
PROP = {"lamp": (255, 214, 60), "lamp-ornate": (255, 170, 40), "signal": (230, 40, 40), "signal-ped": (40, 200, 90), "belisha": (255, 140, 0), "bollard": (20, 20, 20), "phonebox": (210, 0, 0), "pillarbox": (170, 0, 0), "bin": (60, 60, 60), "bench": (120, 80, 40), "bus-stop": (200, 0, 60), "bus-shelter": (200, 0, 60), "cycle-dock": (0, 120, 220), "cycle-rack": (0, 160, 200),
        "cab-shelter": (0, 120, 60), "cab-rank": (255, 120, 0), "speed-camera": (255, 230, 0), "railing": (10, 10, 10), "tube-entrance": (0, 60, 200), "statue": (120, 120, 140), "fountain": (90, 170, 230), "scaffold": (200, 160, 60), "binbags": (40, 40, 60), "aboard": (160, 100, 40), "planter": (60, 130, 60), "parked-car": (60, 70, 90), "parked-van": (235, 235, 240), "kiosk": (150, 90, 150), "clock": (90, 90, 120), "flagpole": (180, 180, 180)}


class Reader:
    def __init__(self, path: Path):
        b = path.read_bytes(); self.size = len(b); b = gzip.decompress(b); assert b[:4] == b"BLT1"; n = struct.unpack("<I", b[4:8])[0]; self.head = json.loads(b[8:8 + n]); self.body = np.frombuffer(b, np.uint8, offset=8 + n)

    def __call__(self, name) -> np.ndarray:
        if name not in self.head["arrays"]: return np.zeros(0)
        at, n, w, stride, scale = self.head["arrays"][name]; v = np.zeros(n, np.int64)
        for k in range(w): v |= self.body[at + k * n:at + (k + 1) * n].astype(np.int64) << (8 * k)
        v = (v >> 1) ^ -(v & 1)
        if stride and n: m = -(-n // stride); q = np.zeros(m * stride, np.int64); q[:n] = v; v = np.cumsum(q.reshape(m, stride), 0).ravel()[:n]
        return v * scale if scale else v

    def lines(self, name, size=3):
        n = self(name + "n").astype(int); p = self(name).reshape(-1, size); return np.split(p, np.cumsum(n)[:-1]) if len(n) else []


def corners(back):
    """Undo the numbering of corners: 0 is the next new one, k is the one k places before it."""
    b = back.astype(np.int64); return np.cumsum(np.r_[0, b[:-1] == 0]) - b


class View:
    def __init__(self, e, n, size, scale, ss=2):
        self.x0, self.z0 = e - 530000 - size / 2, 180000 - n - size / 2; self.size, self.ss, self.s = size, ss, scale * ss; self.im = Image.new("RGB", (int(size * self.s),) * 2, (120, 0, 120)); self.d = ImageDraw.Draw(self.im, "RGBA")
        i0, j0 = int(self.x0 // TILE), int(self.z0 // TILE); i1, j1 = int((self.x0 + size) // TILE), int((self.z0 + size) // TILE); self.tiles = [(i, j, Reader(p)) for i in range(i0, i1 + 1) for j in range(j0, j1 + 1) if (p := OUT / "tiles" / f"{i}_{j}.blt").exists()]

    def P(self, xz): q = (np.asarray(xz, float) - [self.x0, self.z0]) * self.s; return [tuple(v) for v in q.tolist()]
    def line(self, xz, col, w=1.0): len(xz) > 1 and self.d.line(self.P(xz), fill=col, width=max(1, round(w * self.ss)))
    def dot(self, x, z, r, col, out=None): a, b = self.P([[x, z]])[0]; self.d.ellipse([a - r, b - r, a + r, b + r], fill=col, outline=out)

    def ground(self):
        for i, j, t in self.tiles:
            x, z, m = t("gx") / 100 + i * TILE, t("gz") / 100 + j * TILE, t("gm"); tri = corners(t("gb")).reshape(-1, 3); p = np.stack([x, z], 1); tri = tri[np.argsort(np.round(t("gy")[tri].max(1) / 100), kind="stable")]  # lowest first, so a bridge covers what it crosses
            for a in tri:
                if m[a[0]] < 16: self.d.polygon(self.P(p[a]), fill=COL[int(m[a[0]])])
            for k in t.lines("kerb"): self.line(k[:, [0, 2]] / 100 + [i * TILE, j * TILE], (40, 40, 40), 0.8)

    def marks(self):
        for i, j, t in self.tiles:
            for k, w, l in zip(t("markk").astype(int), t("markw"), t.lines("mark")):
                kind = MARKS[k]; p = l[:, [0, 2]] / 100 + [i * TILE, j * TILE]; col = (240, 200, 40) if "yellow" in kind or kind == "box" else (210, 40, 40) if "red" in kind else (245, 245, 245)
                if kind == "zebra":
                    a, b = p[0], p[-1]; L = np.hypot(*(b - a)); u = (b - a) / max(L, 0.1); n = max(2, int(L / 1.2))
                    for q in range(n): c = a + u * (q + 0.25) * L / n; e = c + u * 0.5 * L / n; o = np.array([-u[1], u[0]]) * w / 2; self.d.polygon(self.P([c - o, e - o, e + o, c + o]), fill=col)
                elif kind == "arrow": self.line(p, col, 1.4); self.dot(*p[-1], 2 * self.ss, col)
                else: self.line(p, col, max(0.7, w * self.s / self.ss * 0.9))

    def buildings(self):
        for i, j, t in self.tiles:
            nr, n, pts, kinds = t("br").astype(int), t("bn").astype(int), t("bp").reshape(-1, 2) / 100 + [i * TILE, j * TILE], t("be"); h, s = t("bh").reshape(-1, 3), t("bs").reshape(-1, 3).astype(int); r = p = e = 0; names = t.head["names"]; boxes = []
            for b in range(len(nr)):
                rings = []
                for _ in range(nr[b]): rings.append(pts[p:p + n[r]]); p += n[r]; r += 1
                tall = h[b][1] - h[b][0]; f = 0.72 + min(tall, 60) / 60 * 0.4; c = tuple(int(min(255, v * f)) for v in STYLE[STYLES[s[b][2]]]); self.d.polygon(self.P(rings[0]), fill=c)
                for q in rings[1:]: self.d.polygon(self.P(q), fill=COL[10])
                o = rings[0]
                for k in range(len(o)): kd = int(kinds[e + k]); self.line([o[k], o[(k + 1) % len(o)]], [(20, 60, 200), (90, 80, 70), (120, 60, 140), (60, 130, 120), (170, 90, 30)][kd], 1.4 if kd == 0 else 0.6)
                e += len(o); boxes.append(o)
            for b, sh, (a, z) in zip(t("sb").astype(int), t("se").reshape(-1, 3).astype(int), t("sx").reshape(-1, 2)):
                o = boxes[b]; q, w = o[sh[0]], o[(sh[0] + 1) % len(o)]; u = (w - q) / max(0.01, np.hypot(*(w - q))); self.line([q + u * a, q + u * z], (230, 30, 160) if sh[2] else (240, 160, 210), 2.2)
                if self.s / self.ss >= 6 and sh[2]: m = q + u * (a + z) / 2; self.d.text(self.P([m])[0], names[sh[2]][:22], fill=(60, 0, 60), font=FONT)

    def props(self):
        for i, j, t in self.tiles:
            p = t("pp").reshape(-1, 3) / 100 + [i * TILE, 0, j * TILE]
            for k, q, h, L in zip(t("pk").astype(int), p, t("pd"), t("pl")):
                kind = PROPS[k]; c = PROP.get(kind, (255, 0, 255)); f = np.array([math.sin(h), -math.cos(h)]); s = np.array([-f[1], f[0]]); o = q[[0, 2]]
                if kind.startswith("parked"): a, b = (2.7, 1.0) if kind == "parked-van" else (2.2, 0.9); self.d.polygon(self.P([o + f * a + s * b, o + f * a - s * b, o - f * a - s * b, o - f * a + s * b]), fill=c, outline=(20, 20, 20))
                elif L and kind in ("railing", "cycle-dock", "cycle-rack", "scaffold", "cab-shelter"): self.line([o - s * L / 2, o + s * L / 2], c, 1.6 if kind != "cab-shelter" else 6)
                else: self.dot(*o, (1.6 if kind in ("bollard", "bin") else 2.4) * self.ss, c, (20, 20, 20))
                if kind == "signal": self.line([o, o + f * 2.2], c, 1)
            for q, sp in zip(t("tp").reshape(-1, 3) / 100 + [i * TILE, 0, j * TILE], t("ts").reshape(-1, 3)): r = sp[1] / 10 * self.s; self.dot(q[0], q[2], r, (50, 110, 40, 90), (40, 90, 30, 160)); self.dot(q[0], q[2], 1.5 * self.ss, (70, 50, 30))
            for q in t("lp").reshape(-1, 3) / 100 + [i * TILE, 0, j * TILE]: self.dot(q[0], q[2], 2.4 * self.ss, (255, 240, 150, 160))
            if self.s / self.ss >= 4:
                for q, h, n in zip(t("np").reshape(-1, 3) / 100 + [i * TILE, 0, j * TILE], t("nd"), t("nn").reshape(-1, 3).astype(int)): a = self.P([[q[0], q[2]]])[0]; self.d.text(a, t.head["names"][n[0]], fill=(0, 0, 160), font=FONT); self.line([[q[0], q[2]], [q[0] + math.sin(h) * 1.5, q[2] - math.cos(h) * 1.5]], (0, 0, 200), 1.5)

    def turns(self, s, info):
        """Paths through junctions near the picture, worked out from the lanes they join, as the game does on loading."""
        from .lanes import arclen, at_s, bezier
        L = [p[:, [0, 2]] for p in s.lines("lanep")]; x0, z0, r = self.x0 - 40, self.z0 - 40, self.size + 80
        def aim(p, end): t = arclen(p); d = p[-1] - at_s(p, t, max(0.0, t[-1] - 0.7)) if end else at_s(p, t, min(0.7, t[-1])) - p[0]; return d / max(1e-9, float(np.hypot(*d)))
        for (a, b), q in zip(s("link").reshape(-1, 2).astype(int), info):
            e = L[a][-1]
            if x0 < e[0] < x0 + r and z0 < e[1] < z0 + r: yield bezier(e, aim(L[a], True), L[b][0], aim(L[b], False), ("straight", "left", "right", "uturn")[q[0]]), q

    def sim(self, what):
        if not {"lanes", "solids", "names"} & set(what): return
        s = Reader(OUT / "sim.blt"); near = lambda p: p[:, 0].max() > self.x0 and p[:, 0].min() < self.x0 + self.size and p[:, 1].max() > self.z0 and p[:, 1].min() < self.z0 + self.size
        f = s("edgef").astype(int); ln = s("lane").reshape(-1, 2).astype(int)
        if "solids" in what:
            for p in s.lines("solid", 2): near(p) and self.line(np.r_[p, p[:1]], (255, 0, 0), 1)
        if "lanes" in what:
            col = {0: (120, 235, 120), 1: (90, 190, 255), 2: (255, 150, 110), 3: (255, 60, 255)}; info = s("linki").reshape(-1, 4).astype(int)
            if s.head["arrays"].get("linkpn"): paths = ((p[:, [0, 2]], q) for p, q in zip(s.lines("linkp"), info))
            else: paths = self.turns(s, info)
            for p, q in paths: near(p) and self.line(p, col[q[0]] if q[3] & 1 else (90, 60, 60), 0.8)
            for p, (e, v) in zip(s.lines("lanep"), ln):
                p = p[:, [0, 2]]
                if not near(p): continue
                ok = f[e] >> (5 if v & 2 else 3) & 1; car = f[e] >> (6 if v & 2 else 4) & 1; self.line(p, (255, 220, 40) if v & 1 else (255, 255, 255) if car else (255, 170, 60) if ok else (150, 80, 80), 1.3); a = p[len(p) // 2 - 1]; b = p[len(p) // 2]; m = (a + b) / 2; u = (b - a) / max(0.01, np.hypot(*(b - a))); w = np.array([-u[1], u[0]]); self.d.polygon(self.P([m + u * 1.4, m - u * 0.8 + w * 0.8, m - u * 0.8 - w * 0.8]), fill=(255, 255, 255)); self.dot(*p[-1], 1.8 * self.ss, (255, 90, 0))
        if "names" in what:
            nm = s.head["names"]; ei = s("edgei").reshape(-1, 8).astype(int)
            for p, e in zip(s.lines("edgep"), ei): m = p[len(p) // 2]; near(p[:, [0, 2]]) and e[0] and len(p) > 1 and np.hypot(*(p[-1] - p[0])[[0, 2]]) > 30 and self.d.text(self.P([[m[0], m[2]]])[0], nm[e[0]], fill=(0, 0, 0), font=FONT, stroke_width=self.ss, stroke_fill=(255, 255, 255))
            for q in s.head["places"]: a = self.P([[q["stop"][0], q["stop"][2]]])[0]; self.d.regular_polygon((*a, 7 * self.ss), 3, rotation=-math.degrees(q["stop"][3]), fill=(255, 0, 200), outline=(0, 0, 0)); self.d.text((a[0] + 8 * self.ss, a[1]), q["id"], fill=(170, 0, 120), font=FONT, stroke_width=self.ss, stroke_fill=(255, 255, 255))

    def save(self, path): self.im.resize((self.im.width // self.ss,) * 2, Image.LANCZOS).save(path)


def font(px):
    for p in ("/System/Library/Fonts/Helvetica.ttc", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        try: return ImageFont.truetype(p, px)
        except OSError: pass
    return ImageFont.load_default()


FONT = font(20)


def draw(at, a, out):
    e, n = map(float, at.split(",")); v = View(e, n, a.size, a.scale); show = a.show.split(",")
    for k in ("ground", "marks", "buildings", "props"): k in show and getattr(v, k)()
    v.sim(show); v.save(out); print(out)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--at", action="append", required=True); ap.add_argument("--size", type=float, default=260); ap.add_argument("--scale", type=float, default=5); ap.add_argument("--out", default="/tmp/map.png"); ap.add_argument("--show", default="ground,marks,buildings,props,lanes,names"); a = ap.parse_args()
    import multiprocessing as mp
    jobs = [mp.get_context("fork").Process(target=draw, args=(at, a, a.out if len(a.at) == 1 else a.out.replace(".png", f"_{k}.png"))) for k, at in enumerate(a.at)]
    [j.start() for j in jobs]; [j.join() for j in jobs]
