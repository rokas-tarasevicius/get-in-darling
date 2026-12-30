"""Compile commercial front templates. Lettering on a measured building takes precedence."""
from collections import Counter, defaultdict
import json
from pathlib import Path
import re
import unicodedata
from sources import DATA

HERE = Path(__file__).parent
OPERATORS = {"Greene King", "Fuller's", "Nicholson's", "Samuel Smith", "Wetherspoon", "Young's",
             "Shepherd Neame", "Hall & Woodhouse", "The Ivy Collection"}
KINDS = {
    'cafe': 'coffee bakery ice_cream cafe pastry tea',
    'restaurant': 'restaurant', 'takeaway': 'fast_food', 'pub': 'pub', 'club': 'nightclub casino',
    'bar': 'bar', 'supermarket': 'supermarket convenience', 'pharmacy': 'chemist pharmacy',
    'bank': 'bank bureau_de_change', 'office': 'estate_agent travel_agent', 'betting': 'bookmaker gambling',
    'hotel': 'hotel hostel', 'cinema': 'cinema', 'theatre': 'theatre', 'bookshop': 'books',
    'fashion': 'clothes shoes watches jewelry tailor boutique fashion_accessories bag',
    'salon': 'hairdresser tattoo beauty nails massage', 'offlicence': 'alcohol wine',
}
KIND = {k: name for name, keys in KINDS.items() for k in keys.split()}
EXTRA = """Cards Galore|Ted's Grooming Room|David Clulow|Thai Square|Honi Poke|Bagel Factory|American Dry Cleaning Company|Marsh & Parsons|The Tanning Shop|Sandro|Vital Ingredient|Octavia Foundation|John D Wood & Co|Joseph|Benugo|Pod|Sunspel|Crussh|Hagen|Trailfinders|Venchi|Bleecker|Balls Brothers|Comptoir Libanais|Monica Vinader|Pall Mall Barbers|Oliver Spencer|Benham & Reeves|Hawes & Curtis|The Alchemist|L'Eto|Glassworks|Nusa Kitchen|Le Labo|Townhouse|Royal Trinity Hospice|Anya Hindmarch|Aubaine|Ping Pong|Natural Kitchen|Camino|Rigby & Peller|Spaghetti House|Jeeves|Fred Perry|Brother Marcus|The Pasty Shop|Konditor & Cook|Kanada-Ya|Santa Nata|Assenheims 56|ME+EM|Atis|Cafe Murano|Masala Zone|Eat Tokyo|Gerard Darel|The Hummingbird Bakery|Eres|N.Peal|Oseyo|The Sushi Co|Global Exchange|Universal Works|Crockett & Jones|Acai Berry|El Pastor|Roderick Charles|Prontaprint|The Color Company|Murger Han|Russell & Bromley|Watches of Switzerland|Jeroboams|Moscot|Aspinal of London|Moyses Stevens|Folk|Vivienne Westwood|Bar Italia|Underground|Bus Stop"""
ALIAS = {
    'Pret A Manger':['Pret', 'Pret a Manger'], 'Costa':['Costa Coffee'], 'Starbucks':['Starbucks Coffee'],
    'Boots':['Boots Pharmacy'], "GAIL's Bakery":["Gail's"], "Caffè Nero":['Café Nero'], 'Co-op Food':['Co-op'],
    'Post Office':['Post Office Ltd'], 'Marks & Spencer':['M&S','Marks and Spencer'], 'HSBC UK':['HSBC'],
    'NatWest':['National Westminster Bank'], 'Lloyds Bank':['Lloyds'], 'Three':['3 Store'],
    'Tesco Express':['Tesco Metro'], "Rosa's Thai Cafe":["Rosa's Thai"], 'Simmons Bars':['Simmons'],
    'Underground':['London Underground'], 'The Gym':['The Gym Group'], 'The Tanning Shop':['Tanning Shop'],
    'PAUL':['Paul'], 'Blank Street Coffee':['Blank Street'], 'Wasabi':['Wasabi Sushi & Bento'],
    'Boots Opticians':['Boots Optician'], 'Foxtons':['Foxtons Estate Agents'],
    'Honest Burgers':['Honest Burger'], 'Royal Trinity Hospice':['Trinity Hospice'],
    'Adam Grooming Atelier':['Adam Grooming'], 'The Z Hotel':['The Z Hotel Gloucester Place'],
}


