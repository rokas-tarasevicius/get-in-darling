"""Offline tests, including the exact Street.add used by the map."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import numpy as np
import shapely as sh
from tools.map.bake.street import Street
from tools.streets.ground.apply import apply, Furniture, hump, lettering


class Block(Street):
    def __init__(self):
        self.props, self.trees, self.lamps, self.solids, self.marks = [], [], [], [], []
        self.rails = []
        self.region = sh.box(-50, -50, 500, 50)
        self.rt = sh.STRtree([sh.box(-50, -4, 500, 4)])
        self.kerb_tree = sh.STRtree([sh.LineString([(-50, z), (500, z)]) for z in (-4, 4)])
        self.bt = sh.STRtree([sh.box(10, 5, 20, 30)])
        self.pit = self.dt = self.wet = self.overhead = sh.STRtree([])
        self.LV = lambda x, z, lv: np.zeros_like(x)+17

    def in_way(self, g, spare=0.):
        return g.intersects(sh.box(-3, 4, 0, 20))


class GroundTests(unittest.TestCase):
    def test_false_tree_removes_only_matching_laser_peak_and_solid(self):
        for images, species, removed in [(["1"], "generic", 0), (["1", "2"], "generic", 1), (["1", "2"], "lime", 0)]:
            s = Block()
            s.trees.append(dict(x=8.5, z=5.5, y=17., height=5.1, radius=2.4, species=species))
            s.solids.append(("tree", 8.5, 5.5, .14, 3., 17.))
            r = dict(pts=[[8,5],[9,5],[9,6],[8,6]], images=images, absentTrees=[[8.5,5.5,5.1,2.4]],
                     removeMarks=[], removeText=[], removeProps=[], props=[], details=[])
            with TemporaryDirectory() as tmp:
                folder = Path(tmp) / "reviewed"
                folder.mkdir()
                (folder/"0_0.json").write_text(json.dumps(dict(v=1, items=[r])))
                apply(s, {}, tmp)
                self.assertEqual((len(s.trees), len(s.solids)), (1-removed, 1-removed))

    def test_cleared_laser_peak_goes_and_the_listed_tree_beside_it_stays(self):
        s = Block()
        for x, species in ((8.5, "generic"), (14.5, "generic"), (20.5, "lime")):
            s.trees.append(dict(x=x, z=5.5, y=17., height=5.1, radius=2.4, species=species, laser=species == "generic"))
            s.solids.append(("tree", x, 5.5, .14, 3., 17.))
        with TemporaryDirectory() as tmp:
            folder = Path(tmp) / "cleared"
            folder.mkdir()
            rows = [dict(x=8.5, z=5.5, height=5.1, radius=2.4), dict(x=14.5, z=5.5, height=9., radius=2.4), dict(x=20.5, z=5.5, height=5.1, radius=2.4)]
            (folder/"0_0.json").write_text(json.dumps(dict(v=1, tile="0_0", items=rows)))
            apply(s, {}, tmp)
        self.assertEqual([t["x"] for t in s.trees], [14.5, 20.5])
        self.assertEqual([t[1] for t in s.solids], [14.5, 20.5])

    def test_reviewed_board_and_parking_plate(self):
        s = Block()
        f = Furniture(s)
        self.assertEqual(f.place(dict(kind="aboard", x=25, z=4.9, reviewed=True, variant=1)), "add aboard")
        self.assertEqual(f.place(dict(kind="sign-post", value="regulatory--parking", x=28, z=4.6)), "add sign-post")
        self.assertEqual(f.place(dict(kind="sign-post", value="regulatory--cycle-contraflow", x=31, z=4.6)), "unmodelled sign")
        self.assertEqual([p["variant"] for p in s.props], [1, 4])
        self.assertEqual(s.props[1]["text"], "PARKING")
        self.assertEqual([p[0] for p in s.solids], ["post", "post"])

    def test_full_barrier_footprint(self):
        s = Block()
        f = Furniture(s)
        barrier = dict(kind="roadworks", reviewed=True, x=23, z=5, heading=0, length=4)
        self.assertEqual(f.place(dict(barrier, x=21)), "unsafe")  # one end would enter a building
        self.assertEqual(f.place(dict(barrier, reviewed=False)), "unmeasured barrier")
        self.assertEqual(f.place(barrier), "add roadworks")
        self.assertEqual(s.rails, [("wall", 23, 5, 2, 1, 0, s.props[0]["y"])])
        self.assertEqual(len(s.props), 1)

    def test_reviewed_tree_row_has_distinct_trunks(self):
        s = Block()
        f = Furniture(s)
        row = dict(kind="tree", reviewed=True, z=5, species="generic", height=14., radius=4.5)
        self.assertEqual(f.place(dict(row, x=24)), "add tree")
        self.assertEqual(f.place(dict(row, x=27.16, reviewed=False)), "duplicate")
        self.assertEqual(f.place(dict(row, x=27.16)), "add tree")
        self.assertEqual(f.place(dict(row, x=27.18)), "duplicate")
        f.finish()
        self.assertEqual(len(s.trees), 2)
        self.assertEqual([s[0] for s in s.solids], ["tree", "tree"])

    def test_measured_row_of_bins(self):
        s = Block()
        f = Furniture(s)
        for x in (24, 25, 26):
            self.assertEqual(f.place(dict(kind="bin", reviewed=True, x=x, z=4.8)), "add bin")
        self.assertEqual(f.place(dict(kind="bin", reviewed=True, x=24.2, z=4.8)), "duplicate")
        f.finish()
        self.assertEqual((len(s.props), len(s.solids)), (3, 3))

    def test_no_entry_and_speed_table(self):
        s = Block()
        lettering(s, [[8, 0], [6.5, 0]], 5.4)
        lettering(s, [[2, 0], [2.5, 0]], 4.4, "LOADING ONLY", parallel=True)
        hump(s, [[1, 1], [2, 1]], .7)
        self.assertGreater(len(s.marks), 15)
        self.assertEqual({m["kind"] for m in s.marks}, {"edge"})
        self.assertTrue(all(np.all(np.abs(m["pts"][:, 2]) < 2.7) for m in s.marks))

    def test_turn_instruction_uses_photographed_words(self):
        s = Block()
        for x, word, strokes in [(4, "TURN", 6), (1, "RIGHT", 9)]:
            before = len(s.marks)
            lettering(s, [[x, 0], [x+1.6, 0]], 2.2, word)
            self.assertEqual(len(s.marks)-before, strokes)
            for mark in s.marks[before:]:
                self.assertEqual(mark["kind"], "edge")
                self.assertTrue(np.all(np.abs(mark["pts"][:, 2]) <= 1.1))

    def test_atomic_replacement(self):
        s = Block()
        s.add("lamp", (255, 5), 0, 0, ("post", .09, 6))
        s.lamps.append(dict(x=255, z=4.1))
        f = Furniture(s)
        p = dict(kind="lamp", x=257, z=4.8, height=5.93)
        self.assertEqual(f.place(p), "unregistered lamp")
        p["views"] = 3
        self.assertEqual(f.place(p), "move lamp")
        self.assertEqual(f.place(p), "duplicate")
        f.finish()
        self.assertEqual(len(s.props), 1)
        self.assertEqual(len(s.solids), 1)
        self.assertEqual(len(s.lamps), 1)
        self.assertEqual(s.lamps[0]["x"], s.solids[0][1])
        self.assertEqual(s.solids[0][1:3], (257, 4.8))

    def test_failed_move_and_signal(self):
        s = Block()
        s.add("signal", (9, 5), 2.1, 71, ("post", .09, 3))
        f = Furniture(s)
        self.assertEqual(f.place(dict(kind="signal", views=3, x=11, z=6.2)), "no pavement")
        self.assertEqual(f.place(dict(kind="signal", views=3, x=21, z=6.2)), "no signal phase")
        self.assertEqual(f.place(dict(kind="signal", views=3, x=8, z=5)), "move signal")
        f.finish()
        self.assertEqual((len(s.props), len(s.solids)), (1, 1))
        self.assertEqual((s.props[0]["variant"], s.props[0]["heading"]), (71, 2.1))

    def test_read_tiles(self):
        s = Block()
        items = [
            dict(kind="tree", x=32, z=4.7, species="lime", height=8, radius=2.1, dbh=32),
            dict(kind="bollard", x=2, z=3.8),
            dict(kind="sign-post", x=42, z=5.3, heading=.2, value="regulatory--maximum-speed-limit-20--g1"),
            dict(kind="mark", x=2, z=0, heading=np.pi/2, value="marking--discrete--arrow--straight"),
            dict(kind="mark", x=3, z=0, heading=np.pi/2, value="marking--discrete--arrow--straight"),
        ]
        with TemporaryDirectory() as tmp:
            d = Path(tmp) / "survey"
            d.mkdir()
            (d / "0_0.json").write_text(json.dumps(dict(v=1, items=items)))
            apply(s, {}, tmp)
        self.assertEqual([o[0] for o in s.solids], ["tree", "bollard", "post"])
        self.assertEqual(s.solids[0][3], .16)
        self.assertEqual(s.trees[0]["species"], "lime")
        self.assertGreater(s.solids[1][2], 4.2)
        self.assertEqual(s.props[1]["variant"], 3)
        self.assertEqual(len(s.marks), 1)
        self.assertEqual(s.marks[0]["text"], "S")


    def test_reviewed_corridor(self):
        s = Block()
        s.add("lamp", (6, 5), 0, 0, ("post", .1, 6))
        s.lamps.append(dict(x=6, z=4.1))
        s.mark("parking", [(1, 1), (7, 1)], .1)
        s.mark("text", [(4, 0), (5, 0)], 1, "KEEP CLEAR")
        s.mark("text", [(20, 0), (23, 0)], 1, "LOOK RIGHT")
        s.mark("zebra", [(1, -3), (1, 3)], 3)
        span = dict(pts=[[0, -6], [9, -6], [9, 6], [0, 6]], removeText=["KEEP CLEAR"],
                    removeMarks=["parking"], removeProps=["lamp"], props=[
                        dict(kind="lamp", x=5.5, z=5, model="westminster-lantern", height=5.57, variant=1, reviewed=True)
                    ], details=[dict(kind="cycle-symbol", pts=[[6, 1], [4, 1]]),
                                dict(kind="blip", pts=[[2, 4], [2, 4.25]])])
        with TemporaryDirectory() as tmp:
            d = Path(tmp) / "reviewed"
            d.mkdir()
            (d / "0_0.json").write_text(json.dumps(dict(v=1, items=[span])))
            apply(s, {}, tmp)
        self.assertEqual([m["text"] for m in s.marks if m["kind"] == "text"], ["LOOK RIGHT"])
        self.assertEqual({m["kind"] for m in s.marks}, {"single-yellow", "edge", "text", "zebra"})
        self.assertAlmostEqual(s.marks[-1]["pts"][0, 1], 17.125)
        self.assertEqual([p["kind"] for p in s.props], ["lamp-ornate"])
        self.assertEqual([q[1] for q in s.solids], [5.5])
        self.assertEqual([q["x"] for q in s.lamps], [5.5])


if __name__ == "__main__":
    unittest.main()
