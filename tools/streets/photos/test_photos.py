"""Small deterministic geometry checks. No credentials, imagery service or map required."""
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import json
import unittest
from unittest.mock import patch as substitute

from blend import combine, conflicting, winners
from foreground import balance, obstacles

import cv2
import numpy as np
import shapely

from cameras import MARGIN, View, Wall, World
from planes import DENSITY, score_pair
from render import patch, publish, rough_front
from visibility import Roads
from run import extend_heights
import zone


def wall_fixture():
    return Wall(dict(a=[0,0], b=[8,0], length=8, base=0, pavement=0, ridge=12, key='0_0/1_0'))


def camera(wall, x=4, z=8, kind='spherical'):
    pose = dict(x=x,z=z,y=2,h=2,R=[[1,0,0],[0,-1,0],[0,0,-1]],sure=.8,method='test')
    world = SimpleNamespace(pose=lambda *_: pose, clear=lambda a,b: np.ones(len(a),bool))
    return View(world,wall,dict(id=str(x),creator={'username':'fixture'},sequence='test',camera_type=kind,
                                camera_parameters=[.5,0,0],captured_at=1700000000000))


class Photos(unittest.TestCase):
    def test_hand_height_expands_crop_without_changing_the_map(self):
        row = dict(wall_fixture().f, ridge=3.25, edges=[0])
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            folder = root/'read/hand'
            folder.mkdir(parents=True)
            row1 = dict(building=1,edges=[0],sure=.9,houses=[dict(top=13)])
            row2 = dict(row1,edges=[0,1],houses=[dict(top=18)])
            row3 = dict(row1,sure=.22,houses=[dict(top=20)])
            zone.write(folder/'survey.json',dict(tile='0_0',fronts=[row1,row2,row3]))
            extend_heights(root,[row])
            self.assertEqual(row['ridge'],3.25)
            self.assertEqual(row['topSource'],'hand')
            self.assertEqual(Wall(row).height,15)

    def test_vehicle_detected_only_outside_the_wall_crop(self):
        wall = wall_fixture()
        for kind in ('perspective','spherical'):
            view = camera(wall,kind=kind)
            src = np.full((720,900,3),120,np.uint8)
            crop = patch(view,src,25,50,250,350)
            def detect(pic, _):
                # Pretend that a bus is recognisable only in the wider view.
                if pic.shape[1] > crop.shape[1]:
                    yield 0,0,pic.shape[1],pic.shape[0],5
            with substitute('foreground.boxes',detect):
                occ = obstacles(crop,25,None,view,src,50)
            self.assertEqual(occ[-50,100],1)
            if kind == "spherical":
                self.assertEqual(occ[100,100],0)
            else:
                self.assertEqual(occ[-7*25,100],1)

    def test_worker_releases_slot_on_service_failure(self):
        with substitute.dict('os.environ', {'BL_HEAVY':'slot'}), \
             substitute('zone.shutil.disk_usage',return_value=SimpleNamespace(free=50*1024**3)), \
             substitute('zone.time.sleep') as pause, \
             substitute('zone.subprocess.run',side_effect=[SimpleNamespace(returncode=75),
                                                           SimpleNamespace(returncode=0)]) as start:
            self.assertEqual(zone.worker(Path('.'),'run.py','--mode','multi'),0)
            pause.assert_called_once_with(240)
            self.assertEqual(start.call_count,2)
            self.assertEqual(start.call_args.args[0][0], 'slot')

    def test_sides_and_obstruction(self):
        wall = wall_fixture()
        with self.assertRaises(ValueError):
            camera(wall,z=-8)
        world = World.__new__(World)
        roads = Roads.__new__(Roads)
        roads.pts = np.array([[3,8],[4,8]])
        from scipy.spatial import cKDTree
        roads.tree = cKDTree(roads.pts)
        world.walls = shapely.STRtree([shapely.box(-1,-2,9,0)])
        self.assertTrue(roads.can_pass(world,wall))
        world.walls = shapely.STRtree([shapely.box(-1,4,9,5)])
        self.assertFalse(roads.can_pass(world,wall))

    def test_pixel_origin_and_height(self):
        wall = wall_fixture()
        image = np.zeros((400,800,3),np.uint8)
        image[:,:,0] = np.arange(800)//4
        image[:,:,1] = np.arange(400)[:,None]//2
        for lens in ['perspective','fisheye','spherical']:
            view = camera(wall,kind=lens)
            flat = patch(view,image,50,0,600,300)
            self.assertAlmostEqual(float(flat[200,300,0]),100,delta=1)
            self.assertAlmostEqual(float(flat[200,300,1]),100,delta=1)
            self.assertGreater(flat[200,410,0],flat[200,190,0])
            self.assertGreater(flat[250,300,1],flat[50,300,1])

    def test_depth_recovers_setback(self):
        # Make two projected rasters of the same wall, 2.4 m behind its outline.
        wall = wall_fixture()
        first, second = camera(wall,1), camera(wall,7)
        rng = np.random.default_rng(1)
        texture = cv2.GaussianBlur(rng.normal(size=(240,192)).astype(np.float32),(5,5),1)
        samples = {}
        for shot in [first,second]:
            k = shot.d / (shot.d + 2.4)
            offset = np.array([(shot.x + MARGIN)*DENSITY,(15-shot.h)*DENSITY])*(1-k)
            transform = np.array([[k,0,offset[0]],[0,k,offset[1]]])
            samples[shot.id] = cv2.warpAffine(texture, transform, (192,240)), 0
        result = score_pair(first,second,samples,wall)
        self.assertIsNotNone(result)
        self.assertAlmostEqual(result['setback'],2.4,delta=.1)

    def test_multiview_retains_one_source_per_sign(self):
        wall = wall_fixture()
        rng = np.random.default_rng(125)
        tile = rng.integers(25,215,(600,900,3),dtype=np.uint8)
        source = SimpleNamespace(weights=None,decode=lambda _: tile)
        views = [camera(wall,x=x) for x in (4.,3.,6.)]
        with substitute('blend.obstacles', lambda img,*_:np.zeros(img.shape[:2],np.uint8)):
            flat, ground, street, used, details = combine(wall,views,source)
        self.assertEqual(flat.shape, (700,600,3))
        self.assertEqual(ground.shape, (300,600,3))
        self.assertEqual(street.shape, (576,864,3))
        self.assertEqual(len(details['pictures']),3)
        self.assertEqual(len(used),1)
        self.assertGreater(details['overlap'],.9)

    def test_conflicting_wall_structure_and_exposure(self):
        mask = np.ones((250,200),np.uint8)
        grey = np.full_like(mask, 165)
        grey[50:185,30:175] = 45
        first = SimpleNamespace(left=0,right=200,grey=grey,valid=mask)
        # A lighter version of the same wall still lines up.
        second = SimpleNamespace(left=0,right=200,grey=grey+50,valid=mask)
        self.assertFalse(conflicting(first,second))
        second.grey = 255-grey
        self.assertTrue(conflicting(first,second))
        second.valid = np.zeros_like(mask)
        self.assertFalse(conflicting(first,second))

    def test_balance_samples_only_visible_paint_on_this_wall(self):
        wall, ppm = wall_fixture(), 25
        x = (np.arange(300)+.5)/ppm - MARGIN
        pic = np.full((350,300,3), 60,np.uint8)
        valid = np.ones(pic.shape[:2],np.uint8)
        pic[-70:] = 236  # road
        pic[:60] = 230   # sky
        pic[:,:50] = 227  # neighbour
        pic[100:200,60:90] = 220
        valid[100:200,60:90] = 0  # hidden
        gain, ref, sun = balance(pic,valid,x,wall,ppm)
        self.assertIsNone(ref)
        self.assertFalse(sun)
        np.testing.assert_array_equal(gain,np.ones(3))
        pic[100:200,150:155] = [184,195,193]  # painted frame
        gain, ref, sun = balance(pic,valid,x,wall,ppm)
        self.assertEqual(ref,[193,195,184])
        np.testing.assert_allclose(gain * [184,195,193],[226,231,231])
        self.assertFalse(sun)

    def test_shade_first_fills_only_missing_pixels_from_direct_sun(self):
        layers = []
        for sun in (True,False):
            layer = SimpleNamespace(view=camera(wall_fixture()),sun=sun,span=slice(0,4),
                                    valid=np.ones((6,4),np.uint8),ppm=75,measure=None,sharpness=32)
            layers.append(layer)
        layers[1].valid[:,0] = 0
        for ground in [True,False]:
            result = winners(layers,(6,4),ground)
            np.testing.assert_array_equal(result[0],[1,2,2,2])

    def test_centimetre_return_is_one_sample(self):
        wall = Wall(dict(a=[0,0], b=[.01,0], length=.01, base=0, pavement=0, ridge=6, key='0_0/1_9'))
        with TemporaryDirectory() as d:
            for mode, result in [('rough',rough_front(wall,[],None)),('multi',combine(wall,[],None))]:
                self.assertEqual(publish(Path(d),wall,result,mode),0)
                self.assertEqual(result[0].shape[1], 201)

    def test_empty_has_dimensions_and_no_confidence(self):
        wall = wall_fixture()
        with TemporaryDirectory() as d:
            root = Path(d)
            result = rough_front(wall,[],None)
            self.assertEqual(publish(root,wall,result,'rough'),0)
            folder = root/'photos'/wall.f['key']
            m = json.loads((folder/'meta.json').read_bytes())
            self.assertEqual((m['coverage'],m['sure'],m['pictures']), (0,0,[]))
            self.assertEqual(cv2.imread(str(folder/'flat.jpg')).shape, (700,600,3))
            self.assertEqual(cv2.imread(str(folder/'ground.jpg')).shape, (720,1440,3))


if __name__ == '__main__':
    unittest.main()
