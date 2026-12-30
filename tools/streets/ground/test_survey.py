"""Small deterministic checks for the survey math, no network or photograph cache."""
from pathlib import Path
import json
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import numpy as np
import shapely as sh
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
from absence import stations, inspect
from clutter import sites
from align import fit
from canopy import evidence_for
from measure import OFF, bands, surface
from mosaic import project
from survey import dedupe
from strokes import traces
from trace import ground
from reviewed import run as compile_notes
import queue_ground


class RegistrationTests(unittest.TestCase):
    def test_trunk_review_uses_separate_recent_summer_views(self):
        p = dict(x=0, z=0)
        photos = [dict(id=str(i), seen="2026-06", sure=.8) for i in range(6)]
        photos[2]["seen"] = "2024-06"
        photos[3]["sure"] = .5
        xy = np.array([[10., 0], [11., 0], [0, 10.], [0, -10.], [-10., 0], [6., 8.]])
        with patch("canopy.foliage", side_effect=lambda p, q: q["id"] == "4"):
            images, leaves = evidence_for(p, photos, xy, cKDTree(xy), recent=True)
        self.assertEqual(set(images), {"0", "4", "5"})
        self.assertEqual(leaves, ["4"])

    def test_review_retirement_only_removes_owned_tiles(self):
        with TemporaryDirectory() as tmp:
            work = Path(tmp)
            notes = work / "reviews"
            notes.mkdir()
            file = notes / "section.json"
            file.write_text(json.dumps(dict(name="test", a=[-10, 20], b=[-10, 34], left=[[0,-2],[14,-2]],
                                            right=[[0,2],[14,2]], seen="2026-06", images=["1"], yellow=[[1,12,1]])))
            compile_notes(work)
            tile = work / "corrections/marks/-1_0.json"
            self.assertTrue(tile.is_file())
            other = tile.with_name("0_0.json")
            other.write_text("{}")
            file.unlink()
            compile_notes(work)
            self.assertFalse(tile.exists())
            self.assertTrue(other.exists())

    def test_clutter_requires_contemporaneous_evidence(self):
        rows = [dict(id=str(k), kind="cone", day=day, at=[x, 0])
                for k, (day, x) in enumerate([(100, 3), (85, 4), (100, 12), (101, 13)])]
        self.assertEqual(list(sites(rows)), [("works", rows[2:])])

    def test_missing_mark_requires_two_clear_independent_views(self):
        field = stations(sh.LineString([(-1, 0), (1, 0)]), .78)
        p = dict(id="1", x=0, z=4, R=[[1,0,0], [0,-1,0], [0,0,-1]], width=1024, height=512, h=2, row=0)
        q = dict(p, id="2", x=2)
        plain = np.full((512, 1024), 80, np.uint8)
        with patch("absence.frame", return_value=plain):
            self.assertIsNone(inspect(field, [p, dict(q, x=.25)]))
            self.assertEqual(inspect(field, [p, q])["coverage"], 1)
            plain[300:372, 509:516] = 200
            self.assertIsNone(inspect(field, [p, q]))

    def test_queue_retries_and_priority_boundaries(self):
        jobs = [dict(id=str(k), priority=p) for k, p in enumerate([1, 1, 1, 2, 2, 3])]
        with TemporaryDirectory() as tmp, patch.object(queue_ground, "WORK", Path(tmp)):
            cache = Path(tmp) / "progress"
            cache.mkdir()
            note = cache / "0.json"
            note.write_text(json.dumps(dict(ids=["0", "1"], missing=["1"])))
            self.assertEqual(list(queue_ground.pending(jobs, 2, 2, False, False)), [(1, 2, 3), (2, 3, 5)])
            self.assertEqual(list(queue_ground.pending(jobs, 1, 2, False, True)), [(1, 0, 2), (1, 2, 3)])
            jobs[0]["id"] = "changed"
            self.assertEqual(list(queue_ground.pending(jobs, 1, 2, False, False))[0], (1, 0, 2))

    def test_transform_uses_matching_images(self):
        p = dict(id="post", kind="sign-post", value="regulatory--no-entry--g1", x=2, z=1, raw=[2, 0], heading=.8)
        pairs = {"a": (0, 0, 1, 1, .1, .75), "b": (0, 0, 1, 1, .1, .8),
                 "c": (0, 0, 6, 4, .1, .9), "unrelated": (0, 0, -2, 1, 0, .9)}
        self.assertIsNone(fit(p, ["a"], pairs))
        self.assertIsNone(fit(p, ["a", "c"], pairs))
        got = fit(p, ["a", "b", "c"], pairs)
        self.assertEqual((got["x"], got["z"], got["heading"], got["views"]), (2.99, 1.2, .9, 2))

    def test_panorama_axes(self):
        p = dict(R=[[1,0,0], [0,-1,0], [0,0,-1]], width=2048, height=1024, h=2, row=0)
        u, v = project(p, np.array([[0,2]], np.float32), np.array([[-2,0]], np.float32))
        np.testing.assert_allclose(u, [[1023.5, 1535.5]], atol=.1)
        np.testing.assert_allclose(v, [[767.5, 767.5]], atol=.1)
        p.update(x=-310, z=-945)
        np.testing.assert_allclose(ground(p, (u[0, 0]+.5)/2, (v[0, 0]+.5)/2, 1024), [-310, -947], atol=.01)
        self.assertIsNone(ground(p, 512, 114, 1024))

    def test_paint_outlines_exclude_holes_and_keep_parallel_strokes(self):
        patch = np.full((100, 100, 4), [85, 85, 85, 1], np.uint8)
        patch[:10] = [220, 220, 220, 0]
        patch[25:28, 10:85] = [70, 175, 185, 1]
        patch[30:33, 10:85] = [85, 175, 185, 2]
        patch[60:65, 20:70] = [215, 210, 214, 1]
        patch[80:84, 18:48] = [45, 55, 181, 2]
        shapes = list(traces(patch, np.array([-16, -32])))
        self.assertEqual([s["colour"] for s in shapes], ["yellow", "yellow", "red", "white"])
        self.assertTrue(all("pts" in s for s in shapes))
        self.assertEqual(shapes[-1]["centre"], [-14.2, -29.5])
        self.assertAlmostEqual(abs(shapes[0]["centre"][1]-shapes[1]["centre"][1]), .2)

    def test_two_stripes_require_visible_gap(self):
        data = np.zeros((45, len(OFF), 4), np.uint8)
        data[:] = [55, 55, 55, 3]
        for off in (-.40, -.24):
            data[:, np.abs(OFF-off) < .035] = [75, 168, 180, 2]
        self.assertEqual(bands(data)[0], "double-yellow")
        data[:, (OFF > -.4) & (OFF < -.24)] = [75, 168, 180, 2]
        self.assertIsNone(bands(data))

    def test_negative_tile_boundary(self):
        def pole(uid, x, seen):
            return dict(id=uid, x=x, z=-1, kind="lamp", seen=seen)
        self.assertEqual([p["id"] for p in dedupe([pole("old", -255, "2024"), pole("new", -257, "2026")])], ["new"])

    def test_surface_swatch(self):
        bgr = np.full((24, 12, 3), [64, 70, 75], np.uint8)
        got = surface(bgr, np.ones(bgr.shape[:2], bool))
        self.assertEqual(got["colour"], "#4b4640")
        self.assertEqual(got["kind"], "asphalt")


if __name__ == "__main__":
    unittest.main()
