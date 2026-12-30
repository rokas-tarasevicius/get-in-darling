"""Pack CC0 street panoramas for the vehicle workshop.
python3 stage.py out-dir name=light.hdr[,photograph.jpg][@gain] ...

Light L is stored as L/(1+L) with a 2.2 gamma, so a WebP keeps lamps far brighter than white.
The light comes from the 4k file. The 8k photograph of the same place, a few megabytes, only
lends its fine detail: each of its pixels is compared with its own surroundings."""
from pathlib import Path
import sys
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None


def radiance(path):
    data = Path(path).read_bytes()
    head = data.index(b'\n\n') + 2
    end = data.index(b'\n', head)
    _, h, _, w = data[head:end].split()
    h, w, i = int(h), int(w), end + 1
    rows = np.empty((h, 4, w), np.uint8)
    for y in range(h):
        i += 4
        for c in range(4):
            row, x = rows[y, c], 0
            while x < w:
                n = data[i]
                if n > 128:
                    row[x:x + n - 128] = data[i + 1]
                    x, i = x + n - 128, i + 2
                else:
                    row[x:x + n] = np.frombuffer(data, np.uint8, n, i + 1)
                    x, i = x + n, i + 1 + n
    rgbe = rows.transpose(0, 2, 1).astype(np.float32)
    return rgbe[..., :3] * np.exp2(rgbe[..., 3:] - 136)


def resize(a, size):
    """Float image resized channel by channel."""
    return np.stack([np.asarray(Image.fromarray(a[..., c].astype(np.float32)).resize(size, Image.Resampling.BICUBIC)) for c in range(3)], -1)


def sharpen(code, photo):
    """Bring a 4k picture to 8k with the photograph's own fine detail. Works on display values."""
    p = Image.open(photo).convert('RGB')
    w, h = p.size
    small = np.asarray(p.resize((code.shape[1], code.shape[0]), Image.Resampling.BOX)).astype(np.float32) / 255
    out = np.empty((h, w, 3), np.float32)
    for c in range(3):
        band = Image.fromarray(small[..., c]).resize((w, h), Image.Resampling.BICUBIC)
        fine = np.asarray(p.getchannel(c)).astype(np.float32) / 255 - np.asarray(band)
        out[..., c] = np.asarray(Image.fromarray(code[..., c]).resize((w, h), Image.Resampling.BICUBIC)) + fine
    return out


if __name__ == '__main__':
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for item in sys.argv[2:]:
        name, src = item.split('=')
        src, _, gain = src.partition('@')
        src, _, photo = src.partition(',')
        light = radiance(src)
        grey = float(np.exp(np.log(light.mean(2) + 1e-4).mean()))
        light *= float(gain or 1) * .18 / grey
        peak = light.reshape(-1, 3).max(0)
        code = ((light / (1 + light)) ** (1 / 2.2)).astype(np.float32)
        if photo:
            code = sharpen(code, photo)
        Image.fromarray((code * 255 + .5).clip(0, 255).astype(np.uint8)).save(out / f'{name}.webp', quality=80, method=5)
        print(name, code.shape, 'log mean', round(grey, 4), 'peak', peak.round(1), (out / f'{name}.webp').stat().st_size, flush=True)
