"""Combine per-edge sign observations with a measured wall. No writes to either input cache."""
from collections import defaultdict
from copy import deepcopy
from functools import lru_cache
from pathlib import Path

from cache import load
from measure import normal


def rows(path):
    """Stream the two large city indexes on the builder. Small local fixtures need no extra packages."""
    try:
        import ijson
    except ImportError:
        yield from load(path)
        return
    with path.open("rb") as source:
        yield from ijson.items(source, "item", use_float=True)


@lru_cache(maxsize=1)
def index(folder, updated):
    """Match the active map revision by both endpoints. Recover offsets along joined edges."""
    current = {}
    joins = defaultdict(list)
    for m in rows(folder/"fronts.json"):
        joined = len(m["edges"]) > 1
        current[m["key"]] = (m["a"], m["b"], m["edges"], {m["edges"][0]: 0} if joined else None)
        if joined:
            joins[tuple(m["a"])].append(m["key"])
    if joins and (folder/"rings.json").exists():
        for polygon in rows(folder/"rings.json"):
            ring = polygon[0]
            n = len(ring)//2
            for i in range(n):
                for key in joins.get((ring[2*i], ring[2*i+1]), ()):
                    (x,z), (u,v), edges, offsets = current[key]
                    j = (edges[-1]+1) % n
                    if edges[0] != i or ring[2*j:2*j+2] != [u,v] or max(edges) >= n:
                        continue
                    length = ((x-u)**2+(z-v)**2)**.5
                    for edge in edges[1:]:
                        offsets[edge] = ((ring[2*edge]-x)*(u-x)+(ring[2*edge+1]-z)*(v-z))/length
    return current


def outlines(root):
    f = root/"photos/fronts.json"
    rings = f.with_name("rings.json")
    if f.exists():
        return index(f.parent, (f.stat().st_mtime_ns, rings.stat().st_mtime_ns if rings.exists() else 0))


def offsets(current, m):
    if current is None:
        return {m["edges"][0]: 0}
    data = current.get(m["key"])
    if data and data[:3] == (m["a"], m["b"], m["edges"]):
        return data[3] or {m["edges"][0]: 0}


def read_tile(root, tile):
    file = root/"signs/tiles"/(tile+".json")
    if not file.exists():
        return {}
    return {(r["building"], r["edge"]): r["shops"] for r in load(file)["fronts"]}


def directory():
    path = Path(__file__).resolve().parents[3]/"content/brands.json"
    return load(path) if path.exists() else dict(aliases={}, brands={}, hide=[])


def fit(source, left, right, top):
    """Move optional brand or sign geometry into the shop, retaining the measured shop boundaries."""
    a, b = source["x0"], source["x1"]
    def x(v):
        return round(left+(v-a)*(right-left)/(b-a), 4)
    unit = {k:deepcopy(v) for k,v in source.items() if k in (
        "name","kind","frame","frameMaterial","brand","glass","fascia","signs","awning","stall")}
    unit.update(x0=left, x1=right)
    if board := unit.get("fascia"):
        dy = min(0, top-board["y1"])
        for entry in [board, *board["signs"]]:
            for key in ("y0","y1"):
                entry[key] = round(entry[key]+dy,4)
        if board["y0"] < 1.5:
            unit.pop("fascia")
    if shade := unit.get("awning"):
        shade.update(x0=x(shade["x0"]), x1=x(shade["x1"]), y=min(top, shade["y"]))
    for surface in [unit,unit.get("fascia",{}),unit.get("awning",{})]:
        for sign in surface.get("signs", []):
            sign.update(x0=x(sign["x0"]), x1=x(sign["x1"]))
    return unit


def merge(front, meta, starts, signs, book):
    """A directory name alone cannot overrule a photograph. Photo boards fill empty known units."""
    hidden = {normal(s) for s in book["hide"]}
    def allowed(s):
        name = normal(s["name"])
        key = s.get("brand") or book["aliases"].get(name, "")
        return not hidden.intersection([name,normal(key)])
    ratio = front["length"]/meta["length"]
    candidates = []
    for edge, at in starts.items():
        for s in signs.get((front["building"],edge), []):
            if s["x1"] > s["x0"] and s["name"] and allowed(s):
                candidates.append((s,(at+s["x0"])*ratio,(at+s["x1"])*ratio))
    for h in front["houses"]:
        ground = h["ground"]
        shops = ground["shops"]
        shops[:] = [s for s in shops if allowed(s)]
        for source,a,b in candidates:
            left,right = round(max(a,h["x0"]),4), round(min(b,h["x1"]),4)
            if right-left < .501:
                continue
            overlap = [s for s in shops if min(s["x1"],right)>max(s["x0"],left)]
            if not overlap and source["source"]=="photo" and right-left >= .7*(b-a):
                # Avoid duplicating a measured non-shop door or window.
                if not any(w["x"]+w["w"]/2 > left and w["x"]-w["w"]/2 < right
                           for w in ground.get("openings",[])):
                    shops.append(fit(source,left,right,ground["top"]))
                continue
            for s in overlap:
                names = [source["name"], *[word["text"] for word in source.get("fascia",{}).get("signs",[])]]
                if not s["name"] or normal(s["name"]) not in map(normal, names):
                    continue
                fill(s,source,ground["top"])
        for s in shops:
            key = s.get("brand") or book["aliases"].get(normal(s["name"]))
            brand = book["brands"].get(key)
            if brand and normal(key) not in hidden:
                s["brand"] = key
                if not brand.get("operator"):
                    fill(s,brand["shop"],ground["top"])
        shops.sort(key=lambda s:s["x0"])


def fill(s,source,top):
    template = fit(source,s["x0"],s["x1"],top)
    for k in ("brand","frame","frameMaterial","glass","awning","fascia","signs","stall"):
        if k in template and k not in s:
            s[k] = template[k]
    board, other = s.get("fascia"), template.get("fascia")
    if board and other and not board["signs"]:
        scale = (board["y1"]-board["y0"])/(other["y1"]-other["y0"])
        for sign in other["signs"]:
            for k in ("y0","y1"):
                sign[k] = round(board["y0"]+(sign[k]-other["y0"])*scale,4)
            board["signs"].append(sign)
