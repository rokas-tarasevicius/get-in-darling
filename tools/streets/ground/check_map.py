"""Read an existing Street snapshot without running or saving a bake. Write only proof inputs."""
from collections import defaultdict
import math
import os
from pathlib import Path
import sys

import numpy as np
import shapely as sh

from source import WORK, write
from apply import apply, read

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "map"))
from bake.street import Street, LISTS
from bake.common import load
from bake.corrections import paint
from bake.heights import get


def check():
    os.environ.pop("BL_AREA", None)  # never create an OSM clip during a check
    st = Street("zone1")
    st.region = st.region.intersection(sh.box(-512, -1024, -256, -768)) if "--block" in sys.argv else st.region
    snapshot = load("street_zone1")
    for key in LISTS:
        setattr(st, key, snapshot[key])
    was = {id(p) for k in ("trees", "props") for p in getattr(st, k)}
    print("Loaded street snapshot", flush=True)
    corrections = Path(os.environ.get("BL_GROUND", WORK / "corrections"))
    apply(st, snapshot["overlays"], corrections)
    # Use the clipping and parking rules of `tools/map` itself. No tile is built.
    edits = list(read(corrections, "marks"))
    if edits:
        street = {key: getattr(st, key) for key in LISTS}
        paint(street, edits, get("zone1"), defaultdict(list))
        st.props, st.marks = street["props"], street["marks"]
    solids = {(s[1], s[2]) for s in st.solids}
    solids.update((s[1], s[2]) for s in st.rails)
    changed = [p for p in st.trees + st.props if id(p) not in was]
    unpaired = [p for p in changed if (p["x"], p["z"]) not in solids]
    road = [p for p in changed if st.in_road((p["x"], p["z"]))]
    print(len(changed), "new or moved,", len(unpaired), "missing solids,", len(road), "in road", flush=True)
    assert not (unpaired or road)
    # Small proof overlays. The game receives neither the source credentials nor any photo.
    tiles = defaultdict(lambda: {k: [] for k in ("props", "trees", "lamps", "marks")})
    for k in ("props", "trees", "lamps", "marks"):
        for p in getattr(st, k):
            if k == "marks":
                x, _, z = np.mean(p["pts"], 0)
                p = {**p, "pts": np.asarray(p["pts"]).round(3).ravel().tolist()}
            else:
                x, z = p["x"], p["z"]
            tiles[f"{math.floor(x/256)}_{math.floor(z/256)}"][k].append(p)
    for name, data in tiles.items():
        if "--block" in sys.argv and name != "-2_-4":
            continue
        write(WORK / "check" / (name+".json"), data)


if __name__ == "__main__":
    check()
