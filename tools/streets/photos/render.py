"""Rectification onto a vertical plane. The pixel origin is at the lower left."""
import math
import json
import cv2
from cameras import MARGIN
import numpy as np


def rays(view, x, y, z):
    """Project camera-space rays. Keep longitudes continuous over the panorama seam."""
    if view.pano:
        lon = np.arctan2(x, z)
        center = lon[lon.shape[0] // 2, lon.shape[1] // 2]
        lon += np.where(lon < center - np.pi, 2 * np.pi, np.where(lon > center + np.pi, -2 * np.pi, 0))
        return .5 + lon / (2 * np.pi), .5 + np.arctan2(y, np.hypot(x, z)) / np.pi
    f, k1, k2 = view.params[:3]
    xn, yn = x / np.maximum(z, .01), y / np.maximum(z, .01)
    r = np.hypot(xn, yn)
    theta = np.arctan(r) if view.kind == 'fisheye' else r
    r2 = theta * theta
    distortion = 1 + k1 * r2 + k2 * r2 * r2
    scale = f * distortion * theta / np.maximum(r, 1e-7)
    scale[(z <= 0) | (1 + 3*k1*r2 + 5*k2*r2*r2 < .02)] = 100
    return .5 + xn * scale, .5 + yn * scale * view.aspect


def sample(view, image, vectors, size):
    h, w = image.shape[:2]
    view.aspect = w / h
    x, y = rays(view, *vectors)
    mx = cv2.resize(np.float32(x * w - .5), size)
    my = cv2.resize(np.float32(y * h - .5), size)
    return cv2.remap(image, mx, my, cv2.INTER_LINEAR,
                     borderMode=cv2.BORDER_WRAP if view.pano else cv2.BORDER_CONSTANT)


def patch(view, image, ppm, start, end, height, bottom=0):
    # Interpolate the sampling coordinates, never blend the two sides of a seam.
    w = end - start
    nx, ny = max(2, w // 6), max(2, height // 6)
    u = ((np.arange(nx) + .5) * w / nx + start) / ppm - MARGIN
    v = bottom + (height - (np.arange(ny) + .5) * height / ny) / ppm
    vectors = [o + a*u + b*v[:, None] for o, a, b in zip(view.origin, view.dx, view.dy)]
    return sample(view, image, vectors, (w, height))


def context(view, image, wall):
    if not view.pano:
        h, w = image.shape[:2]
        return cv2.resize(image, (860, round(860 * h / w)), interpolation=cv2.INTER_AREA)
    # Rectilinear camera, aimed at the visible part of the shop, wider than the crop.
    x = np.clip(wall.length / 2, view.x - .55 * view.d, view.x + .55 * view.d)
    forward = view.origin + view.dx * x + view.dy * min(wall.height * .4, view.h + .28 * view.d)
    forward /= np.linalg.norm(forward)
    right = np.cross(forward, view.dy)
    right /= np.linalg.norm(right)
    down = np.cross(forward, right)
    px = (np.arange(216) - 107.5) / 94
    py = (np.arange(144) - 71.5) / 94
    return sample(view, image, [a + b*px + c*py[:, None] for a,b,c in zip(forward, right, down)], (864,576))


def grid(image):
    result = image.copy()
    h, w = result.shape[:2]
    result[:, ::50] = (140, 206, 252)
    result[h-1::-50] = (140, 206, 252)
    for n in range(0, w - 48, 50):
        label(result, str(n//50 + 1 - MARGIN), (n + 47, h - 6))
    for n in range(50, h, 50):
        label(result, str(n//50), (5, max(12, h - n + 4)))
    return result


def label(image, text, pos):
    for colour, thick in [((0,0,0), 3), ((255,255,255), 1)]:
        cv2.putText(image, text, pos, cv2.FONT_HERSHEY_SIMPLEX, .43, colour, thick, cv2.LINE_AA)


def choose(views, wall, rough):
    # Greedy cover. A camera that sees two adjacent sections can serve both.
    x = (np.arange(math.ceil(wall.length)) + .5) * wall.length / math.ceil(wall.length)
    remain = np.ones(len(x)) * (1 if rough else 3)
    selected = []
    candidates = []
    for view in views:
        visible = np.interp(x, view.sample, view.clear, left=0, right=0) > .5
        year = int(view.date[:4])
        tier = 3 if view.pano and year >= 2024 else 2 if view.pano and year == 2023 else 1 if year == 2022 else 0
        bias = (year-2026)*.12 + tier*1.25 + view.sure*.25 - 8*(view.d < 3.5)
        score = np.exp(bias - .11 * abs(view.d - 7) - 1.8 * abs(x - view.x) / view.d)
        candidates.append((view, score * visible))
    while candidates and remain.max() > 0:
        values = [np.sum(score * (remain > 0)) for _, score in candidates]
        if max(values) == 0:
            break
        view, score = candidates.pop(int(np.argmax(values)))
        remain[score > 0] -= 1
        selected.append(view)
    return selected + [v for v,_ in candidates]


def width(wall, ppm):
    # A centimetre-long return in the baked ring must still have one sample.
    return 2 * MARGIN * ppm + max(1,round(wall.length * ppm))


def rough_front(wall, views, source):
    ppm = 120
    W = width(wall, 50)
    H = round(50 * wall.height)
    flat = np.zeros((H, W, 3), np.uint8)
    ground = np.zeros((6 * ppm, width(wall, ppm), 3), np.uint8)
    used, street = [], None
    for view in views:
        img = source.decode(view.id)
        if img is None:
            continue
        contributed = 0
        for canvas, density in ((flat,50), (ground,ppm)):
            start = max(0, round((view.left + MARGIN) * density))
            end = min(canvas.shape[1], round((view.right + MARGIN) * density))
            if end - start < 2:
                continue
            u = (np.arange(start, end) + .5) / density - MARGIN
            visible = np.interp(u, view.sample, view.clear) > .5
            crop = canvas[:, start:end]
            mask = (crop[:,:,1] == 0) & visible
            if not mask.any():
                continue
            pic = patch(view, img, density, start, end, len(canvas))
            if density == 50:
                small = cv2.cvtColor(pic[::4,::4], cv2.COLOR_BGR2GRAY)
                values = small[small > 0]
                if len(values) < 12 or values.mean() < 31 or values.std() < 10:
                    break
            mask &= pic[:,:,1] > 0
            cv2.copyTo(pic, mask.view(np.uint8), crop)
            contributed += np.count_nonzero(mask)
        if contributed:
            used.append(view)
            if street is None:
                street = context(view, img, wall)
        if used and min(np.mean(a[::8, ::8, 1] != 0) for a in (flat, ground)) > .965:
            break
    return flat, ground, street, used, {}


def publish(root, wall, rendered, mode):
    flat, ground, street, used, extra = rendered
    if street is None:
        street = np.zeros((144,216,3), np.uint8)
    folder = root / 'photos' / wall.f['key']
    folder.mkdir(parents=True, exist_ok=True)
    area = flat[100:,50*MARGIN:-50*MARGIN,1]
    seen = float(np.count_nonzero(area) / area.size)
    score = round(.35 * seen, 3)
    meta = dict(wall.f, ppm=50, groundPpm=len(ground)//6, margin=MARGIN, topMargin=2, cropHeight=len(flat)/50,
                seen=max([v.date[:7] for v in used], default=''), pictures=[v.record() for v in used],
                coverage=round(seen, 4), hidden=round(1-seen, 4), agreement=0., sure=score, mode=mode, quality='rough',
                licence='CC BY-SA 4.0', changes='Reprojected and cropped from Mapillary')
    meta.update(extra)
    ground_area = ground[:, MARGIN*meta['groundPpm']:-MARGIN*meta['groundPpm']]
    grey = cv2.cvtColor(ground_area, cv2.COLOR_BGR2GRAY)
    present = grey > 2
    meta['groundCoverage'] = round(float(present.mean()), 4)
    # This is a legibility proxy, distinct from the human sign reading audit.
    detail = cv2.Laplacian(grey, cv2.CV_16S)
    meta['groundReadable'] = bool(present.mean() >= .75 and grey.std() > 18 and
                                  (np.abs(detail) > 14).mean() >= .035)
    if meta['pictures']:
        meta['licence'] = meta['pictures'][0]['licence']
        meta['providers'] = sorted({p['provider'] for p in meta['pictures']})
    if seen == 0:
        meta['sure'] = 0
    for name, img, quality in [('flat',flat,86), ('ground',ground,89), ('street',street,78), ('grid',grid(flat),78)]:
        if not cv2.imwrite(str(folder / (name + '.tmp.jpg')), img, [cv2.IMWRITE_JPEG_QUALITY, quality]):
            raise OSError('JPEG write failed')
    tmp = folder / 'meta.tmp'
    tmp.write_text(json.dumps(meta, separators=(',', ':'), allow_nan=False))
    (folder / 'meta.json').unlink(missing_ok=True)
    for name in ['flat','ground','street','grid']:
        (folder / (name + '.tmp.jpg')).replace(folder / (name + '.jpg'))
    tmp.replace(folder / 'meta.json')
    return seen
