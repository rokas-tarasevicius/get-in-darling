"""Bake the map: python -m bake [--area zone1|westend] [--from step] [--only step,step]

Steps in order: extract network roads terrain lanes buildings where street tiles sim. Each one saves its result in data/work, so a
change to one step only needs that step and the ones after it.
"""
from __future__ import annotations
import argparse, os, subprocess, sys, time

STEPS = ["extract", "network", "roads", "terrain", "lanes", "buildings", "where", "street", "structures", "buses", "tiles", "sim", "far"]
# Steps on one line do not need each other and run side by side.
WAVES = [["extract"], ["network"], ["roads"], ["terrain"], ["lanes", "buildings", "where"], ["street", "structures"], ["buses", "tiles"], ["sim", "far"]]
MODULE = dict(roads="carriageway", terrain="heights", sim="simfile")


def one(step, area, around=None):
    import importlib
    m = importlib.import_module(f".{MODULE.get(step, step)}", __package__)
    if step == "tiles" and around: v = [float(x) for x in around.split(",")]; return m.run(area, (v[0], v[1], v[2] if len(v) > 2 else 60.0))
    m.run() if step == "extract" else m.run(area)


ap = argparse.ArgumentParser(); ap.add_argument("--area", default="zone1"); ap.add_argument("--from", dest="start", default="network"); ap.add_argument("--only"); ap.add_argument("--around", help="easting,northing[,metres]: redo only the tiles near one spot, then the sim file"); ap.add_argument("--step", help=argparse.SUPPRESS); a = ap.parse_args()
if a.step: one(a.step, a.area, a.around); sys.exit()
if a.start != "extract" or a.only: os.environ["BL_AREA"] = a.area; from .osm import osm; osm(); print("extract ready", flush=True)  # cut once, before steps that would each do it
os.nice(1) if os.nice(0) < 1 else None  # shared machine: three workers at nearly normal priority. Any lower and a busy Mac starves them
if a.around: a.only = a.only or "tiles,sim"
if a.area == "zone1": WAVES = [[s] for w in WAVES for s in w]  # one step at a time for the whole zone, to keep memory near 5 GB
todo = a.only.split(",") if a.only else STEPS[STEPS.index(a.start):]; t0 = time.time()
for wave in WAVES:
    run = [s for s in wave if s in todo]; t = time.time()
    # Fixed string hashing keeps every bake of the same data byte for byte the same.
    jobs = [(s, subprocess.Popen([sys.executable, "-W", "ignore::RuntimeWarning", "-m", "bake", "--step", s, "--area", a.area, *(["--around", a.around] if a.around else [])], env={**os.environ, "PYTHONHASHSEED": "0", "BL_AREA": "" if s == "extract" else a.area}, stdout=None if len(run) == 1 else subprocess.PIPE, stderr=subprocess.STDOUT, text=True)) for s in run]
    for s, p in jobs:
        if len(run) == 1: print(s, flush=True)
        out = p.communicate()[0] or ""; print(f"{out}{s} took {time.time() - t:.0f}s", flush=True)
        if p.returncode: sys.exit(f"{s} failed")
print(f"done in {time.time() - t0:.0f}s")
