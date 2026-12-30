"""Download the CC0 surface scans that build.py uses for grain.

    python3 -I fetch_scans.py /tmp/scans

Each scan lands in its own new directory: <dir>/<id>/col.jpg, hgt.jpg and, for those whose
finest relief counts, nor.jpg. Everything here is CC0 (ambientCG, Poly Haven). About 330 MB.
"""
import io
import pathlib
import sys
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor

AMBIENTCG = ["Concrete047A", "Grass001", "Grass004", "Gravel022"]
STONE = ["Granite002A", "Granite005A"]
POLYHAVEN = ["japanese_sycamore"]
FINE = ["brick_wall_02", "brick_wall_005", "brown_brick_02", "red_brick", "brick_4", "asphalt_02", "asphalt_04",
        "asphalt_pit_lane", "painted_plaster_wall", "sandstone_cracks"]


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def ambientcg(root, name, res="1K"):
    out = root / name
    out.mkdir(parents=True, exist_ok=True)
    if (out / "col.jpg").exists():
        return name, 0
    blob = get(f"https://ambientcg.com/get?file={name}_{res}-JPG.zip")
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        for info in z.infolist():
            if info.filename.endswith("_Color.jpg"):
                (out / "col.jpg").write_bytes(z.read(info))
            elif info.filename.endswith("_Displacement.jpg"):
                (out / "hgt.jpg").write_bytes(z.read(info))
    return name, len(blob)


def polyhaven(root, name, res="1k", maps=(("diff", "col"), ("disp", "hgt"))):
    out = root / name
    out.mkdir(parents=True, exist_ok=True)
    if (out / f"{maps[-1][1]}.jpg").exists():
        return name, 0
    base = f"https://dl.polyhaven.org/file/ph-assets/Textures/jpg/{res}/{name}/{name}"
    size = 0
    for theirs, ours in maps:
        blob = get(f"{base}_{theirs}_{res}.jpg")
        (out / f"{ours}.jpg").write_bytes(blob)
        size += len(blob)
    return name, size


def main():
    root = pathlib.Path(sys.argv[1])
    fine = lambda r, n: polyhaven(r, n, "4k", (("diff", "col"), ("disp", "hgt"), ("nor_gl", "nor")))
    jobs = [(ambientcg, n) for n in AMBIENTCG] + [(polyhaven, n) for n in POLYHAVEN] + [(lambda r, n: ambientcg(r, n, "4K"), n) for n in STONE] + [(fine, n) for n in FINE]
    total = 0
    with ThreadPoolExecutor(8) as pool:
        for f in [pool.submit(fn, root, n) for fn, n in jobs]:
            try:
                name, size = f.result()
                total += size
                print(f"{name} {size / 1e6:.1f} MB")
            except Exception as e:  # keep going: build.py reports what is missing
                print("failed", e)
    print(f"total {total / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
