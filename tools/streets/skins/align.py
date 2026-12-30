"""Match measured opening edges to vertical and horizontal gradients in a survey view."""
from dataclasses import dataclass

import cv2
import numpy as np


def openings(front):
    for house in front['houses']:
        for storey in house['storeys']:
            for w in storey['windows']:
                if w['kind'] not in ('blind','passage') and w['w'] >= .36 and w['y1']-w['y0'] >= .42:
                    yield w


def gradients(bgr):
    grey = cv2.cvtColor(bgr,cv2.COLOR_BGR2GRAY)
    grey = cv2.GaussianBlur(grey,(3,3),.65)
    x,y = [np.abs(cv2.Sobel(grey,cv2.CV_32F,i,1-i)) for i in (1,0)]
    return [np.minimum(450,np.maximum(0,a-.4*b)) for a,b in ((x,y),(y,x))]


def segments(front):
    """Window edges with corners and arched heads omitted."""
    for w in openings(front):
        x,y,r,h = w['x'], w['y0'], w['w']/2, w['y1']-w['y0']
        flat = w.get('head','flat') == 'flat'
        for u in (x-r,x+r):
            yield 0,u,y+.14*h,y+(.86 if flat else .59)*h
        yield 1,y,x-.72*r,x+.72*r
        if flat:
            yield 1,y+h,x-.72*r,x+.72*r


def boundaries(front):
    # These are independent checks on the repeating window pattern.
    for house in front['houses']:
        bottom=house['ground']['top']
        for x in [house['x0'],house['x1']]:
            if house['top']>bottom+.75:yield 0,x,bottom+.1,house['top']-.35
        for shop in house['ground'].get('shops',[]):
            board=shop.get('fascia')
            if not board or shop['x1']-shop['x0']<.65:continue
            for y in (board['y0'],board['y1']):
                yield 1,y,shop['x0']+.12,shop['x1']-.12


def profiles(front, pic, ppm, x0, y1, radius, anchors=False):
    gx,gy = gradients(pic)
    # Both axes in metres, positive right and up.
    edges = [gx[::-1], gy[::-1].T]
    offsets = np.arange(-round(radius*ppm),round(radius*ppm)+1)/ppm
    origin = np.array([x0,y1-len(pic)/ppm])
    for axis,v,a,b in (boundaries(front) if anchors else segments(front)):
        e = edges[axis]
        start,end = np.rint((np.array([a,b])-origin[1-axis])*ppm).astype(int)
        if start < 0 or end > len(e) or end-start < 3:
            continue
        px = (v-origin[axis]+offsets)*ppm-.5
        lo,hi = max(0,int(px.min())-1),min(e.shape[1],int(px.max())+3)
        if hi-lo < 3: continue
        signal = e[start:end,lo:hi].mean(axis=0)
        p = np.interp(px-lo,np.arange(len(signal)),signal,left=0,right=0)
        yield axis,v,(a+b)/2,offsets,p


@dataclass
class Fit:
    # Translation of measured coordinates into the survey view.
    dx: float = 0.
    dy: float = 0.
    sx: float = 0.
    sy: float = 0.
    support: int = 0
    total: int = 0
    error: float = 999.
    strength: float = 0.


