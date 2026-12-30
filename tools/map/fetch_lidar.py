"""Fetch 1 m Environment Agency height data (Open Government Licence) for Zone 1 as 1 km squares.

Usage: python tools/map/fetch_lidar.py [out_dir] [--have other_dir]
Writes <product>_<E>_<N>.tif, named by the south-west corner in OSGB metres, float32, row 0 = north. Skips files that exist in
either folder, so it can be run again to fill gaps: the service times out on a good share of requests.
"""
import argparse, concurrent.futures as cf, io, os, time
from collections import Counter
import numpy as np, requests, tifffile

BASE = "https://environment.data.gov.uk/spatialdata"
PRODUCTS = {
    "dsm_last": ("lidar-composite-digital-surface-model-last-return-dsm-1m", "9ba4d5ac-d596-445a-9056-dae3ddec0178__Lidar_Composite_Elevation_LZ_DSM_1m"),
    "dsm_first": ("lidar-composite-digital-surface-model-first-return-dsm-1m", "df4e3ec3-315e-48aa-aaaf-b5ae74d7b2bb__Lidar_Composite_Elevation_FZ_DSM_1m"),
    "dtm": ("lidar-composite-digital-terrain-model-dtm-1m", "13787b9a-26a4-4775-8523-806d13af58fc__Lidar_Composite_Elevation_DTM_1m"),
}
E0, E1, N0, N1 = 524000, 535000, 176000, 184000
ap = argparse.ArgumentParser()
ap.add_argument("out", nargs="?", default="data/raw/lidar")
ap.add_argument("--have", help="another folder whose files need not be fetched again")
args = ap.parse_args()
os.makedirs(args.out, exist_ok=True)

def one(job):
    name, e, n = job
    path = f"{args.out}/{name}_{e}_{n}.tif"
    if os.path.exists(path) or (args.have and os.path.exists(f"{args.have}/{name}_{e}_{n}.tif")): return "kept"
    service, cov = PRODUCTS[name]
    url = f"{BASE}/{service}/wcs?service=WCS&version=2.0.1&request=GetCoverage&CoverageId={cov}&subset=E({e},{e+1000})&subset=N({n},{n+1000})&format=image/tiff"
    for attempt in range(8):
        try:
            r = requests.get(url, timeout=90, headers={"User-Agent": "map-build"})
            if r.ok and r.headers.get("content-type", "").startswith("image/tiff"):
                a = tifffile.imread(io.BytesIO(r.content)).astype("float32")
                a[(a < -60) | (a > 600)] = np.nan
                tifffile.imwrite(path + ".part", a, compression="zstd", predictor=True); os.replace(path + ".part", path)
                return "ok" if a.shape == (1000, 1000) else f"shape {a.shape}"
        except Exception: pass
        time.sleep(2 + 3 * attempt)
    return f"failed {name} {e} {n}"

# Centre of the map first, so work can start on it.
jobs = sorted(((p, e, n) for p in PRODUCTS for n in range(N0, N1, 1000) for e in range(E0, E1, 1000)), key=lambda j: abs(j[1] - 529500) + abs(j[2] - 180500))
t = time.time()
with cf.ThreadPoolExecutor(6) as ex: res = list(ex.map(one, jobs))
print(Counter(res), f"{time.time()-t:.0f}s")
