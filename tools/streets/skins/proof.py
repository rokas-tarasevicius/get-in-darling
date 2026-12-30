"""The measured drawing as a flat picture, and the pair an inspector sees: the photograph, and the skin over the drawing."""
import math
import os
from pathlib import Path

from PIL import Image,ImageDraw,ImageFont
import numpy as np

import cv2

from bench import WORK
from views import OVER


def font(size, bold=False):
    name='/usr/share/fonts/truetype/lato/Lato-'+('Bold' if bold else 'Regular')+'.ttf'
    if not os.path.exists(name): name=str(WORK/'bin'/os.path.basename(name))
    try: return ImageFont.truetype(name,size)
    except OSError: return ImageFont.load_default(size)


def elevation(front,ppm):
    top=front.get('high') or max(h['top'] for h in front['houses'])
    canvas=Image.new('RGB',(round(front['length']*ppm),round(top*ppm)),'#e7e6df')
    g=ImageDraw.Draw(canvas)
    def rect(x0,y0,x1,y1,colour,edge=None):
        if round(x0*ppm)>=round(x1*ppm) or round((top-y1)*ppm)>=round((top-y0)*ppm): return
        g.rectangle((round(x0*ppm),round((top-y1)*ppm),round(x1*ppm)-1,round((top-y0)*ppm)-1),fill=colour,outline=edge)
    def opening(o):
        x,y=o['x']-o['w']/2,o['y0']
        col=o.get('frame','#ede8db')
        if o['kind']=='blind':return rect(x,y,x+o['w'],o['y1'],o.get('colour','#6b635a'),'#4e4841')
        rect(x,y,x+o['w'],o['y1'],o.get('colour','#37424b'),col)
        nx,ny=o.get('panes',[1,2])
        for i in range(1,nx):
            a=x+o['w']*i/nx
            rect(a-.02,y,a+.02,o['y1'],col)
        for j in range(1,ny):
            b=y+(o['y1']-y)*j/ny
            rect(x,b-.02,x+o['w'],b+.02,col)
    for h in front['houses']:
        a,b=h['x0'],h['x1']
        wall=h['wall']['colour']
        rect(a,0,b,h['top'],wall)
        base=h['ground']
        rect(a,0,b,base['top'],(base.get('wall') or {}).get('colour',wall))
        for r in h.get('recesses',[]):
            rect(r['x0'],r['y0'],r['x1'],r['y1'],'#736f67')
        for s in h['storeys']:
            if s.get('wall'):rect(a,s['y0'],b,s['y1'],s['wall']['colour'])
            for o in s['windows']:opening(o)
        for o in base.get('openings',[]):opening(o)
        for q in base.get('shops',[]):
            x0,x1=q['x0'],q['x1']
            col=q.get('frame','#302e28')
            rect(x0,0,x1,base['top'],col)
            f=q.get('fascia')
            rect(x0+.1,q.get('stall',{}).get('h',.08),x1-.1,f['y0'] if f else base['top']-.1,'#283138')
            for door in q.get('doors',[]):
                rect(door['x']-door['w']/2,0,door['x']+door['w']/2,door.get('h',2.2),door.get('colour',col),'#171b21')
            if f:
                rect(x0,f['y0'],x1,f['y1'],f['colour'])
                size=int(min((f['y1']-f['y0'])*ppm*.67,(x1-x0)*ppm*1.48/max(1,len(q['name']))))
                if size>=5:g.text(((x0+x1)*ppm/2,(top-(f['y0']+f['y1'])/2)*ppm),q['name'],font=font(size,True),anchor='mm',fill=(f['signs'] or [{}])[0].get('colour','#eee7d8'))
            aw=q.get('awning')
            if aw:rect(aw['x0'],aw['y']-aw.get('drop',.4)-aw.get('edge',.12),aw['x1'],aw['y'],aw['colour'])
        for band in h.get('bands',[]):
            rect(band.get('x0',a),band['y'],band.get('x1',b),band['y']+band['h'],band.get('colour',wall),'#756f67')
        for u in h.get('uprights',[]):
            rect(u['x']-u['w']/2,u['y0'],u['x']+u['w']/2,u['y1'],u.get('colour',wall),'#736e64')
    return canvas


