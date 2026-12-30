"""Compress the masters into what the game loads: KTX2 that stays packed on the graphics chip.

    BASISU=… python3 pack.py --masters /tmp/masters [--jobs 3] [name ...]

public/textures/city/alb/<size>/<name>.ktx2   colour, height as alpha
public/textures/city/nrm/<size>/<name>.ktx2   slope to the right as grey, slope upwards as alpha

Both are ETC1S, whose two halves are packed apart from each other: one byte a pixel on the chip.
UASTC would take three times the download for the same error on surfaces as rough as these.

public/textures/city/<alb|nrm|rooms>/128.ktx2 all of them at 128 pixels, in one file, in the order of LAYERS and rooms.json

The three small files are what every visit begins with. The 512 of a material (with its smaller
levels) comes as soon as a wall of it stands near, 1024 and 2048 (one level each) only when it
is so close that the screen can show the difference: see src/view/core/textures.ts. With --rooms
it packs what tools/assets/rooms/finish.py left in the masters folder. Whenever a 512 changes, or
there is a new material or room: --small, which needs nothing but the files in the folder.
"""
import argparse
import json
import os
import pathlib
import struct
import subprocess
from concurrent.futures import ThreadPoolExecutor

from build import CITY
from lib import MATERIALS, SIZES

BASISU = os.environ.get("BASISU", "basisu")
# Roofs, and what stands far off or covers little: their sharpest size may weigh half.
FAR = {"slate", "tile-clay", "lead", "roof-felt", "plywood", "metal-panel", "metal-shutter", "gravel", "grass", "bark", "plain", "yorkstone"}
# Quiet surfaces, where a coarser code cannot be seen: more of the file may go.
QUIET = {"plain", "stucco", "metal-panel", "lead", "metal-paint", "wood-paint", "brick-painted"}


def pack(src, dst, relief, size, quiet, far=False):
    dst.parent.mkdir(parents=True, exist_ok=True)
    args = ["-ktx2", "-comp_level", "2", "-q", "64" if far and size == max(SIZES) else "200" if quiet else "255", "-max_threads", "2"]
    if size == min(SIZES):
        args += ["-mipmap"]
    if relief:
        args += ["-linear"]
    tmp = dst.with_suffix(".tmp.ktx2")
    run = subprocess.run([BASISU, *args, "-file", str(src), "-output_file", str(tmp)], capture_output=True, text=True, timeout=1500)
    if run.returncode:
        raise RuntimeError(run.stdout[-600:] + run.stderr[-600:])
    head = tmp.read_bytes()[:80]
    levels = size.bit_length() if size == min(SIZES) else 1
    if struct.unpack_from("<2I", head, 20) != (size, size) or struct.unpack_from("<I", head, 40)[0] != levels:
        raise RuntimeError(f"{dst.name}: not {size} pixels with {levels} levels")
    tmp.replace(dst)
    return dst.stat().st_size


def rooms(a):
    """Interiors: 512 with its smaller levels, and 1024 alone. No alpha: half a byte a pixel."""
    from PIL import Image
    total = {}
    for src in sorted(a.masters.glob("*.png")):
        if "-512" in src.stem or a.names and src.stem not in a.names:
            continue
        small = src.with_name(src.stem + "-512.png")
        Image.open(src).resize((512, 512), Image.LANCZOS).save(small)
        for n, f in ((512, small), (1024, src)):
            total[n] = total.get(n, 0) + pack(f, a.out / "rooms" / str(n) / f"{src.stem}.ktx2", False, n, False)
    print("rooms", ", ".join(f"{n}: {v / 1e6:.1f} MB" for n, v in total.items()))


def small(out):
    """All pictures of a kind at 128 pixels as the layers of one file: a hundred small files would cost more in questions than in bytes."""
    import re
    import tempfile
    names = re.search(r"LAYERS = \[(.*?)\]", (CITY.parents[2] / "src/view/city/kit/mats.ts").read_text(), re.S)[1]
    kinds = dict.fromkeys(("alb", "nrm"), re.findall(r"'([\w-]+)'", names))
    kinds["rooms"] = [r["id"] for r in json.loads((out / "rooms.json").read_text())["rooms"]]
    for kind, list_ in kinds.items():
        with tempfile.TemporaryDirectory() as tmp:
            args = []
            for i, name in enumerate(list_):
                d = pathlib.Path(tmp) / f"{i:02d}"
                d.mkdir()
                # The third level of a 512 is the picture at 128. 1 is the format with alpha, 0 the one without.
                subprocess.run([BASISU, "-unpack", "-no_ktx", "-format_only", "0" if kind == "rooms" else "1", "-file", str((out / kind / "512" / f"{name}.ktx2").resolve())], cwd=d, check=True, capture_output=True)
                pic = next(iter(sorted(d.glob("*_rgba_*_2_*.png")) or sorted(d.glob("*_rgb_*_2_*.png"))))
                args += ["-file", str(pic)]
            dst = out / kind / "128.ktx2"
            subprocess.run([BASISU, "-ktx2", "-tex_type", "2darray", "-mipmap", "-comp_level", "2", "-q", "255", "-max_threads", "3", *(["-linear"] if kind == "nrm" else []), *args, "-output_file", str(dst)], check=True, capture_output=True)
            head = dst.read_bytes()[:48]
            if struct.unpack_from("<2I", head, 20) != (128, 128) or struct.unpack_from("<I", head, 32)[0] != len(list_) or struct.unpack_from("<I", head, 40)[0] != 8:
                raise RuntimeError(f"{dst}: not {len(list_)} pictures of 128 pixels with 8 levels")
            print(f"{kind} 128: {len(list_)} pictures, {dst.stat().st_size / 1e3:.0f} kB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("names", nargs="*")
    ap.add_argument("--masters", type=pathlib.Path)
    ap.add_argument("--out", type=pathlib.Path, default=CITY)
    ap.add_argument("--jobs", type=int, default=3)
    ap.add_argument("--rooms", action="store_true")
    ap.add_argument("--small", action="store_true")
    ap.add_argument("--print", type=pathlib.Path, dest="sheet", help="the sheet of 4096 pixels that tools/assets/print/atlas.py --twice wrote")
    a = ap.parse_args()
    if a.sheet:  # UASTC took 9.9 MB for it; at this quality the small print of a timetable is just as legible
        out = a.out / "print-4096.ktx2"
        subprocess.run([BASISU, "-ktx2", "-mipmap", "-comp_level", "2", "-q", "255", "-max_threads", "3", "-file", str(a.sheet), "-output_file", str(out)], check=True, stdout=subprocess.DEVNULL)
        return print(f"print {out.stat().st_size / 1e6:.1f} MB")
    if a.small:
        return small(a.out)
    if a.rooms:
        return rooms(a)
    jobs = [(k, n, name) for name in a.names or MATERIALS for k in ("alb", "nrm") for n in SIZES]
    total = {}
    with ThreadPoolExecutor(a.jobs) as pool:
        run = lambda j: pack(a.masters / j[2] / f"{j[0]}-{j[1]}.png", a.out / j[0] / str(j[1]) / f"{j[2]}.ktx2", j[0] == "nrm", j[1], j[2] in QUIET, j[2] in FAR)
        for (k, n, name), size in zip(jobs, pool.map(run, jobs)):
            print(f"{name:16s} {k} {n:5d} {size / 1e3:7.0f} kB", flush=True)
            total[k, n] = total.get((k, n), 0) + size
    print("total", ", ".join(f"{k} {n}: {v / 1e6:.1f} MB" for (k, n), v in total.items()))


if __name__ == "__main__":
    main()
