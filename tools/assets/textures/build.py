"""Build the tiling material library.

    python3 -I fetch_scans.py /tmp/scans
    python3 build.py --scans /tmp/scans --masters /tmp/masters [name ...]    all materials when no name is given
    python3 pack.py --masters /tmp/masters [name ...]                        needs basisu (BASISU=…)

build.py paints each material at 4096 pixels and writes masters of 2048, 1024 and 512 and
materials.json; pack.py makes the compressed files the game loads. A job takes about 5 GB of
memory; if the machine runs out, the pool waits for ever, so ask for few.
"""
import argparse
import json
import pathlib
import time
import traceback
from concurrent.futures import ProcessPoolExecutor, as_completed

import ground  # noqa: F401  (each module registers its materials)
import macro
import roofs  # noqa: F401
import walls  # noqa: F401
from lib import MATERIALS, Tile, save, write_json

CITY = pathlib.Path(__file__).resolve().parents[3] / "public/textures/city"


def one(name, scans, masters, out):
    t0 = time.time()
    if name == "macro":
        size, mean = macro.build(out)
        return name, None, f"{size / 1e3:.0f} kB mean {mean}", time.time() - t0
    spec = MATERIALS[name]
    alb, hgt = spec.fn(Tile(name, spec.metres, spec.n, scans))
    return name, (e := save(spec, alb, hgt, masters)), str(e), time.time() - t0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("names", nargs="*")
    ap.add_argument("--scans", required=True)
    ap.add_argument("--masters", type=pathlib.Path, required=True)
    ap.add_argument("--out", type=pathlib.Path, default=CITY)
    ap.add_argument("--jobs", type=int, default=1)
    a = ap.parse_args()
    names = a.names or [*MATERIALS]
    index = a.out / "materials.json"
    entries = json.loads(index.read_text()) if index.exists() else {}
    if a.jobs == 1:
        for n in names:
            _, entry, note, dt = one(n, a.scans, a.masters, a.out)
            if entry:
                entries = {**(json.loads(index.read_text()) if index.exists() else {}), n: entry}
                write_json(index, {k: entries[k] for k in MATERIALS if k in entries})
            print(f"{n:16s} {dt:5.1f}s  {note}", flush=True)
        return
    with ProcessPoolExecutor(a.jobs, max_tasks_per_child=1) as pool:
        jobs = {pool.submit(one, n, a.scans, a.masters, a.out): n for n in names}
        for f in as_completed(jobs):
            try:
                name, entry, note, dt = f.result()
            except Exception:
                print("FAILED", jobs[f])
                traceback.print_exc()
                continue
            if entry:
                entries[name] = entry
            print(f"{name:16s} {dt:5.1f}s  {note}", flush=True)
            write_json(index, {n: entries[n] for n in MATERIALS if n in entries})


if __name__ == "__main__":
    main()
