"""What stands before a wall, on single flattened pictures: people, vehicles, trees."""
import sys
import threading
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np

from bench import ROOT

sys.path.append(str(Path(__file__).resolve().parents[1] / 'photos'))
from foreground import model

SIZE = 416; _own = threading.local()


@lru_cache(maxsize=1)
def weights(): return model(ROOT)


def boxes(image, scores=False):
    """YOLOX Nano. Easier on people than the one in `photos`: somebody at a dark table has to be found, and what is wrongly found another drive's picture clears."""
    if not hasattr(_own, 'net'):
        _own.net = cv2.dnn.readNetFromONNX(weights()); xy, st = [], []
        for s in (8, 16, 32): g = np.arange(SIZE // s); c = np.stack(np.meshgrid(g, g), -1).reshape(-1, 2); xy.append(c); st += [s] * len(c)
        _own.xy, _own.st = np.vstack(xy), np.array(st)[:, None]
    h, w = image.shape[:2]; k = SIZE / max(h, w); canvas = np.full((SIZE, SIZE, 3), 114, np.uint8); a, b = round(h * k), round(w * k); canvas[:a, :b] = cv2.resize(image, (b, a), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR)
    _own.net.setInput(cv2.dnn.blobFromImage(canvas)); raw = _own.net.forward()[0]; kind = raw[:, 5:].argmax(axis=1); score = raw[:, 4] * raw[:, 5:].max(axis=1)
    keep = ((score > .11) & (kind == 0)) | ((score > .2) & np.isin(kind, [1, 2, 3, 9, 11, 25])) | ((score > .17) & np.isin(kind, [5, 6, 7])); s = _own.st[keep] / k
    xy, wh = (raw[keep, :2] + _own.xy[keep]) * s, np.exp(raw[keep, 2:4]) * s; rects = np.round(np.hstack((xy - wh / 2, wh))).astype(int)
    for i in cv2.dnn.NMSBoxes(rects.tolist(), score[keep].tolist(), .1, .5):
        x, y, dx, dy = rects[i]; yield max(0, x - 2), max(0, y - 2), min(w, x + dx + 2), min(h, y + dy + 2), int(kind[keep][i]), *([float(score[keep][i])] if scores else [])


def objects(pic, ppm):
    """The picture in overlapping stretches, 7 metres long for people and 18 for vans and buses."""
    h, w = pic.shape[:2]; hits = []
    for width in (min(w, 7 * ppm), min(w, 18 * ppm)):
        for start in sorted(set(range(0, w - width, max(1, width * 2 // 3))) | {w - width}):
            for x, y, a, b, kind in boxes(pic[:, start:start + width]):
                if a > x and b > y: hits.append((x + start, y, a + start, b, kind))
        if width == w: break
    return hits


def foliage(pic, ppm):
    hsv = cv2.cvtColor(pic, cv2.COLOR_BGR2HSV); green = cv2.inRange(hsv, (28, 52, 42), (78, 255, 233)); size = max(5, round(.32 * ppm))
    rough = cv2.convertScaleAbs(cv2.Laplacian(hsv[:, :, 2], cv2.CV_16S)); mask = (cv2.blur(green, (size, size)) > 110) & (cv2.blur(rough, (size, size)) > 15)
    return cv2.dilate(mask.astype(np.uint8), np.ones((size, size), np.uint8))
