"""The list of sounds. Every sound is a function with a name; `build.py` runs them, encodes them and writes the manifest."""
import numpy as np

SOUNDS = {}


def shot(name, **o):
    """A sound that plays once. The function returns the samples."""
    return _reg(name, dict(o, kind='shot'))


def loop(name, **o):
    """A sound that goes round for ever. The function returns exactly one turn."""
    return _reg(name, dict(o, kind='loop'))


def hold(name, **o):
    """Starts, holds for as long as it is wanted, then lets go. The function returns (samples, loop start, loop end) in seconds."""
    return _reg(name, dict(o, kind='hold'))


def _reg(name, o):
    def wrap(fn):
        assert name not in SOUNDS, name
        SOUNDS[name] = dict(o, fn=fn, module=fn.__module__)
        return fn
    return wrap


def many(kind, base, n, **o):
    """`n` takes of one sound, so it never repeats exactly: base-1, base-2, ... The function gets the take number, from 0."""
    def wrap(fn):
        for i in range(n):
            _reg(f'{base}-{i + 1}', dict(o, kind=kind))(lambda i=i: fn(i))
            SOUNDS[f'{base}-{i + 1}']['module'] = fn.__module__
        return fn
    return wrap


def stereo(x):
    return x if x.ndim == 2 else np.stack([x, x], 1)
