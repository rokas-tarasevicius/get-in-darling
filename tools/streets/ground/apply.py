"""Optional, offline-only Street pass. No network or dependency on the photo environment."""
from collections import Counter, defaultdict
import json
import math
from pathlib import Path

import numpy as np
import shapely as sh

# Numbering from furniture-a-street.ts. Never display a different restriction as a fallback.
SIGNS = {
    "regulatory--no-entry": ("NO ENTRY", 0), "regulatory--no-left-turn": ("NO LEFT TURN", 1),
    "regulatory--one-way-straight": ("ONE WAY", 2), "regulatory--maximum-speed-limit-20": ("20", 3),
    "object--traffic-sign--information-parking": ("PARKING", 4),
    "regulatory--parking": ("PARKING", 4),
    "regulatory--loading-only": ("LOADING ONLY", 6),
}
SHAPES = {  # collision radius, height, distance to the carriageway
    "bollard": (.12, 1.05, .33), "sign-post": (.05, 3, .4), "lamp": (.10, 6, .5),
    "signal": (.09, 3.2, .48), "signal-ped": (.09, 3, .48), "bin": (.27, 1.1, .52),
    "tree": (.21, 4, .58), "bench": (.4, .95, .85), "phonebox": (.48, 2.4, .72),
    "pillarbox": (.24, 1.6, .5), "cycle-rack": (.48, 1, 1.1), "planter": (.48, .9, .8),
    "hoarding": (.25, 2.4, .7), "scaffold": (.32, 3, .95), "roadworks": (.3, 1, .65),
    "binbags": (.25, .6, .6), "aboard": (.36, 1.1, .6),
}
MATCH = {"tree": 3.2, "lamp": 7, "sign-post": 3, "signal": 3.5, "signal-ped": 3,
         "cycle-rack": 4, "phonebox": 2.5, "pillarbox": 2.5, "bench": 2.4}
ARROWS = {"straight": "S", "right": "R", "left": "L", "split-left-or-straight": "LS",
          "split-right-or-straight": "SR", "split-left-or-right": "LR"}


def location(p):
    return p["x"], p["z"]


def cell(x, z):
    return math.floor(x/8), math.floor(z/8)


class Nearby:
    """Mutable 8 m buckets shared across all tile boundaries."""
    def __init__(self):
        self.cells = defaultdict(dict)

    def add(self, p):
        self.cells[cell(*location(p))][id(p)] = p

    def remove(self, p):
        del self.cells[cell(*location(p))][id(p)]

    def near(self, x, z, radius):
        i, j = cell(x, z)
        n = math.ceil(radius/8)
        for a in range(i-n, i+n+1):
            for b in range(j-n, j+n+1):
                for q in self.cells.get((a, b), {}).values():
                    d = (q["x"]-x)**2+(q["z"]-z)**2
                    if d <= radius**2:
                        yield d, q


def read(path, section):
    for file in sorted((Path(path) / section).glob("*.json")):
        doc = json.loads(file.read_text())
        if doc["v"] != 1:
            raise ValueError(f"Unsupported ground survey version in {file.name}")
        yield from doc["items"]


def family(p):
    return "lamp" if p.get("kind") == "lamp-ornate" else p.get("kind", "tree")


