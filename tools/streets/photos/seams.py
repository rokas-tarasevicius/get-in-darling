"""Look for the two expected divisions together, keeping the mapped width fixed."""
import cv2
import numpy as np

from cameras import MARGIN


def divisions(grey, valid, left, length, ppm):
    # Projected vertical contrast on several storeys. Disregard mask and crop edges.
    height = len(grey)
    start = max(0, height - 13*ppm)
    end = height - 2*ppm
    if end-start < 2*ppm or length < 2.4:
        return
    band = grey[start:end]
    mask = cv2.erode(valid[start:end], np.ones((3, 7), np.uint8), borderValue=0)
    vertical = np.abs(cv2.Sobel(band, cv2.CV_32F, 1, 0))
    horizontal = np.abs(cv2.Sobel(band, cv2.CV_32F, 0, 1))
    contrast = np.clip(vertical-.5*horizontal, 0., 100.) * mask
    density = cv2.GaussianBlur(contrast.mean(0)[None], (5,1), 1.)[0]
    r = min(round(1.45*ppm), round(.4*length*ppm))
    series = []
    for x in [0, length]:
        mid = round((x+MARGIN)*ppm) - left
        if mid-r < 0 or mid+r >= len(density):
            return
        profile = density[mid-r:mid+r+1]
        series.append(profile / max(6., float(np.median(profile))))
    return np.array(series)


def consensus(layers, length, ppm):
    signals = []
    for layer in layers:
        if layer is not layers[0] and not layer.measure:
            continue
        pair = divisions(layer.grey,layer.valid,layer.left,length,ppm)
        if pair is None:
            continue
        axis = np.arange(pair.shape[1])
        signals.append([np.interp(axis-layer.dx,axis,s,left=0.,right=0.) for s in pair])
    if not signals:
        return None
    pair = np.median(signals, axis=0)
    offsets = (np.arange(pair.shape[1])-pair.shape[1]//2)/ppm
    # Both ends must have their own sharp peak at nearly the same offset.
    joint = np.minimum(*pair) * np.exp(-.42*offsets**2)
    k = int(joint.argmax())
    close = np.abs(offsets-offsets[k]) <= .18
    ends = [float(offsets[close][s[close].argmax()]) for s in pair]
    distinct = joint[k] > 1.22*max(joint[abs(offsets-offsets[k]) > .4],default=0.)
    supported = bool(distinct and joint[k] >= 1.75 and abs(ends[0]-ends[1]) < .22)
    # Require another view for an adjustment larger than the tolerance.
    correction = 0.
    if supported and len(signals) >= 2:
        votes = [min(a[k],b[k]) >= 1.4 for a,b in signals]
        if sum(votes) >= 2:
            correction = round(sum(ends)/2,3)
    return dict(ends=ends, views=len(signals), contrast=round(float(joint[k]),2),
                supported=supported, correction=correction)
