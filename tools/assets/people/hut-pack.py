"""Packs the pictures `hut.mjs` has drawn: the room, a cut-out for everybody on the benches and a small face, and where each cut-out belongs in the room.

    python3 tools/assets/people/hut-pack.py <folder with the PNGs>
"""
import json, sys
from pathlib import Path
from PIL import Image

SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parents[3] / 'src/ui/screens/hut'
W, H = 1480, 1080
OUT.mkdir(parents=True, exist_ok=True)
Image.open(SRC / 'room.png').convert('RGB').resize((W, H), Image.LANCZOS).save(OUT.parent / 'shelter.webp', quality=74, method=6)
seats = json.loads((SRC / 'seats.json').read_text())
places = json.loads((OUT / 'places.json').read_text()) if (OUT / 'places.json').exists() else {}
for f in sorted(SRC.glob('*-seat.png')):
    who = f.stem.removesuffix('-seat')
    if who not in seats: continue
    im = Image.open(f).convert('RGBA')
    # Work with the colour already multiplied by how solid it is, or the rim takes on the black behind it.
    im = im.convert('RGBa').resize((W, H), Image.LANCZOS).convert('RGBA'); x0, y0, x1, y1 = im.getbbox()
    im.crop((x0, y0, x1, y1)).save(OUT / f'{who}.webp', quality=78, method=6, alpha_quality=90)
    places[who] = [seats[who]] + [round(100 * v, 2) for v in (x0 / W, y0 / H, (x1 - x0) / W, (y1 - y0) / H)]
    Image.open(SRC / f'{who}-face.png').convert('RGB').resize((192, 192), Image.LANCZOS).save(OUT / f'{who}-face.webp', quality=76, method=6)
(OUT / 'places.json').write_text('{\n' + ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in sorted(places.items())) + '\n}\n')
print(len(places), 'people,', sum(p.stat().st_size for p in OUT.iterdir()) // 1024, 'KB, the room', (OUT.parent / 'shelter.webp').stat().st_size // 1024, 'KB')