class Furniture:
    def __init__(self, st):
        self.st = st
        self.index = Nearby()
        self.retired, self.placed = set(), set()
        self.solid = defaultdict(list)
        self.lights = {}
        for solid in st.solids:
            self.solid[solid[1:3]].append(solid)
        for p in st.props + st.trees:
            self.index.add(p)
        for q in st.lamps:
            self.lights[tuple(round(n, 3) for n in location(q))] = q

    def retire(self, old):
        self.retired.add(id(old))
        self.index.remove(old)
        kind = family(old)
        target = kind if kind in ("bollard", "tree") else "post"
        for s in self.solid[location(old)]:
            if s[0] == target and id(s) not in self.retired:
                self.retired.add(id(s))
                break
        if kind == "lamp":
            reach = .35 if old["variant"] == 1 else .9
            key = (round(old["x"]+math.sin(old["heading"])*reach, 3), round(old["z"]-math.cos(old["heading"])*reach, 3))
            if key in self.lights:
                self.retired.add(id(self.lights[key]))

    def barrier(self, p):
        """Check the entire footprint, then give the simulation the same run as the mesh."""
        if not p.get("reviewed") or not 1.2 <= p.get("length", 0) <= 7.2:
            return "unmeasured barrier"
        st, kind = self.st, p["kind"]
        half = p["length"]/2
        h = p["heading"]
        centre = np.array(location(p))
        along = np.array([math.cos(h), math.sin(h)])
        line = sh.LineString([centre-half*along, centre+half*along])
        depth = {"roadworks": .32, "hoarding": .2, "scaffold": .7}[kind]
        height = p.get("height", SHAPES[kind][1])
        if kind == "roadworks" and (p.get("variant", 0) != 0 or abs(half-2) > .01):
            return "unmeasured barrier"
        if not st.region.contains(line.buffer(depth)) or st.in_way(line, depth+.05):
            return "unsafe"
        for grid in (st.bt, st.rt, st.pit, st.dt):
            if len(grid.query(line, predicate="dwithin", distance=depth)):
                return "unsafe"
        for _, other in self.index.near(*centre, half+1.5):
            if line.distance(sh.Point(*location(other))) < depth+SHAPES.get(family(other), (.25,))[0]:
                return "occupied"
        if any(hasattr(st, "afloat") and st.afloat(q) for q in (line.coords[0], centre, line.coords[1])):
            return "deck or water"
        if not st.add(kind, centre, h, p.get("variant", 0), force=True, length=p["length"]):
            return "unsafe"
        new = st.props[-1]
        self.index.add(new)
        self.placed.add(id(new))
        st.rails.append(("wall", *location(new), half, height, h, new["y"]))
        return "add " + kind

    def place(self, p):
        st, kind = self.st, p["kind"]
        if kind not in SHAPES:
            return "detail"
        if kind in ("hoarding", "scaffold", "roadworks"):
            return self.barrier(p)
        x, z = location(p)
        radius, height, gap = SHAPES[kind]
        variant, extra = p.get("variant", 0), {}
        if kind == "lamp" and p.get("views", 0) < 2 and not p.get("reviewed"):
            return "unregistered lamp"
        if kind == "sign-post":
            sign = SIGNS.get(p["value"].rsplit("--g", 1)[0])
            if not sign:
                return "unmodelled sign"
            extra["text"], variant = sign
        elif kind == "lamp":
            height = p["height"]
            extra["length"] = height
        elif kind == "cycle-rack":
            variant, extra["length"] = 2, 1.
        elif kind == "tree":
            radius = min(.48, max(.1, (p.get("dbh") or 36)/200))
            gap = max(gap, radius+.32)  # an old plane stands behind the kerb with all of its trunk
        q = st.off_road((x, z), gap)
        if q is None or math.dist(q, (x, z)) > 1.75 or st.in_building(q, radius) or st.in_road(q, radius+.04):
            return "no pavement"
        if hasattr(st, "afloat") and st.afloat(q):
            return "deck or water"
        near = sorted(self.index.near(*q, MATCH.get(kind, 1.8)), key=lambda pair: pair[0])
        old = next((o for _, o in near if family(o) == kind), None)
        if kind == "bollard" and old is not None and math.dist(q, location(old)) > .8:
            old = None
        if kind == "bin" and p.get("reviewed") and old is not None and math.dist(q, location(old)) > .69:
            # Separate wheelie bins stacked along a kerb can be only a metre apart.
            old = None
        if kind == "tree" and old is not None and id(old) in self.placed and p.get("reviewed"):
            # A row of separately surveyed trees can have overlapping crowns.
            # Keep the wider match when replacing a generated tree.
            if math.dist(q, location(old)) > 1.3:
                old = None
        if old is not None and id(old) in self.placed:
            return "duplicate"
        if kind in ("signal", "signal-ped"):
            if p.get("views", 0) < 2:
                return "unregistered signal"
            if not old:
                return "no signal phase"
            variant = old["variant"]
        if old is not None and kind in ("phonebox", "pillarbox", "bench", "cycle-rack", "bin"):
            return "mapped"
        if old is not None and kind == "lamp" and (old["kind"] == "lamp-ornate" or old["variant"] == 1):
            return "historic or wall light"
        if kind == "tree" and p.get("check") == "disagrees" and p["laser"] < 2 and not old and not p.get("foliage"):
            return "unconfirmed tree"
        if any(d < (radius + SHAPES.get(family(o), (.18,))[0]+.1)**2 for d, o in near if o is not old):
            return "occupied"
        heading = old["heading"] if kind in ("signal", "signal-ped") else p.get("heading", 0.)
        target = kind if kind in ("bollard", "tree") else "post"
        # Use the bake's own final lane, deck, extent and building checks. Publish only on success.
        render_kind = "lamp-ornate" if p.get("model") == "westminster-lantern" else kind
        if not st.add(render_kind, q, heading, variant, (target, radius, height), gap=gap, **extra):
            return "unsafe"
        new = st.props[-1]
        if kind == "tree":
            st.props.pop()
            new = dict(x=new["x"], z=new["z"], y=new["y"], height=p["height"], radius=p["radius"], species=p["species"])
            st.trees.append(new)
        elif kind == "lamp":
            # standLamps places the *foot* at the supplied x,z and applies the arm reach itself.
            st.lamps.append(dict(x=new["x"], z=new["z"], y=new["y"]+height, height=height,
                                 kelvin=2700 if p.get("model") in ("gas", "westminster-lantern") else 3300 if p.get("model") in ("Westminster", "Strand") else 4000,
                                 power=1.6 if height > 7 else 1.))
        if old is not None:
            self.retire(old)
        self.placed.add(id(new))
        self.index.add(new)
        return ("move " if old is not None else "add ") + kind

    def finish(self):
        for name in ("props", "trees", "solids", "lamps"):
            setattr(self.st, name, [p for p in getattr(self.st, name) if id(p) not in self.retired])


