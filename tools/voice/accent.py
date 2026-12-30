"""Which accent does a voice have? A small reader on top of Whisper's encoder, for choosing castings. It runs only then, and only if
OpenAI's Whisper large-v3-turbo is already on this Mac (~/.cache/whisper); without it, castings are chosen without reading the accent.

`accent.npz` holds what it learned from 195 real speakers in VCTK (CC BY 4.0) and OpenSLR 83 (CC BY-SA 4.0). On speakers it had never
heard it is right 84% of the time over seven accents. It tells Scottish from Irish from southern English, and it hears American at once,
which is where these models drift. It cannot tell Scouse, Yorkshire or cockney apart: that takes a person.
"""
import pickle
import zipfile
from collections import OrderedDict
from pathlib import Path

import numpy as np

WHISPER = Path.home() / '.cache/whisper/large-v3-turbo.pt'
LAYER = 24


class _Tensors(pickle.Unpickler):
    """Reads a torch checkpoint without torch, and refuses anything in it that is not a plain tensor."""

    def __init__(self, file, archive, root):
        super().__init__(file)
        self.archive, self.root = archive, root

    def find_class(self, module, name):
        known = {('collections', 'OrderedDict'): OrderedDict, ('torch', 'HalfStorage'): np.float16, ('torch._utils', '_rebuild_tensor_v2'): self.tensor}
        if (module, name) not in known:
            raise pickle.UnpicklingError(f'{module}.{name} has no business in a checkpoint')
        return known[module, name]

    def persistent_load(self, pid):
        return np.frombuffer(self.archive.read(f'{self.root}/data/{pid[2]}'), dtype=pid[1])

    @staticmethod
    def tensor(storage, offset, size, stride, *_):
        return np.ascontiguousarray(np.lib.stride_tricks.as_strided(storage[offset:], size, [s * storage.itemsize for s in stride]))


class Reader:
    def __init__(self):
        import mlx.core as mx
        from mlx_audio.stt.models.whisper.whisper import AudioEncoder
        with zipfile.ZipFile(WHISPER) as z:
            root = z.namelist()[0].split('/')[0]
            blob = _Tensors(z.open(f'{root}/data.pkl'), z, root).load()
        d, weights = blob['dims'], []
        self.mels = d['n_mels']
        self.net = AudioEncoder(d['n_mels'], d['n_audio_ctx'], d['n_audio_state'], d['n_audio_head'], LAYER, mx.float16)
        for k, v in blob['model_state_dict'].items():
            if k.startswith('encoder.') and k != 'encoder.positional_embedding' and not (k.startswith('encoder.blocks.') and int(k.split('.')[2]) >= LAYER):
                k = k[8:].replace('.mlp.0.', '.mlp1.').replace('.mlp.2.', '.mlp2.')
                weights.append((k, mx.array(v.swapaxes(1, 2) if k.startswith('conv') and v.ndim == 3 else v)))
        self.net.load_weights(weights, strict=False)
        mx.eval(self.net.parameters())
        self.head = np.load(Path(__file__).with_name('accent.npz'))

    def read(self, x16k):
        """{'scottish': 0.8, 'irish': 0.2, ...}: higher is surer; the scores add up to about one."""
        import mlx.core as mx
        import mlx.nn as nn
        from mlx_audio.stt.models.whisper.audio import N_FRAMES, log_mel_spectrogram, pad_or_trim
        x16k = x16k[: 14 * 16000]
        mel = pad_or_trim(log_mel_spectrogram(mx.array(x16k / (np.abs(x16k).max() + 1e-6) * 0.7), n_mels=self.mels, padding=480000), N_FRAMES, axis=-2)
        h = nn.gelu(self.net.conv2(nn.gelu(self.net.conv1(mel[None].astype(mx.float16))))) + self.net._positional_embedding
        for block in self.net.blocks:
            h, _, _ = block(h)
        v = np.array(h[0, : max(4, len(x16k) // 320)].astype(mx.float32).mean(0))
        a = self.head
        z = ((v / np.linalg.norm(v) - a['mean']) @ a['basis'] - a['centre']) @ a['whiten']
        return {str(k): round(float(s), 2) for k, s in zip(a['names'], np.append(z, 1.0) @ a['weights'])}