def estimate(front,pic,ppm,x0,y1,anchor_weight=.46):
    """Fit each axis with a coherent shift and a small change of scale. No snapping random lines."""
    ans = Fit()
    items = list(profiles(front,pic,ppm,x0,y1,1.55))
    sides = list(profiles(front,pic,ppm,x0,y1,1.55,anchors=True))
    errors,strength = [],[]
    for axis in range(2):
        group = [s for s in items if s[0]==axis]
        if len(group)<2: continue
        x = group[0][3]
        shifts = x[np.abs(x) <= (.42 if axis else 1.5)]
        scale = np.arange(-.05,.051,.005)
        vx = np.array([g[1] for g in group])
        centre = 1.85 if axis else front['length']/2
        score = np.zeros((len(scale),len(shifts)))
        for (_,v,_,_,p) in group:
            p = np.clip((p-np.median(p))/max(24.,np.percentile(p,98)-np.median(p)),0,1.2)
            smooth = cv2.GaussianBlur(p[None],(0,0),max(.75,.035*ppm))[0]
            score += np.interp(shifts[None]+scale[:,None]*(v-centre),x,smooth,left=0,right=0)
        score /= len(group)
        hard=[s for s in sides if s[0]==axis]
        if hard:
            edges=np.zeros_like(score)
            for _,v,_,_,p in hard:
                p=np.clip((p-np.median(p))/max(25.,np.percentile(p,98)-np.median(p)),0.,1.2)
                smooth=cv2.GaussianBlur(p[None],(0,0),max(.9,.055*ppm))[0]
                edges+=np.interp(shifts[None]+scale[:,None]*(v-centre),x,smooth,left=0,right=0)
            score+=anchor_weight*edges/len(hard)
        score -= .09*np.abs(scale[:,None])/.05 + (.45 if axis else .23)*abs(shifts)[None]
        j,k = np.unravel_index(score.argmax(),score.shape)
        delta,ratio = shifts[k],scale[j]
        if axis:
            ans.dy,ans.sy = float(delta),float(ratio)
        else:
            ans.dx,ans.sx = float(delta),float(ratio)
        for (_,v,_,_,p),expected in zip(group,delta+ratio*(vx-centre)):
            valid = abs(x-expected) <= .18
            if not valid.any(): continue
            excess = p - np.median(p)
            at = np.argmax(np.where(valid,excess*np.exp(-.5*((x-expected)/.12)**2),-np.inf))
            residual = float(abs(x[at]-expected))
            if excess[at] > 24 and p[at] > 38:
                errors.append(residual)
                strength.append(float(excess[at]))
    ans.support,ans.total = len(errors),len(items)
    if errors:
        ans.error = float(np.median(errors))
        ans.strength = float(np.median(strength))
    return ans


class Plan:
    """From measured metres to the metres of the pictures: a shift and a gentle stretch, a trace of slope, and up to a quarter of a metre more or less for single
    rows and columns of windows. Smooth everywhere, so nothing in a photograph is ever cut."""
    def __init__(self, front, fit):
        self.L, self.fit = front['length'], fit
        self.a = np.array([fit.dx - fit.sx * self.L / 2, fit.sx, 0.]); self.b = np.array([fit.dy - fit.sy * 1.85, 0., fit.sy])
        self.xs = self.ys = (np.array([0.]), np.array([0.]))

    def at(self, x, y):
        a, b = self.a, self.b
        du = np.interp(x, *self.xs).astype(np.float32) if len(self.xs[0]) > 1 else 0.; dv = np.interp(y, *self.ys).astype(np.float32) if len(self.ys[0]) > 1 else 0.
        return x + a[0] + a[1] * x + a[2] * y + du, y + b[0] + b[1] * x + b[2] * y + dv

    def shift(self):
        x, y = np.float32(self.L / 2), np.float32(6.); u, v = self.at(x, y); return [round(float(u - x), 3), round(float(v - y), 3)]


def lines(front, pic, ppm, left, y1, plan, reach):
    """Every window edge of the drawing with where the pictures have it: axis, x, y, how far off, how clear."""
    gx, gy = gradients(pic); h, w = gx.shape
    off = np.arange(-round(reach * ppm), round(reach * ppm) + 1) / ppm
    for axis, v, a, b in segments(front):
        n = max(5, round((b - a) * ppm)); along = np.linspace(a, b, n, dtype=np.float32)
        x, y = (np.full(n, v, np.float32), along) if axis == 0 else (along, np.full(n, v, np.float32))
        u, t = plan.at(x, y)
        cols = (np.add.outer(off, u) if axis == 0 else np.tile(u, (len(off), 1)))
        rows = (np.tile(t, (len(off), 1)) if axis == 0 else np.add.outer(off, t))
        mx = ((cols + left) * ppm - .5).astype(np.float32); my = ((y1 - rows) * ppm - .5).astype(np.float32)
        if mx.min() < 1 or my.min() < 1 or mx.max() > w - 2 or my.max() > h - 2: continue
        p = cv2.remap(gx if axis == 0 else gy, mx, my, cv2.INTER_LINEAR).mean(axis=1)
        p = cv2.GaussianBlur(p[None], (0, 0), max(.6, .02 * ppm))[0]
        mid = float(np.median(p)); near = (p - mid) * np.exp(-.5 * (off / (.6 * reach)) ** 2); j = int(near.argmax())
        yield axis, float(x.mean()), float(y.mean()), float(off[j]), float(p[j] - mid), float(p[j])


