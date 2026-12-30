"""The .blt file: gzip of `BLT1`, u32 header length, JSON header, then packed arrays.

Every array is whole numbers. Values are differenced against the one `stride` places back, folded so small negatives stay small,
and stored low bytes first, then the next bytes. That is what makes coordinates compress. `src/map/blt.ts` reads it back.
Header entry: arrays[name] = [offset, count, bytes per value, stride (0 = not differenced), scale (0 = keep as integers)].
"""
from __future__ import annotations
import gzip, json, struct
import numpy as np


class Blt:
    def __init__(self, **meta): self.meta, self.arrays, self.data, self.at = meta, {}, [], 0

    def add(self, name, values, stride=0, scale=0.0):
        v = np.asarray(values)
        if v.size == 0: self.arrays[name] = [self.at, 0, 1, 0, scale]; return self
        v = np.round(v.astype(np.float64).ravel() / scale).astype(np.int64) if scale else v.astype(np.int64).ravel()
        if stride:
            d = v.copy(); d[stride:] = v[stride:] - v[:-stride]; v = d
        z = ((v << 1) ^ (v >> 63)).astype(np.uint64); m = int(z.max()); w = 1 if m < 256 else 2 if m < 65536 else 3 if m < 1 << 24 else 4
        assert m < 1 << 32, name
        b = b"".join(((z >> np.uint64(8 * k)) & np.uint64(255)).astype(np.uint8).tobytes() for k in range(w))
        self.arrays[name] = [self.at, int(v.size), w, stride, scale]; self.data.append(b); self.at += len(b)
        return self

    def bytes(self, compact=False) -> bytes:
        h = json.dumps({**self.meta, "arrays": self.arrays}, separators=(",", ":"), ensure_ascii=False).encode()
        raw = b"BLT1" + struct.pack("<I", len(h)) + h + b"".join(self.data)
        if compact:  # the sim is fetched in full at startup
            from imagecodecs import gzip_encode
            return gzip_encode(raw, level=12)
        return gzip.compress(raw, 9, mtime=0)

    def write(self, path, compact=False) -> int:
        b = self.bytes(compact); path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(b); return len(b)
