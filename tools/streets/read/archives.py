"""Find candidates for fronts without a usable picture. No candidate is a verified measurement."""
import argparse
from collections import defaultdict
import fcntl
import gzip
import math
from pathlib import Path
import time

import requests
from pyproj import Transformer

from cache import load, save
from status import report

HEADERS = {"User-Agent": "research-script/1.0"}
GEO = "https://data.geograph.org.uk/dumps/gridimage_geo.tsv.gz"
COMMONS = "https://commons.wikimedia.org/w/api.php"
to_lonlat = Transformer.from_crs(27700, 4326, always_xy=True)
to_grid = Transformer.from_crs(4326, 27700, always_xy=True)


def geograph(dest):
    if not dest.exists():
        records = []
        # Stream the subject, camera and bearing columns. No contributor names, photos or SQL.
        with requests.get(GEO, headers=HEADERS, timeout=45, stream=True) as r:
            r.raise_for_status()
            with gzip.GzipFile(fileobj=r.raw) as table:
                next(table)
                for line in table:
                    ident, east, north, precision, ex, ny, cp, direction, _ = line.split(b"\t")
                    x, z = int(east)-530000, 180000-int(north)
                    if -7500 < x < 7500 and -6000 < z < 5500 and int(precision) >= 6:
                        rec = dict(id=int(ident), x=x, z=z, precision=int(precision), direction=int(direction))
                        if int(cp) >= 8 and int(ex) and int(ny):
                            rec.update(camera=[int(ex)-530000, 180000-int(ny)])
                        records.append(rec)
        save(dest, records)
    index = defaultdict(list)
    for rec in load(dest):
        index[rec["x"]//100, rec["z"]//100].append(rec)
    return index


def commons(folder, i, j):
    path = folder / f"{i}_{j}.json"
    if path.exists():
        return load(path)
    lon, lat = to_lonlat.transform(530000+200*i+100, 180000-200*j-100)
    params = dict(action="query", format="json", list="geosearch", gsnamespace=6, gsradius=220,
                  gscoord=f"{lat:.6f}|{lon:.6f}", gslimit=500, gsprop="type|name")
    result = []
    while True:
        for attempt in range(4):
            time.sleep(1.5 * 2**attempt)
            r = requests.get(COMMONS, params=params, headers=HEADERS, timeout=25)
            if r.status_code in (429, 503):
                time.sleep(min(120, int(r.headers.get("Retry-After", "10"))))
                continue
            r.raise_for_status()
            body = r.json()
            if "query" in body:
                break
        else:
            raise ValueError("Commons busy")
        for f in body["query"]["geosearch"]:
            if not f["title"].lower().endswith((".jpeg", ".jpg", ".webp", ".png")):
                continue
            e, n = to_grid.transform(f["lon"], f["lat"])
            result.append(dict(id=f["pageid"], x=round(e-530000, 1), z=round(180000-n, 1)))
        if "continue" not in body:
            break
        params.update(body["continue"])
    save(path, result)
    return result


def match(m, geo, wiki):
    (x, z), (xx, zz) = m["a"], m["b"]
    dx, dz = xx-x, zz-z
    length = math.hypot(dx, dz)
    if not length:
        return []
    dx, dz = dx/length, dz/length
    mid = (x+xx)/2, (z+zz)/2
    results = []
    for source, rows in (("geograph", geo), ("commons", wiki)):
        for f in rows:
            vx, vz = f["x"]-mid[0], f["z"]-mid[1]
            distance = math.hypot(max(0, abs(vx*dx+vz*dz)-length/2), -vx*dz+vz*dx)
            if source == "geograph":
                if distance > (20 if f["precision"] >= 8 else 65):
                    continue
                if "camera" in f:
                    cx, cz = f["camera"]
                    a, b = mid[0]-cx, mid[1]-cz
                    if b*dx-a*dz > 4:
                        continue
                    if f["direction"] >= 0:
                        delta = (math.degrees(math.atan2(a, -b))-f["direction"]+180)%360-180
                        if abs(delta) > 45:
                            continue
                url = "https://www.geograph.org.uk/photo/" + str(f["id"])
            else:
                if distance > 30 or -vx*dz+vz*dx < -5:
                    continue
                url = "https://commons.wikimedia.org/?curid=" + str(f["id"])
            results.append(dict(source=source, metres=round(distance, 1), url=url))
    return [row for s in ("geograph", "commons") for row in
            sorted((r for r in results if r["source"] == s), key=lambda r: r["metres"])[:3]]


def search(root, priority):
    dest = root / "read" / "archives"
    gaps = [m for m in report(root) if m["priority"] <= priority]
    save(dest/"index.json", sorted(m["key"] for m in gaps))
    if not gaps:
        return
    geo = geograph(dest / "geograph.json")
    groups = defaultdict(list)
    for m in gaps:
        x, z = ((a+b)/2 for a, b in zip(m["a"], m["b"]))
        groups[m["priority"], int(x//200), int(z//200)].append(m)
    matched = total = failed = 0
    for (_, i, j), items in sorted(groups.items()):
        if (dest/"stop").exists():
            return
        try:
            wiki = commons(dest/"commons", i, j)
            status = "searched"
        except (KeyError, ValueError, requests.RequestException):
            wiki, status = [], "retry"
            failed += 1
        local = [r for a in range(2*i-2, 2*i+4) for b in range(2*j-2, 2*j+4) for r in geo.get((a,b), [])]
        for m in items:
            candidates = match(m, local, wiki)
            save(dest/"matches"/(m["key"]+".json"), dict(status="unverified" if candidates else "generator",
                 commons=status, geograph="searched", candidates=candidates))
            matched += bool(candidates)
            total += 1
    print(f"{total} gaps, {matched} with candidates, {failed} Commons cells to retry", flush=True)


def watch(root, priority, hours):
    """Keep the shortlist current even when every reader is busy with new districts."""
    folder = root/"read"/"archives"
    folder.mkdir(parents=True, exist_ok=True)
    end = time.monotonic()+hours*3600
    with (folder/"search.lock").open("w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        while time.monotonic() < end and not (folder/"stop").exists():
            try:
                search(root, priority)
            except (OSError, ValueError, KeyError, requests.RequestException) as exc:
                print("Retrying archive search next cycle", type(exc).__name__, flush=True)
            # Release the city index while idle. `photos` can replace it between runs.
            import boards
            boards.index.cache_clear()
            until = min(end, time.monotonic()+1800)
            while time.monotonic() < until and not (folder/"stop").exists():
                time.sleep(min(30, max(0, until-time.monotonic())))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("--priority", type=int, default=4)
    parser.add_argument("--hours", type=float, default=0, help="refresh gaps and scores every half hour")
    args = parser.parse_args()
    if args.hours:
        watch(args.root, args.priority, args.hours)
    else:
        search(args.root, args.priority)
