"""Convert visible evidence into contract Fronts. A rejected measurement is never replaced by map text."""
from copy import deepcopy
import re
import unicodedata

from pixels import disjoint
from detail import enrich, lettering, shade_detail, swatch, trim


def normal(name):
    return "".join(c for c in unicodedata.normalize("NFKD", name).casefold() if c.isalnum())


def openings(photo, groups, left, right, bottom, top, flags):
    safe, prev = [], []
    for group in groups:
        w, a, b = group["w"], group["sill"], group["head"]
        if not (.1 <= w and bottom <= a < b <= top):
            flags.add("opening outside floor")
            continue
        centres = []
        for x in sorted(group["centres"]):
            bounds = dict(x=x, w=w)
            if x-w/2 < left-.001 or x+w/2 > right+.001:
                flags.add("opening outside wall")
            elif not disjoint(prev+[bounds], left, right):
                flags.add("overlapping openings")
            else:
                prev.append(bounds)
                centres.append(x)
        if centres:
            safe.append(dict(group, centres=centres))
    return photo.row(safe, left, right, bottom, top)


def shops(meta, photo, units, left, right, height, answer, mapped, flags):
    result = []
    words = {normal(s) for s in answer["readableSigns"]}
    for s in sorted(units, key=lambda u: u["left"]):
        l, r = s["left"], s["right"]
        if l < left-.05 or r > right+.05 or r <= l:
            flags.add("shop outside house or overlapping")
            continue
        l, r = max(l, left), min(r, right)
        if r-l < .5:
            flags.add("shop is too narrow")
            continue
        left = r
        n = (s["name"] or "").strip()
        if s["evidence"] == "vacant" and n == "" and s["kind"] == "empty":
            pass
        elif not n or s["evidence"] != "read":
            if s["evidence"] == "partial" or (not n and s["evidence"] == "read"):
                flags.add("check obscured name")
            continue
        elif normal(n) not in words or s["kind"] == "empty":
            flags.add("name lacks visible sign")
            continue
        elif mapped and normal(n) not in mapped and answer["mapDifference"] == "none":
            flags.add("unexplained map name difference")
            continue
        elif re.search(r"(?:https?://|@|\d[ ()-]*\d(?:[ ()-]*\d){6,}|[\x00-\x1f])", n, re.I):
            flags.add("non-business lettering")
            continue
        unit = dict(x0=l, x1=r, name=n, kind=s["kind"])
        if s["glass"]:
            unit["glass"] = s["glass"]
        if bars := sorted({x for x in s["bars"] if l < x < r}):
            unit["bars"] = bars
        doors = []
        for d in s["doors"]:
            if .3 < d["w"] <= r-l and l+d["w"]/2 <= d["x"] <= r-d["w"]/2 and disjoint(doors+[d], l, r):
                doors.append({k: v for k, v in d.items() if v is not None})
        if doors:
            unit["doors"] = doors
        y = min(3, height-.3)
        if f := s["fascia"]:
            y0, y1 = f["bottom"], f["top"]
            if .5 < y0 < y1 <= height+.1:
                y = y0
                if c := (swatch(photo,s.get("boardPatch"),l,r,y0,y1,True) or
                         photo.sample(l+.08, y0+.03, r-.08, y1-.03, ground=True)):
                    unit["fascia"] = dict(y0=y0, y1=y1, colour=c, signs=[])
        if c := (swatch(photo,s.get("frame"),l,r,0,height,True) or
                 photo.sample(l+.02, .5, l+.16, y-.12, ground=True)):
            unit["frame"] = c
        if s.get("frameMaterial"):
            unit["frameMaterial"]=s["frameMaterial"]
        if s.get("stall") and .1<s["stall"]<min(1.5,height):
            if c:=photo.sample(l+.15,.05,r-.15,s["stall"]-.03,ground=True):
                unit["stall"]=dict(h=s["stall"],colour=c)
        if a := s["awning"]:
            x0, x1 = max(l, a["left"]), min(r, a["right"])
            y = a["y"]
            if 0 < a["out"] <= 5 and x0 < x1 and 1.8 <= y <= height+.2:
                if c := photo.sample(x0, y-.48, x1, y-.10, ground=True):
                    unit["awning"] = dict(x0=x0, x1=x1, y=y, out=a["out"], kind=a["kind"], colour=c)
                    shade_detail(meta,photo,a,unit["awning"])
        lettering(photo, s, unit)
        result.append(unit)
    return result


