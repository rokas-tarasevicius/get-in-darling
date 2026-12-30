"""Small geometry tests for the division and clearance of a carriageway."""
from types import SimpleNamespace
import unittest

import numpy as np
from shapely import LineString, box

from bake.lanes import carriageway_shares, layout
from bake.simfile import lane_hits_wall
from bake.structures import level_exit, track_level
from bake.street import beside_track, clear_words
from bake.tiles import street_level


class Clearance(unittest.TestCase):
    def test_things_step_off_a_cycle_track(self):
        """The track runs north to south from x 0 to 2 with the road west of it. East of it is pavement."""
        none = SimpleNamespace(query=lambda *a, **k: [])
        lamp = dict(kind="lamp", x=1.5, z=5., y=0.12, heading=0., variant=0); post = dict(kind="bollard", x=1.5, z=9., y=0.12); bench = dict(kind="bench", x=0.2, z=14., y=0.12); far = dict(kind="lamp", x=4., z=5., y=0.12, variant=0)
        tree = dict(x=1.8, z=17., y=0.1, height=20., radius=5., species="plane")
        st = SimpleNamespace(lamps=[dict(x=1.5, z=4.1, y=6.)], props=[lamp, post, bench, far], trees=[tree],
                             solids=[("post", 1.5, 5., 0.09, 6., 0.12), ("bollard", 1.5, 9., 0.09, 1., 0.12), ("tree", 1.8, 17., 0.32, 4., 0.)],
                             y=lambda p, up=0.: up, in_road=lambda p, d=0.: p[0] < d, in_building=lambda p, d=0.: False, in_way=lambda g, d=0.: False, dt=none, pit=none)
        self.assertEqual(len(beside_track(st, [box(0, 0, 2, 20)])), 3)
        self.assertGreater(lamp["x"], 2.31); self.assertLess(lamp["x"], 2.6)
        self.assertAlmostEqual(st.solids[0][1], lamp["x"]); self.assertAlmostEqual(st.lamps[0]["x"], lamp["x"]); self.assertAlmostEqual(st.lamps[0]["z"], lamp["z"] - 0.9)
        self.assertEqual((post["x"], st.solids[1][1], far["x"]), (1.5, 1.5, 4.))
        self.assertNotIn(bench, st.props)
        self.assertGreater(tree["x"], 2.5); self.assertAlmostEqual(st.solids[2][1], tree["x"])

    def test_words_keep_clear_of_other_paint(self):
        """A lane running north (-z). Zigzags from z 0 to -10; the road ends at z 40."""
        def mark(kind, x, z, text=None, **k): return dict(kind=kind, text=text, pts=np.array([[x, 5., z + 1.5], [x, 5., z - 1.5]]), **k)
        zigzag = dict(kind="zigzag", text=None, pts=np.array([[-.3, 5., 0.], [.3, 5., -2.], [-.3, 5., -4.], [.3, 5., -6.], [-.3, 5., -8.], [.3, 5., -10.]]))
        arrow, lane, stop, limit, seen = mark("arrow", 0, -3, "S"), mark("text", 0, -8, "BUS LANE"), mark("text", 0, 30, "BUS STOP"), mark("text", 0, 30, "20"), mark("arrow", 0.2, -9, "L", seen=True)
        marks, moves = clear_words([zigzag, arrow, lane, stop, limit, seen], lambda x, z: 5., lambda p: p[1] < 40)
        at = {m["text"]: float(m["pts"][:, 2].mean()) for m in marks if m["text"]}
        self.assertEqual((at["L"], at["BUS STOP"]), (-9, 30))
        self.assertGreater(at["S"], 2.); self.assertLess(at["S"], 4.)  # back from the junction
        self.assertLess(at["BUS LANE"], -12.); self.assertNotEqual(at["20"], 30); self.assertEqual(len(moves), 3)
        marks, _ = clear_words([zigzag, arrow], lambda x, z: 0., lambda p: True)  # on a bridge nothing moves
        self.assertEqual([m["kind"] for m in marks], ["zigzag"])

    def test_track_along_the_edge_of_its_viaduct(self):
        """Six of nine readings fall on the street at 12 m, three on the track at 19.6."""
        edge = [12., 12., 12.1, 12.2, 12., 12.1, 19.5, 19.6, 19.7]; middle = [18., 18.1, 18.1, 18.2, 18., 18.1, 18.1, 18., 18.2]; ground = [12., 12., 12.1, 12.2, 12., 12.1, 12.5, 12.6, 12.7]
        y = track_level(np.array([edge, middle, ground]), np.array([12., 12., 12.]))
        np.testing.assert_allclose(y, [19.6, 18.1, 12.1], atol=0.01)

    def test_bridge_exit_across_tile_border(self):
        cell = box(0, 0, 256, 256)
        p, u = np.array([255., 50.]), np.array([0., -1.])
        def paved(end, kind="pavement"):
            return np.array([box(0, 0, end, 256)]), np.array([kind], object)
        def beside(end, kind="pavement"):
            g = SimpleNamespace(T=lambda x, z: 5., faces=lambda cell: paved(end, kind))
            return street_level(g, cell, *paved(256))
        self.assertAlmostEqual(level_exit(p, u, 5.12, beside(260)), 5.12)
        self.assertIsNone(level_exit(p, u, 5.12, beside(257)))
        self.assertIsNone(level_exit(p, u, 5.12, beside(260, "water")))
        self.assertIsNone(level_exit(p, u, 6.2, beside(260)))

    def test_pier_under_a_sloping_lane(self):
        path = np.array([[0., 0.], [100., 0.]])
        y = np.array([0., 8.])
        wall = LineString([[80, -2], [80, 2]])
        for order in (1, -1):
            self.assertFalse(lane_hits_wall(path[::order], y[::order], wall, 2., -1., 5.))
            self.assertTrue(lane_hits_wall(path[::order], y[::order], wall, 2., -1., 7.))
        self.assertTrue(lane_hits_wall(path, y * 0, wall, 2., -1., 5.))
        self.assertFalse(lane_hits_wall(path, y * 0, wall, 2., 5., 7.))


