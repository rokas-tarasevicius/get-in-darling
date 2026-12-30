"""Run with python -m unittest discover tools/streets/twin."""
from collections import Counter
import json
import unittest

import numpy as np

from photos import HERE, perspective, VIEWS


class Survey(unittest.TestCase):
    def test_panel(self):
        rows = json.loads((HERE / 'places.json').read_text())
        self.assertEqual(Counter(p['group'] for p in rows), dict(soho=60, story=60, zone=60, famous=20))
        for k in ('key', 'id'):
            self.assertEqual(len({p[k] for p in rows}), 200)
        for p in rows:
            self.assertTrue(p['id'].isdigit())
            self.assertTrue(0 < p['height'] < 5)
            self.assertEqual(bool(p['landmark']), p['group'] == 'famous')
            r = np.array(p['R'])
            np.testing.assert_allclose(r @ r.T, np.eye(3), atol=1e-5)
            self.assertAlmostEqual(np.linalg.det(r), 1, places=5)
        self.assertEqual([v[1] for v in VIEWS], [0, -90, 90])

    def test_lens(self):
        # Synthetic panorama encoding longitude as red, latitude as green.
        y, x = np.mgrid[0:360, 0:720].astype('f')
        pano = np.stack([(x+.5)/2-180, 90-(y+.5)/2], axis=2)
        r = np.diag([1, -1, -1])
        for yaw in (-90, 0, 90):
            view = perspective(pano, r, yaw, 0)
            np.testing.assert_allclose(view[270, 480], [yaw, 0], atol=.1)
            self.assertAlmostEqual(view[270, -1, 0] - view[270, 0, 0], 75, delta=.12)
        tilted = perspective(pano, r, 0, 12, 90)
        self.assertAlmostEqual(tilted[270, 480, 1], 12, delta=.1)
        self.assertLess(tilted[270, -1, 1], 0)
