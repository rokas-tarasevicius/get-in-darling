"""One cache per wall, independent of tile assembly and of the manual reference."""
import hashlib
import json
import os
import tempfile
from pathlib import Path

import vision


def load(path):
    return json.loads(path.read_bytes())


def compact(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def save_tile(path, obj):
    """Use the hand survey writer's order and one front per line for independent street edits."""
    def number(v):
        f = float(v)
        return int(f) if f.is_integer() else f
    lines = []
    for f in sorted(obj["fronts"],key=lambda f:(f["building"],f["edges"][0])):
        lines.append(compact(json.loads(compact(f),parse_float=number)))
    title = compact(dict(v=1,tile=obj["tile"]))[:-1]
    write(path,(title+',"fronts":[\n'+',\n'.join(lines)+'\n]}\n').encode())


def save(path, obj):
    write(path,compact(obj).encode()+b"\n")


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() and path.read_bytes() == data:
        return
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as fh:
        fh.write(data)
    os.replace(fh.name, path)


def stamp(folder):
    # meta.json is the mark that `photos` is done: written after all four images.
    h = hashlib.sha256((folder / "meta.json").read_bytes())
    for name in ("grid", "ground", "flat", "street"):
        f = folder / (name + ".jpg")
        if f.exists():
            h.update(str(f.stat().st_mtime_ns).encode())
    return h.hexdigest()[:20]


def ask(folder, target, meta, fingerprint, model, failures=()):
    path = target / ("review.json" if failures else "vision.json")
    key = [fingerprint, model, list(failures)]
    if path.exists():
        cached = load(path)
        cached["answer"].setdefault("left", 0)  # first prototype was measured from x=0
        if cached["key"] == key and vision.valid(cached["answer"], vision.DETAIL if model == vision.DETAIL_MODEL else vision.SCHEMA):
            return cached["answer"]
    answer, usage = vision.read(folder, meta, model, failures)
    if stamp(folder) != fingerprint:
        raise vision.VisionError("updated")
    save(path, {"key": key, "stats": usage, "answer": answer})
    return answer
