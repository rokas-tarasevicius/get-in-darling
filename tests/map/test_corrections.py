"""Small tests for the offline street pass. No OSM or laser data required."""
from collections import defaultdict
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import pickle

import numpy as np
from shapely import Point, Polygon, box

from bake.common import save
from bake.corrections import MATERIAL, affected, inputs, items, move_wall, observations, paint, prepare, track
from bake.tiles import CLASS, KERB, Ground, drape


def flat(x, z):
    return np.zeros_like(x, dtype=float) + 4


def building():
    # Negative winding in world x,z. The west wall faces the street.
    ring = np.array([[250., 10.], [250., 20.], [261., 20.], [261., 10.]])
    return dict(ring=ring, poly=Polygon(ring), bid=72, base=4., ground=4., eaves=11.,
                holes=[], edges=np.array([0, 3, 2, 3]), shops=[dict(edge=1, frm=0, to=11.)])


class Corrections(unittest.TestCase):
    def test_wall_keeps_identity_across_a_tile_boundary(self):
        b = building()
        plate = dict(x=249.95, z=15.)
        move_wall(b, dict(edges=[0], setback=2.4), flat, [plate])
        self.assertEqual(b["tile"], (0, 0))
        self.assertGreater(b["poly"].centroid.x, 256)
        self.assertFalse(b["poly"].contains(Point(251, 15)))
        self.assertAlmostEqual(plate["x"], 252.35)
        self.assertAlmostEqual(b["shops"][0]["to"], 8.6)
        self.assertAlmostEqual(b["base"], 4.12)
        np.testing.assert_allclose(b["foot"], [4.12] * 4)
        self.assertEqual(b["edges"].tolist(), [0, 3, 2, 3])
        self.assertEqual(b["bid"], 72)

    def test_invalid_wall_never_replaces_a_building(self):
        for edit in [dict(edges=[0], setback=12), dict(edges=[4], setback=1), dict(edges=[], setback=1)]:
            b = building()
            with self.assertRaises(ValueError): move_wall(b, edit, flat, [])
            self.assertEqual(b["poly"].area, 110.)

    def test_repaint_retains_both_ends_and_higher_road(self):
        street = dict(parked=[], props=[], marks=[
            dict(kind="double-yellow", pts=drape(flat, [[-60, 8], [520, 8]], up=up))
            for up in (0, 6)])
        index = defaultdict(list)
        paint(street, [dict(kind="single-red", pts=[[100, 8.3], [110, 8.3]])], flat, index)
        a, b, high, measured = street["marks"]
        self.assertAlmostEqual(a["pts"][-1, 0], 100)
        self.assertAlmostEqual(b["pts"][0, 0], 110)
        self.assertEqual(high["pts"][0, 1], 10)
        self.assertEqual(measured["kind"], "single-red")
        self.assertIn((-1, 0), index)
        self.assertIn((2, 0), index)
        paint(street, [dict(kind="clear-lines", pts=[[99, 8.2], [111, 8.2]])], flat, index)
        self.assertEqual([m["kind"] for m in street["marks"]], ["double-yellow"] * 3)

    def test_loading_ticks_and_road_lines_are_independent(self):
        tick = dict(kind="single-yellow", pts=drape(flat, [[12, 2], [12, 2.32]], up=.125))
        street = dict(parked=[], props=[], marks=[tick])
        paint(street, [dict(kind="double-yellow", pts=[[8, 2], [14, 2]])], flat, defaultdict(list))
        self.assertIs(street["marks"][0], tick)
        self.assertEqual(street["marks"][1]["kind"], "double-yellow")

    def test_aligned_and_canopy_evidence_invalidates_its_observation(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            def put(section, *rows):
                folder = root / section
                folder.mkdir(exist_ok=True)
                (folder / "0_0.json").write_text(json.dumps(dict(v=1, tile="0_0", items=rows)))
            put("survey", dict(kind="tree", id="a", x=50, z=50), dict(kind="lamp", id="b", x=210, z=50))
            before, after = defaultdict(list), defaultdict(list)
            observations(root, before)
            put("aligned", dict(id="b", x=260, z=50))
            put("canopy", dict(id="a", leaves=[1, 2]))
            put("reviewed", dict(pts=[[40, 240], [50, 250], [30, 260]], props=[], details=[]))
            observations(root, after)
            self.assertEqual(affected(before, after), {(0, 0), (1, 0), (0, 1)})

    def test_paint_clears_parked_shapes_and_models_together(self):
        cars = [dict(x=x, z=1, van=van) for x, van in [(1, False), (40, False), (41, True), (77, False)]]
        props = [dict(kind="parked-van" if c["van"] else "parked-car", **c) for c in cars]
        street = dict(parked=cars, props=props + [dict(kind="lamp", x=1, z=1)], marks=[])
        paint(street, [dict(kind=k, pts=[[x, 0], [x, 2]]) for k, x in
                       [("double-red", 0), ("stop", 25), ("zigzag", 82)]], flat, defaultdict(list))
        self.assertEqual([p["x"] for p in street["parked"]], [40])
        self.assertEqual([p["kind"] for p in street["props"]], ["parked-car", "lamp"])

    def test_materials_respect_kerbs_and_crossings(self):
        g = Ground.__new__(Ground)
        g.materials = ["pedestrian-setts", "concrete", "bus"]
        g.layers = dict.fromkeys("road drive track building margin plaza square path green hole island crossing bus cycle red setts water rails measured_concrete measured_bus".split(), Polygon())
        g.layers.update(road=box(0, 0, 8, 16), crossing=box(0, 6, 8, 8),
                        measured_concrete=box(0, 0, 16, 16), measured_bus=box(0, 0, 16, 16))
        g.layers["measured_pedestrian-setts"] = box(0, 0, 16, 8)
        g.near = lambda name, area: g.layers[name]
        faces, names = g.faces(box(0, 0, 16, 16))
        areas = {k: sum(f.area for f in faces[names == k]) for k in set(names)}
        self.assertEqual(areas, {"bus": 112, "crossing": 16, "concrete": 64, "pedestrian-setts": 64})
        self.assertEqual(CLASS[MATERIAL["pedestrian-setts"]], ("setts", "pavement", KERB))
        self.assertEqual(CLASS[MATERIAL["setts"]], ("setts", "setts", 0))
        self.assertEqual(CLASS[MATERIAL["concrete"]][1], "pavement")
        self.assertEqual(CLASS[MATERIAL["york-stone"]][0], "paving")

    def test_review_flags_are_inert_and_retries_start_from_the_original(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            work, cache, out = root / "base", root / "edition", root / "out"
            (out / "tiles").mkdir(parents=True)
            (out / "sim.blt").touch()
            tiles = {(i, 0): {} for i in range(4)}
            for i, j in tiles: (out / "tiles" / f"{i}_{j}.blt").touch()
            save("tiles_test", tiles, work)
            save("street_test", dict(plates=[]), work)
            save("buildings_test", [building()], work)
            (work / "osm.pkl").touch()
            edit = dict(kind="wall", tile="0_0", building=72, edges=[0], setback=2.4)
            def batch():
                (root / "outlines.json").write_text(json.dumps(dict(v=1, items=[edit])))
                with patch("bake.corrections.OUT", out), patch("bake.corrections.WORK", work), \
                        patch("bake.common.WORK", work), patch("bake.heights.get", return_value=flat), \
                        patch("bake.junctions.answers", return_value={}):
                    prepare("test", root, cache)
            batch()
            self.assertFalse((cache / "pending.pkl").exists())
            edit["apply"] = True
            batch()
            batch()  # interrupted before writing the tiles
            self.assertEqual(pickle.loads((cache / "pending.pkl").read_bytes()), {(0, 0), (1, 0)})
            self.assertAlmostEqual(pickle.loads((cache / "buildings_test.pkl").read_bytes())[0]["ring"][0, 0], 252.4)
            self.assertEqual(pickle.loads((work / "buildings_test.pkl").read_bytes())[0]["ring"][0, 0], 250)
            edit["tile"] = "1_0"
            with self.assertRaisesRegex(ValueError, "Stale"): batch()

    def test_move_and_delete_invalidate_old_tiles(self):
        old, new = defaultdict(list), defaultdict(list)
        track(old, {"x": 255}, (255, 28, 255, 28))
        track(new, {"x": -50}, (-50, 28, -50, 28))
        self.assertEqual(affected(old, old), set())
        self.assertEqual(affected(old, new), {(-1, 0), (0, 0), (1, 0)})
        self.assertEqual(affected(old, {}), {(0, 0), (1, 0)})
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            file = root / "ground/corrections/marks/1_0.json"
            file.parent.mkdir(parents=True)
            before = inputs(root)
            file.write_text(json.dumps(dict(v=1, tile="0_0", items=[])))
            with self.assertRaises(ValueError): items(file)
            self.assertNotEqual(before, inputs(root))
            file.unlink()
            self.assertEqual(before, inputs(root))


if __name__ == "__main__":
    unittest.main()
