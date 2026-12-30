"""Locally surveyed junctions where the nearest street fit is ambiguous."""
from dataclasses import dataclass

import numpy as np
from scipy.spatial.transform import Rotation


@dataclass(frozen=True)
class Landmark:
    image: str
    cluster: str
    original: tuple
    position: tuple
    degrees: tuple
    scale: float
    height: float
    radius: float
    sure: float


# Mapillary contributors. See README for wall IDs, checks and limitations.
# Corrections pivot about the identified camera, in world coordinates.
LANDMARKS = (
    Landmark('2271111160393187','1751109196343370',(620.952,-2039.565),
             (611.633,-2064.914),(.03,-5.90,-.13),1.009,1.963,26.,.61),
    Landmark('1431558928171663','710018751747261',(2912.720,-288.310),
             (2904.482,-284.359),(.20,-.27,.17),.996,1.86,14.,.33),
)


def apply_landmarks(meta, given, fits, heights):
    for anchor in LANDMARKS:
        key = anchor.image
        if key not in given or meta[key].get('cluster') != anchor.cluster:
            continue
        origin = given[key][0]
        # Never carry these shifts across a provider reconstruction change.
        if np.linalg.norm(origin-anchor.original)>.08:
            continue
        reference = meta[key]
        sequence = reference['sequence']
        heights.setdefault(sequence,anchor.height)
        turn = Rotation.from_rotvec(np.radians(anchor.degrees)).as_matrix()
        for i,m in meta.items():
            if m.get('cluster')!=anchor.cluster or m['sequence']!=sequence:
                continue
            pos,R = given[i]
            dx,dz = pos-origin
            distance = np.hypot(dx,dz)
            if distance>anchor.radius or abs(m['captured_at']-reference['captured_at'])>12000:
                # Same reconstruction, but outside the checked block. Do not
                # call an alternative along-street alignment dependable.
                if i in fits:
                    fits[i]['sure'] = min(fits[i]['sure'],.22)
                continue
            dy = (m.get('computed_altitude') or 0)-(reference.get('computed_altitude') or 0)
            offset = turn@np.array([dx,dy,dz])*anchor.scale
            fits[i] = dict(xz=anchor.position+offset[[0,2]],R=R@turn.T,
                           sure=round(anchor.sure*(1-.25*distance/anchor.radius),3),
                           method='landmark',anchor=key,scale=anchor.scale)
