"""Merge independent checks into per-front evidence and conservative map proposals."""
from collections import Counter, defaultdict
import csv
import math
from statistics import median

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.spatial import cKDTree

from evidence import run as verify_clouds
from pairs import geometry, refresh_checks
from survey import WORK, ROOT, read, write


def identity(f):
    return {k:f[k] for k in ('key','building','tile','edges')}


def evidence():
    groups = defaultdict(dict)
    for file in verify_clouds():
        for q in read(file)['walls']:
            s = groups[q['key']]
            if q['sequence'] not in s or strength(q)>strength(s[q['sequence']]):
                s[q['sequence']] = q
    return {k:sorted(g.values(),key=strength,reverse=True) for k,g in groups.items()}


def strength(q):
    return q['sure']*min(1,q['points']/90)*q['coverage']


def field_checks(fronts, clouds, dest='controls.json'):
    # Holdouts selected by building id before optimisation. Choose the best
    # supported run per face WITHOUT considering distance to the map.
    sides = defaultdict(list)
    for f in fronts:
        if f['building']%7 or not clouds.get(f['key']):
            continue
        q = clouds[f['key']][0]
        if q['points']<45 or q['coverage']<.65 or q['sure']<.36:
            continue
        for end in ('a','b'):
            sides[(f['building'],*f[end])].append((f,q,end))
    corners = {}
    faces = {}
    for (building,x,z), entries in sorted(sides.items()):
        if building in corners:
            continue
        f, q, side = entries[0]
        for wall,m,_ in entries:
            if building not in faces or strength(m)>faces[building][0]:
                faces[building] = strength(m),dict(key=wall['key'],image=m['source'],kind='normal only',
                                                   error=abs(m['setback']),angle=abs(m['angle']))
        if len(entries)!=2:
            continue
        A, b = [], []
        for wall,m,end in entries:
            a,t,n = geometry(wall)
            slope = math.tan(math.radians(m['angle']))
            A.append(n-t*slope)
            b.append(-m['setback']+slope*wall['length']*(.5 if end=='b' else -.5))
        if abs(np.linalg.det(A)) < .6:
            continue
        delta = np.linalg.solve(A,b)
        corners[building] = dict(key=f['key'],image=q['source'],kind='corner',map=[x,z],
                                  error=round(float(np.linalg.norm(delta)),3), angle=abs(q['angle']),
                                  edges=[m['key'] for m,_,_ in entries], images=[m['source'] for _,m,_ in entries],
                                  measured=np.round(delta+[x,z],3).tolist())
    selected = list(corners.values())+[v for k,(_,v) in faces.items() if k not in corners]
    # Retain the full control sample, not just the 50 examples.
    write(WORK/dest,dict(buildings=len(selected), corners=len(corners), checks=selected))
    print(dest,len(selected),'independent building checks,',len(corners),'corners',flush=True)


