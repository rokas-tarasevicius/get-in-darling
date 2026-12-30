"""Exercise registration, coverage and publication decisions without network access."""
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import numpy as np

from checks import adjustments, grade
from seams import consensus
from streets import stretches, try_tracks, verify_back
from factory import run as factory
from upright import vertical
from tempfile import TemporaryDirectory
from zone import write
import json


def run():
    return dict(walls=[[.05, .12, .19], [.02, .07, .25]],
                seams=[dict(count=4, contrast=1.3, residual=.2),dict(count=4, contrast=1.1,residual=0.)])


def courses(a=75., b=75.):
    return [dict(course=a,offset=-8),dict(course=b,offset=9)]


class Factory(unittest.TestCase):
    def test_resume_rechecks_all_files_and_preserves_outlines(self):
        with TemporaryDirectory() as tmp:
            out = Path(tmp)/'photos'
            maps = out/'survey/maps'
            maps.mkdir(parents=True)
            folder = out/'0_0/1_2'
            folder.mkdir(parents=True)
            k = '0_0/1_2'
            write(folder/'meta.json',dict(quality='good'))
            write(out/'streets.json',dict(queue=[dict(name='Example',edge=14)]))
            write(out/'outlines.json',dict(v=1,items=[dict(key='earlier',apply=False)]))
            write(maps/'14.json',dict(parts=1))
            write(out/'survey/14-0.json',dict(accepted=True,outcomes={k:'good'}))
            def finish(*args):
                for name in ('flat','ground','street','grid'):
                    (folder/(name+'.jpg')).touch()
                return 0
            with patch('factory.worker',side_effect=finish) as worker:
                factory(Path(tmp))
                factory(Path(tmp))
                self.assertEqual(worker.call_count,1)
            self.assertEqual(json.loads((out/'good.json').read_text()),[k])
            self.assertEqual(json.loads((out/'outlines.json').read_text())['items'][0]['key'],'earlier')

    def test_calibration_requires_other_bricks(self):
        fs = [dict(key=i,a=[0,0],b=[6,0],s=i*5,side='north',offset=-8,course=90.,length=6,push=0.) for i in range(3)]
        st = SimpleNamespace(fronts=fs,best=lambda *_:[(0,{},9.,0.)])
        changes = adjustments(st)
        self.assertEqual(changes, {0:-1.5,1:-1.5,2:-1.5})
        pool = SimpleNamespace(map=lambda *args:[.09]*3)
        def confirmed(a,b,c,d,data,sparse):
            data['r'] = run()
        with patch('survey.slide',side_effect=confirmed):
            self.assertIsNone(verify_back([],fs,[],{'r':run()},{'r'},changes,pool))
            pool.map = lambda *args:[.075]*3
            self.assertIsNotNone(verify_back([],fs,[],{'r':run()},{'r'},changes,pool))
        fs.pop()
        self.assertEqual(adjustments(st),{})

    def test_both_walls_same_track(self):
        self.assertTrue(grade(courses(),{'r':run()})['accepted'])
        left, right = run(), run()
        left['walls'][1] = [.6,1.,3.]
        right['walls'][0] = []
        self.assertFalse(grade(courses(),{'a':left,'b':right})['accepted'])

    def test_bricks_and_seams(self):
        for a,b in [(71.2,75.),(75.,78.8),(None,75.),(68.,82.)]:
            self.assertFalse(grade(courses(a,b),{'r':run()})['accepted'])
        self.assertTrue(grade(courses(71.25,78.75),{'r':run()})['accepted'])
        track = run()
        track['seams'][0]['residual'] = -.4
        self.assertFalse(grade(courses(),{'r':track})['accepted'])
        track['seams'].pop(0)
        self.assertFalse(grade(courses(),{'r':track})['accepted'])

    def test_camera_roll_from_multiple_directions(self):
        rng = np.random.default_rng(42)
        for degrees in (2., 33.):
            t = np.radians(degrees)
            true = [np.sin(t),np.cos(t),0.]
            normals = np.cross(rng.normal(size=(60,3)),true)
            normals[:15] = rng.normal(size=(15,3))
            normals /= np.linalg.norm(normals,axis=1)[:,None]
            np.testing.assert_allclose(vertical(normals,np.ones(60)),true,atol=.001)
        # One direction gives a plane, not enough evidence for gravity.
        self.assertIsNone(vertical(np.tile([1.,0.,0.],(60,1)),np.ones(60)))

    def test_split_street(self):
        fs = [dict(s=q,key=str(q),length=6) for q in [0,247,250,253,500,749]]
        parts = list(stretches(dict(name='sample',axis=[[0,0],[0,300],[450,300]], fronts=fs)))
        self.assertEqual(len(parts), 3)
        self.assertEqual([k for p in parts for k in p['keys']],[f['key'] for f in fs])
        self.assertIn('247',[f['key'] for f in parts[1]['fronts']])
        np.testing.assert_allclose(parts[1]['axis'],[(0,220),(0,300),(230,300)])

    def test_fresh_groups_and_retry(self):
        part = dict(axis=[[0,0],[50,0]],fronts=[])
        bad = dict(grade=grade(courses(),{}), shots=[])
        ok = dict(grade=grade(courses(),{'r':run()}), shots=[])
        with patch('streets.survey.listing', side_effect=[{'a':['1']},{'r':['2']}]), \
             patch('streets.fetch',return_value=[{}]) as fetch, patch('streets.fit',side_effect=[bad,ok]):
            best, log = try_tracks(Path('.'),part,Path('.'))
        self.assertTrue(best['grade']['accepted'])
        self.assertEqual([c.args[-1] for c in fetch.call_args_list],[['1'],['2']])
        self.assertEqual(len(log), 2)

    def test_seam_consensus_preserves_width(self):
        grey = np.zeros((300,300),np.uint8)+35
        grey[:,70:270] = 220
        layer = SimpleNamespace(grey=grey, valid=np.ones_like(grey), left=0, dx=0, measure=True)
        self.assertEqual(consensus([layer],8,25)['correction'],0)
        self.assertAlmostEqual(consensus([layer,layer],8,25)['correction'],.8,delta=.05)
        grey[:,270:] = 220
        self.assertFalse(consensus([layer,layer],8,25)['supported'])


if __name__ == '__main__':
    unittest.main()