def boundaries(house, flags):
    """Allow a small correction to a dividing line, only in clear space between openings."""
    floors = house["floors"]
    ends = [house["groundTop"]] + [f["top"] for f in floors]
    if abs(ends[-1] - house["top"]) > .12:
        flags.add("missing storey or inconsistent top")
        return
    ends[-1] = house["top"]
    if all(2.2-1e-6 <= b-a <= 7+1e-6 for a, b in zip([0]+ends, ends)):
        return ends
    flags.add("floor outside 2.2 to 7 metres")
    lo = hi = ends[-1]
    feasible = [(lo, hi)]
    for i in reversed(range(len(ends)-1)):
        above = floors[i]["groups"]
        below = floors[i-1]["groups"] if i else house["entrances"]
        lo = max([2.2*(i+1), ends[i]-.22, lo-7] + [g["head"] for g in below])
        hi = min([7*(i+1), ends[i]+.22, hi-2.2] + [g["sill"] for g in above])
        if lo > hi+1e-6:
            return
        feasible.append((lo, hi))
    prev, result = 0, []
    for ideal, (lo, hi) in zip(ends, reversed(feasible)):
        prev = round(max(prev+2.2, lo, min(ideal, hi, prev+7)), 3)
        result.append(prev)
    if abs(result[-1]-ends[-1]) < .001 and all(2.2-1e-6 <= b-a <= 7+1e-6 for a,b in zip([0]+result, result)):
        return result


