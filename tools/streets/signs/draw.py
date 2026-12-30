"""Transparent vector wordmarks. Draw in paths so offline and worker rendering never rely on host fonts."""
from functools import lru_cache
from pathlib import Path
import json
from xml.sax.saxutils import escape

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from brands import compile_brands, DATA, norm
from emblems import emblem
from licensed import OPEN, prepare

OUT = Path('public/textures/signs/brands')
FACES = dict(slab='slab', script='brush', wide='geometric', hand='handdrawn', condensed='gothic', deco='deco')


@lru_cache(None)
def font(name):
    f = TTFont('public/fonts/signs/'+name+'.woff2')
    return f.getGlyphSet(), f.getBestCmap(), f['head'].unitsPerEm


@lru_cache(None)
def glyph(face, char):
    glyphs, cmap, em = font(face)
    code = ord(char)
    if code not in cmap:
        if char == "ē":
            path, advance = glyph(face, "e")
            return path+f"M80 -650h{advance-160}v55H80Z", advance
        for alt in ['humanist','geometric','garamond']:
            if code in font(alt)[1]:
                return glyph(alt, char)
        raise ValueError('No glyph for '+char)
    g = glyphs[cmap[code]]
    pen = SVGPathPen(glyphs, ntos=lambda x: str(round(x)))
    g.draw(TransformPen(pen, (1000/em,0,0,-1000/em,0,0)))
    return pen.getCommands(), round(g.width*1000/em)


def letters(text, face, colour, x, baseline, size, tracking=0, width=None):
    paths, at = [], 0
    for c in text:
        path, advance = glyph(face,c)
        if path:
            paths.append(f'<path transform="translate({at})" d="{path}"/>')
        at += advance + tracking
    stretch = size/1000 if not width else width/(at-tracking)
    return (f'<g fill="{colour}" transform="translate({x} {baseline}) scale({stretch:.6f} {size/1000:.6f})">'
            + ''.join(paths)+'</g>', round(stretch*(at-tracking),2))


def text(*args, **kwargs):
    return letters(*args, **kwargs)[0]


def special(ident):
    white = '#fff'
    if ident == 'underground':
        return 400,328,('<circle cx="200" cy="164" r="140" fill="none" stroke="#dc241f" stroke-width="47"/>'
                        '<path fill="#0019a8" d="M0 126h400v76H0z"/>'
                        +text('UNDERGROUND','humanist',white,14,181,48,12,372))
    if ident == 'busstop':
        return 320,320,('<path fill="#fff" d="M0 0h320v320H0z"/>'
                        '<g fill="#dc241f"><circle cx="160" cy="136" r="99" stroke="#dc241f" stroke-width="33" fill="none"/>'
                        '<path d="M19 109h282v54H19z"/></g>'
                        +text('BUS STOP','humanist',white,42,151,44,25,236)
                        +text('London Buses','humanist','#202124',46,297,36,0,228))
    if ident=='postoffice':
        return 440,240,('<ellipse cx="220" cy="120" rx="220" ry="120" fill="#e30613"/>'
                        +text('POST OFFICE','grotesque',white,30,145,74,-20,380))
    if ident=='mcdonalds':
        return 230,200,('<path fill="#ffbc0d" d="M0 200C0 88 27 0 65 0Q98 0 115 85Q132 0 165 0'
                        'C203 0 230 88 230 200H196C196 99 182 14 165 14S132 95 132 185H98'
                        'C98 95 82 14 65 14S34 99 34 200Z"/>')
    if ident in ('pretamanger','petitpret'):
        star = '<path d="M60 0L74 42H119L83 68L97 111L60 85L23 111L37 68L1 42H46Z"/>'
        if ident=='petitpret':
            return 1070,116,('<g fill="#f9ebd9">'+star+'<g transform="translate(950)">'+star+'</g></g>'
                            +text('PETIT PRET','slab','#f9ebd9',146,100,130,30,778))
        return 740,116,('<g fill="#f9ebd9">'+star+'<g transform="translate(620)">'+star+'</g></g>'
                        +text('PRET','slab','#f9ebd9',153,105,143,45,431))
    if ident=='greggs':
        return 572,124,('<path fill="#ffb600" d="M0 0h56v56H0zM68 0h56v56H68zM0 68h56v56H0zM68 68h56v56H68z"/>'
                        +text('GREGGS','grotesque',white,145,99,110,8,426))
    if ident=='hsbcuk':
        return 620,108,('<path fill="white" d="M0 0h216v108H0z"/>'
                        '<path fill="#db0011" d="M0 54L54 0v108zm54-54h108L54 108h108L54 0zm108 0l54 54-54 54z"/>'
                        +text('HSBC UK','grotesque','#1c1c1b',239,91,103,-15,377))
    if ident=='ee':
        return 122,240, ''.join(f'<circle fill="#ffe600" cx="61" cy="{cy}" r="60"/>'
                      + ''.join(f'<circle fill="#007b85" cx="{x}" cy="{cy+dy}" r="6.5"/>'
                      for dy in range(-32,33,16) for x in ([38,54,70,86] if dy%32==0 else [38])) for cy in [60,180])
    if ident in ('tesco','tescoexpress'):
        logo = (text('TESCO','humanist','#ed1c24',0,96,140,-20,483)
            + ''.join(f'<path fill="#00539f" d="M{x} 138q13-7 20-17l6-5h69l-20 17q-3 5-11 5z"/>' for x in range(0,485,98)))
        if ident=='tescoexpress':
            return 921,146,logo+text('express','humanist','#195490',500,111,112,-29,415)
        return 486,140,logo
    if ident=='caffenero':
        return 420,162, (text('CAFFÈ','grotesque','#9edcf5',99,51,56,50,222)
                         +text('NERO','grotesque','#9edcf5',0,153,116,28,420))
    if ident=='specsavers':
        return 480,200, ('<g fill="#00854a"><ellipse cx="151" cy="100" rx="151" ry="100"/>'
                         '<ellipse cx="329" cy="100" rx="151" ry="100"/></g>'
                         +text('Specsavers','humanist',white,38,122,77,0,404))
    if ident=='vodafone':
        return 515,110, ('<circle cx="55" cy="55" r="55" fill="#fff"/>'
                         '<path fill="#e60000" d="M79 12C43 13 14 37 17 65a36 36 0 1 0 47-37Q64 18 79 12"/>'
                         +text('vodafone','humanist',white,126,85,91,-30,382))


