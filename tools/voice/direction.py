"""How a line is played: the note the actor reads, the sounds written into the line, and which clip of the character it works from.

The actor does what a short, concrete note says ("cracking up at her own joke"), so the best notes are written for one line: they are in notes.json.
A line without one gets the note of its mood, below. It takes a laugh, a sob or a sigh from the letters on its page, not from the note, so those are written out.
"""
import json
import re
from dataclasses import dataclass, field
from pathlib import Path

from listen import number


@dataclass(frozen=True)
class Mood:
    note: str = ''
    clip: str = 'plain'              # `hush` is the plain one with the buzz taken out of the throat
    sounds: str = '{0} {1}'          # {0} is the first sentence, {1} the rest
    pause: float = 0.75              # longest silence we leave inside the line, seconds
    slow: float = 1.2                # how much longer than usual it may take
    listen: tuple = field(default=())  # what macOS should hear in it
    takes: int = 2                   # to choose from at first. A usable sob takes about three tries, a laugh or a whisper two


MOODS = {
    'neutral': Mood('natural, easy, talking to one person'),
    'happy': Mood('bright, delighted, smiling through every word'),
    'laugh': Mood('laughing helplessly, barely able to get the words out', sounds='{0} Ha ha ha! {1}', slow=2.0, takes=4, listen=('laughter', 'giggling', 'chuckle_chortle', 'belly_laugh', 'snicker')),
    'sad': Mood('quiet, trying not to cry', pause=1.1, slow=1.5),
    'cry': Mood('sobbing, voice breaking, fighting to get the words out', sounds='[crying] {0} [crying] {1}', pause=1.1, slow=3.0, takes=6, listen=('crying_sobbing', 'baby_crying')),
    'angry': Mood('furious, spitting the words out', pause=0.6, takes=3, listen=('shout', 'yell', 'screaming', 'battle_cry')),
    'scared': Mood('terrified, voice shaking, short of breath', pause=0.7, slow=1.4),
    'flirt': Mood('low, slow, playful, smiling', pause=0.9, slow=1.4),
    'drunk': Mood('very drunk, slurring, words sliding into each other, losing the thread', pause=1.1, slow=1.8),
    'high': Mood('high as a kite, dreamy, amazed, stretching the words', pause=1.2, slow=1.8),
    'tired': Mood('exhausted, flat, no breath left', sounds='[sigh] {0} {1}', pause=1.1, slow=1.8),
    'smug': Mood('dry, deadpan, terribly pleased with himself', pause=0.9),
    'shocked': Mood('stunned, voice leaping up in disbelief', pause=0.8),
    'whisper': Mood('whispering, right up against your ear', 'hush', pause=0.9, slow=1.5, takes=3, listen=('whispering', 'breathing')),
    'shout': Mood('shouting at the top of the voice across a street', pause=0.6, slow=1.4, takes=3, listen=('shout', 'yell', 'screaming', 'battle_cry')),
    'sick': Mood('about to be sick, weak, clammy, swallowing hard', pause=1.1, slow=1.6),
    'asleep': Mood('falling asleep, mumbling, slower and quieter with every word', pause=1.6, slow=2.2),
}
# {line id: note} or {line id: [note, the line as the actor should read it, which of their voices]}. The last two may be null or left out.
NOTES = json.loads((Path(__file__).parent / 'notes.json').read_text())
# {ride: {person: manner}}, and under '*' how a person is wherever they turn up. For lines without a note of their own: the manner, then the mood.
MANNERS = json.loads((Path(__file__).parent / 'manners.json').read_text())
# Capitals that are meant to be spelled out. Any other word in capitals is somebody shouting.
SPELLED = set('AA AGM AJ BBC CCTV CD DJ DVD DVLA EC EU GP GPS HR ID KC LED MC MOT MP MPS NE NHS NW OK PA PC PIN QC RAC SE SW TV UK US USA VAT WC'.split())

# London's names as Londoners say them. Of 48 tried, heard back in phonetic letters, the actor gets these wrong if it is left to read them.
LOCAL = {'Balham': 'Ballum', 'Beauchamp': 'Beecham', 'Berkeley': 'Barkly', 'Borough': 'Burra', 'Cheyne': 'Chainy', 'Clerkenwell': 'Clarkenwell', 'Deptford': 'Detford', 'Holborn': 'Hoeburn', 'Magaluf': 'Maggaloof',
         'Marylebone': 'Marleybun', 'Plaistow': 'Plahstow', 'Ruislip': 'Rye-slip', 'Southwark': 'Suthuk', 'Walworth': 'Wallworth'}


