"""The crossing, its two approaches and any other road above it."""
import unittest
from types import SimpleNamespace

import numpy as np
import shapely as sh

from tools.streets.ground.crossings import check, clip, draw


class Street:
    def __init__(self):
        self.G = {"crossings": [dict(kind="zebra", edge=0, t=32.)]}
        self.E = [SimpleNamespace(oneway=False, a=0, b=1, cls="residential", tunnel=False)]
        self.S = [[0., 64.]]
        self.marks = []

    def frame(self, edge, s):
        return np.array([s, 0.]), np.array([1., 0.]), np.array([0., 1.]), 4+.12*np.sin(s*4)

    def lv(self, edge):
        return -1

    def mark(self, kind, pts, width=.075, lv=-1):
        pts = np.asarray(pts)
        self.marks.append(dict(kind=kind, pts=np.c_[pts[:,0], pts[:,0]*.01, pts[:,1]], width=width))


class Crossings(unittest.TestCase):
    def test_regular_marks_on_both_sides_of_zebras_and_signals(self):
        for kind in ("zebra", "signal"):
            st = Street()
            st.G["crossings"][0]["kind"] = kind
            draw(st)
            self.assertEqual(len(st.marks), 6)
            for m in st.marks:
                self.assertEqual(m["width"], .15)
                p = m["pts"]
                self.assertEqual(len(p), 9)
                np.testing.assert_allclose(abs(np.diff(p[:,0])), 2.)
                np.testing.assert_allclose(abs(np.diff(p[:,2])), .5)
                self.assertLess(np.ptp(p[::2,2]), .001)

    def test_short_arms_and_neighbouring_crossings(self):
        st = Street()
        st.E[0].oneway = True
        st.G["crossings"] = [dict(kind="signal", edge=0, t=5.),
                             dict(kind="zebra", edge=0, t=25.),
                             dict(kind="informal", edge=0, t=38.)]
        draw(st)
        self.assertEqual(sorted(len(m["pts"])-1 for m in st.marks), [3,3,3,3,8,8])
        for m in st.marks:
            p = m["pts"]
            self.assertTrue(np.all(p[:,0] < 15) or np.all(p[:,0] > 15))

    def test_no_coloured_lines_under_the_full_run_even_after_repainting(self):
        st = Street()
        draw(st)
        for kind, side in (("double-yellow", 3.7), ("single-yellow", -3.7),
                           ("double-red", 3.6), ("single-red", -3.6), ("centre", 0)):
            st.mark(kind, [[0.,side], [64.,side]])
        st.mark("double-yellow", [[0.,3.7], [64.,3.7]])
        high = st.marks[-1]
        high["pts"][:,1] += 5
        with self.assertRaisesRegex(ValueError, "Kerb paint"):
            check(st.marks)
        edited = []
        marks = clip(st.marks, edited.append)
        self.assertEqual(check(marks), 6)
        self.assertEqual(len(edited), 5)
        self.assertIs(marks[-1], high)
        self.assertEqual(len(marks), 6+10+1)
        for mark in marks[6:-1]:
            p = mark["pts"]
            self.assertTrue(np.all(p[:,0] < 13.35) or np.all(p[:,0] > 50.65))
            np.testing.assert_allclose(p[:,1], p[:,0]*.01)
            for row in marks[:6]:
                a, b = sh.LineString(p[:,[0,2]]), sh.LineString(row["pts"][:,[0,2]])
                self.assertGreater(a.distance(b), .3)
        self.assertTrue(all(a is b for a,b in zip(marks, clip(marks), strict=True)))
        st.marks = marks.copy()
        st.mark("single-yellow", [[15.,3.7], [20.,3.7]])
        self.assertEqual(len(clip(st.marks)), len(marks))

    def test_skew_yellow_box_stops_whole_rows_at_same_station(self):
        st = Street()
        st.mark("box", [[10.,3.], [19.2,3.], [19.2,6.], [10.,6.], [10.,3.]])
        draw(st)
        self.assertEqual(check(st.marks), 6)
        self.assertEqual([len(m["pts"])-1 for m in st.marks[1:]], [4,4,4,8,8,8])
        st.marks[1]["pts"][2,2] += .25
        with self.assertRaisesRegex(ValueError, "Uneven"):
            check(st.marks)

    def test_no_rows_through_the_middle_of_a_junction(self):
        st = Street()
        st.G["trim"] = {(0,0): 9.}
        st.G["crossings"][0]["t"] = 13.
        st.E.extend([SimpleNamespace(a=0, b=2), SimpleNamespace(a=0, b=3)])
        draw(st)
        self.assertEqual(check(st.marks), 3)
        self.assertTrue(all(min(m["pts"][:,0]) > 13 for m in st.marks))

    def test_signal_at_edge_split_covers_both_approaches(self):
        st = Street()
        st.G["crossings"] = [dict(kind="signal", edge=0, t=64.)]
        st.E.append(SimpleNamespace(a=1,b=2,oneway=False,cls="primary",tunnel=False))
        st.S.append([0., 64.])
        frame = st.frame
        st.frame = lambda e, s: frame(e, e*64+s)
        draw(st)
        self.assertEqual(check(st.marks), 6)
        self.assertTrue(all(max(m["pts"][:,0]) < 64 for m in st.marks[:3]))
        self.assertTrue(all(min(m["pts"][:,0]) > 64 for m in st.marks[3:]))

    def test_cached_upgrade_reclips_survey_paint_and_keeps_the_pristine_input(self):
        import json
        import pickle
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from unittest.mock import patch
        from tools.map.bake import common, corrections, heights, street

        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            work, out, cache = root/"base", root/"out", root/"cache"
            (out/"tiles").mkdir(parents=True)
            (out/"tiles/0_0.blt").touch()
            (out/"sim.blt").touch()
            common.save("tiles_test", {(0,0): {}}, work)
            common.save("buildings_test", [], work)
            data = {k: [] for k in street.LISTS}
            data["marks"] = [dict(kind="studs", pts=np.array([[32.,0.,-4.],[32.,0.,4.]]))]
            data["parked"] = [dict(x=20., z=3., van=False)]
            data["props"] = [dict(x=20., z=3., kind="parked-car")]
            common.save("street_test", data, work)
            folder = root/"ground/corrections/marks"
            folder.mkdir(parents=True)
            repaint = dict(kind="double-yellow", pts=[[0.,3.7],[64.,3.7]])
            (folder/"0_0.json").write_text(json.dumps(dict(v=1, tile="0_0", items=[repaint])))
            st = Street()
            st.G["crossings"][0]["kind"] = "signal"
            with patch.object(common, "WORK", work), patch.object(corrections, "WORK", work), \
                    patch.object(corrections, "OUT", out), patch.object(street, "Street", return_value=st), \
                    patch.object(heights, "get", return_value=lambda x, z: np.zeros_like(x)):
                corrections.prepare("test", root, cache)
            result = pickle.loads((cache/"street_test.pkl").read_bytes())
            self.assertEqual(check(result["marks"]), 6)
            self.assertEqual(sum(m["kind"] == "double-yellow" for m in result["marks"]), 2)
            self.assertFalse(result["parked"])
            self.assertFalse(result["props"])
            self.assertEqual(len(pickle.loads((work/"street_test.pkl").read_bytes())["parked"]), 1)