def products(f, data, check):
    flags, houses = [], []
    base = identity(f)
    reliable = [v for v in data if v['coverage']>=.45 and v['points']>=35 and v['sure']>=.35]
    ids = [v['source'] for v in reliable]
    plane = check.get('setback') if check.get('prominence',0)>.05 and check.get('correlation',0)>.33 else None
    stereo = -check['offset'] if check.get('points',0)>10 and check.get('spread',10)<.20 else None
    depths = [v['setback'] for v in reliable]
    # Two weaker, independent reconstructions can still flag a review.
    if not depths and len(data)>=2:
        weak = [v for v in data if v['coverage']>.6 and v['points']>=60 and v['sure']>=.24]
        if len(weak)>=2 and np.ptp([v['setback'] for v in weak])<.25:
            depths = [v['setback'] for v in weak]
            ids = [v['source'] for v in weak]
    if depths or plane is not None or stereo is not None:
        d = median(depths) if depths else (plane if plane is not None else stereo)
        # Two independent image measurements can disagree with the map fit,
        # especially where a misplaced outline has pulled a cloud towards it.
        conflict = (plane is not None and stereo is not None and abs(plane-stereo)<.22
                    and abs(plane)>.4 and abs(plane-d)>.4)
        if conflict:
            d = median([plane,stereo])
        agree = sum(abs(t-d)<.22 for t in depths)
        confirmation = plane is not None and stereo is not None and abs(plane-d)<.22 and abs(stereo-d)<.22
        if abs(d)>.4:
            flag = dict(**base,kind='wall',setback=round(d,2),sources=ids,views=check.get('ids',[]),
                        sure=round(min(.93,.28+.16*agree+.17*confirmation),2))
            # Do not move a whole line based on just a bay or a shopfront.
            if conflict:
                flag.update(sure=.35,conflict=True,cloudSetbacks=depths)
            # A median just beyond 40 cm can hide passes that put the wall
            # inside the tolerance. Keep such borderline changes for review.
            outside = confirmation and all(abs(v)>.4 for v in [*depths,plane,stereo])
            if not conflict and outside and len(reliable)>=3 and agree>=3 and agree==len(depths) and abs(d)<3 and f['length']>=4 and all(
                    abs(v['angle'])<1.5 and v['coverage']>.70 for v in reliable):
                flag['apply']=True
            flags.append(flag)
    tops = [v['top'] for v in reliable if v.get('top') is not None]
    for lo,hi,top in check.get('skyline',[]):
        supported = sum(top-2 < y < top+.65 for y in tops)
        if not supported or check.get('after',10)>.38:
            continue
        houses.append(dict(x0=lo,x1=hi,top=top,sure=round(min(.84,.44+.1*supported),2)))
    if houses:
        ymax = max(h['top'] for h in houses)
        if ymax > f['ridge']-f['pavement']+1.:
            flags.append(dict(**base,kind='higher',top=ymax,sources=ids,sure=.55))
        if any(abs(h['top']-g['top'])>1.5 and abs(h['x1']-g['x0'])<1.5 for h,g in zip(houses,houses[1:])):
            flags.append(dict(**base,kind='split',houses=houses,sources=ids,sure=.48))
    return flags, dict(**base,houses=houses,sources=ids,views=check.get('ids',[])) if houses else None


class Roads:
    def __init__(self):
        roads = read(WORK/'map.json')['roads']
        coords, names = [], []
        for name,k,line in roads:
            if not name:
                continue
            v = np.reshape(line,(-1,2))
            for a,b in zip(v,v[1:]):
                pts = np.linspace(a,b,max(2,1+int(np.linalg.norm(a-b)/6)))
                coords.extend(pts)
                names.extend([name]*len(pts))
        self.tree = cKDTree(coords)
        self.names = names
        self.roads = roads

    def label(self, fronts):
        xz = []
        for f in fronts:
            a,t,n = geometry(f)
            xz.append(a+f['length']*.5*t+n*6)
        dist,idx = self.tree.query(xz)
        return [self.names[i] if d<38 else '(off street)' for d,i in zip(dist,idx)]


def colour(d):
    return '#aeb8c1' if d is None else '#00775c' if d<=.3 else '#bb6800' if d<=.6 else '#b32b40'


