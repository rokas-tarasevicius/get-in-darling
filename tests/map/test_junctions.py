"""Corrections to junctions: the language, new kerbs, lanes that follow them, and the hooks in the bake. No map data required."""
from pathlib import Path
from types import SimpleNamespace
import sys
import unittest

import numpy as np
import shapely
from shapely import LineString, box

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools/streets/junctions"))
import words
from bake import edits, junctions


def edge(**k):
    e = dict(fwd=1, back=1, bus_fwd=False, bus_back=False, cab=True, car=True, cab_back=True, car_back=True, oneway=False, gid=7, layer=0, bridge=False, tunnel=False, cls="tertiary", a=1, b=2); e.update(k); return SimpleNamespace(**e)


class Language(unittest.TestCase):
    def test_forgives_the_way_people_write(self):
        s = words.parse("- Lanes a in 2 out 1 bus in\nIsland (3,1) (5,1) (5,4)\ncrossing B none\nturns A sl r\nno turn A->B; stop B 12.5 , -3\nmiddle b 3,4\nshift -2 0", ["A", "B"])
        self.assertEqual(s.wrong, []); self.assertEqual(s.shift, (-2.0, 0.0))
        self.assertEqual(s.ops, [("lanes", "A", 2, 1, {"in": True}), ("island", [(3, 1), (5, 1), (5, 4)]), ("crossings", "B", []), ("turns", "A", ["LS", "R"]), ("turn", "A", "B", False), ("stop", "B", (12.5, -3.0)), ("middle", "B", [(3, 4)])])

    def test_says_what_it_could_not_read(self):
        s = words.parse("lanes Q in 2\nisland 1,1 2,2\nshift 20 0\npost signal 4,5\nok", ["A", "B"])
        self.assertEqual(len(s.wrong), 4); self.assertEqual(s.ops, []); self.assertTrue(s.fine)


class Lights(unittest.TestCase):
    def test_a_crossing_at_the_far_end_keeps_the_lights_of_the_map(self):
        base = SimpleNamespace(cross_at={5: [dict(kind="signal", t=45.5, signal=1), dict(kind="signal", t=12., signal=0), dict(kind="informal", t=30., signal=-1)]}, G=dict(signals=[dict(nodes=[4]), dict(nodes=[9, 8])]))
        far = lambda **c: junctions.far_lights(base, c.pop("edge", 5), c); self.assertEqual(far(kind="signal", t=45.2), (8, 9)); self.assertEqual(far(kind="signal", t=30.), ()); self.assertEqual(far(kind="zebra", t=45.5), ()); self.assertEqual(far(kind="signal", t=3., edge=6), ())