def beyond(skin, front, top, ppm, colour='#22282a'):
    """Darkens what is no wall: over a house lower than its neighbours the picture goes on with a flat colour, which no wall in the game ever shows. Inspectors took it for sky and cut it off,
    and the top of the high house with it."""
    g = ImageDraw.Draw(skin); x = 0.
    for h in sorted(front['houses'], key=lambda h: h['x0']):
        for a, b, y in ((x, h['x0'], 0.), (h['x0'], h['x1'], h['top'])):
            if b - a > .02 and top - y > .02: g.rectangle((round(a * ppm), 0, round(b * ppm) - 1, round((top - y) * ppm) - 1), fill=colour)
        x = max(x, h['x1'])


def pair(front, frame, view, layers, report, target, ppm=34):
    """Left the photograph with a metre of its surroundings, right the skin over the drawing. Small corners mark where the drawing has its windows."""
    top, L = report['top'], front['length']; ppm = min(ppm, 1100 / (L + 2), 760 / (top + 1.5))
    x = (np.arange(round((L + 2) * ppm), dtype=np.float32)[None] + .5) / ppm - 1; y = top + 1 - (np.arange(round((top + 1.5) * ppm), dtype=np.float32)[:, None] + .5) / ppm
    photo = Image.fromarray(frame.picture(view, x, y)[0][..., ::-1]); g = ImageDraw.Draw(photo); h = photo.height
    for a in (0, L):
        for t in (0, h - 9): g.line([((a + 1) * ppm, t), ((a + 1) * ppm, t + 9)], fill='#ff2a1a', width=2)
    skin = elevation(front, ppm).convert('RGB')
    for p in sorted(report['patches'], key=lambda p: p['layer'] != 'ground', reverse=True):
        l, t, r, b = p['box']; im = Image.fromarray(np.ascontiguousarray(layers[p['layer']][t:b, l:r, ::-1])); k = ppm / p['ppm']
        skin.paste(im.resize((max(1, round((r - l) * k)), max(1, round((b - t) * k))), Image.Resampling.LANCZOS), (round(l * k), round((top - p['y1']) * ppm + t * k)))
    beyond(skin, front, top, ppm); g = ImageDraw.Draw(skin)
    for house in front['houses']:
        for s in house['storeys']:
            for w in s['windows']:
                a, c, d, e = (w['x'] - w['w'] / 2) * ppm, (w['x'] + w['w'] / 2) * ppm, (top - w['y1']) * ppm, (top - w['y0']) * ppm
                for u, v, i, j in ((a, d, 1, 1), (c, d, -1, 1), (a, e, 1, -1), (c, e, -1, -1)): g.line([(u + 4 * i, v), (u, v), (u, v + 4 * j)], fill='#00e5ff', width=1)
    # A scale for `trim`: a tick a metre along the foot and up the left side, longer every five.
    for m in range(1, int(L) + 1): g.line([(m * ppm, skin.height - (11 if m % 5 == 0 else 5)), (m * ppm, skin.height)], fill='#ffd84a', width=2 if m % 5 == 0 else 1)
    for m in range(1, int(top) + 1): g.line([(0, skin.height - m * ppm), (11 if m % 5 == 0 else 5, skin.height - m * ppm)], fill='#ffd84a', width=2 if m % 5 == 0 else 1)
    out = Image.new('RGB', (photo.width + skin.width + 6, photo.height), '#22282a'); out.paste(photo, (0, 0)); out.paste(skin, (photo.width + 6, round(1 * ppm)))
    out.save(target, quality=90)
