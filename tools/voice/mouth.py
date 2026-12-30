"""Mouth movement for the 3D passengers, from the timed words and the loudness of a finished line.

Four shapes, the ones the faces in src/view/people know: a = aa (open), e = ee (spread), o = oh (round), p = press (lips shut).
A line is stored as a short string of moves, each a letter and a number of 1/50 seconds: "-6A4e3p2".
A dash is a closed, resting mouth. A capital is a strong move. src/contracts/voice.ts reads it back.
"""
import re

import numpy as np

STEP = 0.02
# Spelling to shapes, first match wins. English spelling is mad, but a mirror 12 cm wide forgives a lot.
RULES = [(re.compile(p), s) for p, s in [
    (r'(?:tion|sion|cious|tious)', 'eo'), (r'eigh|aigh', 'e'), (r'igh', 'ae'), (r'ough', 'o'), (r'augh', 'o'),
    (r'ph|mb$|[mbpfv]+', 'p'), (r'(?:wh|qu|w)', 'o'), (r'oo|ew|ue$|oe', 'o'), (r'ow|ou', 'ao'), (r'oi|oy', 'oe'), (r'oa', 'o'),
    (r'ee|ea|ie|ei|ey', 'e'), (r'ai|ay', 'e'), (r'au|aw|or', 'o'), (r'ar|ah', 'a'), (r'er|ir|ur', 'o'),
    (r'a(?=[^aeiou\W]e)', 'e'), (r'i(?=[^aeiou\W]e)', 'ae'), (r'o(?=[^aeiou\W]e)', 'o'), (r'u(?=[^aeiou\W]e)', 'o'),
    (r'(?<=[aeiouy][^aeiou])e$|(?<=[aeiouy][^aeiou][^aeiou])e$', ''), (r'(?<=^[^aeiou])y$', 'ae'), (r'(?<=^[^aeiou][^aeiou])y$', 'ae'),
    (r'a', 'a'), (r'[eiy]', 'e'), (r'o', 'o'), (r'u', 'a'), (r'sh|ch|j|r', 'o'), (r'th|[tdnlszckgx]+', '.'), (r'.', ''),
]]
LENGTH = {'a': 1.5, 'e': 1.2, 'o': 1.3, 'p': 0.8, '.': 0.5}


def shapes(word):
    word, out, i = re.sub(r"[^a-z]", '', word.lower()), '', 0
    while i < len(word):
        for rule, made in RULES:
            m = rule.match(word, i)
            if m and m.end() > i:
                out, i = out + made, m.end()
                break
        else:
            i += 1
    return out if out.strip('.') else 'e'


def track(words, x, sr):
    """`words` is [(word, start, end)] in seconds; `x` the finished audio they belong to."""
    steps = int(np.ceil(len(x) / sr / STEP))
    size = int(sr * STEP)
    loud = np.sqrt((np.pad(x, (0, steps * size - len(x) if steps * size > len(x) else 0))[: steps * size].reshape(steps, size) ** 2).mean(1))
    loud = loud / max(np.percentile(loud, 95), 1e-6)
    row = ['-'] * steps
    for word, start, end in words:
        plan = shapes(word)
        a, b = int(start / STEP), min(steps, max(int(end / STEP), int(start / STEP) + len(plan)))
        edges = a + np.round(np.cumsum([0, *(LENGTH[s] for s in plan)]) / sum(LENGTH[s] for s in plan) * (b - a)).astype(int)
        for s, i, j in zip(plan, edges, edges[1:]):
            for k in range(i, min(j, steps)):
                row[k] = s
    covered = any(c != '-' for c in row)
    for k in range(steps):
        if loud[k] < 0.07:
            row[k] = 'p' if row[k] == 'p' else '-'
        elif row[k] == '-' and loud[k] > (0.25 if covered else 0.12):
            row[k] = 'a'  # a laugh, a sob, a gasp: sound with no word on it
        elif row[k] == '.':
            row[k] = 'e' if loud[k] > 0.25 else '-'
    runs, k = [], 0
    while k < steps:
        j = k
        while j < steps and row[j] == row[k]:
            j += 1
        if j - k == 1 and runs and j < steps:  # a single step is a twitch, not a shape
            runs[-1][1] += 1
        elif runs and runs[-1][0] == row[k]:
            runs[-1][1] += j - k
        else:
            runs.append([row[k], j - k])
        k = j
    out, k = '', 0
    for shape, n in runs:  # one strength for the whole of a shape, or a held vowel would flutter
        out += (shape.upper() if shape in 'aeo' and loud[k: k + n].mean() > 0.5 else shape) + str(n)
        k += n
    return re.sub(r'-\d+$', '', out)
