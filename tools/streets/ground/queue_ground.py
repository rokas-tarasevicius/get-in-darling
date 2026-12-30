"""Run in order, releasing the shared resource slot after each restartable batch."""
import argparse
from collections import defaultdict
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

HERE = Path(__file__).resolve().parent
WORK = Path(os.environ.get("BL_STREETS", "data/work/streets")) / "ground"


def call(script, *args):
    wrapper = os.environ.get("BL_HEAVY", "heavy")
    command = [wrapper, "nice", "-n", "10", sys.executable, str(HERE / script)]
    subprocess.run([*command, *map(str, args)], check=True)


def batch(work, start, end, workers, refresh):
    from cameras import CACHE, fetch
    from mosaic import chips, produce, SIDE
    from source import write
    current = work[start:end]
    fetch(current, workers)
    subprocess.run([sys.executable, str(HERE / "mask.py")], check=True, text=True,
                   input=json.dumps([p["id"] for p in current]))
    todo = chips(current, 4)
    # Include neighbours from preceding batches. Recompose the seam as new views arrive.
    index = defaultdict(list)
    for p in work:
        index[int(p["x"]//SIDE), int(p["z"]//SIDE)].append(p)
    neighbours = {(x, z) for i, j in todo for x in range(i-1, i+2) for z in range(j-1, j+2)}
    extra = [p for key in sorted(neighbours) for p in index.get(key, [])]
    joined = chips(extra, 4)
    produce({key: sorted(set(joined.get(key, []) + todo[key])) for key in todo}, refresh=refresh)
    absent = [p["id"] for p in current if not (CACHE / (p["id"]+".json")).is_file()]
    write(WORK / "progress" / f"{start}.json",
          dict(v=1, ids=[p["id"] for p in current], end=end, missing=absent))


def pending(work, through, size, refresh, retry):
    for priority in range(1, through+1):
        indices = [k for k, p in enumerate(work) if p["priority"] == priority]
        if not indices:
            continue
        for start in range(indices[0], indices[-1]+1, size):
            end = min(start+size, indices[-1]+1)
            done = WORK / "progress" / f"{start}.json"
            if done.exists() and not refresh:
                note = json.loads(done.read_text())
                if note.get("ids") == [p["id"] for p in work[start:end]] and not (retry and note["missing"]):
                    continue
            yield priority, start, end


def run(args):
    if not (WORK / "work.json").exists():
        call("cameras.py", "--limit", 0)
    work = json.loads((WORK / "work.json").read_text())
    if args.batch is not None:
        batch(work, *args.batch, args.workers, args.refresh)
        return
    jobs = list(pending(work, args.through, args.size, args.refresh, args.retry))
    for number, (priority, start, end) in enumerate(jobs, 1):
        if shutil.disk_usage(WORK).free < 24e9:
            raise RuntimeError("Low disk space. Resume once space is available.")
        print("Priority", priority, "cameras", start, "to", end, flush=True)
        extra = ["--refresh"] if args.refresh else []
        call("queue_ground.py", "--batch", start, end, "--workers", args.workers, *extra)
        if number == args.limit:
            return
        if number == len(jobs) or jobs[number][0] != priority:
            call("measure.py")
            call("absence.py")
            call("canopy.py")
            call("align.py", "--through", priority)
            call("strokes.py")
    # A run can be interrupted after its last batch, before one of these passes.
    if not jobs:
        call("measure.py")
        call("absence.py")
        call("canopy.py")
        call("align.py", "--through", args.through)
        call("strokes.py")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--batch", type=int, nargs=2, help=argparse.SUPPRESS)
    parser.add_argument("--through", type=int, choices=range(1, 5), default=4)
    parser.add_argument("--workers", type=int, choices=range(1, 5), default=3)
    parser.add_argument("--size", type=int, choices=range(1, 501), default=400, metavar="N")
    parser.add_argument("--limit", type=int, help="Stop immediately after this many new batches")
    parser.add_argument("--refresh", action="store_true", help="Reprocess with the current poses")
    parser.add_argument("--retry", action="store_true", help="Retry missing photos")
    run(parser.parse_args())