def norm(text):
    # The jewellery shop e&e and the phone network EE are neighbours in central London.
    if text.casefold().strip()=='e&e':
        return 'eande'
    return re.sub('[^a-z0-9]', '', unicodedata.normalize('NFKD', text.casefold()))


def rules(names):
    result = {}
    for line in (HERE/'styles.txt').read_text().splitlines():
        if not line or line.startswith('#'):
            continue
        params, labels = line.split(':', 1)
        bg, ink, frame, face, weight, lit, blade, shade = params.split()
        for name in labels.split('|'):
            owner, _, label = name.partition('=')
            names[norm(owner)] = owner
            result[norm(owner)] = (bg, ink, frame, face, weight, lit, blade, shade, label or owner)
    return result


def template(name, kind, style):
    bg, ink, frame, face, weight, lit, blade, shade, label = style
    board = '#'+bg
    ink = '#'+ink
    frame = board if frame == '-' else '#'+frame
    material = 'timber' if lit == 'spot' or kind == 'pub' else 'metal'
    sign_type = dict(box='box', halo='halo', neon='neon', none='painted').get(lit, 'raised')
    sign = dict(text=label, x0=.45, x1=5.55, y0=2.91, y1=3.42, colour=ink, face=face,
                weight=weight, kind=sign_type, caps=label.isupper(), lit=lit in ('neon','face'))
    shop = dict(name=name, kind=kind, x0=0, x1=6, frame=frame, frameMaterial=material,
                glass='small-panes' if kind=='pub' else 'bays' if material=='timber' else 'full',
                fascia=dict(y0=2.75, y1=3.6, colour=board, material=material, signs=[sign]))
    if shade != '-':
        shop['awning'] = dict(x0=.12, x1=5.88, y=2.75, out=1.1, kind='sloped', colour='#'+shade)
    b = dict(name=name, shop=shop, lit=lit)
    if blade != '-':
        b['blade'] = dict(shape=blade, colour=board, lit=lit)
    if name in OPERATORS:
        b['operator'] = True
    return b


def compile_brands():
    names = {}
    styles = rules(names)
    rows = json.loads((DATA/'osm.json').read_text())
    counts = Counter(r['brand'] for r in rows if r['brand'])
    # Some chains are mapped with just a name, or with the brand on only one branch.
    # Require a reviewed style as well. Several unrelated pubs are called The Ship.
    sites = defaultdict(set)
    for r in rows:
        name = norm(r['name'])
        if name and name in styles:
            sites[name].add(tuple(round(v/15) for v in r['p']))
    extras = set(EXTRA.split('|'))
    tagged = {norm(name) for name,n in counts.items() if n>=3}
    groups = defaultdict(list)
    for r in rows:
        if r['brand'] and counts[r['brand']] >= 3:
            groups[r['brand']].append(r)
        elif r['name'] in extras:
            groups[r['name']].append(r)
        else:
            key = norm(r['name'])
            if key not in tagged and len(sites.get(key, ())) >= 3:
                groups[names[key]].append(r)
    for n in ['Underground','Bus Stop','Post Office']:
        groups[n]
    aliases, brands = {}, {}
    for name, entries in sorted(groups.items()):
        ident = norm(name)
        if not ident:
            continue
        kind = Counter(KIND.get(r['type'], 'shop') for r in entries).most_common(1)[0][0] if entries else 'station'
        style = styles.get(ident)
        if not style:
            # An unmapped livery has only a wordmark. Let the street generator supply the remaining details.
            brand = dict(name=name, shop=dict(x0=0,x1=6,name=name,kind=kind), lit='none')
        else:
            brand = template(name, kind, style)
        brands[ident] = brand
        aliases[ident] = ident
        for a in ALIAS.get(name, []):
            aliases[norm(a)] = ident
    for r in rows:
        ident = norm(r['brand'])
        if ident in brands and r['name'] and not brands[ident].get('operator') and norm(r['name']).startswith(ident) and len(ident) > 3:
            aliases.setdefault(norm(r['name']), ident)
    return dict(v=1, hide=json.loads(Path('content/brands.json').read_text())['hide'], brands=brands, aliases=aliases)


if __name__ == '__main__':
    doc = compile_brands()
    print(len(doc['brands']), 'brands, still to style:')
    print('|'.join(b['name'] for b in doc['brands'].values() if not b['shop'].get('fascia')))
    (DATA/'brands.json').write_text(json.dumps(doc, ensure_ascii=False))
