"""Top-down pictures of the bake, for looking at."""
from __future__ import annotations
import numpy as np
import shapely
from PIL import Image, ImageDraw


class Canvas:
    def __init__(self, x0, z0, x1, z1, scale, bg=(236, 234, 228), ss=2):
        self.b = (x0, z0, x1, z1); self.s = scale * ss; self.ss = ss
        self.im = Image.new("RGB", (int((x1 - x0) * self.s), int((z1 - z0) * self.s)), bg); self.d = ImageDraw.Draw(self.im, "RGBA")
        self.box = shapely.box(*self.b)

    def _p(self, c): return [((x - self.b[0]) * self.s, (z - self.b[1]) * self.s) for x, z in np.asarray(c)[:, :2]]

    def poly(self, g, fill=None, outline=None, width=1):
        if g is None or g.is_empty: return
        g = shapely.intersection(g if g.is_valid else shapely.make_valid(g), self.box)
        for p in shapely.get_parts(g):
            if p.geom_type != "Polygon" or p.is_empty or p.area < 1e-3: continue
            if fill is not None:
                if p.interiors:
                    m = Image.new("L", self.im.size, 0); md = ImageDraw.Draw(m); md.polygon(self._p(p.exterior.coords), fill=255)
                    for r in p.interiors: md.polygon(self._p(r.coords), fill=0)
                    self.im.paste(Image.new("RGB", self.im.size, fill[:3]), mask=m if len(fill) == 3 else m.point(lambda v, a=fill[3]: v * a // 255))
                else: self.d.polygon(self._p(p.exterior.coords), fill=fill)
            if outline is not None:
                for r in (p.exterior, *p.interiors): self.d.line(self._p(r.coords), fill=outline, width=width * self.ss)

    def line(self, c, fill, width=1):
        c = np.asarray(c)
        if len(c) > 1: self.d.line(self._p(c), fill=fill, width=max(1, int(width * self.ss)))

    def dot(self, x, z, r, fill):
        a, b = (x - self.b[0]) * self.s, (z - self.b[1]) * self.s; r *= self.ss
        self.d.ellipse([a - r, b - r, a + r, b + r], fill=fill)

    def text(self, x, z, s, fill=(0, 0, 0)): self.d.text(((x - self.b[0]) * self.s, (z - self.b[1]) * self.s), s, fill=fill)

    def save(self, path): self.im.resize((self.im.width // self.ss, self.im.height // self.ss), Image.LANCZOS).save(path)
