"""Read a small window of Overture Places via Parquet range requests."""
import io
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor

import pyarrow.parquet as pq
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
from sources import DATA, HEADERS, point, save

RELEASE = '2026-12-16.0'
HOST = 'https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/'
PREFIX = 'release/'+RELEASE+'/theme=places/type=place/'


class Remote(io.RawIOBase):
    def __init__(self, key, size):
        self.key, self.size, self.pos = key, size, 0
        self.session = requests.Session()
        self.session.mount('https://', HTTPAdapter(max_retries=Retry(total=4, backoff_factor=1, status_forcelist=[429, 500, 503])))

    def seekable(self):
        return True

    def readable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, pos, whence=0):
        self.pos = (0, self.pos, self.size)[whence]+pos
        return self.pos

    def read(self, size=-1):
        start = self.pos
        end = self.size if size < 0 else min(self.size, start+size)
        if end <= start:
            return b''
        fn = DATA / f'{self.key.split("/")[-1][:18]}-{start}-{end}.range'
        if not fn.exists():
            res = self.session.get(HOST+self.key, headers={**HEADERS, 'Range': f'bytes={start}-{end-1}'}, timeout=40, stream=True)
            if res.status_code != 206 or len(res.content) != end-start:
                raise IOError('No byte range')
            fn.write_bytes(res.content)
        self.pos = end
        return fn.read_bytes()


def select(obj):
    key, size = obj
    raw = Remote(key, int(size))
    table = pq.ParquetFile(raw)
    meta = table.metadata
    groups = []
    for i in range(meta.num_row_groups):
        row = meta.row_group(i)
        stats = {c.path_in_schema: c.statistics for c in (row.column(j) for j in range(row.num_columns)) if c.path_in_schema.startswith('bbox.')}
        if (stats['bbox.xmin'].min < -.04 and stats['bbox.xmax'].max > -.22 and
                stats['bbox.ymin'].min < 51.56 and stats['bbox.ymax'].max > 51.46):
            groups.append(i)
    if groups:
        print(key.split('/')[-1][:10], groups, table.schema_arrow.names, flush=True)
    if 'index' in sys.argv:
        return []
    out = []
    for i in groups:
        subset = table.read_row_group(i, columns=['bbox', 'names.primary', 'id', 'operating_status',
                                                'confidence', 'basic_category', 'addresses', 'sources'], use_threads=False)
        for j, box in enumerate(subset['bbox'].to_pylist()):
            p = point(box['xmin'], box['ymin'])
            if p:
                r = subset.slice(j, 1).to_pylist()[0]
                if r.get('operating_status') == 'permanently_closed' or not r['names']:
                    continue
                out.append(dict(id=r['id'], p=p, name=r['names']['primary'], confidence=r.get('confidence'),
                                type=r.get('basic_category'), date=RELEASE.split('.')[0],
                                address=((r['addresses'] or [{}])[0].get('freeform') or ''),
                                sources=sorted({s['dataset'] for s in r['sources']})))
    return out


if __name__ == '__main__':
    response = requests.get(HOST, params={'list-type': 2, 'prefix': PREFIX}, headers=HEADERS, timeout=30)
    response.raise_for_status()
    objects = re.findall(r'<Key>(.*?)</Key>.*?<Size>(\d+)</Size>', response.text)
    assert objects and '<IsTruncated>false' in response.text
    with ThreadPoolExecutor(3) as pool:
        rows = sum(pool.map(select, objects), [])
    if 'index' not in sys.argv:
        save('overture', rows)