def paint(st, index, p):
    x, z = location(p)
    value = p["value"].split("--")
    if value[2:3] == ["arrow"] and value[-1] in ARROWS:
        kind, text, length, width = "arrow", ARROWS[value[-1]], 3.7, .23
    elif value[2:3] == ["text"] and value[-1] in ("bus", "taxi", "slow"):
        kind, text, length, width = "text", value[-1].upper(), 2.2, 1.7
    else:
        return "detail"
    if any(o["kind"] == kind and (kind != "text" or text in (o.get("text") or "")) for _, o in index.near(x, z, 4)):
        return "mapped mark"
    h = p["heading"]
    d = np.array([math.sin(h), -math.cos(h)]) * length/2
    points = np.array([(x, z)-d, (x, z)+d])
    if not all(st.in_road(q) for q in [*points, (x, z)]) or not sh.contains_xy(st.region, x, z):
        return "off road"
    st.mark(kind, points, width, text)
    index.add(dict(kind=kind, x=x, z=z, text=text))
    return "add " + kind


def cycle_symbol(st, pts):
    """White strokes of a UK contraflow cycle, drawn without a fictitious lane edge."""
    a, b = np.asarray(pts, float)
    h = b-a
    length = np.linalg.norm(h)
    if length < .5:
        return
    h /= length
    n = np.array([-h[1], h[0]])
    mid = (a+b)/2
    def line(path):
        st.mark("edge", [mid+h*y+n*x for x, y in path], .068)
    for x in (-.34, .34):
        line([(x+.146*math.cos(t), -.48+.35*math.sin(t)) for t in np.linspace(0, math.tau, 17)])
    line([(-.34,-.48), (-.17,.04), (0,-.48), (-.34,-.48)])
    line([(0,-.48), (.2,.09), (-.17,.04), (-.21,.22)])
    line([(-.31,.22), (-.12,.22)])
    line([(.34,-.48), (.16,.38), (.29,.43)])
    line([(-.19,.17), (-.03,.61), (.2,.35)])
    line([(-.02+.085*math.cos(t), .79+.12*math.sin(t)) for t in np.linspace(0, math.tau, 12)])