class Ground(unittest.TestCase):
    def street(self):
        """A road ten metres wide from west to east, and its middle line."""
        c = np.array([[x, 0.] for x in np.arange(0, 61, 3.)]); h = np.full(len(c), 5.)
        return dict(pieces=[box(0, -5, 60, 5)], islands=shapely.Polygon(), edges=[edge()], centre=[c.copy()], straight=[c.copy()], half=[h.copy()], ribbon=[box(0, -5, 60, 5)])

    def test_a_kerb_moves_the_ground_and_the_middle_of_the_lanes(self):
        R = self.street(); changed = junctions.reshape(R, [("kerb", LineString([(10, 3), (50, 3)]))])
        self.assertTrue(80 < changed.area < 125); self.assertFalse(R["road"].contains(shapely.Point(30, 4))); self.assertTrue(R["road"].contains(shapely.Point(30, 2.5)))
        self.assertAlmostEqual(R["half"][0][10], 4, delta=.2); self.assertAlmostEqual(R["straight"][0][10][1], -1, delta=.2); self.assertAlmostEqual(R["half"][0][0], 5, delta=.3)

    def test_a_street_is_measured_from_kerb_to_kerb_where_a_kerb_was_shown(self):
        R = self.street(); R["pieces"] = [box(0, -7, 60, 3)]; junctions.reshape(R, [("kerb", LineString([(2, 3.1), (58, 3.1)]))])  # the map had its middle two metres off
        self.assertAlmostEqual(R["straight"][0][10][1], -1.95, delta=.15); self.assertAlmostEqual(R["half"][0][10], 5.05, delta=.15)

    def test_lanes_follow_a_narrow_street_that_moves_by_more_than_half_its_width(self):
        R = self.street(); R["half"] = [np.full(21, 2.)]; R["ribbon"] = [box(0, -2, 60, 2)]; R["pieces"] = [box(0, -2, 60, 2)]
        junctions.reshape(R, [("kerb", LineString([(1, 5), (59, 5)])), ("kerb", LineString([(59, 1), (1, 1)]))]); self.assertAlmostEqual(R["straight"][0][10][1], 3, delta=.3); self.assertAlmostEqual(R["half"][0][10], 2, delta=.3)

    def test_the_two_directions_part_at_the_refuge(self):
        c = np.array([[x, 0.] for x in np.arange(0, 61, 3.)]); h, s, none = np.full(21, 9.), c[:, 0], dict(left=0., right=0.); e = edge(fwd=2, back=2); lay = lambda: edits.divide(e, 0, [-.6, -.2], [.6, .2], 3.6, 18., none, none, c, h, s)
        self.assertEqual(lay()[0], [-.6, -.2])
        try: edits.NOW = edits.Edits(); edits.NOW.islands = [box(20, 2, 22, 3.5)]; f, b, w = lay(); edits.NOW.middles = {7: [(30., -3.)]}; f2, b2, _ = lay()
        finally: edits.NOW = None
        self.assertTrue(f[1] * 9 + 1.5 < 2 and b[1] * 9 - 1.4 > 3.2 and w >= 2.35, (f, b, w)); self.assertTrue(f2[1] * 9 < -3 < b2[1] * 9)

    def test_an_island_stands_in_the_road_and_goes_again(self):
        R = self.street(); g = box(28, -1, 32, 1); junctions.reshape(R, [("island", g)]); self.assertAlmostEqual(R["islands"].area, 8, delta=.1); self.assertFalse(R["road"].contains(shapely.Point(30, 0)))
        junctions.reshape(R, [("tarmac", shapely.Point(30, 0).buffer(1))]); self.assertAlmostEqual(R["islands"].area, 0, delta=.1); self.assertTrue(R["road"].contains(shapely.Point(30, 0)))

    def test_the_edge_of_an_island_moves_alone(self):
        R = self.street(); junctions.reshape(R, [("island", box(20, -1, 40, 1))]); road = R["road"].area; junctions.reshape(R, [("kerb", LineString([(20, 1.8), (40, 1.8)]))])
        self.assertAlmostEqual(R["islands"].area, 56, delta=1.5); self.assertAlmostEqual(R["road"].area, road - 16, delta=1.5); self.assertTrue(R["road"].contains(shapely.Point(30, -2)))

    def test_an_arm_runs_where_it_was_seen(self):
        R = self.street(); junctions.reshape(R, [("arm", (7, np.array([[2., 2.], [20., 2.]]), 6.0))])
        self.assertAlmostEqual(R["straight"][0][3][1], 2, delta=.05); self.assertAlmostEqual(R["half"][0][3], 3, delta=.05); self.assertAlmostEqual(R["straight"][0][-1][1], 0, delta=.05)

    def test_a_way_swings_round_an_island_and_keeps_its_ends(self):
        p = np.array([[0., 0.], [30., 0.]]); g = box(14, -.2, 16, 1.6); q = edits.around(p, [g], 1.25, True)
        self.assertTrue(np.allclose(q[[0, -1]], p)); self.assertGreater(g.distance(LineString(q)), 1.2); self.assertLess(q[:, 1].max(), .05); self.assertLess(max(edits.turn_a_metre(q)), .34)
        self.assertIsNone(edits.around(p, [box(14, -6, 16, 6)], 1.25, True))

    def test_a_kerb_that_ends_in_the_road_leaves_no_step(self):
        R = self.street(); junctions.reshape(R, [("kerb", LineString([(20, 3), (40, 3)]))]); y = [shapely.intersection(R["road"], LineString([(x, 0), (x, 9)])).length for x in (22, 38, 42, 44, 47)]
        self.assertAlmostEqual(y[0], 3, delta=.1); self.assertAlmostEqual(y[1], 3, delta=.1); self.assertTrue(3 < y[2] < y[3] < y[4] <= 5.01)

    def test_a_kerb_that_ends_a_hand_beside_the_old_one_joins_it(self):
        R = self.street(); junctions.reshape(R, [("kerb", LineString([(20, 3), (30, 3), (40, 4.7)]))]); y = [shapely.intersection(R["road"], LineString([(x, 0), (x, 9)])).length for x in (39.5, 40.5, 41.5, 43, 45)]
        self.assertTrue(all(0 <= b - a < .2 for a, b in zip(y, y[1:])), y); self.assertAlmostEqual(y[-1], 5, delta=.05)

    def test_a_street_ends_where_its_junction_is(self):
        c = np.array([(0, 0), (10, 0), (20, 0), (40, 0)], float); q = junctions.meet(c, 1, (40.5, 1)); self.assertEqual(q[-1].tolist(), [40.5, 1]); self.assertEqual(q[:3].tolist(), c[:3].tolist()); self.assertEqual(junctions.meet(c, 0, (0, .5))[[0, 2]].tolist(), [[0, .5], [20, 0]]); self.assertIs(junctions.meet(c, 0, (0, 0)), c)

    def test_a_crossing_is_there_once_and_keeps_its_lights(self):
        c = lambda ref, edge, signal, kind="signal": dict(ref=ref, edge=edge, signal=signal, kind=kind); q = junctions.once_each([c(1, 0, 5)], [c(1, 3, -1), c(2, 4, -1), c(2, 5, 9), c(3, 4, -1), c(None, 4, -1), c(None, 4, -1), c(6, 4, -1, "zebra")], [c(1, 0, 5), c(3, 7, 8)])
        self.assertEqual([(x["ref"], x["edge"], x["signal"]) for x in q], [(1, 0, 5), (2, 5, 9), (3, 4, 8), (None, 4, -1), (None, 4, -1), (6, 4, -1)])

    def test_zigzags_give_way_to_a_yellow_box(self):
        line = lambda kind, *p, y=0.0: dict(kind=kind, text="", pts=np.array([(a, y, b) for a, b in p], float)); box_ = line("box", (0, 0), (6, 0), (6, 6), (0, 6)); row, beside, above = line("zigzag", (5, 1), (7, 1.5), (9, 1)), line("zigzag", (9, 1), (11, 1.5), (13, 1)), line("zigzag", (1, 1), (3, 1.5), (5, 1), y=6.0)
        self.assertEqual([id(m) for m in junctions.boxes_first([box_, row, beside, above])], [id(box_), id(beside), id(above)])

    def test_paint_is_cut_at_the_border_and_a_stop_line_is_not(self):
        line = lambda kind, a, b: dict(kind=kind, text=None, width=.1, pts=np.array([[a[0], 1., a[1]], [b[0], 1., b[1]]])); M = box(0, 0, 10, 10); marks = [line("centre", (5, 5), (15, 5)), line("stop", (8, 1), (11, 1)), line("lane", (20, 0), (30, 0))]
        self.assertEqual([m["kind"] for m in junctions.take(marks, M)], ["centre", "stop"]); out = junctions.take(marks, M, True); self.assertEqual([m["kind"] for m in out], ["centre", "lane"]); self.assertAlmostEqual(out[0]["pts"][:, 0].min(), 10)


