"""Decides whether a take is right, and which of several right ones is the liveliest. No model here: it reads what the stages measured.

A fault means it cannot be used if there is anything better. A doubt costs a little, and some doubts are worth another try (`worth_another`).
What it cannot judge: whether a joke lands, whether an accent convinces a Londoner, whether you believe the tears.
"""
import re

import numpy as np

import sound
from listen import SMALL, compare, words

# How close a take must be to the character's own clip. Feeling changes a voice, so the bar moves. Two strangers are at 0.2 on average.
SAME, STRONG = 0.60, 0.48
CALM = ('neutral', 'happy', 'sad', 'smug', 'flirt', 'tired', 'high', 'sick')
SPEECH = (*CALM, 'scared', 'shocked')  # enough of a speaking voice left to hear where they are from
SLOW = ('sad', 'tired', 'whisper', 'asleep', 'cry')  # here a tune that jumps about is not a sign of life
STILL = re.compile(r'\b(?:flat|deadpan|straight-faced|level|grave|solemn|quiet|small|soft|softer|still|low|slow|slowly|precise|exact|plain|gentle|tender|hushed|calm|dry|stately|matter of fact|simple|simply|tiny)\b')  # nor when the note asks for this
SIGHS = {'hi', 'high', 'hey', 'aye', 'ay', 'eye', 'i', 'a', 'who', 'hair', 'her', 'yes', 'so'}
TRY_AGAIN = ('no ', 'spoken', 'flat', 'a hole', 'noisy', 'sounds')


def judge(take, x, sr, line):
    """`take`: what the stages said about it. `line`: {text, act, note, lead, mood, print, others, foreign, hz, reads}. Fills in and returns `take`.
    `reads` is where the voice is from, as accent.py hears it: in the clip here, in the take there. Both may be missing.
    `lead` is the mood that leads (for #angry #whisper, the whisper) and `mood` is what direction.py says about it."""
    mood, lead, faults, doubts = line['mood'], line['lead'], [], []
    letters = sum(c.isalpha() for c in line['text']) if line.get('foreign') else len(''.join(words(line['text'])))
    a, b, _ = sound.speech_range(x, sr)
    length = (b - a) / sr
    level = sound.frames(x, sr)

    if not take['finished']:
        faults.append('never stopped')
    if not line.get('foreign'):
        for kind, want, got in compare(line['text'], take['text']):
            if kind == 'added' and got in SIGHS and words(take['text'])[:1] == [got] and (line.get('act') or '').startswith('['):
                continue  # a sigh, as a transcriber writes it
            if kind in SMALL:
                doubts.append(f'"{want}" sounded like "{got}"' if got else f'swallowed "{want}"')
            else:
                faults.append({'wrong': f'said "{got}" for "{want}"', 'missing': f'left out "{want}"', 'added': f'added "{got}"'}[kind])
        if len(re.findall(r'\b(?:ha|heh|hee|huh|uh|oh|ah)', take['text'].lower())) > 14:
            faults.append('laughed for ever')
    pace = length / max(4, letters)
    if pace > 0.20 * mood.slow + 1.2 / max(4, letters):
        faults.append(f'dragged out to {length:.1f}s')
    if pace < 0.030:
        faults.append(f'rushed in {length:.1f}s')
    silence = max([p[1] for p in sound.pauses(x[a:b], sr)] or [0])
    if silence > 2.2 * max(1, mood.pause):
        doubts.append(f'a hole of {silence:.1f}s')
    if (np.abs(x) > 0.995).mean() > 0.0005:
        faults.append('clipped')
    if len(level) > 30 and np.percentile(level, 2) > np.percentile(level, 95) - 24 and length > 1.5:
        doubts.append('noisy background')

    life = sound.prosody(x[a:b], sr)
    close = float(np.dot(take['print'], line['print'])) if length > 0.6 else 1.0
    rival, who = max(((float(np.dot(take['print'], p)), who) for who, p in line.get('others', {}).items()), default=(0, ''))
    turn = 12 * np.log2(life['hz'] / line['hz']) if life['hz'] and line.get('hz') else 0
    if close < (SAME if lead in CALM else STRONG) - (0.12 if length < 1.6 else 0):
        faults.append(f'does not sound like them ({close:.2f})')
    elif lead in CALM and abs(turn) > 7:
        faults.append(f'does not sound like them ({turn:+.0f} semitones)')
    elif lead != 'whisper' and rival > close + 0.03:  # without a larynx everybody is much alike
        doubts.append(f'sounds more like {who} ({rival:.2f} against {close:.2f})')

    away = 0  # the actor's home is America, and that is where an accent slips to
    if take.get('reads') and line.get('reads'):
        here, home = take['reads'], max(line['reads'], key=line['reads'].get)
        slip = here.get('american', 0) - max(0, line['reads'].get('american', 0))
        away = max(0, slip) + 0.5 * max(0, line['reads'][home] - here.get(home, 0))
        if slip > 0.45 and length > 1.8:
            doubts.append('sounds American')

    sounds = take['sounds']  # None: nobody listened, for want of Apple's tools
    heard = max([(sounds or {}).get(k, 0) for k in mood.listen] or [0])
    if lead == 'whisper' and life['voiced'] > 0.45:
        doubts.append('spoken, not whispered')
    if lead in ('laugh', 'cry') and sounds is not None and heard < 0.12:
        doubts.append({'laugh': 'no laugh heard', 'cry': 'no crying heard'}[lead])
    if lead != 'whisper' and letters > 25 and life['voiced'] > 0.3 and life['span'] < 3:
        doubts.append('flat')

    tune = 0.5 if lead in SLOW else 0.8 if STILL.search(line.get('note') or '') else 2
    acting = 3 * min(heard, 0.7) + tune * min(life['span'], 16) / 16 + min(float(np.std(level[level > level.max() - 40])), 14) / 14
    if lead in CALM:  # a bass who squeaks is still himself to a voice print, but not to us
        acting -= 0.25 * max(0, abs(turn) - 2.5)
    if lead in ('shout', 'angry'):
        acting += float(np.clip(turn, -4, 8)) / 5
    if lead in SLOW:
        acting += min(pace / 0.12, 1.5)
    if lead in ('laugh', 'cry'):  # enough is enough
        acting -= 0.3 * max(0, length - 2 - 0.11 * letters)
    take.update(faults=faults, doubts=doubts, same=round(close, 2), heard=round(heard, 2), hz=life['hz'], span=life['span'], seconds=round(length, 2), score=round(acting + 2 * min(close, 0.8) - 1.5 * away - 0.6 * len(doubts), 2))
    return take


def best(takes):
    """The liveliest of those with the fewest faults: no amount of acting makes up for a wrong word."""
    return max(takes, key=lambda t: (-len(t['faults']), t['score']))


def worth_another(take):
    return bool(take['faults']) or any(d.startswith(TRY_AGAIN) for d in take['doubts'])
