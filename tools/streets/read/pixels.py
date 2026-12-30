"""Image operations in street metres. All sampling uses the plain, unlabelled photos."""
from statistics import median

import numpy as np
from PIL import Image


def colour(samples, gain=1):
    """Median in the dominant colour cluster. Reject black holes, glints and bright signs."""
    a = samples.reshape(-1, 3)
    a = a[::max(1, len(a) // 12000)]
    a = a[(a.max(1) > 14) & (a.min(1) < 246)]
    if len(a) < 6:
        return None
    bins = (a // 32).astype(np.int32) @ np.array([64, 8, 1])
    centre = np.median(a[bins == np.bincount(bins).argmax()], axis=0)
    typical = a[np.abs(a - centre).max(axis=1) < 38]
    rgb = np.clip(np.rint(np.median(typical, axis=0) * gain), 0, 255)
    return "#" + "".join(f"{int(c):02x}" for c in rgb)


class Photo:
    def __init__(self, folder, meta):
        self.ppm = meta["ppm"]
        self.margin = meta.get("margin", 1)
        self.gppm = meta.get("groundPpm", self.ppm)
        with Image.open(folder / "flat.jpg") as im:
            self.rgb = np.asarray(im.convert("RGB"))
            self.gray = np.asarray(im.convert("L"))
        with Image.open(folder / "ground.jpg") as im:
            self.ground = np.asarray(im.convert("RGB"))
        # `photos` balances each contributing camera separately before blending.
        # A second correction would brighten sunlit brick and unduly lift deep shadows.
        self.gain = 1
        used = [p for p in meta.get("pictures",[]) if p.get("pixels",True) and p.get("flat",True)]
        calibrated = [p for p in used if p.get("balance",{}).get("applied") and not p.get("sunLikely")]
        self.colour_sure = round(min(meta.get("sure",0), .3 + .65*len(calibrated)/max(1,len(used))),3)

    def box(self, l, b, r, t, ground=False):
        p, a = (self.gppm, self.ground) if ground else (self.ppm, self.rgb)
        return (slice(max(0, len(a) - round(t*p)), max(0, len(a) - round(b*p))),
                slice(max(0, round((l+self.margin)*p)), max(0, round((r+self.margin)*p))))

    def sample(self, *rect, ground=False):
        return colour((self.ground if ground else self.rgb)[self.box(*rect, ground=ground)], self.gain)

    def wall(self, l, r, bottom, top, floors, patch, bands, ground=None):
        mask = np.zeros(self.gray.shape, bool)
        single_storey = not floors and ground is not None
        if single_storey:
            # A single-storey wall has no upper brickwork. Look on the solid piers beside
            # the shop, excluding unreadable units as well as the ones we can name.
            mask[self.box(l+.12, .55, r-.12, top-.18)] = True
            for unit in ground["shops"]:
                mask[self.box(unit["left"]-.12, 0, unit["right"]+.12, top)] = False
            for group in ground["entrances"]:
                for x in group["centres"]:
                    pad = group["w"]/2+.14
                    mask[self.box(x-pad, 0, x+pad, top)] = False
        else:
            mask[self.box(l+.12, bottom+.12, r-.12, top-.18)] = True
        for floor in floors:
            for w in floor["windows"]:
                x, width = w["x"], w["w"] / 2 + .14
                mask[self.box(x-width, w["y0"]-.15, x+width, w["y1"]+.15)] = False
        for band in bands:
            mask[self.box(l, band["y"]-.12, r, band["y"]+band["h"]+.12)] = False
        a = self.rgb[::3, ::3][mask[::3, ::3]]
        if len(patch) == 2:
            x, y = patch
            if l < x < r and 0 < y < top:
                k = self.box(x-.18, y-.18, x+.18, y+.18)
                # A model point that fell in a window must not turn the entire wall into glass.
                p = self.rgb[k][mask[k]] if len(a) > 50 or single_storey else self.rgb[k].reshape(-1, 3)
                if len(p):
                    a = np.vstack([a, np.tile(p, (min(10, 1 + len(a)//(6*len(p))), 1))])
        return colour(a, self.gain)

    def edge(self, pos, lo, hi, horizontal=False, radius=.28):
        """Pick a supported line, favouring nearby edges over a stronger distant mullion."""
        p = self.ppm
        im = self.gray
        if horizontal:
            im = im[::-1, :].T
            lo, hi = lo + self.margin, hi + self.margin
        else:
            im = im[::-1]
        origin = 0 if horizontal else self.margin
        start = max(0, round((pos + origin - radius) * p) - 2)
        stop = round((pos + origin + radius) * p) + 3
        a = im[max(0, round(lo*p)):max(0, round(hi*p)), start:stop]
        if a.shape[0] < 5 or a.shape[1] < 5:
            return pos, 0
        a = a.astype(np.float32)
        grad = np.abs(a[:, 3:] - a[:, :-3])
        grad[(a[:, 3:] < 6) | (a[:, :-3] < 6)] = 0
        support = (grad > 13).mean(axis=0)
        score = np.minimum(grad, 90).mean(axis=0) * support
        line = (np.arange(len(score)) + start + 2) / p - origin
        merit = score / (1 + 2 * ((line - pos) / radius)**2)
        i = int(merit.argmax())
        if merit[i] < 5 or support[i] < .37 or abs(line[i] - pos) > radius:
            return pos, 0
        return round(float(line[i]), 2), float(score[i])

    def frame(self, w):
        x, y, d = w["x"], w["y0"], w["w"]/2
        k = [self.rgb[self.box(side-.055, y+.08, side+.055, w["y1"]-.08)].reshape(-1, 3)
             for side in [x-d+.055, x+d-.055]]
        return colour(np.vstack(k), self.gain)

    def row(self, groups, left, right, bottom, top):
        result = []
        for group in groups:
            w, y0, y1 = group["w"], group["sill"], group["head"]
            centres = group["centres"]
            if not centres:
                continue
            bounds = []
            for x in centres:
                l, r = x-w/2, x+w/2
                pad = (y1-y0)*.13
                dx = min(.28, .24*w)
                a = self.edge(l, y0+pad, y1-pad, radius=dx)[0]
                b = self.edge(r, y0+pad, y1-pad, radius=dx)[0]
                c = self.edge(y0, l+.08*w, r-.08*w, True)[0]
                d = self.edge(y1, l+.08*w, r-.08*w, True)[0]
                bounds.append((a, b, c, d))
            # Equal openings share dimensions even behind street furniture.
            width = round(median(b-a for a, b, _, _ in bounds), 2)
            sill = round(median(c for _, _, c, _ in bounds), 2)
            head = round(median(d for _, _, _, d in bounds), 2)
            if not bottom <= sill < head <= top or head-sill < .25:
                sill, head = y0, y1
            for x, (a, b, _, _) in zip(centres, bounds):
                item = dict(x=round((a+b)/2, 2), w=width, y0=sill, y1=head, kind=group["kind"])
                if group["arch"]:
                    item["head"] = group["arch"]
                if len(group["panes"]) == 2 and all(0 < n <= 50 for n in group["panes"]):
                    item["panes"] = group["panes"]
                result.append((item, x, w))
        # Fall back to the original measured row if snapping caused a collision.
        if not disjoint([o for o, _, _ in result], left, right):
            for o, x, w in result:
                o.update(x=x, w=w)
        for o, _, _ in result:
            if frame := self.frame(o):
                o["frame"] = frame
        return sorted([o for o, _, _ in result], key=lambda w: w["x"])


def disjoint(windows, left, right):
    for w in sorted(windows, key=lambda w: w["x"]):
        if w["w"] <= 0 or w["x"] - w["w"]/2 < left - .0001:
            return False
        left = w["x"] + w["w"]/2
    return left <= right + .0001