class Neighbours(unittest.TestCase):
    def test_who_has_baked_a_junction_whole_speaks_for_it(self):
        E = [edge(a=1, b=2), edge(a=2, b=3), edge(a=3, b=4)]; p = lambda sure, edges, nodes: dict(sure=sure, edges=edges, path_at=edges, nodes=nodes)
        e, w, n = junctions.owners([p([1, 2, 3], [0, 1], [1, 2, 3]), p([3, 4], [1, 2], [2, 3, 4])], E)
        self.assertEqual(e, {0: 0, 1: 0, 2: 1}); self.assertEqual(w, e); self.assertEqual(n, {1: 0, 2: 0, 3: 1, 4: 1})

    def test_streets_that_were_moved_meet_again(self):
        c = lambda *p: np.array(p, float); R = dict(edges=[edge(a=1, b=2, cls="primary"), edge(a=2, b=3)], pos={1: (0., 0.), 2: (30., 0.), 3: (30., 40.)}, free={2}, half=[np.full(11, 4.)] * 2, ribbon=[None, None])
        R["centre"] = [np.linspace(c(0, 0), c(30, 1), 11), np.linspace(c(30, 0), c(30, 40), 11)]; R["straight"] = [q.copy() for q in R["centre"]]; junctions.knit(R)
        self.assertEqual(tuple(R["pos"][2]), (30., 1.)); self.assertTrue(np.allclose(R["centre"][1][0], (30, 1))); self.assertTrue(np.allclose(R["centre"][1][-1], (30, 40)))


class Hooks(unittest.TestCase):
    def tearDown(self): edits.NOW = None

    def test_nothing_happens_in_an_ordinary_bake(self):
        e = edge(); edits.lanes([e]); self.assertEqual((e.fwd, e.back), (1, 1)); self.assertEqual(edits.turns(e, 0, 1, 2, "map"), "map"); self.assertEqual(edits.tags(5, {"a": 1}), {"a": 1}); self.assertIs(edits.box(3), False)

    def test_lanes_ways_and_crossings(self):
        E = edits.NOW = edits.Edits(); E.lanes[7, 1] = (3, True); E.ways[7, -1] = False; E.walks[7] = [(0, 40, [(12.0, "zebra")])]; E.turns[7, 1] = [{"L"}, {"S", "R"}]
        e = edge(); edits.lanes([e]); self.assertEqual((e.fwd, e.back, e.bus_fwd, e.cab_back, e.oneway), (3, 0, True, False, True)); self.assertEqual(edits.turns(e, 0, 1, 3, None), [{"left"}, {"straight", "right"}, {"straight", "right"}])
        ev = [[(10.0, {"highway": "crossing", "crossing": "traffic_signals"}, 5), (50.0, {"crossing": "traffic_signals"}, 6)]]; edits.events(ev, [e], [np.array([0., 60.])]); self.assertEqual([(s, t["crossing"]) for s, t, _ in ev[0]], [(12.0, "zebra"), (50.0, "traffic_signals")])


if __name__ == "__main__": unittest.main()
