"""Prepare the reviewed, openly licensed versions of marks from Wikimedia Commons."""
from hashlib import sha256
import json
from pathlib import Path
import re
from xml.etree import ElementTree
from xml.sax.saxutils import quoteattr

import numpy as np
from PIL import Image
import requests

from sources import HEADERS, DATA

OPEN = json.loads(Path(__file__).with_name('open.json').read_text())


def prepare(ident, target):
    info = OPEN[ident]
    ext = Path(info['url']).suffix
    source = DATA/'commons'/(ident+ext)
    source.parent.mkdir(exist_ok=True)
    if not source.exists():
        response = requests.get(info['url'], headers=HEADERS, timeout=25)
        response.raise_for_status()
        source.write_bytes(response.content)
    if sha256(source.read_bytes()).hexdigest() != info['sha256']:
        raise ValueError('Review the changed artwork and terms for '+ident)
    target.mkdir(exist_ok=True)
    dest = target/source.name
    if ident=='burberry':
        root = ElementTree.parse(source).getroot()
        # Keep only the single original path. No links, foreign objects or XML metadata.
        d = root[0].get('d')
        assert len(root)==1 and root[0].tag.endswith('path') and re.fullmatch('[MmZzLlHhVvCcSsQqTtAaEe0-9+.,\\s-]+', d)
        dest.write_text('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="115" viewBox="0 0 600 115">'
                        '<title>Burberry</title><path d='+quoteattr(d)+'/></svg>\n')
    elif ident=='breitling':
        # Recover transparent antialiased edges from two flat inks on a white ground.
        rgb = np.array(Image.open(source).convert('RGB'), dtype='f')
        pigments = np.float32([[7,33,63],[255,199,40]])
        v = pigments-255
        alpha = np.clip((rgb-255) @ v.T / (v*v).sum(1), 0, 1)
        fit = 255+alpha[...,None]*v
        nearest = ((fit-rgb[:,:,None])**2).sum(-1).argmin(-1)
        a = np.take_along_axis(alpha, nearest[...,None], axis=2)
        rgba = np.concatenate([pigments[nearest], a*255], axis=2)
        im = Image.fromarray(np.uint8(rgba.round()))
        im.crop(im.getbbox()).save(dest, optimize=True)
    else:
        raise ValueError('Missing sign preparation for '+ident)
    return dest
