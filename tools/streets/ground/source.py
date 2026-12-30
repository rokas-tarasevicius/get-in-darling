"""Offline survey inputs. Cache only public fields, never credentials or signed URLs."""
import csv
import gzip
import json
import math
import os
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from pyproj import Transformer
import requests

ROOT = Path(os.environ.get("BL_STREETS", "data/work/streets"))
WORK = ROOT / "ground"
GLA = "https://data.london.gov.uk/download/2r45m/e62a6a1f-390d-4193-ae32-3aabd9846f36/Borough_tree_list_2025Nov.csv"
SOHO = (-1230, -1640, 200, -440)
GRID = Transformer.from_crs(4326, 27700, always_xy=True)
N = 1 << 14


def world(lon, lat):
    e, n = GRID.transform(lon, lat)
    return np.asarray(e) - 530000, 180000 - np.asarray(n)


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(f".{os.getpid()}.tmp")
    tmp.write_text(json.dumps(data, separators=(",", ":"), allow_nan=False))
    tmp.replace(path)


def download(url, params=None, auth=False, tile=False):
    headers = {"User-Agent": "research-script"}
    if auth or tile:
        key = Path(os.environ["MAPILLARY_KEY_FILE"]).read_text().strip()
        if tile:
            params = {"access_token": key}
        else:
            headers["Authorization"] = "OAuth " + key
    # Neither the response body nor requests exceptions are safe to print.
    for delay in (1, 3, 8):
        try:
            r = requests.get(url, headers=headers, params=params, timeout=35)
            if r.ok:
                return r.content
            if r.status_code in (400, 401, 403, 404):
                break
            if r.status_code == 429:
                time.sleep(min(60, int(r.headers.get("Retry-After", 30))))
        except requests.RequestException:
            pass
        time.sleep(delay)
    raise RuntimeError("could not fetch survey input") from None


def graph(ids, fields):
    return json.loads(download("https://graph.mapillary.com/", {"ids": ",".join(ids), "fields": fields}, auth=True))


def vt(lon, lat):
    return int((lon + 180) * N / 360), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) * N / 2)


def features(job):
    from mapbox_vector_tile.Mapbox.vector_tile_pb2 import tile
    x, y, kind = job
    path = WORK / "features" / f"{kind}_{x}_{y}.json"
    if path.exists():
        return
    data = download(f"https://tiles.mapillary.com/maps/vtp/mly_map_feature_{kind}/2/14/{x}/{y}", tile=True)
    if data[:2] == b"\x1f\x8b":
        data = gzip.decompress(data)
    pbf = tile.FromString(data)
    rows, xs, ys = [], [], []
    for layer in pbf.layers:
        if layer.name != kind:
            continue
        values = [v.ListFields()[0][1] for v in layer.values]
        for f in layer.features:
            p = {layer.keys[k]: values[v] for k, v in zip(f.tags[::2], f.tags[1::2])}
            if f.type != 1 or not p.get("value"):
                continue
            dx, dy = [(u >> 1) ^ -(u & 1) for u in f.geometry[1:3]]
            # Include the tile buffer and de-duplicate by the global feature id later.
            xs.append((x + dx / layer.extent) / N * 360 - 180)
            ys.append(math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + dy / layer.extent) / N)))))
            rows.append([str(p["id"]), p["value"], p["first_seen_at"] // 86400000, p["last_seen_at"] // 86400000])
    if xs:
        for row, a, b in zip(rows, *world(xs, ys)):
            row.extend([round(float(a), 2), round(float(b), 2)])
    write(path, rows)


def trees():
    path = WORK / "trees.csv"
    if not path.exists():
        tmp = path.with_suffix(".part")
        tmp.write_bytes(download(GLA))
        tmp.replace(path)
    rows = []
    with path.open(encoding="utf-8-sig", errors="replace") as f:
        for p in csv.DictReader(f):
            try:
                lon, lat = float(p["lon"]), float(p["lat"])
            except ValueError:
                continue
            if not (-.22 < lon < -.065 and 51.478 < lat < 51.54):
                continue
            x, z = world(lon, lat)
            if not (-5600 < x < 4700 and -4200 < z < 3600):
                continue
            def metres(field):
                try:
                    return float(p[field].split()[0])
                except (ValueError, IndexError):
                    return None
            rows.append(dict(id=p["uniqueid"], x=round(float(x), 2), z=round(float(z), 2),
                             taxon=p["taxon_species"], genus=p["taxon_genus"], borough=p["borough"],
                             location=p["location"], height=metres("height_m"), crown=metres("canopy_m"),
                             dbh=metres("girth_dbh")))
    write(WORK / "trees.json", rows)
    print(len(rows), "council trees in search area", flush=True)


def rows():
    seen = set()
    for path in sorted((WORK / "features").glob("*.json")):
        for record in json.loads(path.read_text()):
            if record[0] not in seen:
                seen.add(record[0])
                yield record


def directions():
    import hashlib
    # Most tiles give only position and class. Graph returns the sign normal.
    ids = sorted((not (SOHO[0] <= x <= SOHO[2] and SOHO[1] <= z <= SOHO[3]), uid)
                 for uid, val, a, b, x, z in rows()
                 if -5600 < x < 4700 and -4200 < z < 3600 and b >= 19723 and b > a
                 and not val.startswith(("object--", "marking--", "construction--")))
    def batch(group):
        key = hashlib.sha256(",".join(group).encode()).hexdigest()[:16]
        path = WORK / "directions" / f"{key}.json"
        if path.exists():
            return
        try:
            raw = graph(group, "id,aligned_direction,geometry")
            data = {k: v["aligned_direction"] for k, v in raw.items() if isinstance(v, dict) and v.get("aligned_direction") is not None}
            if data:
                write(path, data)
        except RuntimeError:
            pass
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(batch, [[k for _, k in ids[i:i+50]] for i in range(0, len(ids), 50)]))
    print(len(ids), "sign candidates,", sum(len(json.loads(p.read_text())) for p in (WORK / "directions").glob("*.json")), "directions")


if __name__ == "__main__":
    WORK.mkdir(parents=True, exist_ok=True)
    west, south = vt(-.22, 51.478)
    east, north = vt(-.065, 51.54)
    a, b = vt(-.134, 51.514)
    jobs = [(x, y, k) for x in range(west, east+1) for y in range(north, south+1) for k in ("point", "traffic_sign")]
    jobs.sort(key=lambda j: abs(j[0]-a) + abs(j[1]-b))
    with ThreadPoolExecutor(5) as pool:
        future = pool.submit(trees)
        list(pool.map(features, jobs))
        print(len(jobs), "tiles", flush=True)
        future.result()
    directions()
