"""Count only current wall runs. Rank weak reads near the fixed comparison sites for follow-up."""
import argparse
from collections import Counter, defaultdict
import csv
from pathlib import Path
from math import hypot

import boards
from cache import load, save, stamp
from hand import snapshot, claims
from run import usable


def sites(root):
    scores = root/"twin/fronts.tsv"
    points = Path(__file__).resolve().parents[1]/"twin/places.json"
    if not scores.exists() or not points.exists():
        return []
    with scores.open() as f:
        bad = {r["key"]:int(r["score"]) for r in csv.DictReader(f,delimiter="\t")}
    return [(p["x"],p["z"],bad[p["key"]]) for p in load(points) if p["key"] in bad]


def report(root):
    data = root/"read"
    hands = snapshot(data)
    manual = claims(hands)
    gaps = []
    held = load(data/"held.json") if (data/"held.json").exists() else {}
    def gap(m):
        gaps.append({k:m[k] for k in ("a", "b", "priority", "key")})
    current = boards.outlines(root)
    proof = sites(root)
    totals = defaultdict(Counter)
    weak = []
    for f in (root/"photos").glob("*_*/*/meta.json"):
        try:
            m = load(f)
            if boards.offsets(current,m) is None:
                continue
            key = m["key"]
            counts = totals[m["priority"]]
            counts["walls"]+=1
            if any((m["building"],e) in manual for e in m["edges"]):
                counts["hand"]+=1
                continue
            if not usable(m):
                gap(m)
                counts["noPhoto"]+=1
                continue
            counts["usable"]+=1
            path = data/key/"report.json"
            if not path.exists():
                continue
            r = load(path)
            if r["version"][1] != stamp(f.parent):
                counts["changed"]+=1
                continue
            counts["read"]+=1
            counts[r["status"]]+=1
            counts["published"]+=bool(r["published"])
            if r["status"] == "rejected":
                gap(m)
            issues = list(dict.fromkeys(r.get("review", r["checks"]) + r.get("details", [])))
            if key in held:
                counts["held"]+=1
                issues.append(held[key])
            if not issues and r["published"]:
                continue
            x,z = [(a+b)/2 for a,b in zip(m["a"],m["b"])]
            rating = min((s for u,v,s in proof if hypot(x-u,z-v)<25+m["length"]/2),default=101)
            weak.append(((m["priority"],rating,r["published"],not m["shops"],-m["coverage"],key),issues))
        except FileNotFoundError:
            continue
    save(data/"weak.json", [dict(key=k[-1],checks=issues,nearbyScore=k[1] if k[1]<=100 else None)
                             for k,issues in sorted(weak)])
    save(data/"progress.json", {str(k):dict(v) for k,v in sorted(totals.items())})
    for k,v in sorted(totals.items()):
        print(k,dict(v))
    print(sum(map(len, hands.values())), "hand fronts across", len(hands), "tiles", flush=True)
    return gaps


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root",type=Path)
    report(parser.parse_args().root)
