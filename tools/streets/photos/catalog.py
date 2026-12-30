"""Build a compact, reusable catalogue from the computed imagery tile export."""
import gzip
import json
from pathlib import Path
import sys

import numpy as np
from pyproj import Transformer


grid = Transformer.from_crs(4326, 27700, always_xy=True)
columns = [('id', 'i8'), ('x', 'f8'), ('z', 'f8'), ('time', 'i8'),
           ('angle', 'f4'), ('pano', '?'), ('quality', 'f4'), ('sequence', 'S64')]


def build(root):
    with gzip.open(root / 'mly_zone1.json.gz', 'rt') as stream:
        rows = json.load(stream)
    items = np.array([(r['id'], r['lon'], r['lat'], r['captured_at'], r.get('compass_angle') or 0,
                       r.get('is_pano', False), r.get('quality_score') or .5, r.get('sequence_id') or '')
                      for r in rows], dtype=columns)
    del rows
    east, north = grid.transform(items['x'], items['z'])
    items['x'], items['z'] = east - 530000, 180000 - north
    items = items[np.unique(items['id'], return_index=True)[1]]
    dest = root / 'photos' / 'catalog.npy'
    np.save(dest.with_suffix('.tmp.npy'), items)
    dest.with_suffix('.tmp.npy').replace(dest)
    print(len(items), 'unique cameras,', items['pano'].sum(), 'panoramas')


if __name__ == '__main__':
    build(Path(sys.argv[1]))
