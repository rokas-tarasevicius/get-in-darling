"""Named poses for a staged landmark. Accessible as gltf.scene.userData.anchors.

Both position and target are model-local [east, up, south] in metres. The
scene owns these poses so swapping the visible LOD never moves a character.
"""
import json
import os
import struct
from pathlib import Path
from lib import REPO


def anchors(site, frame, marks):
    def vector(point):
        x, y, z, _ = frame @ [*point, 1]
        return [round(float(c), 4) for c in (x, z, -y)]

    # Keep the kit's glTF and meshopt payload intact. The new JSON chunk is
    # padded separately and the byte offsets in bufferViews are BIN-relative.
    model = Path(os.environ.get('BL_OUT') or REPO / 'public/models/landmarks') / (site.id + '.glb')
    data = model.read_bytes()
    end = 20 + struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:end])
    scene = doc['scenes'][doc.get('scene', 0)]
    scene.setdefault('extras', {})['anchors'] = {
        key: dict(position=vector(p), target=vector(q)) for key, (p, q) in marks.items()
    }
    header = json.dumps(doc, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    body = data[end:]
    model.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 20+len(header)+len(body), len(header), b'JSON') + header + body)
