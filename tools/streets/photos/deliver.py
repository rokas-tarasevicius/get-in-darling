"""Feed only the fitted poses and wall planes into the existing masked compositor."""
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from types import SimpleNamespace
import json
import math
from datetime import datetime, timezone

import cv2
import numpy as np

from blend import combine
from cameras import View, Wall, World
from foreground import model
from render import choose, publish


def key(f):
    return f"{f['tile']}/{f['building']}_{f['edges'][0]}"


class Fitted(World):
    def __init__(self, root, folder):
        self.root = root
        self.folder = folder
        self.load_walls()
        self.weights = model(root)

    @lru_cache(4)
    def decode(self, image):
        return cv2.imread(str(self.folder/(image+'.jpg')), cv2.IMREAD_COLOR | cv2.IMREAD_IGNORE_ORIENTATION)

    @lru_cache(10)
    def preview(self, image):
        # The masks and structure are only sampled at 25 pixels/metre.
        return cv2.imread(str(self.folder/(image+'.jpg')), cv2.IMREAD_REDUCED_COLOR_2 | cv2.IMREAD_IGNORE_ORIENTATION)

    def views(self, f, wall, shots, grade):
        confidence = (.78 if f.get('sure') else .58) if grade['accepted'] else .25
        candidates = []
        for p in shots:
            if not p['by'] or (grade['accepted'] and p['run'] not in grade['eligible']):
                continue
            if math.hypot(p['x']-wall.mid[0],p['z']-wall.mid[1]) > wall.length/2+32:
                continue
            try:
                pose = dict(p, y=wall.f['pavement']+p['h'], sure=confidence,
                            method='unfitted' if p.get('unfitted') else 'street-survey')
                world = SimpleNamespace(clear=self.clear, pose=lambda *_: pose)
                v = View(world,wall,dict(id=p['id'],sequence=p['run'],creator=dict(username=p['by']),
                                        captured_at=datetime.fromisoformat(p['day']).replace(tzinfo=timezone.utc).timestamp()*1000,
                                        camera_type='spherical'))
            except ValueError:
                continue
            v.level = p.get('level',0.)
            if 4 <= v.d+f['push'] <= 25 and abs(v.x-wall.length/2) <= wall.length/2 + (v.d+f['push'])*1.19:
                candidates.append(v)
        return choose(candidates,wall,False)[:max(8,math.ceil(wall.length/6)*4)]


def deliver(scene, part, result, rows, ref):
    keys = part['keys']
    # Each worker covers contiguous neighbours, sharing the read-only outlines.
    chunk = max(1,math.ceil(len(keys)/3))
    sets = [dict(part,keys=keys[j:j+chunk]) for j in range(0,len(keys),chunk)]
    with ThreadPoolExecutor(3) as pool:
        blocks = pool.map(lambda b: render_block(scene,b,result,rows,ref),sets)
        return {k:v for block in blocks for k,v in block.items()}


def render_block(scene, part, result, rows, ref):
    grade = result['grade']
    outcomes = {}
    for f in result['fronts']:
        if f['key'] not in part['keys']:
            continue
        k = key(f)
        row = rows.get(k)
        if not row or any(row[tag] != f[tag] for tag in ('a','b','edges')):
            outcomes[k] = 'map changed'
            continue
        folder = scene.root/'photos'/k
        path = folder/'meta.json'
        previous = json.loads(path.read_bytes()) if path.exists() else {}
        if previous.get('quality') == 'good' and previous.get('survey',{}).get('ref') != ref:
            outcomes[k] = 'good'
            continue
        wall = Wall(row)
        views = scene.views(f, wall, result['shots'], grade)
        rendered = combine(wall, views, scene, registered=f.get('push',0.))
        if not rendered[3] and grade['accepted']:
            # A shorter fitted track may miss a street end. An alternate track
            # can supply a rough view but may never inherit a passing grade.
            fallback = dict(grade,accepted=False,reasons=['outside checked track'])
            views = scene.views(f,wall,result['shots'],fallback)
            rendered = combine(wall,views,scene,registered=f['push'])
            grade_here = fallback
        else:
            grade_here = grade
        flat, ground, _, used, extra = rendered
        seen = float(np.mean(flat[100:,100:-100,1] > 0))
        margin = len(ground)//3
        ground_seen = float(np.mean(ground[:,margin:-margin,1] > 0))
        weak = list(grade_here['reasons'])
        if not used:
            weak.append('no clear picture')
        elif seen < .70 or ground_seen < .60:
            weak.append('partial view')
        if extra['conflicts']:
            weak.append('conflicting views')
        divisions = extra.get('divisions')
        if not divisions or not divisions['supported'] or any(
                abs(x-divisions['correction']) > .30 for x in divisions['ends']):
            weak.append('ends unconfirmed')
        quality = 'rough' if weak else 'good'
        if weak:
            extra['sure'] = min(extra['sure'], .39)
        info = dict(name=part['name'], ref=ref, at=round(part['start']+f['s'],1),
                    side=f['side'], course=f.get('course'), wallAgreement=f.get('sure'),
                    medianMm=grade['medianMm'], accepted=grade['accepted'], failed=weak)
        extra.update(quality=quality, version=4, processed='survey', drivable=True,
                     unseen=not used, survey=info)
        # Don't replace a useful older photograph with a blank.
        if used or not previous.get('pictures'):
            publish(scene.root, wall, rendered, 'survey')
        outcomes[k] = ', '.join(weak) or 'good'
    return outcomes
