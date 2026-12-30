"""Offline checks on the signals used by the street photo queue."""
import unittest
from unittest.mock import patch

import numpy as np
import survey


class Survey(unittest.TestCase):
    def test_closed_street(self):
        ring = [(0, 0), (10, 0), (10, 10), (0, 10), (0, 0)]
        self.assertEqual(survey.along(ring, (-4, -1))[0], 0)
        for s in (0, survey.length(ring)):
            np.testing.assert_allclose(survey.tangent(ring, s), np.array([1., -1.]) / np.sqrt(2))
        # On an open road, allow cameras beyond the last junction.
        self.assertEqual(survey.along(ring[:2], (-4, -1)), (-4, -1))

    def test_next_run(self):
        sample = {'id': np.arange(6), 'run': np.repeat(['a', 'b'], 3),
                  'at': np.repeat([1.8e12, 1.7e12], 3), 'z': np.zeros(6),
                  'x': np.tile([1., 11., 21.], 2)}
        with patch.object(survey, 'everywhere', return_value=sample):
            args = ([(0, 0), (30, 0)], '2023-01')
            first = survey.listing(*args, grouped=True, count=1)
            self.assertEqual(first, {'a': ['0', '1', '2']})
            self.assertEqual(survey.listing(*args, exclude=first), [('3', 1), ('4', 11), ('5', 21)])

    def test_parallel_walls(self):
        seen = [('a', s, right, -1. if right else 2., 1.)
                for s in range(0, 101, 5) for right in (False, True)]
        _, shift, width, error, kept = survey.curves(seen, ['a'], 100)
        np.testing.assert_allclose(shift['a'], 1.5, atol=.02)
        np.testing.assert_allclose(width, .5, atol=.03)
        self.assertLess(error, .02)
        self.assertEqual(kept, len(seen))

    def test_sparse_baseline(self):
        f = dict(a=[0,0],b=[8,0],length=8.,height=12.)
        shots = [dict(x=x,z=13) for x in (-3.,11.)]
        ks = np.arange(-4,4.1,.5)
        def projection(shot, front, px, x0, x1, low, top, k, small):
            x = np.linspace(x0,x1,100)
            y = np.linspace(low,top,80)
            a = (13+1.5)/(13+k)
            return np.sin(7*(shot['x']+a*(x-shot['x']))**2 + 3*y[:,None])
        with patch.object(survey,'flat',side_effect=projection):
            self.assertIsNone(survey.depth((f,shots,ks,12)))
            v = survey.depth((f,shots,ks,12,True))
            self.assertAlmostEqual(v[0],1.5,delta=.1)
            self.assertEqual(v[-1],1)

    def test_course_and_blank(self):
        f = dict(height=11, length=4, push=0)
        band = np.arange(480)[:, None] / 200
        for mm in (75., 90., None):
            tile = (np.sin(2*np.pi*band*1000/mm) if mm else band*0) * np.ones((1, 800))
            with patch.object(survey, 'flat', return_value=tile):
                v = survey.bricks((f, [{}]))
                if mm: self.assertAlmostEqual(v, mm/1000, delta=.001)
                else: self.assertIsNone(v)

    def test_seams_by_side(self):
        shots = [dict(x=20., z=0., run='a')]
        fronts = [dict(a=[18., z], b=[22., z], s=20., offset=z, push=0., length=4.)
                  if z < 0 else dict(a=[22., z], b=[18., z], s=20., offset=z, push=0., length=4.)
                  for z in [-12., 12.]*4]
        checks = {'a': {}}
        profile = np.exp(-((survey.SLIDE-1.)/.5)**2)
        from concurrent.futures import ThreadPoolExecutor
        with patch.object(survey, 'seams', return_value=profile), ThreadPoolExecutor(1) as pool:
            survey.slide([(0., 0.), (40., 0.)], shots, fronts, pool, checks)
        self.assertAlmostEqual(shots[0]['x'], 19.)
        self.assertEqual([v['count'] for v in checks['a']['seams']], [4, 4])
        self.assertTrue(all(v['residual'] == 0 for v in checks['a']['seams']))


if __name__ == '__main__':
    unittest.main()