class DividedRoad(unittest.TestCase):
    def setUp(self):
        self.road = [SimpleNamespace(name="Strand", cls="primary", oneway=True, fwd=2, back=0, bus_fwd=True,
                                     link=False, tags={"lanes": "2", "parking:right": "lane"}) for _ in range(2)]
        self.axes = [np.array([[0., 0.], [50., 0.]]), np.array([[50., 3.], [0., 3.]])]
        self.half = [np.full(2, 2.9), np.full(2, 5.55)]
        self.lanes = [dict(edge=i, dir=1, s0=0, s1=50, pts=np.array([[x, 0., 1.] for x in axis[:, 0]]))
                      for i, axis in enumerate(self.axes)]

    def shares(self):
        return carriageway_shares(self.road, self.lanes, self.axes, self.half)

    def test_separates_oncoming_lanes_and_keeps_the_bus_lane(self):
        part = self.shares()
        centres = []
        for i, e in enumerate(self.road):
            h = self.half[i][0]
            f, _, width, park, _ = layout(i, e, 2 * h, share=part[i])
            self.assertEqual(len(f), 2)
            self.assertGreaterEqual(width, 2.5)
            self.assertEqual(park["right"], 0)
            centres.append(self.axes[i][0, 1] + (-1 if i else 1) * h * f[-1])
        self.assertGreater(centres[1] - centres[0], 2.5)

    def test_ignores_flyover(self):
        self.lanes[1]["pts"][:, 1] += 5
        self.assertEqual(self.shares(), {})

    def test_ignores_parallel_lanes_going_the_same_way(self):
        self.lanes[1]["pts"] = self.lanes[1]["pts"][::-1]
        self.assertEqual(self.shares(), {})

    def test_ignores_short_merges(self):
        self.lanes[1]["pts"][:, 0] += 47
        self.assertEqual(self.shares(), {})
