"""python tools/streets/hand/test_long.py: where long fronts are cut. No pictures, no network."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import cv2
import numpy as np

import long


def window(x, y0, w=1.4, **k): return dict(kind='sash', x=x, w=w, y0=y0, y1=y0 + 1.8, **k)


def office(length=52., bay=2.6, joint=None):
    """A row of windows as regular as an office has them; with a joint two houses."""
    ends = [0., *([joint] if joint else []), length]; xs = np.arange(bay / 2, length, bay); out = []
    for a, b in zip(ends, ends[1:]): out.append(dict(x0=a, x1=b, top=14., wall=dict(material='red-brick', colour='#8a5a40'), ground=dict(top=4., shops=[], openings=[window(x, .8) for x in xs if a < x < b]), storeys=[dict(y0=y, y1=y + 3.2, windows=[window(x, y + .8) for x in xs if a < x < b]) for y in (4.2, 7.4, 10.6)]))
    return dict(building=1, edges=[0], length=length, seen='2026-06', sure=1, houses=out)


class Cuts(unittest.TestCase):
    def through(self, f, x): return [w for h in f['houses'] for s in (*h['storeys'], dict(windows=h['ground']['openings'])) for w in s['windows'] if abs(w['x'] - x) < w['w'] / 2]

    def test_short_fronts_stay_whole(self): self.assertEqual(long.sections(17.9, office(17.9)), [(0., 17.9)])

    def test_between_the_windows(self):
        f = office(); s = long.sections(52., f); self.assertEqual((s[0][0], s[-1][1]), (0., 52.)); self.assertTrue(all(a[1] == b[0] for a, b in zip(s, s[1:])))
        for a, b in s: self.assertTrue(7.9 < b - a < 20.1, s)
        for a, _ in s[1:]: self.assertFalse(self.through(f, a), a)

    def test_houses_part_at_their_joint(self): self.assertIn((15.6, 'joint'), long.cuts(39., office(39., joint=15.6)))

    def test_letters_are_never_cut(self):
        f = office(39.); f['houses'][0]['ground']['shops'] = [dict(x0=8., x1=31., name='A Department Store', doors=[], fascia=dict(y0=3., y1=3.9, colour='#222222', signs=[dict(text='A Department Store', x0=14., x1=25., y0=3.2, y1=3.7, colour='#ffffff')]))]
        for x, _ in long.cuts(39., f): self.assertFalse(13.9 < x < 25.1, x)

    def test_before_the_pictures(self):
        f = office(65.); see = [(4., 6.), (22., 6.), (40., 6.), (58., 6.)]; far = lambda s: max(min(abs((a + b) / 2 - u) / d for u, d in see) for a, b in s)
        self.assertLess(far(long.sections(65., f, stands=see)), 1.); self.assertLess(far(long.sections(65., f, stands=see)), far(long.sections(65., f)))

    def test_a_drawing_is_cut_without_loss(self):
        f = office(39., joint=15.6); s = long.sections(39., f); parts = [long.part(f, a, b) for a, b in s]; count = lambda g: sum(len(t['windows']) for h in g['houses'] for t in h['storeys']); self.assertEqual(sum(map(count, parts)), count(f))
        for (a, b), p in zip(s, parts): self.assertAlmostEqual(p['houses'][0]['x0'], 0.); self.assertAlmostEqual(p['houses'][-1]['x1'], b - a); self.assertTrue(all(0 < w['x'] < b - a for h in p['houses'] for t in h['storeys'] for w in t['windows']))
        half = long.part(f, 1.3, 12.); self.assertEqual(half['houses'][0]['storeys'][0]['windows'][0]['kind'], 'blind')

    def test_its_place_in_the_street(self):
        q = long.bench(dict(a=[10., 0.], b=[10., 40.], length=40., push=0., s=3), 5., 15.); self.assertEqual((q['a'], q['b'], q['length']), ([10., 5.], [10., 15.], 10.))
        self.assertEqual(long.stands(dict(q, push=0.), [dict(x=4., z=8.), dict(x=14., z=8.), dict(x=4., z=80.)]), [(3., 6.)])

    def test_piers_in_a_picture(self):
        f = office(39.); im = np.full((round(14.5 * 14), round(41 * 14), 3), (70, 95, 140), np.uint8)
        for h in f['houses']:
            for s in h['storeys']:
                for w in s['windows']: cv2.rectangle(im, (round((w['x'] - w['w'] / 2 + 1) * 14), round((14 - w['y1']) * 14)), (round((w['x'] + w['w'] / 2 + 1) * 14), round((14 - w['y0']) * 14)), (60, 50, 40), -1)
        s = long.sections(39., photos=[(im, 14., -1., 14., 19.5, 16.)], top=14.); self.assertGreater(len(s), 1)
        for a, _ in s[1:]: self.assertFalse(self.through(f, a), a)


if __name__ == '__main__': unittest.main()
