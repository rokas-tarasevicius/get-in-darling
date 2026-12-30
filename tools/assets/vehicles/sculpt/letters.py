"""Flat lettering drawn from strokes: a heavy gothic for the plates and the roof sign."""
import numpy as np
from math import cos, sin, pi

# Unit cell 1 wide, 1 tall, origin bottom left. A path is points or arcs (cx, cy, rx, ry, from, to in degrees).
GLYPHS = {
    'B': [[(.3, 0), (0, 0), (0, 1), (.55, 1), (.56, .76, .44, .24, 90, -90), (0, .52)], [(.5, .52), (.54, .26, .46, .26, 90, -90), (.3, 0)]],
    'L': [[(0, 1), (0, 0), (1, 0)]],
    'K': [[(0, 0), (0, 1)], [(.98, 1), (.06, .40)], [(.38, .60), (1, 0)]],
    'Y': [[(0, 1), (.5, .46), (.5, 0)], [(1, 1), (.5, .46)]],
    '2': [[(.5, .70, .5, .30, 170, -32), (0, 0), (1, 0)]],
    '6': [[(.88, .97), (.5, .62, .5, .38, 72, 180), (.5, .30, .5, .30, 180, 540)]],
    'T': [[(0, 1), (1, 1)], [(.5, 1), (.5, 0)]],
    'A': [[(0, 0), (.5, 1), (1, 0)], [(.19, .30), (.81, .30)]],
    'X': [[(0, 0), (1, 1)], [(0, 1), (1, 0)]],
    'I': [[(.5, 0), (.5, 1)]],
    'E': [[(1, 1), (0, 1), (0, 0), (1, 0)], [(0, .52), (.86, .52)]],
    'G': [[(.5, .68, .5, .32, 30, 180), (.5, .32, .5, .32, 180, 360), (1, .46), (.55, .46)]],
    'D': [[(.3, 0), (0, 0), (0, 1), (.45, 1), (.45, .5, .55, .5, 90, -90), (.3, 0)]],
    'C': [[(.5, .68, .5, .32, 25, 180), (.5, .32, .5, .32, 180, 335)]],
    'N': [[(0, 0), (0, 1), (1, 0), (1, 1)]],
    'O': [[(.5, .68, .5, .32, 0, 180), (.5, .32, .5, .32, 180, 360), (1, .68)]],
    'S': [[(.5, .745, .5, .255, 20, 270), (.5, .255, .5, .255, 90, -160)]],
    'R': [[(0, 0), (0, 1), (.55, 1), (.56, .74, .44, .26, 90, -90), (0, .48)], [(.55, .48), (1, 0)]],
    '0': [[(.5, .68, .5, .32, 0, 180), (.5, .32, .5, .32, 180, 360), (1, .68)]],
    '1': [[(.2, .80), (.55, 1), (.55, 0)]],
    '3': [[(.5, .75, .46, .25, 160, -80), (.48, .27, .52, .27, 80, -160)]],
    '4': [[(.78, 0), (.78, 1), (0, .26), (1, .26)]],
    '5': [[(.92, 1), (.10, 1), (.06, .52), (.48, .31, .50, .31, 130, -155)]],
    '7': [[(0, 1), (1, 1), (.36, 0)]],
    '8': [[(.5, .755, .44, .245, -90, 270)], [(.5, .26, .5, .26, 90, 450)]],
    '9': [[(.12, .03), (.5, .38, .5, .38, -108, 0), (.5, .70, .5, .30, 0, 360)]],
}


def path(items):
    out = []
    for i in items:
        if len(i) == 2:
            out.append(i)
        else:
            cx, cy, rx, ry, a, b = i
            n = max(3, int(abs(b - a) / 15))
            out += [(cx + rx * cos(t), cy + ry * sin(t)) for t in np.radians(np.linspace(a, b, n + 1))]
    p = [out[0]]
    for q in out[1:]:
        if np.hypot(q[0] - p[-1][0], q[1] - p[-1][1]) > 1e-3:
            p.append(q)
    return np.array(p, float)


def ribbon(p, w):
    """Outline of a stroke with mitred joints and square ends."""
    d = np.diff(p, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    n = np.stack([-d[:, 1], d[:, 0]], 1)
    left, right = [p[0] + n[0] * w / 2], [p[0] - n[0] * w / 2]
    for i in range(1, len(p) - 1):
        m = n[i - 1] + n[i]
        m /= np.linalg.norm(m)
        k = min(w / 2 / max(m @ n[i], .3), w * .95)
        left.append(p[i] + m * k)
        right.append(p[i] - m * k)
    left.append(p[-1] + n[-1] * w / 2)
    right.append(p[-1] - n[-1] * w / 2)
    return left, right


def write(g, m, text, place, height, width, stroke, gap, space=.6):
    """Letters centred on (0, 0). place maps plane (x, y) to space; strokes are laid in thin layers."""
    size = [stroke if c in 'I' else space * width if c == ' ' else width * (.72 if c == '1' else 1) for c in text]
    x = -.5 * (sum(size) + gap * (len(text) - 1))
    for c, w in zip(text, size):
        for layer, stroke_path in enumerate(GLYPHS.get(c, [])):
            p = path(stroke_path)
            inner = np.array([(x + stroke / 2 + u * max(0, w - stroke), -height / 2 + stroke / 2 + v * (height - stroke)) for u, v in p])
            if c in 'AXKY':        # diagonals reach the full height
                inner[:, 1] = -height / 2 + p[:, 1] * height
            left, right = ribbon(inner, stroke)
            if c in 'AXKY':
                clip = lambda q: (q[0], min(max(q[1], -height / 2), height / 2))
                left, right = [clip(q) for q in left], [clip(q) for q in right]
            pts = [place(*q, layer * 1e-5) for q in left] + [place(*q, layer * 1e-5) for q in right]
            k = len(left)
            faces = []
            for i in range(k - 1):
                faces += [(i, k + i, k + i + 1), (i, k + i + 1, i + 1)]
            g.mesh(m, pts, faces)
        x += w + gap