def graphic(ident, b):
    sign = b['shop']['fascia']['signs'][0]
    ink = sign['colour']
    shape = special(ident) or emblem(ident, text, ink)
    if shape:
        w, h, body = shape
        b['art'] = 'type' if ident in ('ladbrokes','zara','costa','starbucks','next','chanel','blacksheepcoffee') else 'redrawn'
    else:
        face = FACES.get(sign['face'])
        if not face:
            bold = sign['weight'] in ('bold','black')
            face = ('garamond' if bold else 'didone') if sign['face']=='serif' else ('grotesque' if bold else 'geometric')
        body, width = letters(sign['text'], face, ink, 6, 100, 110, 35 if sign['face']=='wide' else 0)
        w, h = width+12,135
        b['art'] = 'type'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}"><title>{escape(b["name"])}</title>{body}</svg>\n'


def station_boards():
    folder = OUT/'stations'
    folder.mkdir(exist_ok=True)
    boards = {}
    for name in json.loads((DATA/'stations.json').read_text()):
        # The network prefix and lines disambiguate station nodes on the map only.
        label = {'London Liverpool Street':'LIVERPOOL STREET',
                 'Paddington (Circle and Hammersmith & City lines)':'PADDINGTON'}.get(name, name.upper())
        art, width = letters(label, 'humanist', '#ffffff', 42, 103, 88, 20)
        width = round(width)+84
        path = folder/(norm(name)+'.svg')
        path.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} 146" width="{width}" height="146">'
                        f'<title>{escape(name)}</title><path fill="#0019a8" d="M0 0h{width}v146H0z"/>{art}</svg>\n')
        boards[name] = str(path.relative_to('public'))
    return boards


def render():
    doc = compile_brands()
    OUT.mkdir(parents=True,exist_ok=True)
    for ident, b in doc['brands'].items():
        if 'fascia' not in b['shop']:
            continue
        vector = OUT/(ident+'.svg')
        if ident in OPEN:
            logo = prepare(ident, OUT/'commons')
            b['art'] = 'licensed'
            vector.unlink(missing_ok=True)
        else:
            logo = vector
            logo.write_text(graphic(ident,b))
        b['logo'] = str(logo.relative_to('public'))
        if ident=='underground':
            b['stationBoards'] = station_boards()
        if 'blade' in b:
            b['blade']['logo'] = b['logo']
    write = lambda v: json.dumps(v,ensure_ascii=False,separators=(',',':'))
    Path('content/brands.json').write_text('{\n  "v": 1,\n  "hide": '+write(doc['hide'])+',\n  "brands": {\n'
        +',\n'.join('    '+write(k)+': '+write(v) for k,v in doc['brands'].items())
        +'\n  },\n  "aliases": '+write(doc['aliases'])+'\n}\n')


if __name__ == '__main__':
    render()
