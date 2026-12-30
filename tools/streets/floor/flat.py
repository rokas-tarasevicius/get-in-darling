"""A panorama laid flat on the road round its camera, north up, with everything that stands on the road left out as far as a detector knows it."""
import math
import sys
from pathlib import Path

import cv2
import numpy as np

from city import PANOS, PPM, ROOT, deck, ground

sys.path.append(str(Path(__file__).resolve().parents[1] / "photos"))

REACH = 11.; HALF = int(round(REACH * PPM)); SIDE = 2 * HALF
V, U = (np.mgrid[-HALF:HALF, -HALF:HALF].astype('f') + .5) / PPM; DIST = cv2.magnitude(U, V)


def look(image, rotation, x, y, z):
    """The picture along rays x east, y up, z south from the camera. R turns world directions into right, down, forward, as the surveyors' bench has it."""
    a, b, c = (i * x + j * y + k * z for i, j, k in np.asarray(rotation, 'f')); h, w = image.shape[:2]
    u = cv2.phase(-c, -a) * (w / math.tau) - .5; v = cv2.phase(-b, cv2.magnitude(a, c)) * (h / math.pi) - .5
    return cv2.remap(image, u, v, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)


def standing(image):
    """People, bicycles, cars, vans, buses: boxes from four overlapping looks round the horizon, a little longer at the foot."""
    from foreground import boxes, model
    small = cv2.resize(image, (1920, 960), interpolation=cv2.INTER_AREA); mask = np.zeros((960, 1920), 'u1'); weights = model(ROOT)
    for col in range(0, 1920, 480):
        columns = (np.arange(672) + col) % 1920; rgb = np.ascontiguousarray(small[300:860, columns])
        for x, y, r, b, _ in boxes(rgb, weights): mask[300 + y:300 + b + max(5, (b - y) // 14), columns[max(x - 4, 0):r + 4]] = 255
    return mask


def load(shot):
    im = cv2.imread(str(PANOS / (shot['id'] + '.jpg')), cv2.IMREAD_COLOR | cv2.IMREAD_IGNORE_ORIENTATION)
    if im is None: raise ValueError('unreadable panorama')
    return im


def surface(patch):
    """The camber of the road above the map's smooth height. Only the carriageway is wanted, so the step at the kerb is left out: what lies beyond is a little off, the foot of the kerb is right."""
    return (.016 * np.minimum(cv2.distanceTransform(patch.road.astype('u1'), cv2.DIST_L2, 5) / patch.ppm, 4)).astype('f4')


def flatten(shot, image, rise, corner, ppm):
    """`rise` is a picture of heights above the smooth road, its first pixel at `corner` on the grid of `ppm`. Four channels: colour and what stands in the way."""
    x, z = shot['x'], shot['z']; at = lambda a, b: cv2.remap(rise, np.float32(a * ppm - corner[0] - .5), np.float32(b * ppm - corner[1] - .5), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    steps = np.linspace(-REACH, REACH, 23, dtype='f4'); gx, gz = np.meshgrid(steps, steps); g = (REACH + V) / (2 * REACH) * 22, (REACH + U) / (2 * REACH) * 22
    smooth = cv2.remap(ground(x + gx, z + gz) - ground(np.float32([[x]]), np.float32([[z]]))[0, 0], g[1], g[0], cv2.INTER_LINEAR)
    slope = deck(x, z)
    if slope: smooth = np.float32(slope[0] * U + slope[1] * V)
    y = smooth + at(x + U, z + V) - float(at(np.float32([[x]]), np.float32([[z]]))[0, 0]) - shot['h']
    return np.dstack([look(image, shot['R'], U, y, V), look(standing(image), shot['R'], U, y, V)])
