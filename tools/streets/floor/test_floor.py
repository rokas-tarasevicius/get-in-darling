"""Small checks of the baker of the road that need no pictures.   python tools/streets/floor/test_floor.py"""
import unittest
from types import SimpleNamespace

import cv2
import numpy as np

import choose
import kerb
import light
import tie
import trust
from city import LOW
from flat import look


class Floor(unittest.TestCase):
    def test_a_panorama_wraps(self):
        cols = np.tile(np.arange(16, dtype='f4'), (8, 1)); image = np.dstack([cols, np.flip(cols), np.tile(np.arange(8, dtype='f4')[:, None], (1, 16))]); x, z = np.float32([[0, 1, -1, 0]]), np.float32([[1, 0, 0, -1]])
        rgb = look(image, np.eye(3), x, np.zeros_like(x), z); np.testing.assert_allclose(rgb[0, :, 0], [7.5, 11.5, 3.5, 7.5], atol=.05); np.testing.assert_allclose(rgb[0, :, 2], 3.5, atol=.05)

    def test_a_shifted_camera_is_put_back(self):
        centres = np.array([[0., 0.], [5., 0.]]); ties = np.array([[0, 1, x, z, x - 5.3, z + .12] for x in (2., 3., 4.) for z in range(-3, 4)]); fit, err, train = tie.solve(centres, ['a', 'a'], ties, np.ones(len(ties))); self.assertLess(np.median(err[~train]), .005); self.assertGreater(fit[1, 0] - fit[0, 0], .23)

    def test_kept_back_matches_do_not_steer(self):
        centres = np.array([[0., 0.], [4., 0.]]); a = np.array([[0, 1, 2., y, -2.06, y] for y in (-1., -.5, 0., .5, 1.)]); train = np.array([True, True, False, True, True]); err = np.full(5, .06); g1, _ = tie.bend(centres, np.zeros((2, 6)), a, err, train); a[2, 4] = -1.8; g2, _ = tie.bend(centres, np.zeros((2, 6)), a, err, train); np.testing.assert_array_equal(g1, g2); self.assertGreater(np.abs(g1).max(), .005)

    def test_there_and_back(self):
        fit = np.array([.3, -.2, .1, .08, .02, -.03]); p = np.array([[2., 3.], [-4., 1.]]); q = tie.put(np.zeros((1, 2)), fit[None], np.zeros(2, int), p); a, b = tie.undo(fit, np.zeros((tie.SIZE, tie.SIZE, 2), 'f4'), np.float32(q[None, :, 0]), np.float32(q[None, :, 1])); np.testing.assert_allclose(np.column_stack((a[0], b[0])), p, atol=.05)

    def test_most_pictures_win_over_the_nearest(self):
        # A van in the nearest picture, road in the three behind it.
        s = np.s_[0:40, 0:40]; pic = lambda v, d: (s, np.full((40, 40, 3), light.logs(v), 'f4'), np.ones((40, 40), bool), np.full((40, 40), d, 'f4')); pics = [pic(195, 3.), pic(97, 5.), pic(104, 6.), pic(94, 7.)]; truth, votes, seen = choose.agree(pics, 40, 40); self.assertLess(abs(np.exp(truth[20, 20, 0]) - 4 - 98), 6); self.assertGreater(votes[20, 20], 2.5); who, _, _ = choose.carry(pics, [0] * 4, truth, votes, 40, 40); self.assertEqual(who[20, 20], 1)

    def test_one_light(self):
        rng = np.random.default_rng(3); ground = np.uint8(np.clip(rng.normal(100, 12, (300, 300, 3)), 0, 255)); lows = []
        for i, (x, gain) in enumerate(((12., 1.), (16., 1.4), (20., .8))):
            n = 170; c0 = int(x * LOW) - n // 2; r0 = 60; view = np.dstack([np.uint8(np.clip(ground[r0:r0 + n, c0:c0 + n] * gain, 0, 255)), np.zeros((n, n), 'u1')]); u, v = np.meshgrid((np.arange(n) + .5 + c0) / LOW - x, (np.arange(n) + .5 + r0) / LOW - (r0 + n / 2) / LOW); lows.append(light.Low((c0, r0), view, np.float32(np.hypot(u, v)), (x, (r0 + n / 2) / LOW), 0., 'a'))
        gain, shade = light.balance(lows, np.ones((300, 300), bool), (0, 0), per=200); mean = [float(np.median(light.even(l.rgb, l.d, l.phi, g, shade['a'])[l.ok])) for l, g in zip(lows, gain)]; self.assertLess(np.ptp(mean), .06)

    def test_a_kerb_is_found_a_metre_off(self):
        # Dull road five metres wide, light footway beside it; the map has the whole street a metre too far right.
        n = 420; x = (np.arange(n) + .5) / LOW; on = (x > 24) & (x < 29); truth = np.tile(np.where(on, np.log(100.), np.log(135.))[None, :, None], (n, 1, 3)).astype('f4'); truth[..., 2] += np.where(on, 0, .06)[None]; truth += np.random.default_rng(1).normal(0, .02, truth.shape); road = np.tile((x > 25) & (x < 30), (n, 1)); y = np.arange(0, n / LOW, 1.); line = lambda a, down: np.column_stack((np.full(len(y), a), np.zeros(len(y)), y if down else y[::-1])); patch = SimpleNamespace(road=road, kerbs=[line(25., True), line(30., False)], box=(0., 0., n / LOW, n / LOW), w=n, h=n, c0=0, r0=0)
        field, s = kerb.tie(truth, np.full((n, n), 3., 'f4'), patch, (0, 0), [[[26.5, 2.], [26.5, 50.]]], lambda *a: None)
        self.assertIsNotNone(field); self.assertAlmostEqual(float(field(np.array([[27.5]]), np.array([[25.]]))[0][0, 0]), -1., delta=.2)

    def test_islands_go_and_pale_asphalt_stays(self):
        n = 420; X, Z = np.meshgrid((np.arange(n) + .5) / LOW, (np.arange(n) + .5) / LOW); road = np.abs(X - 26) < 7; odds = np.where(road, 1., 0.).astype('f4'); island = (np.abs(X - 26) < .9) & (np.abs(Z - 10) < 1.1); pale = (np.abs(X - 26) < 2) & (np.abs(Z - 32) < 9); odds[island | pale] = -1.5; none = np.zeros_like(road)
        walk = trust.footway(odds, road, none); self.assertTrue(walk[island].all()); self.assertLess(walk[pale].mean(), .02)
        lum = np.full((n, n), 120, 'u1'); strip = road & (X > 32.4); paint = np.abs(X - 26) < .06; lum[strip] = 70; lum[paint] = 200; gone = trust.dark(lum, road); self.assertTrue(gone[strip].all()); self.assertFalse(gone[road & (X < 31)].any())

    def test_no_word_is_cut(self):
        h, w = int(30 * LOW), int(60 * LOW); road = np.zeros((h, w), bool); road[int(10 * LOW):int(18 * LOW)] = True; cover = road.copy(); cover[:, int(40 * LOW):] = False; word = np.zeros((h, w), 'i4'); word[int(12 * LOW):int(14 * LOW), int(35 * LOW):int(39.5 * LOW)] = 1; patch = SimpleNamespace(road=road, c0=0, r0=0); strip = trust.Strip([[2., 14.], [58., 14.]], patch); soft = trust.shape(cover, road, strip, [word]); under = soft[(word > 0)] > .5; self.assertTrue(under.mean() > .95 or under.mean() < .05); self.assertGreater(soft[int(14 * LOW), int(20 * LOW)], .95); self.assertEqual(soft[int(14 * LOW), int(50 * LOW)], 0); self.assertGreater(soft[int(18.8 * LOW), int(20 * LOW)], .9)

    def test_the_real_kerb_inside_the_drawn_road(self):
        h, w = int(24 * LOW), int(80 * LOW); X, Z = np.meshgrid((np.arange(w) + .5) / LOW, (np.arange(h) + .5) / LOW - 12); road = np.abs(Z) < 6; patch = SimpleNamespace(road=road, marks=[], c0=0, r0=int(-12 * LOW), w=w, h=h, box=(0, -12, 80, 12)); strip = trust.Strip([[0, 0], [80, 0]], patch); r0 = patch.r0; Z = (np.arange(h)[:, None] + .5 + r0) / LOW * np.ones((1, w)); patch.road = road = np.abs(Z) < 6
        rng = np.random.default_rng(1); bare = np.uint8(120 + rng.normal(0, 3, (h, w))); seen = np.ones_like(road); none = np.zeros_like(road); odds = np.full(road.shape, .8, 'f4'); kerb_ = bare.copy(); kerb_[(np.abs(Z - 4) < .15) & (X > 15) & (X < 60)] = 60
        out = trust.inner(kerb_, none, odds, seen, road, strip); far = (X > 20) & (X < 55); self.assertGreater(out[far & (Z > 4.3) & (Z < 5.8)].mean(), .97); self.assertLess(out[far & (Z < 3.4)].mean(), .01); self.assertLess(out[X > 66].mean(), .01)
        # Nothing on a plain road, and the gap between two painted lines is no shadow.
        self.assertEqual(trust.inner(bare, none, odds, seen, road, strip).sum(), 0); lines = bare.copy(); lines[(np.abs(Z - 4) < .45) & (np.abs(Z - 4) > .15)] = 215; self.assertEqual(trust.inner(lines, none, odds, seen, road, strip).sum(), 0)


if __name__ == '__main__':
    cv2.setNumThreads(1); unittest.main()
