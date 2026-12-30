"""Small synthetic controls independent of downloads, game map or camera keys."""
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
import cv2
import numpy as np
from scipy.spatial.transform import Rotation
from fit import adjust, road_height
from poses import frame
from pairs import intersect, triangulate, unit, features, perspective, trim_cache
from report import products, field_checks
from evidence import FrontIndex, signature
from bend import curve
from changes import unmapped, new_flags
from scipy.spatial import cKDTree
import shapely
from planes import sweep
from smooth import chain, revisits
from ties import refine
from after_photos import needed
from landmarks import LANDMARKS,apply_landmarks


class Registration(unittest.TestCase):
    def test_local_survey(self):
        a = LANDMARKS[0]
        group = dict(cluster=a.cluster,sequence='a',captured_at=100)
        meta = {a.image:group,'near':group,'far':group,'other':dict(group,cluster='b')}
        origin = np.array(a.original)
        poses = {i:(origin+[dx,0],np.eye(3)) for i,dx in zip(meta,[0.,6.,60.,3.])}
        fits = {'far':dict(sure=.8)}
        heights = {'a':1.95}
        apply_landmarks(meta,poses,fits,heights)
        np.testing.assert_allclose(fits[a.image]['xz'],a.position)
        self.assertAlmostEqual(np.linalg.norm(fits['near']['xz']-a.position),6*a.scale,delta=.001)
        self.assertEqual(heights['a'],1.95)
        self.assertLess(fits['far']['sure'],.4)
        self.assertNotIn('other',fits)
        poses[a.image] = (origin+1,np.eye(3))
        fits = {}
        apply_landmarks(meta,poses,fits,heights)
        self.assertFalse(fits)

    def test_late_selection(self):
        with TemporaryDirectory() as d:
            progress,status,selection = [Path(d)/s for s in ('photos','register','selection')]
            progress.write_text('{"finished":true}')
            status.write_text('{"stage":"finished","priorities":[1,2,3,4]}')
            self.assertTrue(needed(progress,status,selection))
            selection.write_text('{"started_ns":0}')
            self.assertTrue(needed(progress,status,selection))
            selection.write_text('{"started_ns":%d}' % (progress.stat().st_mtime_ns+1))
            self.assertFalse(needed(progress,status,selection))
            progress.write_text('{"stage":"Soho gaps","finished":false}')
            with self.assertRaises(RuntimeError):
                needed(progress,status,selection)
            progress.write_text('{"stage":"survey","counts":{"fronts":71},"through":1,"finished":false}')
            selection.write_text('{"started_ns":0}')
            self.assertTrue(needed(progress,status,selection))

    def test_cache_preserves_current_batch(self):
        with TemporaryDirectory() as d, patch('pairs.WORK',Path(d)):
            images = Path(d)/'images'
            images.mkdir()
            for name in ['current.jpg','previous.jpg','observations.json']:
                (images/name).write_bytes(b'1234')
            trim_cache({'current'},limit=4)
            self.assertEqual(sorted(p.name for p in images.iterdir()),['current.jpg','observations.json'])

    def test_bend(self):
        x = np.arange(0.,121.,2.)
        track = np.c_[x,np.zeros_like(x)]
        u = np.repeat(x[::2],2)
        side = np.tile([-1.,1.],len(u)//2)
        mid = np.c_[u,side*8]
        normals = np.c_[np.zeros_like(side),-side]
        def drift(t):
            return .9*np.sin(t/26.)
        # Both walls are set back. Only the differential is camera error.
        shift,yaw = curve(track,mid,normals,.8-side*drift(u),np.ones(len(mid)))
        self.assertLess(np.median(abs(shift[:,1]-drift(x))),.15)
        self.assertIsNone(curve(track,mid[::2],normals[::2],u[::2],np.ones(len(u[::2]))))

    def test_wall_sources(self):
        f = dict(key='a',a=[0.,0.],b=[10.,0.],length=10.,pavement=0.,ridge=14.)
        self.assertNotEqual(signature([f]),signature([{**f,'b':[10.,1.]}]))
        pts = np.c_[np.linspace(.2,9.8,100),np.linspace(4.,10.,100),np.full(100,-.75)]
        pts[0,2] = 50.
        cams = np.tile([0.,2.,8.],(100,1))
        ids = np.arange(100)<82
        (key,q), = FrontIndex([f]).measure(pts,cams,np.ones(100),['far','near'],ids.astype(int))
        self.assertEqual(q['source'],'near')
        self.assertAlmostEqual(q['setback'],.75)

    @patch('report.write')
    def test_blind_places(self, write):
        f = dict(key='a',a=[0.,0.],b=[10.,0.],length=10.,building=7)
        g = dict(f,key='b',b=[0.,10.])
        missing = dict(f,key='c',building=8)
        q = dict(points=80,coverage=.8,sure=.5,angle=0.,source='1',setback=.3)
        field_checks([f,g,missing],{'a':[q],'b':[dict(q,setback=.4,source='2')],'c':[q]})
        report = write.call_args.args[-1]
        self.assertEqual(report['buildings'],1)
        self.assertEqual(report['corners'],1)
        self.assertEqual(report['checks'][0]['error'],.5)
        self.assertEqual(report['checks'][0]['images'],['1','2'])

    def test_convergence(self):
        R = frame(-.13, 51.51)
        np.testing.assert_allclose(R.T@R, np.eye(3), atol=1e-10)
        self.assertAlmostEqual(np.linalg.det(R), 1.)
        # East on the OS grid is slightly south of true east.
        self.assertLess((R@[1,0,0])[1], 0)
        np.testing.assert_allclose(R@[0,1,0], [0,0,1])

    def test_courtyard(self):
        rng = np.random.default_rng(3)
        a = np.array([[-12., -9], [18, -9], [18, 15], [-12.,15]])
        b = np.roll(a, -1, 0)
        k = np.arange(1500)%4
        q = a[k]+(b-a)[k]*rng.random((len(k),1))
        target = np.c_[q[:,0],rng.uniform(1,13,len(k)),q[:,1]]
        turn = Rotation.from_rotvec([.009,.033,-.012]).as_matrix()
        p = (target-[1.4,0,-.7])@turn/1.025
        p += rng.normal(0,.055,p.shape)
        p[:150] += rng.normal(0,4,(150,3))
        v,sure,stats = adjust(p,a,b,[0,0])
        np.testing.assert_allclose(v[:2],[1.4,-.7],atol=.12)
        np.testing.assert_allclose(v[2:],[.033,.025,.009,-.012],atol=.008)
        self.assertGreater(sure,.5)

    def test_relative_baselines(self):
        target = np.array([[0.],[1.],[2.]])
        ans = chain(target,np.ones(3),np.full(2,10.),np.ones((2,1)))
        np.testing.assert_allclose(ans,target,atol=1e-7)

    def test_revisit(self):
        path = np.c_[np.tile(np.arange(10)*2,2),np.zeros(20)]
        times = np.r_[np.arange(10),np.arange(10)+200000]
        shift = np.zeros((20,2))
        shift[:10,1] = 1.7
        shift[10:,1] = .6
        turn = np.zeros((20,4))
        turn[:10,1] = .06
        sure = np.full(20,.7)
        revisits(path,times,shift,turn,sure)
        np.testing.assert_allclose(shift[5],shift[15],atol=.05)
        self.assertLess(sure[5],.4)

    def test_height(self):
        rng = np.random.default_rng(6)
        pts = rng.normal(0,.05,(125,3))
        pts[:,1] -= 1.9
        pts[:25,1] -= .8
        self.assertAlmostEqual(road_height(pts,np.zeros(125)),1.9,delta=.05)
        self.assertIsNone(road_height(pts[:7],np.zeros(7)))

    def test_stereo(self):
        c,d = np.array([0.,2,8]), np.array([5.,2,8])
        xyz = np.array([[3.,4,-1.5],[5.,9,-1.5]])
        r,s = unit(xyz-c),unit(xyz-d)
        x,miss = triangulate(c,r,d,s)
        np.testing.assert_allclose(x,xyz,atol=1e-7)
        np.testing.assert_allclose(miss,0,atol=1e-7)
        p = intersect(dict(a=[0,0],b=[10,0]),c,r)
        np.testing.assert_allclose(p[:,2],0,atol=1e-7)

    def test_feature_tie(self):
        rng = np.random.default_rng(12)
        wall = np.c_[rng.uniform(-3,3,50), rng.uniform(2,11,50), np.zeros(50)]
        c = np.array([0.,2.,8.])
        actual = c+[.6,0,-.5]
        turn = Rotation.from_rotvec([.01,.035,.004]).as_matrix()
        rays = unit(wall-actual)@turn
        pos,R,angle = refine(c,np.eye(3),wall,rays)
        np.testing.assert_allclose(pos,actual,atol=.08)
        np.testing.assert_allclose(R,turn.T,atol=.008)
        self.assertLess(angle,.005)

    def test_lens(self):
        lens = dict(parameters=[.7,0.,0.],width=4000,height=3000,type='perspective')
        np.testing.assert_allclose(perspective(np.array([1.,1.,4.]),lens),[.675,.5+.7/3])
        lens['type']='fisheye'
        self.assertAlmostEqual(perspective(np.array([1.,0.,1.]),lens)[0],.5+.7*np.pi/4)
        self.assertTrue((perspective(np.array([1.,0.,-1.]),lens)<0).all())

    def test_outline_gate(self):
        f = dict(key='a',tile='0_0',building=1,edges=[0],length=8,pavement=2,ridge=17)
        cloud = [dict(setback=1.2,angle=.1,coverage=.8,source=str(i),sure=.72,points=100) for i in range(3)]
        stereo = dict(setback=1.15,prominence=.3,correlation=.5,points=20,spread=.10,offset=-1.18)
        flags, _ = products(f,cloud[:1],stereo)
        self.assertNotIn('apply',flags[0])
        flags, _ = products(f,cloud,stereo)
        self.assertTrue(flags[0]['apply'])
        flags, _ = products(f,cloud,{**stereo,'offset':1.18})
        self.assertNotIn('apply',flags[0])
        borderline = [dict(q,setback=d) for q,d in zip(cloud,[.34,.43,.47])]
        flags, _ = products(f,borderline,dict(stereo,setback=.5,offset=-.53))
        self.assertNotIn('apply',flags[0])

    def test_unmapped(self):
        rng = np.random.default_rng(3)
        points = np.c_[rng.uniform(1,10,350),rng.uniform(4,14,350),rng.normal(0,.04,350)]
        hits = unmapped(points,np.zeros_like(points),np.full(350,.8),cKDTree([[40.,40.]]),'1','a')
        self.assertEqual(len(hits),1)
        self.assertFalse(new_flags(hits*2,shapely.STRtree([])))
        self.assertEqual(len(new_flags(hits+[{**hits[0],'sequence':'b'}],shapely.STRtree([]))),1)

    def test_parallel_sweep(self):
        rng = np.random.default_rng(9)
        image = cv2.GaussianBlur(rng.integers(255,size=(450,320),dtype=np.uint8),(5,5),1.1)
        f = dict(length=8.,a=[0,0],b=[8,0],pavement=0.,eaves=12)
        cams = [(np.array([x,2.,8.]),np.eye(3)) for x in (2.,6.)]
        v,u = np.indices((350,240),dtype='f4')
        flats = []
        for c,R in cams:
            x = c[0]+(u/24-1-c[0])*(1+2.4/8)
            y = c[1]+(14-v/24-c[1])*(1+2.4/8)
            flats.append(cv2.remap(image,((x+2)*24).astype('f4'),((18-y)*24).astype('f4'),cv2.INTER_LINEAR))
        result = sweep(f,cams,flats,-1,14,24)
        self.assertAlmostEqual(result['setback'],2.4,delta=.11)
        self.assertIsNotNone(features(*flats))


if __name__ == '__main__':
    unittest.main()
