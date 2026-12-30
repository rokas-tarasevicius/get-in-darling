"""Controlled crossing markings in plan. Run before tiling, and again after survey paint."""
from collections import defaultdict
import math

import numpy as np
import shapely as sh


VERSION = 1
PITCH = 2.
WIDTH = .15
START = 2.65  # clear the give-way bars or the two rows of studs
LINES = {"single-yellow", "double-yellow", "single-red", "double-red", "centre", "lane", "parking"}


def runs(st):
    """Fit a straight datum to each approach, independent of individual kerb vertices."""
    ends = defaultdict(list)
    for i, e in enumerate(st.E):
        ends[e.a].append((i, 0))
        ends[e.b].append((i, 1))
    by_edge = defaultdict(list)
    for k in st.G["crossings"]:
        if k["kind"] in ("zebra", "signal"):
            i, at = k["edge"], k["t"]
            by_edge[i].append(at)
            # The graph records a crossing on a two-arm split only once.
            # Its other approach starts at the opposite edge of that split.
            for node, gap in ((st.E[i].a, at), (st.E[i].b, st.S[i][-1]-at)):
                if gap < .05 and len(ends[node]) == 2:
                    for other, arm in ends[node]:
                        if other != i and not st.E[other].tunnel and st.E[other].cls != "pedestrian":
                            by_edge[other].append(st.S[other][-1] if arm else 0.)
    for edge, stations in by_edge.items():
        stations = sorted(set(stations))
        end = st.S[edge][-1]
        def limit(node, arm):
            return st.G["trim"][edge, arm]+.25 if len(ends[node]) > 2 else .45

        start = limit(st.E[edge].a, 0)
        finish = end-limit(st.E[edge].b, 1)
        for i, at in enumerate(stations):
            lo = max(start, (stations[i-1]+at)/2) if i else start
            hi = min(finish, (stations[i+1]+at)/2) if i+1 < len(stations) else finish
            for direction, room in ((-1, at-lo), (1, hi-at)):
                count = min(8, math.floor((room-START)/PITCH))
                if count < 2:
                    continue
                # On a tight bend shorten the run instead of cutting a chord over
                # the pavement. Never squeeze partial marks into a short approach.
                frames = [st.frame(edge, at+direction*(START+j)) for j in range(2*count+1)]
                while count >= 2:
                    samples = frames[:2*count+1]
                    origin = samples[0][0]
                    delta = samples[-1][0]-origin
                    span = np.linalg.norm(delta)
                    if span < PITCH*count-.22:
                        count -= 1
                        continue
                    forward = delta/span
                    across = np.array([-forward[1], forward[0]])
                    # The two straight edge rows lie inside the narrowest part of
                    # the street. Both ends of every white stroke clear the kerb.
                    offsets = np.array([(c-origin) @ across for c, _, _, _ in samples])
                    half = np.array([h for _, _, _, h in samples])
                    left, right = max(offsets-half)+.55, min(offsets+half)-.55
                    if right-left >= 1.4 and np.ptp(offsets) < 1.15:
                        break
                    count -= 1
                if count < 2:
                    continue
                s = np.arange(count+1)
                axis = origin + s[:, None]*PITCH*forward
                rows = [left, right]
                if not st.E[edge].oneway and right-left > 3.2:
                    rows.append((left+right)/2)
                wave = .25 - .5*(s % 2)
                yield [axis + (side + (wave if side <= 0 else -wave))[:, None]*across
                       for side in rows], st.lv(edge)


def draw(st):
    # The graph trim works along an arm. At skew junctions the outer rows
    # can still meet another approach, or the corner of a yellow box.
    groups = sorted(runs(st), key=lambda g: -len(g[0][0]))
    boxes = [sh.Polygon(m["pts"][:, [0, 2]]) for m in st.marks if m["kind"] == "box"]
    shapes = [sh.MultiLineString(rows) for rows, _ in groups]
    obstacles = sh.STRtree(boxes + shapes)
    kept = {i: (box, -1) for i, box in enumerate(boxes)}
    for i, (rows, level) in enumerate(groups):
        shape = shapes[i]
        near = [kept[j][0] for j in obstacles.query(shape, predicate="dwithin", distance=.35)
                if j in kept and (j < len(boxes) or kept[j][1] == level)]
        while any(shape.distance(q) < .35 for q in near):
            if len(rows[0]) == 3:
                break
            rows = [row[:-1] for row in rows]
            shape = sh.MultiLineString(rows)
        else:
            kept[i+len(boxes)] = shape, level
            for pts in rows:
                st.mark("zigzag", pts, WIDTH, lv=level)