def aloud(text):
    """For the actor's eyes only: names spelled the way they are said, and figures in words, as Britain says them."""
    text = re.sub(r'\b(?:' + '|'.join(LOCAL) + r')\b', lambda m: LOCAL[m[0]], text)
    text = re.sub(r'\b([A-Z]{1,2})(\d{1,3})\b', lambda m: f'{" ".join(m[1])} {figure(m[2])}', text)       # SE1, the N29
    return capitals(re.sub(r'(?<![\d.,:£])\b\d{1,4}\b(?![.,:]?\d|p\b|%)', lambda m: figure(m[0]), text))


def figure(digits):
    n = int(digits)
    if len(digits) == 4 and (1100 <= n < 2000 or 2010 <= n < 2100):  # a year
        return f'{number(n // 100)} {"hundred" if n % 100 == 0 else "oh " + number(n % 100) if n % 100 < 10 else number(n % 100)}'
    return f'two thousand and {number(n % 1000)}' if 2000 < n < 2010 else number(n)


def capitals(text):
    return re.sub(r'(?:^|(?<=[.!?] ))[a-z]', lambda m: m[0].upper(), text)


def say(text):
    """Subtitles are for reading. This is the same line written for the ear."""
    text = text.replace('’', "'").replace('‘', "'").replace('“', '"').replace('”', '"')
    text = re.sub(r'\(([^()]*)\)', r', \1,', text)                                   # the actor would take brackets for a note
    text = re.sub(r'^\s*(?:—|–|-)+\s*', '', text)                                   # they were cut off, or are picking up a sentence
    text = re.sub(r'\s*(?:—|–|--|(?<=\w)-|(?<=\s)-)\s*$', ' —', text.strip())
    text = re.sub(r'\s*(?:—|–|--|(?<=\s)-(?=\s))\s*(?=\S)', ', ', text)
    text = text.replace('…', '...').replace('"', '').replace('*', '')
    text = re.sub(r'([!?])\s*\.{3,}\s*(?=\w)', r'\1 ', re.sub(r'\.\s*\.{3}\s*(?=\w)', '... ', re.sub(r'^\W*\.{2,}\s*', '', text)))  # a beat between two sentences
    text = re.sub(r"\b(?:[A-Z]{2,}(?:'[A-Z]+)*|I'[A-Z]+)\b", lambda m: m[0] if m[0] in SPELLED else m[0].lower().replace("i'", "I'") if m[0][1] == "'" else m[0].lower(), text)  # it would spell out capitals
    text = capitals(text)
    text = re.sub(r'\s+([,.!?;:])', r'\1', re.sub(r',\s*(?=[,.!?;:])', '', text))
    return re.sub(r'\s+', ' ', text).strip(' ,')


def direct(line, brief=''):
    """(the words as they are checked, what the actor reads, the note). `brief` is who they are: their accent is named in every note, or it slips to America."""
    mood, also = MOODS[lead(line['emotion'], line['also'])], line['also']
    said = say(line['text'])
    note, act, _ = _own(line)
    if act and line['id'].endswith('-clean'):
        act = None  # it was written for the rude words
    if not note:
        ride, who = line['id'].split('.')[0], line.get('speaker')
        manner = MANNERS.get(ride, {}).get(who) or MANNERS.get('*', {}).get(who)
        moods = [MOODS[e].note for e in (line['emotion'], also) if e and not (manner and e == 'neutral')]
        note = ', '.join([*moods, *([manner] if manner else [])])
    if mood.clip == 'hush' and 'whisper' not in note:
        note = f'whispering, {note}'
    if where := re.search(r'\b(?:an?|the) [^.,;]*? accent\b', brief):
        note = f'{where[0]}, {note}'
    if not act:
        first = re.search(r'[.!?](?=\s)', said)
        at = first.end() if first else len(said)
        act = re.sub(r'\s+', ' ', mood.sounds.format(said[:at], said[at:].strip())).strip()
    return said, aloud(act), note


def _own(line):
    own = NOTES.get(line['id'].removesuffix('-clean')) if not line['foreign'] else None
    return (*own, None, None)[:3] if isinstance(own, list) else (own, None, None)


def which(line):
    """The clip a line is played from: the one its note names, for people with two voices, or the one of its mood."""
    return _own(line)[2] or MOODS[lead(line['emotion'], line['also'])].clip


def lead(emotion, also=None):
    """Which of a line's two moods decides the clip, the sounds, the loudness and what to listen for. A whisper is a whisper whatever else it is;
    otherwise the first mood that macOS can hear."""
    if 'whisper' in (emotion, also):
        return 'whisper'
    return next((e for e in (emotion, also) if e and MOODS[e].listen), emotion)
