"""Sample before looking at coverage or quality. Unseen fronts count too."""
import json
from pathlib import Path
import random
import sys

from PIL import Image, ImageDraw

from deliver import key
from report import panel
from zone import write

SEED = 20261224


def proof(out, mapfile):
    street = json.loads(mapfile.read_bytes())
    folder = out/'proof-kensington'
    folder.mkdir(exist_ok=True)
    sample = random.Random(SEED).sample(street['fronts'],20)
    credits = []
    for page in range(2):
        sheet = Image.new('RGB',(1740,1700),'#17191b')
        for j,f in enumerate(sample[page*10:page*10+10]):
            n = page*10+j+1
            photo = out/key(f)
            x,y = j%2*870,j//2*340
            entry = dict(n=n,key=key(f),shops=f['shops'],pictures=[])
            if (photo/'meta.json').exists():
                m = json.loads((photo/'meta.json').read_bytes())
                entry.update(quality=m['quality'],pictures=m['pictures'],changes=m['changes'])
                sheet.paste(panel(photo,m,n),(x,y))
            else:
                ImageDraw.Draw(sheet).text((x+10,y+10),f'{n:02d} {key(f)} missing')
            credits.append(entry)
        sheet.save(folder/f'page{page+1}.jpg',quality=94)
    write(folder/'credits.json',dict(seed=SEED,street=street['name'],population=len(street['fronts']),
                                     licence='CC BY-SA 4.0',sample=credits))


if __name__ == '__main__':
    path = Path(sys.argv[1])/'photos'
    proof(path,path/'survey/maps'/(sys.argv[2]+'.json'))
