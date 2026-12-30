"""A repeatable coverage census and visual check. Include invisible fronts in the sample."""
from argparse import ArgumentParser
from collections import Counter
from pathlib import Path
import json
import random
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from cameras import World, Wall
from visibility import Roads, missed


def write(file, value):
    tmp = file.with_suffix('.tmp')
    tmp.write_text(json.dumps(value, separators=(',',':')))
    tmp.replace(file)


def legible(folder, m):
    if 'groundReadable' in m:
        return m['groundReadable']
    if not m['pictures']:
        return False
    edge = m['margin'] * m['groundPpm']
    g = cv2.imread(str(folder/'ground.jpg'), cv2.IMREAD_GRAYSCALE)[:,edge:-edge]
    return bool((g>2).mean() >= .75 and g.std() > 18 and (np.abs(cv2.Laplacian(g,cv2.CV_16S)) > 14).mean() >= .035)


def panel(folder, m, index):
    image = Image.new('RGB',(870,340),'#17191b')
    title = ImageDraw.Draw(image)
    title.text((7,4),f"{index:02d}   {m['key']}   {m['length']:.1f} m   {m['seen']}   {m['coverage']:.0%}",
               fill='white',font=ImageFont.load_default(16))
    for name,left,top,w,h in [('flat',5,27,360,305),('street',374,27,488,146),('ground',374,179,488,153)]:
        with Image.open(folder/(name+'.jpg')) as photo:
            scale = min(1.,w/photo.width,h/photo.height)
            photo.thumbnail((w,h),Image.Resampling.LANCZOS)
            x = left+(w-photo.width)//2
            y = top+h-photo.height
            image.paste(photo,(x,y))
            if name == 'street':
                continue
            pixels = (50 if name == 'flat' else m['groundPpm'])*scale
            for u in [0,m['length']]:
                px = x+round((u+m['margin'])*pixels)
                title.line((px,y,px,y+photo.height-1),fill='#ff413c',width=1)
                for sign in [-1,1]:
                    line = px+round(sign*.3*pixels)
                    for dy in range(0,photo.height,12):
                        title.line((line,y+dy,line,y+min(photo.height-1,dy+4)),fill='#64ffe0',width=1)
    return image


def contact(out, keys):
    check = out/'proof'
    check.mkdir(exist_ok=True)
    overview = Image.new('RGB',(2610,1700),'black')
    pages = []
    for n in range(6):
        sheet = Image.new('RGB',(1740,1700),'black')
        for i,key in enumerate(keys[10*n:10*n+10]):
            folder = out/key
            m = json.loads((folder/'meta.json').read_bytes())
            item = panel(folder,m,n*10+i+1)
            sheet.paste(item,(870*(i%2),340*(i//2)))
            pages.append(dict(n=n*10+i+1,key=key,mode=m['mode'],pictures=m['pictures']))
        sheet.save(check/f'page{n+1}.jpg',quality=91)
        overview.paste(sheet.resize((870,850)),(870*(n%3),850*(n//3)))
    overview.save(check/'contact.jpg',quality=90)
    write(check/'credits.json',pages)


def report(root, proof, diagnose):
    out = root/'photos'
    rows = [r for r in json.loads((out/'fronts.json').read_bytes()) if r['priority'] == 1]
    world, roads = World(root), Roads(out/'roads.json')
    reasons, old, survey = Counter(),Counter(),Counter()
    sample, work, flags = [],[],[]
    for row in rows:
        wall = Wall(row)
        folder = out/row['key']
        if not (folder/'meta.json').is_file():
            survey['pending'] += 1
            continue
        m = json.loads((folder/'meta.json').read_bytes())
        accessible = m['drivable'] if 'drivable' in m else roads.can_pass(world,wall)
        if not accessible:
            survey['noCabSightLine'] += 1
            continue
        survey['road'] += 1
        sample.append(row['key'])
        if m['coverage'] > .8:
            survey['above80'] += 1
        clear = legible(folder,m)
        if clear:
            survey['legible'] += 1
        if clear and m['coverage'] > .8:
            survey['both'] += 1
        if m['coverage'] < .1:
            reason = m.get('gap') or missed(world,wall,rough=m['mode']=='rough')
            reasons[reason] += 1
        if m.get('roughGap'):
            old[m['roughGap']] += 1
        if m.get('outlineWarning') is not None:
            flags.append(dict(key=row['key'],tile=row['tile'],building=row['building'],edges=row['edges'],
                              kind='wall',setback=m['outlineWarning'],sure=m['sure'],apply=False))
        if diagnose and (m['coverage'] <= .8 or not clear):
            work.append(row['key'])
        survey[m['mode']] += 1
    result = dict(counts=survey, gaps=reasons, originalGaps=old)
    print(json.dumps(result),flush=True)
    write(out/'soho.json',result)
    write(out/'soho-drivable.json',sample)
    if diagnose:
        write(out/'soho-retry.json', work)
    if (out/'outlines.json').exists():
        keep = set(sample)
        flags += [v for v in json.loads((out/'outlines.json').read_bytes())['items'] if v['key'] not in keep]
    write(out/'outlines.json',dict(v=1,items=flags))
    if proof:
        if survey['pending']:
            raise ValueError('Soho still in progress')
        contact(out,random.Random(20261224).sample(sorted(sample),60))


if __name__ == '__main__':
    args = ArgumentParser(description=__doc__)
    args.add_argument('root', type=Path)
    args.add_argument('--proof',action='store_true')
    args.add_argument('--diagnose',action='store_true')
    a = args.parse_args()
    report(a.root,a.proof,a.diagnose)
