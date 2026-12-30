"""Step 1. Clip the OpenStreetMap extract to the area we need and store it in world coordinates.

One slow pass over the big file; every later step reads the small result.
"""
from __future__ import annotations
import osmium
import numpy as np
from pyproj import Transformer
from .common import RAW, ORIGIN_E, ORIGIN_N, Timer, save

# Everything the height data covers, so the far skyline can use it too.
E0, E1, N0, N1 = 524000, 535000, 176000, 184000


def run() -> None:
    to_ll = Transformer.from_crs(27700, 4326, always_xy=True)
    to_en = Transformer.from_crs(4326, 27700, always_xy=True)
    ll = [to_ll.transform(e, n) for e in (E0, E1) for n in (N0, N1)]
    west, east = min(p[0] for p in ll), max(p[0] for p in ll)
    south, north = min(p[1] for p in ll), max(p[1] for p in ll)
    path = str(RAW / "greater-london.osm.pbf")
    ids, lons, lats, node_tags, ways, rels = [], [], [], {}, {}, {}

    class First(osmium.SimpleHandler):
        """Nodes in the box, ways touching it, and every relation that uses one of those ways."""
        def __init__(self):
            super().__init__()
            self.seen, self.need = set(), set()

        def node(self, n):
            lon, lat = n.location.lon, n.location.lat
            if west <= lon <= east and south <= lat <= north:
                self.seen.add(n.id); ids.append(n.id); lons.append(lon); lats.append(lat)
                if len(n.tags): node_tags[n.id] = {t.k: t.v for t in n.tags}

        def way(self, w):
            refs = [nd.ref for nd in w.nodes]
            if any(r in self.seen for r in refs):
                ways[w.id] = (refs, {t.k: t.v for t in w.tags})
                self.need.update(r for r in refs if r not in self.seen)

        def relation(self, r):
            mem = [(m.type, m.ref, m.role) for m in r.members]
            if any((t == "w" and i in ways) or (t == "n" and i in self.seen) for t, i, _ in mem):
                rels[r.id] = (mem, {t.k: t.v for t in r.tags})

    with Timer("scan"):
        h = First(); h.apply_file(path)
    # Ways that leave the box still need the rest of their nodes, and big area relations need ways outside it.
    missing_ways = set()
    for mem, tags in rels.values():
        if tags.get("type") in ("multipolygon", "boundary") and (tags.get("boundary") == "administrative" and tags.get("admin_level") in ("6", "8") or "building" in tags or "natural" in tags or "leisure" in tags or "waterway" in tags or "landuse" in tags):
            missing_ways.update(i for t, i, _ in mem if t == "w" and i not in ways)
    if missing_ways:
        with Timer(f"{len(missing_ways)} outside ways"):
            for o in osmium.FileProcessor(path, osmium.osm.WAY).with_filter(osmium.filter.IdFilter(missing_ways)):
                refs = [nd.ref for nd in o.nodes]
                ways[o.id] = (refs, {t.k: t.v for t in o.tags}); h.need.update(r for r in refs if r not in h.seen)
    if h.need:
        with Timer(f"{len(h.need)} outside nodes"):
            for o in osmium.FileProcessor(path, osmium.osm.NODE).with_filter(osmium.filter.IdFilter(h.need)):
                ids.append(o.id); lons.append(o.location.lon); lats.append(o.location.lat)
    e, n = to_en.transform(np.array(lons), np.array(lats))
    order = np.argsort(np.array(ids, np.int64))
    nid = np.array(ids, np.int64)[order]
    xz = np.stack([np.asarray(e) - ORIGIN_E, ORIGIN_N - np.asarray(n)], 1)[order]
    save("osm", {"nid": nid, "xz": xz, "node_tags": node_tags, "ways": ways, "rels": rels})
    print(f"nodes {len(nid)}  tagged {len(node_tags)}  ways {len(ways)}  relations {len(rels)}")


if __name__ == "__main__":
    run()
