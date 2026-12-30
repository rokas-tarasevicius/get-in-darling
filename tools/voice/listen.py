"""The ears: speech to text for checking every take, and the times of the words for the mouth.

Cohere Transcribe 2 Nano (Apache-2.0) in verbatim mode. Not Whisper: Whisper tidies up what it hears, so a stutter, a repeated
phrase or a stage direction read out loud comes back as a clean sentence and the bad take passes.
"""
import re
from itertools import product
from pathlib import Path

NOISES = {'ah', 'aah', 'argh', 'eh', 'er', 'erm', 'ha', 'haha', 'hahaha', 'heh', 'hehe', 'hm', 'hmm', 'huh', 'mm', 'mmm', 'oh', 'ooh', 'oof', 'ow', 'phew', 'uh', 'ugh', 'um', 'whew', 'ho', 'hoo', 'hee', 'heehee', 'hah', 'ahh', 'ohh', 'uhh', 'mhm', 'whoa', 'aww', 'awww', 'sob', 'sniff', 'sigh'}
SAME = {'dyou': 'do you', 'mum': 'mom', 'mums': 'moms', 'cos': 'because', 'coz': 'because', 'cause': 'because', 'ok': 'okay', 'wanna': 'want to', 'gonna': 'going to', 'gotta': 'got to', 'gimme': 'give me', 'lemme': 'let me',
        'innit': 'is not it', 'dunno': 'do not know', 'yeah': 'yes', 'yep': 'yes', 'ya': 'you', 'em': 'them', 'til': 'until', 'till': 'until', 'favour': 'favor', 'ere': 'here', 'arse': 'ass', 'alright': 'all right',
        'mr': 'mister', 'mrs': 'missus', 'dr': 'doctor', 'st': 'saint', 'guv': 'gov', 'roomful': 'room full', 'has': 'is', 'had': 'would', 'cannot': 'can not', 'geoff': 'jeff', 'thom': 'tom', 'abel': 'able', 'reet': 'read', 'youse': 'you',
        # The transcriber spells like an American.
        **dict(p.split('/') for p in 'offence/offense defence/defense licence/license pretence/pretense cheque/check cheques/checks programme/program programmes/programs pyjamas/pajamas moustache/mustache doughnut/donut '
               'doughnuts/donuts mould/mold plough/plow sceptical/skeptical practise/practice whisky/whiskey judgement/judgment ageing/aging fulfil/fulfill enrol/enroll analyse/analyze draught/draft draughty/drafty tonne/ton '
               'yoghurt/yogurt yoghurts/yogurts jewellery/jewelry aluminium/aluminum cosy/cozy grey/gray kerb/curb tyre/tire tyres/tires storey/story maths/math catalogue/catalog dialogue/dialog marvellous/marvelous woollen/woolen'.split())}
SHORT = [(r"\bwon't\b", 'will not'), (r"\bcan't\b", 'can not'), (r"\bshan't\b", 'shall not'), (r"\blet's\b", 'let us'), (r"n't\b", ' not'), (r"'re\b", ' are'), (r"'ve\b", ' have'), (r"'ll\b", ' will'), (r"'m\b", ' am'), (r"'d\b", ' would'),
         (r"\b(it|that|he|she|what|there|where|who|here|how|when|why)'s\b", r'\1 is')]
try:
    REAL = {w.strip().lower() for w in open('/usr/share/dict/words')}
except OSError:
    REAL = set()
UNITS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split()

NUMBERS = {*UNITS, *TENS}


