"""Contact prints for checking names, registration and cuts. Never published."""
import json
import sys
from PIL import Image, ImageDraw
from sources import DATA
from streets import FIRST

def sheets(n):
    rows = json.loads((DATA/'streets.json').read_text())
    selected = [(i, f) for i, f in enumerate(rows) if f.get('street') == FIRST[n] and f['priority']==0 and f['length'] >= 1.8]
    cols, height, width = 3, 153, 480
    out = Image.new('RGB', (cols*width, ((len(selected)+cols-1)//cols)*height), '#131313')
    draw = ImageDraw.Draw(out)
    for j, (i, f) in enumerate(selected):
        path = DATA/'views'/f"{f['building']}_{f['edge']}.jpg"
        x, y = j%cols*width, j//cols*height
        if path.exists():
            im = Image.open(path)
            im.thumbnail((width-2, height-20))
            out.paste(im, (x, y))
            pad = round(im.height*1.5/3.5)
            for xx in [x+pad, x+im.width-pad]:
                draw.line((xx, y, xx, y+im.height-1), fill='#f32424', width=1)
        names = ' | '.join(s['name'] for s in f['shops'])
        draw.text((x+2, y+height-19), f"{i}  {f['length']:.1f}m   {names}"[:78], fill='#ffc746', font_size=13)
    for i, y in enumerate(range(0, out.height, height*8)):
        out.crop((0, y, out.width, min(y+height*8, out.height))).save(DATA/f'sheet{n}-{i}.jpg', quality=90)

if __name__ == '__main__':
    for arg in sys.argv[1:]:
        sheets(int(arg))
