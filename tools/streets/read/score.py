"""Re-run the frozen ruler. A rejected front counts as a miss, never a smaller denominator."""
import argparse
from collections import Counter
from pathlib import Path
from math import dist

from cache import load, stamp
from measure import measure
from pixels import Photo
from survey import expand

RULER = Path(__file__).with_name("reference.json")


def raw(answer, photo):
    """Score transcription before rejection. Colour and edge refinement still come from pixels."""
    start = answer["left"]
    result, x0 = [], start
    for h in answer["houses"]:
        rows = []
        y0 = h["groundTop"]
        for f in h["floors"]:
            groups = [g for g in f["groups"] if g["head"] > g["sill"] and g["w"] > 0]
            rows.append({"windows": photo.row(groups, x0, h["right"], y0, f["top"])})
            y0 = f["top"]
        c = photo.wall(x0, h["right"], h["groundTop"], h["top"], rows, h["wallPatch"], h["bands"])
        for row in rows:
            for w in row["windows"]:
                w["x"] -= start
        result.append(dict(top=h["top"], storeys=rows, wall=dict(material=h["material"], colour=c),
                           ground=dict(shops=h["shops"])))
        x0 = h["right"]
    return {"houses": result}


def rgb(code):
    return [int(code[i:i+2], 16) for i in (1, 3, 5)]


def compare(reference, front, hits, total):
    def score(field, ok):
        total[field] += 1
        hits[field] += int(bool(ok))

    actual = front["houses"] if front else []
    target = reference["houses"]
    score("Houses", len(actual) == len(target))
    score("Storeys", [len(h["storeys"]) for h in actual] == [len(h["rows"]) for h in target])
    score("Windows on every floor", [[len(f["windows"]) for f in h["storeys"]] for h in actual] ==
          [[len(f) for f in h["rows"]] for h in target])
    for i, expected in enumerate(target):
        h = actual[i] if i < len(actual) else None
        score("Wall top ±50 cm", h and abs(h["top"]-expected["top"]) <= .50001)
        score("Material", h and h["wall"]["material"] == expected["material"])
        c = h and h["wall"]["colour"]
        score("Wall colour", c and dist(rgb(c), rgb(expected["colour"])) <= 40)
        for j, row in enumerate(expected["rows"]):
            pool = list(h["storeys"][j]["windows"]) if h and j < len(h["storeys"]) else []
            # One-to-one matching within a floor. Prevent a missing left-hand window shifting the whole row.
            pairs = sorted((abs(w["x"]-r[0]), k, n) for n, w in enumerate(pool) for k, r in enumerate(row))
            used, match = set(), {}
            for dx, k, n in pairs:
                if dx < 1 and n not in used and k not in match:
                    used.add(n)
                    match[k] = pool[n]
            for k, (x, width, y0, y1) in enumerate(row):
                w = match.get(k)
                position = w and max(abs(w["x"]-x), abs(w["y0"]+w["y1"]-y0-y1)/2) <= .20001
                size = w and max(abs(w["w"]-width), abs(w["y1"]-w["y0"]-y1+y0)) <= .20001
                score("Window centre ±20 cm", position)
                score("Window size ±20 cm", size)
                score("Both window tests", position and size)
        shops = h["ground"]["shops"] if h else []
        for j, (name, kind, awning) in enumerate(expected["shops"]):
            s = shops[j] if j < len(shops) else None
            if name is not None:
                score("Exact shop name", s and s["name"] == name)
            score("Shop kind", s and s["kind"] == kind)
            score("Awning present or absent", s and bool(s.get("awning")) == awning)


def agreement(read, expected, counts):
    """Compare whole walls, keeping absent replies and case-sensitive name lists in the totals."""
    a, b = read["houses"], expected["houses"]
    counts["matched walls"] += 1
    counts["no measurement"] += not a
    counts["same house count"] += len(a) == len(b)
    counts["same storey counts"] += [len(h["levels"]) for h in a] == [len(h["storeys"]) for h in b]
    rows = [[max(0,len(row)-3) for row in h["windows"]] for h in a]
    counts["same window counts"] += rows == [[len(row["windows"]) for row in h["storeys"]] for h in b]
    names = [s["name"] for h in b for s in h["ground"]["shops"] if s["name"]]
    if names:
        counts["named walls"] += 1
        counts["same names"] += names == [s["name"] for h in a for s in h["shops"] if s["name"]]


def live(root):
    from hand import snapshot
    counts = Counter()
    for tile, fronts in snapshot(root).items():
        for front in fronts:
            key = f'{tile}/{front["building"]}_{front["edges"][0]}'
            folder = root.parent/"photos"/key
            path = root/key/"survey.json"
            try:
                if not path.exists() or load(folder/"meta.json")["edges"] != front["edges"]:
                    continue
                first = load(path)
                if first["key"] == stamp(folder):
                    agreement(first["answer"], front, counts)
            except FileNotFoundError:
                continue  # `photos` moved a superseded view.
    print(dict(counts))
    return counts


def evaluate(root, checked, mode="first"):
    hits, total, rejected = Counter(), Counter(), 0
    for ref in load(RULER):
        folder = root / "reference" / str(ref["id"])
        cache = root / "results" / str(ref["id"])
        meta = load(folder/"meta.json")
        photo = Photo(folder, meta)
        if mode == "batch":
            # Pilot batches measured a common width per row and awning presence only.
            row = load(root/"batch"/(str(ref["id"])+".json"))
            for h in row["houses"]:
                h.setdefault("skyline", "hidden")
                h.setdefault("windowKind", "fixed")  # only used for pixel sampling, never published
            observed = expand(row)
            for h, source in zip(observed["houses"], row["houses"]):
                for s, orig in zip(h["shops"], source["shops"]):
                    s["awning"] = orig["awning"]
            compare(ref, raw(observed, photo), hits, total)
            continue
        response = load(root/"strong"/str(ref["id"])/"review.json" if mode == "strong" else cache/"vision.json")
        if response["key"][0] != stamp(folder):
            raise ValueError(f"Reference photo changed: {ref['id']}")
        answer = response["answer"]
        answer.setdefault("left", 0)
        if checked:
            front, flags = measure(meta, answer, photo)
            if flags and mode == "first" and (cache/"review.json").exists():
                review = load(cache/"review.json")["answer"]
                review.setdefault("left", 0)
                second, issues = measure(meta, review, photo)
                if review["view"] == "wrong":
                    front = None
                elif second and (not front or len(issues) <= len(flags)):
                    front = second
        else:
            front = raw(answer, photo)
        rejected += not front
        compare(ref, front, hits, total)
    print("Rejected", rejected)
    for field, n in total.items():
        print(f"| {field} | {hits[field]}/{n} | {hits[field]*100/n:.1f}% |")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, help="read/ in the shared work area")
    parser.add_argument("--checked", action="store_true")
    parser.add_argument("--mode", choices=("first","batch","strong","hand"), default="first")
    args = parser.parse_args()
    if args.mode == "hand":
        live(args.root)
    else:
        evaluate(args.root, args.checked, args.mode)