def lettering(st, pts, width, text="NO ENTRY", parallel=False):
    """White road lettering. The stock text renderer substitutes KEEP CLEAR for unknown words."""
    strokes = {
        "N": [[(0, 0), (0, 1), (1, 0), (1, 1)]],
        "O": [[(.3, 0), (.7, 0), (1, .15), (1, .85), (.7, 1), (.3, 1), (0, .85), (0, .15), (.3, 0)]],
        "E": [[(1, 1), (0, 1), (0, 0), (1, 0)], [(0, .5), (.8, .5)]],
        "T": [[(0, 1), (1, 1)], [(.5, 1), (.5, 0)]],
        "R": [[(0, 0), (0, 1), (.7, 1), (1, .86), (1, .62), (.7, .5), (0, .5)], [(.45, .5), (1, 0)]],
        "Y": [[(0, 1), (.5, .5), (1, 1)], [(.5, .5), (.5, 0)]],
        "L": [[(0, 1), (0, 0), (1, 0)]],
        "A": [[(0, 0), (.48, 1), (.52, 1), (1, 0)], [(.2, .37), (.8, .37)]],
        "D": [[(0, 0), (0, 1), (.6, 1), (1, .8), (1, .2), (.6, 0), (0, 0)]],
        "I": [[(.5, 0), (.5, 1)]],
        "G": [[(1, .79), (.75, 1), (.25, 1), (0, .8), (0, .2), (.25, 0), (.75, 0), (1, .2), (1, .46), (.55, .46)]],
        "U": [[(0, 1), (0, .17), (.23, 0), (.77, 0), (1, .17), (1, 1)]],
        "H": [[(0, 0), (0, 1)], [(1, 0), (1, 1)], [(0, .5), (1, .5)]],
        "X": [[(0, 1), (1, 0)], [(0, 0), (1, 1)]],
        "S": [[(1, .82), (.74, 1), (.25, 1), (0, .82), (0, .64), (1, .36), (1, .18), (.75, 0), (.25, 0), (0, .18)]],
    }
    a, b = np.asarray(pts, float)
    d = b-a
    n = np.array([-d[1], d[0]])/np.linalg.norm(d)
    if parallel:
        # The top of the letters is towards the left-hand kerb.
        n, d = d/np.linalg.norm(d), -n*np.linalg.norm(d)
        a = (a+b-d)/2
    for k, letter in enumerate(text):
        for stroke in strokes.get(letter, []):
            st.mark("edge", [a+y*d+((k+.15+x*.7)/len(text)-.5)*width*n for x, y in stroke], .074 if parallel else .094)


def hump(st, pts, width):
    """A filled triangular speed-table approach mark, tapering in the direction of travel."""
    a, b = np.asarray(pts, float)
    d = b-a
    n = np.array([-d[1], d[0]])/np.linalg.norm(d)
    for t in np.linspace(-.5, .5, math.ceil(width/.07)+1):
        start = a+t*width*n
        st.mark("edge", [start, start+d*(1-1.9*abs(t))], .075)