def draw_map(rows, roads):
    image = Image.new('RGB',(1560,1180),'#fcfaf4')
    draw = ImageDraw.Draw(image)
    title,body,small = [ImageFont.load_default(size=k) for k in (32,19,15)]
    def xy(a):
        return round(a[0]+1185),round(a[1]+1555)
    byname = defaultdict(list)
    for r in rows:
        if 'after' in r:
            byname[r['street']].append(r['after'])
    labels = {}
    for name,k,line in roads.roads:
        pts = [xy(p) for p in zip(line[::2],line[1::2])]
        if not any(15<x<1530 and 90<y<1110 for x,y in pts):
            continue
        if len(pts)>=2:
            values = byname.get(name)
            draw.line(pts,fill=colour(median(values) if values else None),width=4 if values else 1)
            if values and len(values)>=3:
                labels.setdefault(name,pts[len(pts)//2])
    for r in rows:
        draw.line((xy(r['a']),xy(r['b'])),fill=colour(r.get('after')),width=2)
    taken = []
    for name,(x,y) in sorted(labels.items(),key=lambda p:-len(byname[p[0]])):
        if not (110<x<1450 and 120<y<1080) or any(abs(x-a)<165 and abs(y-b)<32 for a,b in taken):
            continue
        taken.append((x,y))
        draw.text((x,y),f'{name}  {median(byname[name])*100:.0f} cm',font=small,anchor='mm',
                  fill='#1a3441',stroke_width=3,stroke_fill='#fcfaf4')
    draw.rectangle((0,0,1560,87),fill='#fcfaf4')
    draw.text((35,12),'Soho   /   two-view error after registration',font=title,fill='#1a3441')
    checked = sum(r['status']!='pending' for r in rows)
    measured = sum('after' in r for r in rows)
    draw.text((35,54),f'{measured:,} measured   /   {checked:,} checked   /   {len(rows):,} fronts',font=body,fill='#506374')
    for j,(txt,d) in enumerate([('0 to 30 cm',.3),('31 to 60 cm',.6),('Over 60 cm',1),('Unmeasured',None)]):
        x = 755+194*j
        draw.line((x,42,x+34,42),fill=colour(d),width=7)
        draw.text((x+45,30),txt,font=body,fill='#1a3441')
    draw.rectangle((0,1110,1560,1180),fill='#fcfaf4')
    draw.text((35,1120),'Streets show the median of front medians. Thin lines show individual fronts. Grey means unmeasured.',font=body,fill='#1a3441')
    draw.text((35,1150),'Map © OpenStreetMap contributors   /   Street measurements from Mapillary contributors   /   North up',font=small,fill='#506374')
    image.save(WORK/'soho.png')


def run():
    clouds = evidence()
    fronts = read(ROOT/'photos/fronts.json')
    checks = refresh_checks(fronts)
    roads = Roads()
    field_checks(fronts,clouds)
    field_checks([f for f in fronts if f['priority']==1],clouds,'soho-controls.json')
    write(WORK/'observations.json',clouds)
    names = roads.label(fronts)
    flags, heights, rows = [],[],[]
    table = defaultdict(list)
    for f,name in zip(fronts,names):
        key = f['key']
        q = checks.get(key,dict(status='pending'))
        issues, h = products(f, clouds.get(key,[]), q)
        flags.extend(issues)
        if h:
            heights.append(h)
        row = dict(key=key,priority=f['priority'],street=name,a=f['a'],b=f['b'],clouds=len(clouds.get(key,[])),**q)
        rows.append(row)
        table[(f['priority'],name)].append(row)
    if (WORK/'changes.json').exists():
        flags.extend(read(WORK/'changes.json'))
    photo_flags = ROOT/'photos/outlines.json'
    if photo_flags.exists():
        extra = read(photo_flags)
        if isinstance(extra,dict):
            extra = extra.get('items',[])
        for v in extra:
            flags.append({**v,'apply':False,'origin':'photos'})
    write(ROOT/'outlines.json',dict(v=1,items=flags))
    write(ROOT/'tops.json',dict(v=1,items=heights))
    write(WORK/'fronts.json',rows)
    with (WORK/'quality.csv').open('w',newline='') as stream:
        writer = csv.writer(stream)
        writer.writerow(['priority','street','fronts','measured','median before m','median after m','p90 after m','within 30 cm','pending'])
        for (p,name), group in sorted(table.items()):
            old = [q['before'] for q in group if 'before' in q]
            new = [q['after'] for q in group if 'after' in q]
            metrics = [round(median(old),3),round(median(new),3),round(float(np.percentile(new,90)),3)] if new else ['']*3
            writer.writerow([p,name,len(group),len(old),*metrics,sum(e<=.30 for e in new),sum(q['status']=='pending' for q in group)])
    draw_map([r for r in rows if r['priority']==1],roads)
    print(len(clouds),'fronts with points,',len(heights),'tops,',Counter(v.get('kind') for v in flags),flush=True)
    for k in range(1,5):
        data = [r for r in rows if r['priority']==k]
        done = [r for r in data if 'after' in r]
        print(k,Counter(r['status'] for r in data), 'medians',
              [round(median(r[key] for r in done),3) for key in ['before','after']] if done else [],flush=True)


if __name__=='__main__':
    run()