def measure(meta, answer, photo):
    flags = set()
    if answer["view"] == "wrong" or not answer["houses"]:
        return None, ["unmeasurable view"]
    mapped = {normal(s["name"]) for s in meta["shops"] if s["name"]}
    start = answer["left"]
    end = answer["houses"][-1]["right"]
    margin = meta.get("margin", 1) + .05
    if (start < -margin or end > meta["length"]+margin or end <= start
            or not start < meta["length"]/2 < end or not meta["length"]*.62 <= end-start <= meta["length"]*1.6):
        return None, ["check outer party walls"]
    left, houses = start, []
    fatal = False
    for h in answer["houses"]:
        right = h["right"]
        top = h["top"]
        if right-left < 1 or right > end:
            flags.add("houses do not fill wall")
            fatal = True
            break
        ends = boundaries(h, flags)
        if not ends or not h["material"]:
            flags.add("unmeasured house")
            fatal = True
            break
        eaves, ridge = (meta[key]-meta.get("pavement", meta["base"]) for key in ("eaves", "ridge"))
        far = eaves > 2 and abs(top-eaves) > max(1.5, .15*eaves)
        if h["skyline"] != "visible":
            if far or eaves <= 2:
                flags.add("hidden top disagrees with laser")
                fatal = True
                break
            flags.add("unseen skyline")
        elif far or top > ridge+2:
            _, strength = photo.edge(top, left+.1, right-.1, True, .48)
            if not strength:
                flags.add("top lacks skyline evidence")
                fatal = True
                break
        ground = dict(top=ends[0], shops=shops(meta, photo, h["shops"], left, right, ends[0], answer, mapped, flags))
        if entrances := openings(photo, h["entrances"], left, right, 0, ends[0], flags):
            ground["openings"] = [w for w in entrances if not any(
                w["x"] + w["w"]/2 > s["x0"] and w["x"] - w["w"]/2 < s["x1"] for s in ground["shops"])]
        rows = []
        for a, b, f in zip(ends, ends[1:], h["floors"]):
            windows = openings(photo, f["groups"], left, right, a, b, flags)
            trim(photo,windows,f,left,right,a,b)
            rows.append(dict(y0=a, y1=b, windows=windows))
        bands = [b.copy() for b in h["bands"] if 0 <= b["y"] < top and 0 < b["h"] <= top-b["y"]+.1]
        c = photo.wall(left, right, ends[0], top, rows, h["wallPatch"], bands, h)
        if not c:
            flags.add("no wall pixels")
            fatal = True
            break
        home = dict(x0=left, x1=right, top=top, wall=dict(material=h["material"], colour=c),
                    ground=ground, storeys=rows)
        if bands:
            home["bands"] = bands
        if h["roof"] and h["skyline"] == "visible":
            home["roof"] = {"kind": h["roof"]}
        enrich(meta, photo, h, home)
        houses.append(home)
        left = right
    if fatal:
        return None, sorted(flags)
    names = {normal(s["name"]) for h in houses for s in h["ground"]["shops"]}
    if any(normal(n) not in names for n in answer["readableSigns"]):
        flags.add("readable sign missing from shops")
    if mapped and not names and answer["mapDifference"] == "none":
        flags.add("mapped shops missing without explanation")
    if answer["view"] == "poor":
        flags.add("poor view")
    sure = min(meta["sure"], meta["coverage"], {"clear": .95, "partial": .69, "poor": .29}[answer["view"]])
    if meta.get("quality") == "rough":
        sure = min(.35, sure)
    if flags:
        sure = min(.35, sure*.65)
    # Keep measurements in grid coordinates during pixel sampling. Translate once, never rescale.
    for h in houses:
        entries = [h] + h["ground"].get("openings", [])
        for field in ("things", "uprights"):
            entries.extend(h.get(field, []))
        for field in ("dormers", "chimneys"):
            entries.extend(h.get("roof", {}).get(field, []))
        for row in h["storeys"]:
            entries.extend(row["windows"])
        for shop in h["ground"]["shops"]:
            entries.append(shop)
            entries.extend(shop.get("doors", []))
            if "awning" in shop:
                entries.append(shop["awning"])
            for surface in (shop, shop.get("fascia", {}), shop.get("awning", {})):
                entries.extend(surface.get("signs", []))
            if "bars" in shop:
                shop["bars"] = [round(x-start, 4) for x in shop["bars"]]
        for item in entries:
            for key in ("x", "x0", "x1"):
                if key in item:
                    item[key] = round(item[key]-start, 4)
    length = round(end-start, 4)
    front = dict(building=meta["building"], edges=meta["edges"], length=length, seen=meta["seen"],
                 sure=round(max(0, sure), 3), houses=houses)
    return front, sorted(flags)


def align(items):
    """Pool near-coincident cornice lines at shared ends only. Keep steps and every window intact."""
    result = deepcopy(items)
    neighbours = {}
    for meta, front in result:
        for end, h in [("a", front["houses"][0]), ("b", front["houses"][-1])]:
            neighbours.setdefault(tuple(meta[end]), []).append((meta, h))
    for group in neighbours.values():
        if len(group) != 2:
            continue
        (a, h), (b, k) = group
        if h is k or not h["storeys"] or not k["storeys"]:
            continue
        if a["building"] != b["building"] and h["wall"]["material"] != k["wall"]["material"]:
            continue
        ya, yb = a.get("pavement", a["base"]), b.get("pavement", b["base"])
        delta = (yb+k["top"] - ya-h["top"])/2
        if abs(delta) > .12:
            continue
        proposals = [(h, round(h["top"]+delta, 3)), (k, round(k["top"]-delta, 3))]
        if all(2.2 <= t-p["storeys"][-1]["y0"] <= 7 and
               all(w["y1"] <= t for w in p["storeys"][-1]["windows"]) for p, t in proposals):
            for p, t in proposals:
                p["top"] = p["storeys"][-1]["y1"] = t
    return result