def refine(front, pic, ppm, left, y1, plan, trace=True):
    """Brings the drawing nearer to what the pictures show, a little at a time."""
    for reach, slope in ((.42, False), (.3, True), (.2, True)):
        got = [l for l in lines(front, pic, ppm, left, y1, plan, reach) if l[4] > 20 and l[5] > 32]
        for axis, target in ((0, plan.a), (1, plan.b)):
            s = np.array([l[1:5] for l in got if l[0] == axis])
            if len(s) < 4: continue
            x, y, d, w = s.T; w = np.minimum(w, 90)
            cols = [np.ones_like(x)]; which = [0]
            if np.ptp(x) > 2.: cols.append(x); which.append(1)
            if np.ptp(y) > 2.5: cols.append(y); which.append(2)
            # Slope across the other axis stands on its own only with enough edges to show it.
            if not slope or len(s) < 10: keep = [i for i, k in enumerate(which) if k != (2 if axis == 0 else 1)]; cols, which = [cols[i] for i in keep], [which[i] for i in keep]
            A = np.stack(cols, 1); r = d.copy(); c = np.zeros(len(which))
            for _ in range(8):
                k = w / (1 + (r / .06) ** 2); G = (A * k[:, None]).T @ A + np.diag([.02 if i == 0 else 9. * len(s) for i in which]) * w.mean() * .05
                c = np.linalg.solve(G, (A * k[:, None]).T @ d); r = d - A @ c
            for i, k in enumerate(which): target[k] += np.clip(c[i], -.4, .4) if k == 0 else np.clip(c[i], -.03, .03)
    if not trace: return plan
    got = [l for l in lines(front, pic, ppm, left, y1, plan, .26) if l[4] > 20 and l[5] > 32]
    for axis, name in ((0, 'xs'), (1, 'ys')):
        s = sorted((l[1 + axis], l[3]) for l in got if l[0] == axis); rows = []
        for v, d in s:
            if rows and v - rows[-1][0][-1] < .12: rows[-1][0].append(v); rows[-1][1].append(d)
            else: rows.append(([v], [d]))
        knots = []
        for v, d in rows:
            m = float(np.median(d))
            if len(d) >= 2 and np.median(np.abs(np.array(d) - m)) < .045: knots.append((float(np.mean(v)), m))
        if len(knots) < 2: continue
        k = np.array(knots); smooth = k[:, 1].copy()
        # No stretch steeper than one in twelve: a photograph may give a little, never buckle.
        for _ in range(3):
            for i in range(1, len(k)): lim = (k[i, 0] - k[i - 1, 0]) / 12; smooth[i] = np.clip(smooth[i], smooth[i - 1] - lim, smooth[i - 1] + lim)
            for i in range(len(k) - 2, -1, -1): lim = (k[i + 1, 0] - k[i, 0]) / 12; smooth[i] = np.clip(smooth[i], smooth[i + 1] - lim, smooth[i + 1] + lim)
        setattr(plan, name, (k[:, 0], np.clip(smooth, -.25, .25)))
    return plan


def judge(front, pic, ppm, left, y1, plan):
    """How far the pictures' edges are from the drawing's, in centimetres, over all windows whose edges can be seen at all."""
    every = list(lines(front, pic, ppm, left, y1, plan, .3)); clear = [l for l in every if l[4] > 20 and l[5] > 32]
    e = np.array([abs(l[3]) for l in clear])
    each = [[abs(l[3]) for l in clear if h['x0'] <= l[1] <= h['x1']] for h in front['houses']]
    rows = []
    for i, h in enumerate(front['houses']):
        for j, f in enumerate(h['storeys']):
            at = {round(v, 2) for w in f['windows'] for v in (w['y0'], w['y1'])}; mid = [(w['y0'] + w['y1']) / 2 for w in f['windows']]
            here = [l for l in every if h['x0'] <= l[1] <= h['x1'] and (round(l[2], 2) in at if l[0] == 1 else any(abs(l[2] - m) < .3 for m in mid))]
            if len(here) >= 6: rows.append([len(here), sum(l[4] > 20 and l[5] > 32 for l in here), sum(l[4] > 20 and l[5] > 32 and abs(l[3]) <= .12 for l in here), i, j])
    return dict(rows=rows, houses=[round(100 * float(np.median(v)), 1) for v in each if len(v) >= 5], tested=len(every), support=len(clear), errorCm=round(100 * float(np.median(e)), 1) if len(e) else None, within10=int((e <= .1).sum()), within15=int((e <= .15).sum()))
