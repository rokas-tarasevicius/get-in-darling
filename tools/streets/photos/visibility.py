"""Street visibility is independent of the photographs we happen to have."""
import json
from math import ceil
import numpy as np
from scipy.spatial import cKDTree


class Roads:
    def __init__(self, file):
        self.pts = np.asarray(json.loads(file.read_bytes()))
        self.tree = cKDTree(self.pts)

    def can_pass(self, world, wall):
        n = max(1, ceil(wall.length / 6))
        for x in (np.arange(n)+.5) * wall.length / n:
            target = wall.a + x * wall.u
            nearby = self.tree.query_ball_point(target, 32)
            cameras = self.pts[nearby]
            dx = cameras - target
            d = dx @ wall.n
            visible = (d > .5) & (abs(dx @ wall.u) < 2*d)
            if not visible.any():
                continue
            test = cameras[visible]
            if np.any(world.clear(test, np.broadcast_to(target + wall.n * .28, test.shape))):
                return True
        return False


def missed(world, wall, rough=False):
    """Replay the filters in order so that each gap gets just one reason."""
    limit = 25 if rough else 35
    indices = world.tree.query_ball_point(wall.mid, limit + wall.length/2)
    if not indices:
        return 'no nearby camera'
    xy = (world.xy if rough else world.corrected)[indices]
    data = world.data[indices]
    d = (xy - wall.mid) @ wall.n
    dx = (xy - wall.mid) @ wall.u
    if not (d > 0).any():
        return 'wrong side'
    angle = np.radians(data['angle'] - 1.46)
    look = np.column_stack((np.sin(angle),-np.cos(angle)))
    best = 0
    n = max(1,ceil(wall.length / (10 if rough else 7)))
    stations = list((np.arange(n)+.5) * wall.length / n)
    if not rough:
        stations.extend([wall.length*.1, wall.length*.9])
    for x in stations:
        target = wall.a + x*wall.u
        along = abs(dx + wall.length/2 - x)
        dist = np.hypot(along,d)
        ok = (dist < limit + .5) & (d > (3.6 if rough else 1.25))
        if not ok.any():
            continue
        best = max(best,1)
        ok &= along < d * (1.192 if rough else 1.2533) + .4
        if not ok.any():
            continue
        best = max(best,2)
        ok &= data['pano'] | (((target-xy)*look).sum(axis=1) > dist * (.77 if rough else .61))
        if not ok.any():
            continue
        best = max(best,3)
        rays = xy[ok]
        if np.any(world.clear(rays,np.broadcast_to(target + wall.n*.28,rays.shape))):
            return 'pose, lens, image quality or insufficient area'
    return ['distance', 'view too oblique', 'camera points away', 'blocked by outline'][best]