def apply_reviews(st, furniture, path, counts):
    """Verified streets override inferred detail only within the measured extent."""
    areas, reviews = [], []
    for r in read(path, "reviewed"):
        poly = sh.Polygon(r["pts"])
        if poly.is_valid and poly.intersects(st.region):
            areas.append(poly)
            reviews.append(r)
    if not areas:
        return None
    index = sh.STRtree(areas)
    def match(x, z):
        return [reviews[k] for k in index.query(sh.Point(x, z), predicate="within")]
    keep = []
    for m in st.marks:
        x, _, z = np.mean(m["pts"], 0)
        if any(m["kind"] in r["removeMarks"] or m.get("text") in r["removeText"] for r in match(x, z)):
            counts["removed inferred marks"] += 1
        else:
            keep.append(m)
    st.marks = keep
    for old in st.props:
        if family(old) in ("lamp", "sign-post", "binbags", "aboard") and any(
                family(old) in r["removeProps"] for r in match(*location(old))):
            furniture.retire(old)
    for r in reviews:
        # A laser peak can be a lorry or an awning. Require two independent frames
        # and the original tree's exact fingerprint. A later replant wins.
        if len(set(r.get("images", ()))) >= 2:
            for x, z, height, radius in r.get("absentTrees", []):
                for _, old in list(furniture.index.near(x, z, .08)):
                    if (family(old) == "tree" and old.get("species") == "generic"
                            and abs(old["height"]-height) < .06 and abs(old["radius"]-radius) < .06
                            and id(old) not in furniture.placed):
                        furniture.retire(old)
                        counts["removed false laser tree"] += 1
        for p in r["props"]:
            counts["reviewed " + furniture.place(p)] += 1
        for m in r["details"]:
            if m["kind"] == "cycle-symbol":
                cycle_symbol(st, m["pts"])
            elif m["kind"] == "no-entry":
                lettering(st, m["pts"], m["width"])
            elif m["kind"] == "lettering":
                lettering(st, m["pts"], m["length"], m["text"], parallel=True)
            elif m["kind"] == "instruction":
                lettering(st, m["pts"], m["width"], m["text"])
            elif m["kind"] == "hump":
                hump(st, m["pts"], m["width"])
            elif m["kind"] == "blip":
                st.mark("single-yellow", m["pts"], .075)
                st.marks[-1]["pts"][:, 1] += .125
    return match


def apply(st, over, path):
    """Call once after Street groups have joined, before serialising street_<area>."""
    counts = Counter()
    furniture = Furniture(st)
    # Laser peaks against a shop front that no tree list knows (street_trees.py). Only the very tree the list describes goes.
    for p in read(path, "cleared"):
        for _, old in list(furniture.index.near(*location(p), .08)):
            if family(old) == "tree" and old.get("laser") and abs(old["height"]-p["height"]) < .06:
                furniture.retire(old)
                counts["cleared laser peak"] += 1
    reviewed = apply_reviews(st, furniture, path, counts)
    marks = Nearby()
    for m in st.marks:
        x, _, z = np.mean(m["pts"], axis=0)
        marks.add(dict(x=x, z=z, kind=m["kind"], text=m.get("text")))
    aligned = {p["id"]: p for p in read(path, "aligned")}
    canopy = {p["id"] for p in read(path, "canopy") if len(p["leaves"]) >= 2}
    for p in read(path, "survey"):
        if p["kind"] == "tree" and p.get("id") in canopy:
            p["foliage"] = True
        if p["kind"] != "tree" and p.get("id") in aligned:
            p.update(aligned[p["id"]])
        if reviewed and any((p["kind"] == "mark" and (r["removeMarks"] or r["removeText"])) or
                            p["kind"] in r["removeProps"] for r in reviewed(*location(p))):
            continue
        if sh.contains_xy(st.region, *location(p)):
            status = paint(st, marks, p) if p["kind"] == "mark" else furniture.place(p)
            counts[status] += 1
    furniture.finish()
    print("  Ground:", dict(counts), flush=True)
    return counts