def _zone(mark):
    p = mark["pts"][:, [0, 2]]
    # Consecutive pairs have midpoints on the datum even for an odd number
    # of marks. Extend inwards through the give-way line and out past the cap.
    a, b = (p[0]+p[1])/2, (p[-1]+p[-2])/2
    d = b-a
    u = d/np.linalg.norm(d)
    return sh.LineString([a-u*(START+1.1), b+u*1.5]).buffer(1.55, cap_style="flat")


def clip(marks, changed=None):
    """Cut kerb lines and old centre dashes on the same level. Preserve both ends and heights."""
    rows = [m for m in marks if m["kind"] == "zigzag" and len(m["pts"]) >= 3]
    if not rows:
        return marks
    tree = sh.STRtree([_zone(m) for m in rows])
    heights = np.array([np.mean(m["pts"][:,1]) for m in rows])
    candidates = [m for m in marks if m["kind"] in LINES]
    # Query in one pass. The majority of town has no crossing nearby.
    pieces = [sh.LineString(m["pts"][:, [0, 2, 1]]) for m in candidates]
    hits = defaultdict(list)
    for i, j in tree.query(pieces, predicate="intersects").T:
        # Don't remove the yellow lines on a bridge above an unrelated crossing.
        p = candidates[i]["pts"]
        centre = rows[j]["pts"][0]
        nearest = np.argmin((p[:,0]-centre[0])**2 + (p[:,2]-centre[2])**2)
        if abs(p[nearest,1]-heights[j]) < 1.8:
            hits[i].append(j)
    edits = {}
    for i, js in hits.items():
        mark, line = candidates[i], pieces[i]
        remain = line.difference(sh.union_all(tree.geometries[js]))
        if line.length-remain.length < .001:
            continue
        if changed:
            changed(mark)
        parts = []
        for part in sh.get_parts(remain):
            if part.geom_type == "LineString" and part.length > .1:
                # GEOS interpolates Z on the original line at the new endpoints.
                pts = np.asarray(part.coords)[:, [0, 2, 1]]
                parts.append({**mark, "pts": pts})
        edits[id(mark)] = parts
    return [part for m in marks for part in edits.get(id(m), [m])]


def check(marks):
    """Independent check on centimetre-rounded geometry, including across tile boundaries."""
    white, coloured, boxes = [], [], []
    for m in marks:
        if m["kind"] == "zigzag":
            if abs(m["width"] - WIDTH) > .001:
                raise ValueError("Wrong crossing zigzag width")
            p = np.round(m["pts"][:, [0, 2]], 2)
            if not 3 <= len(p) <= 9:
                raise ValueError("Wrong crossing zigzag count")
            step = np.diff(p, axis=0)
            axis = (step[0]+step[1]) / (2*PITCH)
            if (np.max(abs(step @ axis-PITCH)) > .045 or
                    np.max(abs(abs(step @ [-axis[1], axis[0]])-.5)) > .045 or
                    np.max(abs(step[1:]+step[:-1]-2*PITCH*axis)) > .045):
                raise ValueError("Uneven crossing zigzag")
            group = white
        elif m["kind"] == "box":
            boxes.append((sh.Polygon(m["pts"][:, [0, 2]]), np.mean(m["pts"][:, 1])))
            continue
        elif m["kind"] in ("single-yellow", "double-yellow", "single-red", "double-red"):
            group = coloured
        else:
            continue
        group.append(sh.LineString(np.round(m["pts"][:, [0, 2, 1]], 2)))
    tree = sh.STRtree(white)
    for shape, height in boxes:
        for j in tree.query(shape, predicate="dwithin", distance=.30):
            if abs(white[j].coords[0][2]-height) < 1.8:
                c = shape.centroid; raise ValueError(f"Yellow box under a crossing zigzag at E{c.x + 530000:.0f} N{180000 - c.y:.0f}")
    if white and coloured:
        # 175 mm to the outside of the wider double line, 75 mm to the edge of
        # white paint, with 50 mm spare for the end caps and packing.
        for i, j in tree.query(coloured, predicate="dwithin", distance=.30).T:
            a, b = coloured[i], white[j]
            p, q = sh.shortest_line(a,b).coords
            h = a.interpolate(a.project(sh.Point(p))).z
            if abs(h-b.interpolate(b.project(sh.Point(q))).z) < 1.8:
                raise ValueError(f"Kerb paint under a crossing zigzag at {p}")
    return len(white)