def number(n):
    if n < 20:
        return UNITS[n]
    if n < 100:
        return TENS[n // 10] + (' ' + UNITS[n % 10] if n % 10 else '')
    if n < 1000:
        return UNITS[n // 100] + ' hundred' + (' and ' + number(n % 100) if n % 100 else '')
    if 1100 <= n < 2100 and n % 1000 >= 100 or 1900 <= n < 2000:
        return number(n // 100) + (' ' + number(n % 100) if n % 100 else ' hundred')
    if n < 1000000:
        return number(n // 1000) + ' thousand' + (' ' + number(n % 1000) if n % 1000 else '')
    return str(n)


def digits(run, reading):
    """The other ways to say a number: 1 is digit by digit ("one seven six"), 2 is in pairs ("twenty twelve", "three fifteen")."""
    if reading == 1:
        return ' '.join(UNITS[int(d)] for d in run)
    if reading == 2 and len(run) in (3, 4):
        return f'{number(int(run[:-2]))} {"oh " if run[-2] == "0" and run[-1] != "0" else ""}{number(int(run[-2:])) if int(run[-2:]) else "hundred"}'
    return number(int(run))


def words(text, reading=0):
    """Lower case, no punctuation, numbers in words, one spelling for each word: so that only real differences are left."""
    text = text.lower().replace('’', "'")
    for short, long in SHORT:
        text = re.sub(short, long, text)
    text = text.replace('%', ' percent ').replace('&', ' and ')
    text = re.sub(r'(?<=\d),(?=\d{3})', '', text)
    text = re.sub(r'£\s*(\d+)(?:\.(\d\d))?', r'\1 pounds \2 ', text)
    text = re.sub(r'(\d+)p\b', r'\1 pence', text)
    text = re.sub(r'\b(\d{1,2})[:.]([0-5]\d)\b' if reading == 2 else r'(\d+):(\d\d)\b', lambda m: f'{number(int(m[1]))} {number(int(m[2])) if int(m[2]) else ""}', text)
    text = re.sub(r'(\d)\.(\d+)', lambda m: f'{m[1]} point ' + ' '.join(m[2]), text)
    text = re.sub(r'(\d*)([123])(?:st|nd|rd)\b', lambda m: (number(int(m[1] + '0')) + ' ' if m[1].strip('0') else '') + ('first', 'second', 'third')[int(m[2]) - 1], text)
    text = re.sub(r"(\d+0)'?s\b", lambda m: number(int(m[1])).removesuffix('y') + 'ies', text)
    text = re.sub(r'(\d+)th\b', lambda m: re.sub('(five|eight|nine|twelve|y)th$', lambda e: {'five': 'fifth', 'eight': 'eighth', 'nine': 'ninth', 'twelve': 'twelfth', 'y': 'ieth'}[e[1]], number(int(m[1])) + 'th'), text)
    each = iter(reading if isinstance(reading, tuple) else ())
    text = re.sub(r'\d+', lambda m: f' {digits(m[0], next(each, 0) if isinstance(reading, tuple) else reading)} ', text)
    text = re.sub(r"[^a-z' ]", ' ', text).replace("'", '')
    text = re.sub(r'\b(hundred|thousand) and\b', r'\1', re.sub(r'\bone (?=hundred|thousand)', 'a ', re.sub(r' +', ' ', text)))
    out = []
    for w in text.split():
        w = SAME.get(w, w)
        w = re.sub(r'(?<=[a-z]{3})ise(d|s|r|rs)?$', r'ize\1', w)
        w = re.sub(r'^(\w*[aeiou]\w*[^aeiou][aeiou])ll(ed|ing|er|ers|or|ors)$', r'\1l\2', w)
        w = re.sub(r'(?<=[a-z]{2})our(s|ed|ing)?$', r'or\1', w)
        out += w.split()
    return out


def sound(word):
    """(consonants, vowels) as a Londoner might say them: "fink" is "think", an h or a final r may not be there at all."""
    w = re.sub(r'(?<=[aeiouy])([^aeiouy]+)e$', r'\1', re.sub(r'^(kn|gn|wr)', lambda m: m[0][1], word))
    for a, b in (('ph', 'f'), ('tch', 'C'), ('ch|sh|dg|j', 'C'), ('th|v', 'f'), ('ck|q', 'k'), ('x', 'ks'), ('c(?=[eiy])|z', 's'), ('c', 'k'), ('gh', ''), ('ng', 'n'), ('[hw]', ''), ('r(?![aeiouy])', '')):
        w = re.sub(a, b, w)
    vowels = ['o' if re.search('[ou]', v) else 'a' if 'a' in v else 'e' for v in re.findall('[aeiouy]+', w)]
    return re.sub('[aeiouy]+', '-', re.sub(r'([^aeiouy])\1+', r'\1', w)), ''.join(vowels)  # a dash where each vowel was, or "no" would be "on"


def distance(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        last, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            last, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, last + (x != y))
    return row[-1]


ENDS = ((r's$', ''), (r'es$', ''), (r'ies$', 'y'), (r'e?d$', ''), (r'd$', ''), (r'ied$', 'y'), (r'ing$', ''), (r'ing$', 'e'), (r'(.)\1(?:ed|ing|er)$', r'\1'), (r'e?r$', ''), (r'e?st$', ''))


def ordinary(word):
    """In the dictionary, or built from a word that is. Everything else is a name or slang."""
    return not REAL or word in REAL or word == 'mom' or any(re.search(e, word) and re.sub(e, to, word) in REAL for e, to in ENDS)


# Words that sound the same. Any other two words from the dictionary are two words, however close.
TWINS = [set(g.split()) for g in ('there their', 'to too two', 'for four', 'know no', 'hear here', 'right write', 'whole hole', 'by buy bye', 'week weak', 'see sea c', 'one won', 'new knew', 'which witch', 'would wood', 'our hour', 'our are',
                                  'meet meat', 'red read', 'piece peace', 'wait weight', 'way weigh', 'son sun', 'through threw', 'been bin', 'past passed', 'plain plane', 'horse hoarse', 'tyre tire', 'tyres tires', 'grey gray', 'kerb curb',
                                  'i eye aye', 'hi high', 'queue cue q', 'or oar', 'your you', 'break brake', 'board bored', 'blue blew', 'heard herd', 'flower flour', 'fair fare', 'stair stare', 'pair pear', 'mail male', 'tail tale', 'aunt ant', 'jermyn german', 'reet reed reat read', 'reets reads reeds', 'bowls bowles', 'teas ts tees', 'bex becks', 'abel able', 'doner donor', 'cellar seller', 'rota rotter')]


def twins(a, b):
    """Two spellings of one sound, or one word with a Londoner's th, h or r."""
    return any({a, b} <= g for g in TWINS) or b in (a.replace('th', 'f'), a.replace('th', 'v'), a.removeprefix('h'), a.removesuffix('r') if len(a) > 4 else a, re.sub('re$', 'er', a))


def match(want, got):
    """0 the same word, 0.3 a near miss, 1.1 another word. Names and slang, which no transcriber can spell, get more room."""
    if want == got or twins(want, got):
        return 0.0
    if {want, got} == {'no', 'now'} or want.rstrip('s') == got.rstrip('s') and len(want) > 3:
        return 0.3
    (a, u), (b, v) = sound(want), sound(got)
    near = 0.3 if ordinary(got) else 0.0  # another word from the dictionary is never simply the same word
    if a == b and a != '-' and distance(u, v) <= (len(u) > 2):
        return near if ordinary(want) else 0.0
    if not ordinary(want) and a[:1] == b[:1] and distance(a, b) <= len(a) // 3:
        return near
    if want in NUMBERS and got in NUMBERS or a == b == '-':
        return 1.1  # forty is not a slip for thirty, nor he for I
    return 0.3 if a == b else 1.1


SMALL = ('vowel', 'swallowed')  # "ballards" for "bollards", and "He sent" for "He's sent" or "I brought" for "I'd brought", as half of London says it


def compare(want, got):
    """[(kind, wanted, heard)] for every difference a player would notice: wrong, missing, added; or, hardly noticeable, one of SMALL."""
    readings = lambda text: [words(text, r) for r in (0, 1, 2, *product((0, 1, 2), repeat=min(4, len(re.findall(r'\d+', text)))))] if re.search(r'\d', text) else [words(text)]
    return min((_compare(a, b) for a in readings(want) for b in readings(got)), key=len)


def _compare(a, b):
    if ''.join(a) == ''.join(b):  # "lamp post" and "lamppost"
        return []
    n, m = len(a), len(b)
    skip = lambda w: 0.0 if w in NOISES else 1.0
    cost, back = [[0.0] * (m + 1) for _ in range(n + 1)], {}
    for i in range(n + 1):
        for j in range(m + 1):
            ways = [(0.0, None)] if not (i or j) else []
            if i:
                ways.append((cost[i - 1][j] + skip(a[i - 1]), (1, 0)))
            if j:
                ways.append((cost[i][j - 1] + skip(b[j - 1]), (0, 1)))
            if i and j:
                ways.append((cost[i - 1][j - 1] + match(a[i - 1], b[j - 1]), (1, 1)))
            for k, l in ((1, 2), (2, 1)):  # one word heard as two, or two as one
                if i >= k and j >= l and (x := ''.join(a[i - k: i])) and (y := ''.join(b[j - l: j])) and (x == y or len(x) > 4 and not ordinary(y if l == 1 else x) and sound(x)[0] == sound(y)[0] and not any(sound(p) == sound(q) for p in a[i - k: i] for q in b[j - l: j])):
                    ways.append((cost[i - k][j - l] + 0.05, (k, l)))
            cost[i][j], back[i, j] = min(ways, key=lambda w: w[0])
    out, i, j = [], n, m
    while i or j:
        k, l = back[i, j]
        if (k, l) == (1, 0):  # a scripted "Oh" is on the screen, so it ought to be heard
            out.append(('swallowed' if a[i - 1] in NOISES | {'is', 'are', 'have', 'would'} else 'missing', a[i - 1], ''))
        elif (k, l) == (0, 1) and skip(b[j - 1]):
            out.append(('added', '', b[j - 1]))
        elif (k, l) == (1, 1) and (how := match(a[i - 1], b[j - 1])):
            out.append(('vowel' if how < 1 else 'wrong', a[i - 1], b[j - 1]))
        i, j = i - k, j - l
    return out[::-1]


class Ears:
    def __init__(self, folder: Path):
        from mlx_audio.stt import load
        self.model = load(str(folder))

    def hear(self, path) -> dict:
        """{'text', 'words': [[word, start, end]]}"""
        r = self.model.generate(str(path), language='en', transcript_mode='verbatim', word_timestamps=True)
        spoken = [[w['word'].strip(), round(float(w['start']), 3), round(float(w['end']), 3)] for s in (r.segments or []) for w in (s.get('words') or [])]
        return {'text': r.text.strip(), 'words': spoken}
