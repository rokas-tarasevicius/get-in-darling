"""Masks and photometric checks. All original imagery stays in memory."""
from hashlib import sha256
from pathlib import Path
import sys
import threading
import cv2
import numpy as np

from cameras import request
from render import patch

MODEL = 'https://github.com/Megvii-BaseDetection/YOLOX/releases/download/0.1.1rc0/yolox_nano.onnx'
DIGEST = 'c789161ed43c8269fcd4e67c67eeeb4e80c622da2eb296a20bc6007bd18a0b7d'
local = threading.local()


def model(root):
    path = root / 'photos/models/yolox_nano.onnx'
    data = path.read_bytes() if path.is_file() else request(MODEL)
    if not data or sha256(data).hexdigest() != DIGEST:
        raise ValueError('Missing or invalid detector weights')
    if not path.is_file():
        path.parent.mkdir(exist_ok=True)
        path.write_bytes(data)
    return str(path)


def boxes(image, weights):
    # YOLOX Nano 0.1.1rc0 takes BGR in [0,255], top left padded to a square.
    if not hasattr(local, 'detector'):
        local.detector = cv2.dnn.readNetFromONNX(weights)
        xy, strides = [], []
        for stride in [8, 16, 32]:
            grid = np.arange(416 // stride)
            coords = np.stack(np.meshgrid(grid, grid), -1).reshape(-1, 2)
            xy.append(coords)
            strides.extend([stride] * len(coords))
        local.xy = np.vstack(xy)
        local.strides = np.array(strides)[:, None]
    h, w = image.shape[:2]
    scale = 416 / max(h, w)
    canvas = np.full((416,416,3), 114, np.uint8)
    a, b = round(h * scale), round(w * scale)
    canvas[:a,:b] = cv2.resize(image, (b,a))
    local.detector.setInput(cv2.dnn.blobFromImage(canvas))
    raw = local.detector.forward()[0]
    classes = raw[:,5:].argmax(axis=1)
    scores = raw[:,4] * raw[:,5:].max(axis=1)
    # A van seen side-on can be labelled train or bus when it fills the view.
    keep = ((scores > .23) & np.isin(classes, [0,1,2,3,9,11,25])) | (
        (scores > .17) & np.isin(classes, [5,6,7]))
    strides = local.strides[keep] / scale
    xy = (raw[keep,:2] + local.xy[keep]) * strides
    wh = np.exp(raw[keep,2:4]) * strides
    rects = np.round(np.hstack((xy - wh/2, wh))).astype(int)
    for i in cv2.dnn.NMSBoxes(rects.tolist(), scores[keep].tolist(), .16, .48):
        x, y, dx, dy = rects[i]
        yield max(0, x-2), max(0, y-2), min(w, x+dx+2), min(h, y+dy+2), int(classes[keep][i])


def obstacles(pic, ppm, weights, view, image, left):
    """Use the lower 6 m at sign resolution for traffic, the whole view for foliage."""
    h, w = pic.shape[:2]
    mask = np.zeros((h,w), np.uint8)
    # Project beyond the foot of the wall so vehicles retain their wheels
    # and people retain their feet. Throw away this context after detection.
    # A narrow return can be wholly behind a bus. Classify vehicles using
    # the full lens or a wide area around the wall before clipping the mask.
    if view.pano:
        pad = max(0, (round(min(23, max(17, 2.85*view.d))*ppm) - w) // 2)
        strip = patch(view,image,ppm,left-pad,left+w+pad,9*ppm,bottom=-3.)
        traffic = np.zeros(strip.shape[:2],np.uint8)
        for x,y,a,b,cls in boxes(strip,weights):
            if cls in (2,3,5,6,7):
                traffic[y:b,x:a] = 1
        mask[-6*ppm:] = traffic[:6*ppm,pad:pad+w]
        strip = strip[:,pad:pad+w]
    else:
        raw = np.zeros(image.shape[:2],np.uint8)
        for x,y,a,b,cls in boxes(image,weights):
            if cls in (2,3,5,6,7):
                raw[y:b,x:a] = 1
        if raw.any():
            mask[:] = patch(view,raw,ppm,left,left+w,h)
        strip = patch(view,image,ppm,left,left+w,8*ppm,bottom=-2.)
    offset = h - 6*ppm
    for start in sorted(set(range(0, max(1, w - 12*ppm), 9*ppm)) | {max(0, w - 12*ppm)}):
        section = strip[:,start:start + 12*ppm]
        if section.shape[1] < 12 or not np.any(section):
            continue
        for x, y, a, b, cls in boxes(section, weights):
            seen = mask[offset+y:offset+b, start+x:start+a]
            np.maximum(seen, 2 if cls == 0 else 1, out=seen)
    hsv = cv2.cvtColor(pic, cv2.COLOR_BGR2HSV)
    green = cv2.inRange(hsv, (28,46,30), (72,255,230))
    # A broad mass of textured green is more likely to be leaves than a shop fascia.
    area = cv2.boxFilter(green, -1, (13,13))
    texture = cv2.boxFilter(cv2.convertScaleAbs(cv2.Laplacian(hsv[:,:,2], cv2.CV_16S)), -1, (13,13))
    leaves = (area > 108) & (texture > 28) & (np.arange(h)[:,None] < h - 4*ppm)
    mask[cv2.dilate(leaves.view(np.uint8), np.ones((7,7),np.uint8)) > 0] = 1
    return mask


def balance(pic, valid, x, wall, ppm):
    """Estimate paint on this wall only, after occlusion and sky rejection. OpenCV uses BGR."""
    eaves = wall.f.get('eaves', wall.f['ridge']) - wall.f['base']
    band = slice(max(0,len(pic) - round(min(11,eaves-.25)*ppm)),len(pic)-3*ppm)
    region = pic[band]
    mask = (valid[band] > 0) & (x > .1) & (x < wall.length-.1)
    unit = np.ones(3)
    if np.count_nonzero(mask) < 80:
        return unit, None, False
    low, high = region.min(2), region.max(2)
    # Reject isolated glints. Require adjacent neutral pixels, either broad
    # stucco or narrow strips next to darker glass. No street-wide fallback.
    neutral = mask & (low >= 151) & (high < 250) & (high-low <= 24)
    dense = cv2.boxFilter(neutral.view(np.uint8), cv2.CV_16U, (5,5), normalize=False)
    dark = cv2.dilate((mask & (high < 122)).view(np.uint8), np.ones((13,13),np.uint8))
    white = neutral & ((dense >= 21) | ((dense >= 9) & (dark > 0)))
    # A large blown highlight next to deep shadow is a warning of direct sun.
    clipped = mask & (low >= 238) & (high >= 249)
    shadow = cv2.dilate((mask & (high < 105)).view(np.uint8), np.ones((25,25),np.uint8))
    sun = bool(np.count_nonzero(clipped & (shadow > 0)) > .032 * mask.sum())
    if white.sum() < 35:
        return unit, None, sun
    samples = region[white]
    selected = samples[samples[:,1] >= np.percentile(samples[:,1], 72)]
    ref = np.median(selected,axis=0)
    if len(selected) < 16 or ref.min() < 158:
        return unit, None, sun
    return np.array([226,231,231]) / ref, ref[::-1].tolist(), sun


if __name__ == '__main__':
    model(Path(sys.argv[1]))
