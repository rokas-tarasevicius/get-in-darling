"""Pack measured tiles and exercise the game's actual geometry budget at all levels of detail."""
import argparse
import json
import os
from pathlib import Path
import subprocess

from cache import compact, load, save, save_tile
from run import publish
from hand import snapshot


def check(dest, manual):
    env = dict(os.environ, NO_COLOR="1", CI="1", RAYON_NUM_THREADS="1")
    proc = subprocess.run(["node", "tools/run.mjs", "tools/streets/read/preflight.ts", dest],
                          text=True, capture_output=True, env=env, input=compact(sorted(manual)))
    if proc.returncode:
        raise SystemExit("Could not run the renderer preflight.")
    return json.loads(proc.stdout)


def verify():
    env = dict(os.environ, NO_COLOR="1", CI="1")
    env.pop("FRONTS", None)
    proc = subprocess.run(["node_modules/.bin/vitest", "run", "tests/fronts.test.ts", "--maxWorkers=1",
                           "--reporter=dot"], text=True, capture_output=True, env=env)
    if proc.returncode:
        raise SystemExit("Unexpected render failure. Run vitest run tests/fronts.test.ts for details.")


def key(tile, front):
    return f'{tile}/{front["building"]}_{front["edges"][0]}'


def filter_tiles(dest, manual, held):
    """Remove only diagnosed failures. Check every other drawing against the original snapshot."""
    seen = set()
    count = 0
    for path in dest.glob("*_*.json"):
        data = load(path)
        safe = []
        for front in data["fronts"]:
            k = key(path.stem, front)
            if k in seen:
                raise SystemExit(f"Duplicate front {k}")
            seen.add(k)
            if k in manual and front != manual[k]:
                raise SystemExit(f"Hand front changed during packing {k}")
            if k not in held:
                safe.append(front)
        count += len(safe)
        if not safe:
            path.unlink()
        elif len(safe) != len(data["fronts"]):
            save_tile(path, dict(data, fronts=safe))
    if set(manual) - seen:
        raise SystemExit("Missing hand drawings in pack.")
    save(dest/"index.json", {"tiles": sorted(p.stem for p in dest.glob("*_*.json"))})
    return count


def pack(root):
    dest = Path("public/map/fronts")
    data = root/"read"
    hands = snapshot(data)
    manual = {key(tile, f):f for tile, fronts in hands.items() for f in fronts}
    publish(root, dest, manual=hands)
    for conflict in load(data/"hand-conflicts.json"):
        print("Hand conflict", conflict)
    held = check(dest, manual)
    blocked = {k:v for k,v in held.items() if k in manual}
    save(data/"held-hand.json", blocked)
    for k, issue in blocked.items():
        print("Hand front needs inspection", k, issue, flush=True)
    count = filter_tiles(dest, manual, held)
    verify()
    save(data/"held.json", held)
    print(count, "fronts built,", len(manual)-len(blocked), "hand drawings verified,",
          len(held), "held for review including", len(blocked), "hand drawings", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    pack(parser.parse_args().root)
