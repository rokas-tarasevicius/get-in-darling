"""Survey inputs. Never persist signed URLs, credentials or contributor details."""
import gzip
import io
import os
import shutil
import threading
import time
import zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import orjson
import requests
from pyproj import Transformer
from scipy.spatial import cKDTree

GRAPH = os.environ.get('MAPILLARY_GRAPH', 'https://graph.mapillary.com')   # a machine without the key asks through one that has it

ROOT = Path(os.environ["STREETS"])
WORK = ROOT / "register"
TO_GRID = Transformer.from_crs(4326, 27700, always_xy=True)
FIELDS = "id,computed_geometry,computed_rotation,computed_altitude,sfm_cluster,captured_at,sequence,camera_type,camera_parameters,width,height"
CLIENT = threading.local()


def write(file, data):
    file.parent.mkdir(exist_ok=True, parents=True)
    tmp = file.with_suffix(f".{os.getpid()}.{threading.get_ident()}.tmp")
    tmp.write_bytes(data if isinstance(data, bytes) else orjson.dumps(data, option=orjson.OPT_SERIALIZE_NUMPY))
    tmp.replace(file)


def read(file):
    return orjson.loads(file.read_bytes())


def world(ll):
    e, n = TO_GRID.transform(*np.asarray(ll).T)
    return np.column_stack([e - 530000, 180000 - n])


def index():
    """Priority within the map by proximity to a named route, then by recency."""
    dst = WORK / "index.json"
    if dst.exists():
        return read(dst)
    data = read(WORK / "map.json")
    roads = data["roads"]
    del data
    with gzip.open(ROOT / "mly_zone1.json.gz") as f:
        rows = orjson.loads(f.read())
    ix = {str(r["id"]): [r["lon"], r["lat"], r["captured_at"], r["sequence_id"], int(r["is_pano"])] for r in rows}
    del rows
    xz = world([v[:2] for v in ix.values()])
    x, z = xz.T
    pr = np.full(len(xz), 4)
    for k in [3, 2]:
        samples = []
        for _, p, line in roads:
            if p != k:
                continue
            a = np.reshape(line, (-1, 2))
            for u, v in zip(a, a[1:]):
                samples.extend(np.linspace(u, v, 2 + int(np.linalg.norm(u-v)/10)))
        pr[cKDTree(samples).query(xz, distance_upper_bound=32)[0] < 32] = k
    pr[(x > -1190) & (x < 180) & (z > -1930) & (z < -500)] = 1
    for v, k in zip(ix.values(), pr):
        v.append(int(k))
    write(dst, ix)
    return ix


def request(url, params=None):
    if not hasattr(CLIENT, 'session'):
        CLIENT.session = requests.Session()
    headers = {"User-Agent": "research-script"}
    if params is not None:
        headers["Authorization"] = "OAuth " + Path(os.environ["MAPILLARY_KEY_FILE"]).read_text().strip()
    for attempt in range(3):
        try:
            r = CLIENT.session.get(url, headers=headers, params=params, timeout=(8, 28))
            if r.ok:
                return r.content
            if r.status_code in [400, 403, 404]:
                break
            if r.status_code == 429:
                time.sleep(20)
        except requests.RequestException:
            pass  # exception strings can contain signed URLs
        time.sleep(2**attempt)


def graph(ids, fields=FIELDS):
    raw = request(GRAPH + "/images",
                  {"image_ids": ",".join(ids), "fields": fields})
    if raw:
        try:
            return orjson.loads(raw)["data"]
        except (ValueError, KeyError):
            pass
    return []


def download(item):
    cid, url = item
    dst = WORK / "cloud" / (cid + ".npz")
    if dst.exists():
        return True
    if shutil.disk_usage(WORK).free < 27*1024**3:
        raise OSError("Low disk space")
    raw = request(url)
    if not raw:
        return False
    try:
        models = orjson.loads(zlib.decompress(raw))
        arrays = {}
        for j, model in enumerate(models):
            o = model["reference_lla"]
            arrays[f"origin{j}"] = [o["longitude"], o["latitude"], o["altitude"]]
            arrays[f"points{j}"] = np.array([p["coordinates"] for p in model["points"].values()], dtype='f4').reshape(-1, 3)
            arrays[f"shots{j}"] = np.array([[s["capture_time"], *s["rotation"], *s["translation"]]
                                             for s in model["shots"].values()]).reshape(-1, 7)
        out = io.BytesIO()
        np.savez(out, **arrays)
        write(dst, out.getvalue())
        return True
    except (ValueError, KeyError, TypeError, zlib.error):
        return False


def fetch(ids, tag, workers=5):
    """Cache metadata in chunks. Refresh one URL per missing cluster on restart."""
    dst = WORK / "meta" / tag
    dst.mkdir(parents=True, exist_ok=True)
    wanted = set(ids)
    known = {}
    for f in dst.glob("*.json"):
        for m in read(f):
            known[m["id"]] = m.get("cluster")
    todo = [i for i in ids if i not in known]
    refresh = {cid: i for i, cid in known.items() if cid and i in wanted and not (WORK/"cloud"/(cid+".npz")).exists()}
    todo.extend(refresh.values())
    print(tag, len(ids), "selected,", len(todo), "queries including refresh", flush=True)
    clusters = {}
    with ThreadPoolExecutor(workers) as pool:
        groups = [todo[i:i+100] for i in range(0, len(todo), 100)]
        for n, batch in enumerate(pool.map(graph, groups)):
            if not batch:
                continue
            for m in batch:
                c = m.pop("sfm_cluster", None)
                if c and c.get("url"):
                    clusters[c["id"]] = c["url"]
                    m["cluster"] = c["id"]
            write(dst / (str(time.time_ns())+".json"), batch)
            if n % 30 == 0:
                print(tag, n+1, "/", len(groups), "batches,", len(clusters), "clusters", flush=True)
        results = pool.map(download, clusters.items())
        ok = 0
        for i, done in enumerate(results, 1):
            ok += int(done)
            if i % 100 == 0 or i == len(clusters):
                print(tag, i, "/", len(clusters), "clouds,", ok, "saved", flush=True)


if __name__ == "__main__":
    import sys
    ix = index()
    for k in map(int, sys.argv[1:]):
        fetch(sorted([i for i, v in ix.items() if v[4] and v[5] == k], key=lambda i: -ix[i][2]), f"pano{k}")
