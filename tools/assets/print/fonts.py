"""Builds the shop-sign web fonts: public/fonts/*.woff2, fonts.json and LICENSES.txt.

  python3 -I tools/assets/print/fonts.py --src <dir from fetch.py> --out public/fonts

Every source is an SIL Open Font License family from github.com/google/fonts. Each one is pinned to a single
weight, given lining figures, cut down to Latin-1 plus a few punctuation marks, and renamed ("BL ..."), because
the OFL does not let a changed font keep a reserved name. The order here is the order of FONTS in
src/view/city/signs/style.ts; tests/signs.test.ts checks that the two agree.
"""
import argparse
import json
import os

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

# family, output file, CSS weight, folder, source file, pinned axes, use
WEB = [
    ('BL Roman', 'roman.woff2', 400, 'marcellus', 'Marcellus-Regular.ttf', {}, 'carved Roman capitals: hotels, tailors, jewellers'),
    ('BL Garamond', 'garamond.woff2', 700, 'cormorantgaramond', 'CormorantGaramond[wght].ttf', {'wght': 700}, 'refined serif: restaurants, bookshops, galleries'),
    ('BL Didone', 'didone.woff2', 600, 'bodonimoda', 'BodoniModa[opsz,wght].ttf', {'opsz': 18, 'wght': 640}, 'Didone: fashion, perfume, salons'),
    ('BL Grotesque', 'grotesque.woff2', 800, 'archivo', 'Archivo[wdth,wght].ttf', {'wdth': 100, 'wght': 800}, 'heavy grotesque: modern shops, supermarkets, box signs'),
    ('BL Geometric', 'geometric.woff2', 400, 'jost', 'Jost[wght].ttf', {'wght': 400}, 'light geometric sans: modern shops, coffee, offices'),
    ('BL Gothic', 'gothic.woff2', 400, 'leaguegothic', 'LeagueGothic[wdth].ttf', {'wdth': 100}, 'condensed gothic: pubs, takeaways, betting'),
    ('BL Humanist', 'humanist.woff2', 600, 'cabin', 'Cabin[wdth,wght].ttf', {'wdth': 100, 'wght': 640}, 'Gill and Johnston manner: stations, chemists, institutions'),
    ('BL Victorian', 'victorian.woff2', 900, 'playfairdisplaysc', 'PlayfairDisplaySC-Black.ttf', {}, 'fat-face capitals: pubs, gold leaf, theatres'),
    ('BL Brush', 'brush.woff2', 400, 'damion', 'Damion-Regular.ttf', {}, 'brush script: trattorias, cafes, signwriters'),
    ('BL Monoline', 'monoline.woff2', 400, 'sacramento', 'Sacramento-Regular.ttf', {}, 'monoline script: neon, restaurants'),
    ('BL Deco', 'deco.woff2', 400, 'limelight', 'Limelight-Regular.ttf', {}, 'art deco: theatres, cinemas, Soho bars'),
    ('BL Slab', 'slab.woff2', 700, 'rokkitt', 'Rokkitt[wght].ttf', {'wght': 700}, 'slab: ironmongers, off-licences, butchers'),
    ('BL Typewriter', 'typewriter.woff2', 700, 'courierprime', 'CourierPrime-Bold.ttf', {}, 'typewriter: cafes, record shops'),
    ('BL Handdrawn', 'handdrawn.woff2', 700, 'amaticsc', 'AmaticSC-Bold.ttf', {}, 'hand-drawn capitals: cafes, bakeries'),
    ('BL Nameplate', 'nameplate.woff2', 700, 'archivo', 'Archivo[wdth,wght].ttf', {'wdth': 77, 'wght': 790}, 'condensed bold grotesque: London street-name plates'),
]
UNICODES = [*range(0x20, 0x7F), *range(0xA0, 0x100), 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x20AC, 0x2116]


def lining_figures(font):
    """Shop signs and house numbers want figures of capital height: swap them in the character map."""
    if 'GSUB' not in font:
        return
    table = font['GSUB'].table
    wanted = {i for r in table.FeatureList.FeatureRecord if r.FeatureTag == 'lnum' for i in r.Feature.LookupListIndex}
    swap = {}
    for i in wanted:
        for sub in table.LookupList.Lookup[i].SubTable:
            swap.update(getattr(getattr(sub, 'ExtSubTable', sub), 'mapping', {}))
    for cmap in font['cmap'].tables:
        for code in range(0x30, 0x3A):
            if cmap.cmap.get(code) in swap:
                cmap.cmap[code] = swap[cmap.cmap[code]]


def rename(font, family):
    post = family.replace(' ', '')
    table = font['name']
    table.names = [n for n in table.names if n.nameID in (0, 5, 13, 14)]
    for name_id, value in ((1, family), (2, 'Regular'), (3, post), (4, family), (6, post)):
        table.setName(value, name_id, 3, 1, 0x409)


def static(path, axes):
    font = TTFont(path)
    if axes:
        font = instancer.instantiateVariableFont(font, axes, inplace=True)
    for tag in ('MVAR', 'avar', 'STAT'):
        if tag in font:
            del font[tag]
    lining_figures(font)
    return font


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--src', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    listing, licences, total = [], [], 0
    for family, file, weight, folder, name, axes, use in WEB:
        font = static(os.path.join(a.src, folder, name), axes)
        opts = subset.Options(flavor='woff2', hinting=False, notdef_outline=True, glyph_names=False, name_IDs=['*'],
                              layout_features=['kern', 'liga', 'calt', 'mark', 'mkmk', 'ccmp', 'locl'])
        cutter = subset.Subsetter(opts)
        cutter.populate(unicodes=UNICODES)
        cutter.subset(font)
        rename(font, family)
        path = os.path.join(a.out, file)
        subset.save_font(font, path, opts)
        size = os.path.getsize(path)
        total += size
        listing.append({'family': family, 'file': file, 'weight': weight, 'use': use})
        with open(os.path.join(a.src, folder, 'OFL.txt'), encoding='utf-8') as f:
            licences.append(f'{"=" * 100}\n{file}  ({family})  made from google/fonts ofl/{folder}/{name}\n{"=" * 100}\n\n{f.read().strip()}\n')
        print(f'{size / 1024:7.1f} KB  {file}')
    with open(os.path.join(a.out, 'fonts.json'), 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join('  ' + json.dumps(row) for row in listing) + '\n]\n')
    with open(os.path.join(a.out, 'LICENSES.txt'), 'w', encoding='utf-8') as f:
        f.write('The fonts in this folder are changed versions (one weight, fewer characters, new names) of the fonts below.\n\n' + '\n'.join(licences))
    print(f'{total / 1024:7.1f} KB  total')


if __name__ == '__main__':
    main()
