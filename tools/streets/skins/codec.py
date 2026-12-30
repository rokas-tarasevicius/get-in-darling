"""Basis Universal pages. The file of a page holds its sharpest level alone; its half holds all the softer ones, so no pixel is sent twice."""
import os
from pathlib import Path
import struct
import subprocess
import tempfile

from PIL import Image

from bench import WORK

PAGE = 2048
PAD = 8
INNER = PAGE-2*PAD
CODEC = Path(os.environ.get('BASISU',WORK/'bin/basisu'))
MAGIC = b'\xabKTX 20\xbb\r\n\x1a\n'


def verify(path,size,kind,alone=False):
    with path.open('rb') as fp:
        header=fp.read(80)
        if not header.startswith(MAGIC):raise ValueError('Expected KTX2')
        fmt,_,width,height,depth,layers,faces,levels,scheme=struct.unpack_from('<9I',header,12)
        if (fmt,width,height,depth,layers,faces,levels,scheme)!=(0,size,size,0,0,1,1 if alone else size.bit_length()-6,1 if kind=='etc1s' else 2):
            raise ValueError('Wrong encoding, resolution or mip levels')
        offset,length=struct.unpack_from('<II',header,48)
        fp.seek(offset)
        dfd=fp.read(length)
        if dfd[14]!=2:raise ValueError('Expected sRGB')
        fp.seek(80)
        file_size=path.stat().st_size
        for _ in range(levels):
            start,n,_=struct.unpack('<QQQ',fp.read(24))
            if n<1 or start+n>file_size:raise ValueError('Truncated page')
        return file_size


def encode(pic,path,kind,alone=False):
    if kind not in ('etc1s','uastc'):raise ValueError('Unknown codec')
    if pic.size not in ((PAGE,PAGE),(PAGE//2,PAGE//2)):raise ValueError('Expected full or half page')
    path.parent.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory(dir=WORK) as tmp:
        source=Path(tmp)/'source.png'
        output=Path(tmp)/'page.ktx2'
        pic.convert('RGB').save(source,compress_level=1)
        args=['-ktx2',*([] if alone else ['-mipmap','-mip_smallest','64']),'-max_threads',str(min(4,int(os.environ.get('BASIS_THREADS','4')))),'-no_alpha']
        if kind=='etc1s':
            # Compared side by side at twice the size on the screen: 208 cannot be told from 255 and weighs a tenth less; below 128 thin letters fray.
            args+=['-q','208','-comp_level','2']
        else:
            args+=['-uastc','-uastc_level','2','-uastc_rdo_l','1.5','-uastc_rdo_m','-ktx2_zstandard_level','12']
        run=subprocess.run([CODEC,*args,'-file',source,'-output_file',output],capture_output=True,timeout=500)
        if run.returncode:raise RuntimeError(f'BasisU failed ({run.returncode})')
        n=verify(output,pic.width,kind,alone)
        path.write_bytes(output.read_bytes())
        return n


def pair(pic,path,half,kind):
    return [encode(pic,path,kind,alone=True),encode(pic.resize((PAGE//2,PAGE//2),Image.Resampling.LANCZOS),half,kind)]
