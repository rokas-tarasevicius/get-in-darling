"""Sample the mosaic across mapped kerbs. Publish only well-observed, registered lengths."""
import json
import math
from functools import lru_cache

import cv2
import numpy as np
import shapely as sh

from mosaic import OUT, PPM, SIDE, SIZE
from source import WORK, write
from survey import read_kerbs

# Profile columns from 2.4 m inside the carriageway to 2 m onto the footway.
OFF = np.arange(-60, 51, dtype=np.float32)/PPM


@lru_cache(maxsize=32)
def patch(i, j):
    path = OUT / f"{i//16}_{j//16}" / f"{i}_{j}.png"
    if not path.exists():
        return None
    return cv2.imread(str(path), cv2.IMREAD_UNCHANGED)


def profile(i, j, a, b):
    length = np.linalg.norm(b-a)
    d = (b-a)/length
    n = np.array([-d[1], d[0]])
    s = np.linspace(.05, length-.05, max(2, round(length*10)))
    field = a + s[:, None, None]*d + OFF[None, :, None]*n
    u, v = np.floor((field-[SIDE*i, SIDE*j])*PPM).astype(int).transpose(2, 0, 1)
    values = np.zeros((*u.shape, 4), np.uint8)
    for di in range(u.min()//SIZE, u.max()//SIZE+1):
        for dj in range(v.min()//SIZE, v.max()//SIZE+1):
            data = patch(i+di, j+dj)
            if data is not None:
                mask = (u//SIZE == di) & (v//SIZE == dj)
                values[mask] = data[v[mask] % SIZE, u[mask] % SIZE]
    return values, n


def bands(profile):
    """Find sustained red or yellow paint. Two stripes must have bare asphalt between them."""
    blue, green, red, count = np.moveaxis(profile.astype(np.float32), 2, 0)
    valid = count > 0
    on_road = (OFF >= -.8) & (OFF < .05)
    yellow = (green > blue+12) & (red > blue+18) & (red > 92) & (green > red*.68)
    crimson = (red > green*1.4) & (red > blue*1.35) & (red > 70)
    for colour, paint in (("yellow", yellow), ("red", crimson)):
        hit = np.mean(valid & paint, axis=0)*on_road
        peaks = np.flatnonzero(hit > .56)
        if len(peaks) == 0:
            continue
        groups = np.split(peaks, np.flatnonzero(np.diff(peaks) > 1)+1)
        if len(groups) > 2 or any(len(g) > 4 for g in groups):
            continue
        centres = [float(np.average(OFF[g], weights=hit[g])) for g in groups]
        if len(groups) == 2:
            if not .105 < centres[1]-centres[0] < .245:
                continue
            if np.min(hit[groups[0][-1]:groups[1][0]+1]) > .38:
                continue
        elif np.mean(valid[:, on_road]) < .89 or np.max(hit) < .78 or len(groups[0]) > 3:
            continue
        return ("double-" if len(groups) == 2 else "single-")+colour, float(np.mean(centres)), float(np.max(hit))
    return None


def surface(rgb, mask):
    """Keep material leads with their measured swatch. Stone species needs human confirmation."""
    pixels = rgb[mask]
    if len(pixels) < mask.size*.65:
        return None
    b, g, r = np.median(pixels, axis=0)
    grey = cv2.cvtColor(rgb, cv2.COLOR_BGR2GRAY)
    # Transverse mortar joints recur across a strip. Exclude edges against missing pixels.
    good = mask[:-1] & mask[1:]
    edges = (cv2.absdiff(grey[:-1], grey[1:]) > 15) & good
    peaks = np.flatnonzero(edges.mean(axis=1) > .38)
    gaps = np.diff(peaks)*.1
    spacing = np.median(gaps) if len(gaps) >= 3 else 0
    roughness = float(np.median(np.abs(pixels.astype(float)-[b, g, r])))
    kind = "unknown"
    if .1 <= spacing <= .3:
        kind = "brick" if r > b*1.23 else "setts"
    elif .35 <= spacing <= 1.2:
        kind = "slabs"
    elif not spacing and roughness < 11 and max(b, g, r) < 126 and max(b, g, r)-min(b, g, r) < 18:
        kind = "asphalt"
    return dict(kind=kind, colour="#%02x%02x%02x" % (round(r), round(g), round(b)), spread=round(roughness, 1))


def observe(i, j, a, b):
    data, normal = profile(i, j, a, b)
    valid = data[:, :, 3] > 0
    if valid.mean() < .18:
        return None
    # A kerb casts a continuous shadow and has a bright arris. Search only in a narrow band.
    grey = cv2.cvtColor(data[:, :, :3], cv2.COLOR_BGR2GRAY).astype(float)
    edge = np.abs(np.diff(grey, axis=1))*(valid[:, :-1] & valid[:, 1:])
    strength = np.median(edge, axis=0)*(np.abs(OFF[:-1]) < .24)
    k = int(np.argmax(strength))
    obs = dict(pts=np.round([a, b], 2).tolist(), coverage=round(float(valid.mean()), 3))
    if strength[k] >= 9:
        obs["kerb"] = np.round([a+normal*OFF[k], b+normal*OFF[k]], 2).tolist()
    for name, lo, hi in (("road", -2.35, -.9), ("foot", .45, 2)):
        cols = (OFF >= lo) & (OFF <= hi)
        swatch = surface(np.ascontiguousarray(data[:, cols, :3]), valid[:, cols])
        if swatch:
            obs[name] = swatch
    paint = bands(data)
    if paint:
        kind, offset, score = paint
        obs["paint"] = dict(kind=kind, pts=np.round([a+normal*offset, b+normal*offset], 2).tolist(),
                            width=.075, replace=.47, support=round(score, 3))
    return obs


def run():
    tree = read_kerbs()
    for folder in sorted(p for p in OUT.iterdir() if p.is_dir()):
        cells = sorted(folder.glob("*.json"))
        dest = WORK / "measured" / (folder.name+".json")
        if dest.exists() and all(f.stat().st_mtime < dest.stat().st_mtime for f in cells):
            continue
        items = []
        for cell in cells:
            meta = json.loads(cell.read_text())
            if meta["coverage"] < .05:
                continue
            i, j = meta["x"]//SIDE, meta["z"]//SIDE
            box = sh.box(i*SIDE, j*SIDE, (i+1)*SIDE, (j+1)*SIDE)
            confidence = sum(p["sure"] >= .5 for p in meta["pictures"])
            for idx in sorted(tree.query(box)):
                line = tree.geometries[idx].intersection(box)
                if line.length < 1.6:
                    continue
                for part in range(math.ceil(line.length/5)):
                    a, b = [np.array(line.interpolate(t/math.ceil(line.length/5), normalized=True).coords[0]) for t in (part, part+1)]
                    mid = (a+b)/2
                    if math.floor(mid[0]/SIDE) != i or math.floor(mid[1]/SIDE) != j:
                        continue
                    obs = observe(i, j, a, b)
                    if obs:
                        obs.update(cell=cell.stem, registered=confidence)
                        items.append(obs)
        write(dest, dict(v=1, tile=folder.name, items=items))
        print(folder.name, len(items), "observed kerb spans", sum("paint" in p for p in items), "painted", flush=True)


if __name__ == "__main__":
    run()
