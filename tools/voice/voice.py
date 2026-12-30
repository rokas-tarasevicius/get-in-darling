"""npm run voice -- <command>: the voices of the game, from written words to small files. README.md says what to run when."""
import os
import argparse
import fcntl
import hashlib
import json
import re
import shutil
import subprocess
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np

import sound
from direction import MOODS, direct, lead, say, which
from judge import SPEECH, best, judge, worth_another
from listen import SMALL, compare
from listen import words as spelled
from mouth import track
from stages import WORK, read, write

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
CAST, OUT, LEDGER = HERE / 'cast', ROOT / 'public/audio/voice', HERE / 'takes.json'
SR, CLIP = 48000, 24000                      # the actor's own rate, for lines; and the caster's, for clips
VERSION = 4                                  # raise it when sound.py, mouth.py or actor.py change what comes out: every line is made again
SILENT = {'you', 'narrator'}                 # never spoken
WHOLE = 0.9                                  # a ride with a smaller share of its lines recorded plays as subtitles only
QUICK = bool(os.environ.get('QUICK'))        # half the takes, for when the clock runs out: as well checked, less to choose from
AGAIN, ROUNDS, CHUNK = (1, 4, 40) if QUICK else (3, 3, 40)  # takes when none is good, how often we try, lines at a time
RIDES, RADIO = ['npm', 'run', '-s', 'story', '--', 'lines', '--json'], 'content/radio/lines.json'
# The words the subtitles bleep (src/ui/talk/clean.ts), so that the game can mute them too, and how the checker may write them.
SWEARING = re.compile(r'\b(?:mother)?(?:fuck|shit|cunt|wank|twat|bollock|arse(?!nal)|piss|bastard|prick|tosser|dickhead|cock(?=s?\b|suck)|slag|bugger)[a-z]*', re.I)

MISHEARD = re.compile(r'\b(?:ass|asses|assholes?|bullocks?|dick|frigging|freaking)\b', re.I)


def load(path, empty):
    return json.loads(path.read_text()) if path.exists() else empty


def dense(data):
    return json.dumps(data, ensure_ascii=False, separators=(',', ':'))


def rows(data):
    """One entry a line, so that git can merge two people's work and a person can read a change."""
    return '{\n' + ',\n'.join(f'{dense(k)}:{dense(v)}' for k, v in data.items()) + '\n}'


def save(path, text):
    """Whole or not at all."""
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_name(path.name + '.part')
    part.write_text(text + '\n')
    part.replace(path)


def sha(*things):
    h = hashlib.sha1()
    for t in things:
        h.update(t if isinstance(t, bytes) else json.dumps(t, sort_keys=True).encode())
    return h.hexdigest()[:12]


def alone():
    """One run at a time in a checkout. The lock goes when the program does."""
    WORK.mkdir(parents=True, exist_ok=True)
    lock = open(WORK / 'run.lock', 'w')
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        sys.exit('Another "npm run voice" is already at work here. Wait for it, or stop it first.')
    return lock


def stage(name, jobs):
    """Runs one model stage in its own process. The lock is one for the whole Mac and that process holds it too, so there is never a second
    model in memory: not from another checkout, and not if this program is stopped while the stage is still busy."""
    if not jobs:
        return {}
    path = WORK / 'jobs' / f'{name}.json'
    with open('/tmp/get-in-darling-voice-model.lock', 'w') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            print('  waiting: something else on this Mac is using a voice model', flush=True)
            fcntl.flock(lock, fcntl.LOCK_EX)
        save(path, json.dumps(jobs))
        p = subprocess.run([sys.executable, str(HERE / 'stages.py'), name, str(path)], stderr=subprocess.PIPE, text=True, pass_fds=(lock.fileno(),))
    if p.returncode:
        sys.exit(f'The {name} stage failed ({p.returncode}{", which usually means out of memory" if p.returncode == -9 else ""}):\n{p.stderr[-1500:]}')
    return json.loads(path.with_suffix('.out').read_text())


# ---- What has to be said, and by whom

def script(extra=None):
    """Everybody who speaks and everything they say, from the rides and the radio."""
    people, lines = {}, {}
    for source in [RIDES, RADIO, *(extra or [])]:
        if source is RIDES:
            p = subprocess.run(source, cwd=ROOT, capture_output=True, text=True)
            if p.returncode:
                sys.exit(f'{" ".join(source)} failed:\n{p.stderr[-800:]}')
            data = json.loads(p.stdout)
        elif (ROOT / source).exists():
            data = json.loads((ROOT / source).read_text())
        else:
            sys.exit(f'There is no {source}.')
        people.update(data['characters'])
        for x in data['lines']:
            if x['speaker'] in SILENT:
                continue
            keep = {**{k: x.get(k) for k in ('speaker', 'emotion', 'also', 'via')}, 'foreign': bool(x.get('spoken'))}
            clean = x.get('cleanId') if x.get('clean') else None
            lines[x['id']] = {'id': x['id'], 'text': x.get('spoken') or x['text'], 'mute': not clean, **keep}
            if clean:
                lines[clean] = {'id': clean, 'text': x.get('spoken') or x['clean'], 'mute': False, **keep}
    return people, lines


def voices():
    """Everybody who has been cast. A clip whose file somebody deleted is forgotten, and grown again when a line needs it."""
    out = {}
    for f in sorted(CAST.glob('*.json')):
        try:
            v = json.loads(f.read_text())
        except json.JSONDecodeError as e:
            sys.exit(f'{f} cannot be read, perhaps because of a merge: {e}')
        v['clips'] = {k: {**c, 'path': CAST / c['file']} for k, c in v['clips'].items() if (CAST / c['file']).exists()}
        for clip in v['clips'].values():
            clip['sha'] = sha(clip['path'].read_bytes(), clip['words'])
        if 'plain' in v['clips']:
            out[v['id']] = v
    return out


def plan(line, voice):
    """Everything that decides how a line sounds. The same plan gives the same key, and then the file we have is still right."""
    first = lead(line['emotion'], line['also'])
    clip = which(line) if which(line) in voice['clips'] else 'plain'
    said, act, note = direct(line, voice['clips'][clip].get('brief') or voice.get('brief', ''))
    pause = max(MOODS[e].pause for e in (line['emotion'], line['also']) if e)
    return {**line, 'said': said, 'act': act, 'note': note, 'lead': first, 'mood': MOODS[first], 'clip': clip, 'pause': pause,
            'key': sha(VERSION, voice['clips'][clip]['sha'], act, note, line['via'], first, pause, MOODS[first].slow, SWEARING.findall(said) if line['mute'] else None)}


# ---- Performing

def perform(asks):
    """[{id, clip: {path}, text, note, slow, listen, accent, count, seed}] -> {id: [take]}, each heard and matched."""
    from actor import longest
    jobs = []
    for a in asks:
        for i in range(a['count']):
            jobs.append({'clip': str(a['clip']['path']), 'text': a['text'], 'note': a['note'], 'most': longest(a['text'], a['slow']), 'seed': a['seed'], 'listen': bool(a['listen']), 'accent': a['accent'],
                         'out': str(WORK / 'takes' / f'{sha(a["id"], a["seed"])}-{i}.wav'), 'id': a['id']})  # named after the line: takes wait here while others are made
    spoke = stage('speak', jobs)
    heard, matched, reads = stage('hear', jobs), stage('match', jobs), stage('accent', [j for j in jobs if j['accent']])
    takes = defaultdict(list)
    for j in jobs:
        f = j['out']
        takes[j['id']].append({'file': f, **spoke[f], **heard[f], **matched[f], 'reads': reads.get(f)})
    return takes


def finish(take, line, path):
    """A chosen take, trimmed, tidied, coloured, levelled and encoded. Answers what the index has to know about it."""
    x, start = sound.trim(read(take['file'], SR), SR, cut_off=line['said'].endswith('—'))
    x, cuts = sound.tighten(x, SR, line['pause'])

    def when(t):  # a time in the take, in the finished line
        t -= start
        return float(np.clip(t - sum(min(max(t - at, 0), gone) for at, gone in cuts), 0, len(x) / SR))
    words = [(w, when(a), when(b)) for w, a, b in take['words']]
    mouth = track([(''.join(spelled(w)) if re.search(r'\d', w) else w, a, b) for w, a, b in words], x, SR)
    if line['via']:
        x = sound.EFFECTS[line['via']](x, SR)
    x = sound.level(x, SR, line['lead'])
    sound.encode(x, SR, path)
    clip = {'s': round(len(x) / SR, 2), 'm': mouth}
    swears = SWEARING.search(line['said'])
    rude = [[round(max(0, a - 0.04), 2), round(b + 0.04, 2)] for w, a, b in words if SWEARING.search(w) or swears and MISHEARD.search(w)]
    if line['mute'] and not rude and swears:
        take['doubts'].append('the swearing was not recognised, so it cannot be muted')
    return {**clip, 'x': rude} if rude and line['mute'] else clip


def halves(have, wanted):
    """Rides in which people would fall silent: too few lines are recorded, or somebody in it has no voice at all. They play as subtitles, the same for everybody in them.
    Clean versions do not count, and the radio looks after itself: it leaves out what it has not got."""
    said = defaultdict(lambda: defaultdict(list))
    for k, x in wanted.items():
        if not k.endswith('-clean') and not k.startswith('radio-'):
            said[k.split('.')[0]][x['speaker']].append(k in have)
    return {ride for ride, who in said.items() if not all(any(v) for v in who.values()) or np.mean([h for v in who.values() for h in v]) < WHOLE}


def publish(ledger, wanted=None):
    """takes.json is the truth. The index the game reads is a copy of it, without the rides that are not whole yet."""
    ledger, cast = dict(sorted(ledger.items())), voices()
    made = {v['who']: cast[v['who']]['made'] for v in ledger.values() if v['who'] in cast}
    half = halves(ledger, wanted or {})
    clips = {k: {f: v[f] for f in ('s', 'm', 'x') if f in v} for k, v in ledger.items() if k.split('.')[0] not in half}
    save(LEDGER, rows(ledger))
    save(OUT / 'index.json', f'{{"version":1,"voices":{rows(dict(sorted(made.items())))},"clips":{rows(clips)}}}')


def recording(id_):
    return OUT / f'{id_}.webm'


def right(p, ledger):
    """Is the recording we have the one this plan asks for, and in one piece?"""
    had, f = ledger.get(p['id'], {}), recording(p['id'])
    return had.get('key') == p['key'] and f.exists() and sha(f.read_bytes()) == had['file']


def lines(ids, extra, again=False, first=None):
    _, wanted = script(extra)
    cast, ledger, everything = voices(), load(LEDGER, {}), wanted
    if ids:
        wanted = {k: v for k, v in wanted.items() if any(k == i or v['speaker'] == i or k.split('.')[0] == i for i in ids)}
        if not wanted:
            sys.exit(f'No line, ride or person called {", ".join(ids)}.')
    need = []
    for x in wanted.values():
        if x['speaker'] in cast and lead(x['emotion'], x['also']) == 'whisper' and 'hush' not in cast[x['speaker']]['clips']:
            need.append(x['speaker'])
    if need:
        hush(dict.fromkeys(need))
        cast = voices()
    plans = [plan(x, cast[x['speaker']]) for x in wanted.values() if x['speaker'] in cast]
    todo = sorted((p for p in plans if again or not right(p, ledger)), key=lambda p: (p['speaker'], p['clip']))
    keys = defaultdict(list)
    for k, v in ledger.items():
        keys[v['key']].append(k)
    lost = Counter(x['speaker'] for x in wanted.values() if x['speaker'] not in cast)
    print(f'{len(wanted)} lines: {len(plans) - len(todo)} already right, {len(todo)} to make' + (f', {sum(lost.values())} waiting for a voice ({", ".join(lost)})' if lost else ''), flush=True)
    clock, made = time.time(), {}
    # The last night is written twice, once from each end: the same words, the same person, the same note. One recording does for both.
    twins, firsts = [], {}
    for p in todo if not again else []:
        same = next((k for k in keys.get(p['key'], []) if k.split('.')[0] != p['id'].split('.')[0] and recording(k).exists() and sha(recording(k).read_bytes()) == ledger[k]['file']), None)
        if same or firsts.setdefault(p['key'], p['id']).split('.')[0] != p['id'].split('.')[0]:
            twins.append((p['id'], same or firsts[p['key']]))
    todo = [p for p in todo if p['id'] not in dict(twins)]
    for settled in choose(todo, cast, ledger, first):
        for p, take, tried in settled:
            f = recording(p['id'])
            clip = finish(take, p, f)
            made[p['id']] = {'key': p['key'], 'file': sha(f.read_bytes()), 'who': p['speaker'], **clip, 'text': p['said'], 'heard': take['text'], 'kb': round(f.stat().st_size / 1024, 1),
                               'times': ledger.get(p['id'], {}).get('times', 0) + 1, 'takes': tried, **{k: take[k] for k in ('score', 'same', 'hz', 'span', 'faults', 'doubts')}, **({'foreign': True} if p['foreign'] else {})}
        publish({**load(LEDGER, {}), **made}, everything)  # read again: somebody may have merged theirs while we were at work
        print(f'{len(made)} of {len(todo)} lines made in {(time.time() - clock) / 60:.1f} min', flush=True)
    for id_, same in twins:
        if entry := made.get(same) or ledger.get(same):
            shutil.copyfile(recording(same), recording(id_))
            made[id_] = {**entry, 'times': ledger.get(id_, {}).get('times', 0) + 1}
    if twins:
        print(f'{len(twins)} lines were already recorded for another ride', flush=True)
    publish({**load(LEDGER, {}), **made}, everything)
    report(extra)


def choose(plans, cast, ledger, first=None):
    """Performs the lines, CHUNK at a time. One without a take that is right goes round again together with the next few, since small batches are slow, but not for ever.
    Yields [(plan, best take, how many takes)] whenever some are settled."""
    takes, rounds, again, waiting = defaultdict(list), Counter(), [], list(plans)
    while again or waiting:
        n = max(0, CHUNK - len(again))
        now, again, waiting = again + waiting[:n], [], waiting[n:]
        # A line made before gets new dice, so "--again" really is another go.
        fresh = perform([{'id': p['id'], 'clip': cast[p['speaker']]['clips'][p['clip']], 'text': p['act'], 'note': p['note'], 'slow': p['mood'].slow, 'listen': p['mood'].listen, 'accent': p['lead'] in SPEECH and len(p['said'].split()) > 4, 'count': AGAIN if rounds[p['id']] else first or max(1, p['mood'].takes // (2 if QUICK else 1)),
                          'seed': 10 * ledger.get(p['id'], {}).get('times', 0) + rounds[p['id']] + 1} for p in now])
        settled = []
        for p in now:
            v, own = cast[p['speaker']], takes[p['id']]
            here = {**v, **v['clips'][p['clip']]}  # a second voice has its own pitch and accent
            about = {'text': p['said'], 'act': p['act'], 'note': p['note'], 'lead': p['lead'], 'mood': p['mood'], 'foreign': p['foreign'], 'hz': here['hz'], 'reads': here.get('reads'), 'print': here['print'],
                     'others': {k: o['clips'][p['clip']]['print'] for k, o in cast.items() if k != p['speaker'] and p['clip'] in o['clips']}}
            own += [judge(t, read(t['file'], SR), SR, about) for t in fresh[p['id']]]
            rounds[p['id']] += 1
            b = best(own)
            if worth_another(b) and rounds[p['id']] < ROUNDS:
                again.append(p)
            else:
                settled.append((p, b, len(own)))
        yield settled
        for p, _, _ in settled:
            for t in takes.pop(p['id']):
                Path(t['file']).unlink(missing_ok=True)


# ---- Casting

FILLER = "I'm only telling you what I saw. It was about half past eight, it was raining, and nobody said a word."
PITCH = {'m': (80, 185), 'f': (150, 290), None: (70, 320)}
TURN = 4  # semitones. The caster does not always hit the pitch it is asked for; this much can be put right without sounding odd
REGIONS = {'scottish': 'Scottish|Scotland|Glasgow|Aberdeen|Edinburgh|Dundee|Fife|Inverness', 'irish': 'Irish(?! parents| family)|Ireland|Cork|Dublin|Belfast|Derry|Galway|Limerick', 'welsh': 'Welsh|Wales|Swansea|Cardiff|Merthyr|Carmarthen|Newport|Wrexham',
           'northern': 'Yorkshire|Lancashire|Leeds|Barnsley|Bolton|Hull|Liverpool|Scouse|Manchester|Salford|Newcastle|Geordie|Sunderland|Sheffield|Bradford|Durham|Middlesbrough|Preston|Burnley|Wigan',
           'american': 'American|New York|Brooklyn|Texas|Chicago|Boston|California', 'southern': 'London|Cockney|Essex|Kent|Surrey|Croydon'}
ELSEWHERE = 'American|New York|Brooklyn|Texas|Chicago|Boston|California|Canad|Austral|French|Paris|Italian|German|Spanish|Polish|Russian|Dutch|Swedish|Greek accent|Brazil|Chinese accent|Japan'


def briefs(ids, extra):
    """Who to look for: {who: {brief, words, sex, accent, hz}}. What briefs.json does not say is read from the writers' note on the voice."""
    people, wanted = script(extra)
    hand, have, said, out = load(HERE / 'briefs.json', {}), voices(), defaultdict(list), {}
    for x in wanted.values():
        if not x['foreign'] and not {'whisper', 'shout', 'laugh', 'cry', 'asleep'} & {x['emotion'], x['also']}:
            said[x['speaker']].append((x['emotion'] != 'neutral', say(x['text']).rstrip(' —')))
    for who in ids or dict.fromkeys(x['speaker'] for x in wanted.values() if x['speaker'] not in have):
        p, own = people.get(who, {}), hand.get(who, {})
        note, sex = p.get('voice') or '', own.get('sex')
        for text in (note, p.get('bio') or '', p.get('look') or ''):  # "he never hears how it sounds"
            he, she = (len(re.findall(rf'\b(?:{w})\b', text, re.I)) for w in ('he|him|his|man', 'she|her|hers|woman'))
            sex = sex or ('m' if he > she else 'f' if she > he else None)
        low, high = own.get('hz') or PITCH[sex]
        if not own.get('hz'):
            high *= 0.8 if re.search(r'\b(?:deep|low|bass|baritone|gravel\w*)\b', note, re.I) else 1
            low *= 1.2 if re.search(r'\b(?:high|light|bright|shrill|squeak\w*)\b', note, re.I) else 1
        words = own.get('words', '')
        if not words:  # about ten seconds of their own lines, topped up with something anybody might say
            for _, t in [*sorted(said[who], key=lambda t: (t[0], -len(t[1]))), (2, FILLER)]:
                if len(words.split()) < 22 and len((words + ' ' + t).split()) <= 36:
                    words = f'{words} {t}'.strip()
        age = f'{p["age"]}-year-old ' if p.get('age') else ''
        brief = own.get('brief') or f'A {age}{ {"m": "man", "f": "woman"}.get(sex, "person") }{"" if re.search(ELSEWHERE, note) else " with a British accent"}. {note}'
        if not (own.get('brief') or note) or len(words.split()) < 12:
            print(f'{who}: nobody has described this voice, in content/characters or in tools/voice/briefs.json. Skipped.')
            continue
        out[who] = {'brief': brief, 'words': words, 'sex': sex, 'accent': own.get('accent') or next((k for k, places in REGIONS.items() if re.search(rf'\b(?:{places})', note)), None), 'hz': (low, high)}
    return out


def cast(ids, extra, takes=8, again=False, pick=None, keep=False):
    """Gives a voice, for good, to everybody who has none, or to the people named: a few strangers who fit the description, and the best of them stays."""
    asked, people, new, found = briefs(ids, extra), script(extra)[0], [], defaultdict(list)
    folder = WORK / 'casting'
    for who, a in asked.items():
        for f in folder.glob(f'{who}-*.flac'):  # packed away to save disk
            if f.stem[len(who) + 1:].isdigit():
                write(f.with_suffix('.wav'), read(f, CLIP), CLIP)
                f.unlink()
        fits = [f for f in folder.glob(f'{who}-*.wav') if f.stem[len(who) + 1:].isdigit() and (note := load(f.with_suffix('.json'), {})) and (note['brief'], note['words']) == (a['brief'], a['words'])]
        numbers = {int(f.stem[len(who) + 1:]) for f in fits}
        if pick is None:
            first = max(numbers, default=-1) + 1 if again else 0
            for n in range(first, first + takes):
                if n not in numbers:
                    new.append({'brief': a['brief'], 'words': a['words'], 'seed': n, 'out': str(folder / f'{who}-{n}.wav')})
                    numbers.add(n)
        found[who] = [{'out': str(folder / f'{who}-{n}.wav'), 'n': n, 'words': a['words']} for n in sorted(numbers) if pick is None or n == pick]
    if new:
        print(f'{len(asked)} people to cast, {len(new)} takes to make', flush=True)
        if subprocess.run([sys.executable, str(HERE / 'setup.py'), 'casting']).returncode:
            sys.exit(1)
        stage('design', new)
    if not keep:
        shutil.rmtree(WORK / 'models/moss', ignore_errors=True)  # 3 GB, and the next new character may be weeks away
    jobs = [j for js in found.values() for j in js if Path(j['out']).exists()]
    if not jobs:
        sys.exit('Nobody to cast.')
    notes, finalists = {j['out']: Path(j['out']).with_suffix('.json') for j in jobs}, defaultdict(list)
    fresh = [j for j in jobs if 'heard' not in load(notes[j['out']], {})]
    heard, accents = stage('hear', fresh), stage('accent', fresh)
    for j in fresh:
        save(notes[j['out']], dense({**load(notes[j['out']], {}), 'heard': heard[j['out']]['text'], 'reads': accents.get(j['out']) or {}}))
    for who, js in found.items():
        a, rows_ = asked[who], []
        low, high = a['hz']
        for j in js:
            if j['out'] not in notes:
                continue
            note = load(notes[j['out']], {})
            x, _ = sound.tighten(sound.trim(read(j['out'], CLIP), CLIP)[0], CLIP, 0.7)  # the actor copies pauses too
            wrong, life, reads = [w for w in compare(j['words'], note['heard']) if w[0] not in SMALL], sound.prosody(x, CLIP), note['reads']
            hz = max(life['hz'], 1)
            off = 0 if low / 1.06 < hz < high * 1.06 else 12 * np.log2(np.clip(hz, low * 1.1, high * 0.9) / hz)
            turned = float(np.clip(off, -TURN, TURN))
            score = -1.5 * len(wrong) + 3 * reads.get(a['accent'], 0) - 3 * max(0, reads.get('american', 0)) * (a['accent'] != 'american') - 0.8 * abs(off - turned) + min(life['span'], 12) / 12 - (not 5 < len(x) / CLIP < 16)
            if len(wrong) <= 3:  # the actor is told what the clip says; if that is not so, it stumbles for ever
                rows_.append((score, j['n'], x, wrong, hz, turned, reads))
        if not rows_:
            print(f'{people.get(who, {}).get("name") or who}: no take says its words properly. Try again with --again.')
        # A little deeper or higher is another throat, so each of the best three is tried in three sizes.
        for score, n, x, wrong, hz, turned, reads in sorted(rows_, key=lambda r: -r[0])[:3]:
            for t in dict.fromkeys(float(np.clip(turned + more, -TURN, TURN)) for more in (0, -2.5, 2.5)):
                if t == turned or low <= hz * 2 ** (t / 12) <= high:
                    f = WORK / 'takes' / f'{who}-{n}-{t:+.1f}.flac'
                    y = sound.level(sound.brighten(sound.turn(x, CLIP, t) if t else x, CLIP), CLIP)
                    write(f, np.concatenate([y, np.zeros(int(0.3 * CLIP), np.float32)]), CLIP)
                    finalists[who].append({'out': str(f), 'score': score - 0.15 * abs(t), 'n': n, 't': t, 'hz': sound.prosody(y, CLIP)['hz'], 'reads': reads, 'wrong': wrong})
    prints = stage('match', [f for some in finalists.values() for f in some])
    taken = {k: v['clips']['plain']['print'] for k, v in voices().items() if k not in finalists}
    CAST.mkdir(parents=True, exist_ok=True)
    for who, some in finalists.items():
        a = asked[who]
        for f in some:  # with a hundred people about, the least like anybody else is worth more than the prettiest
            f['twin'], f['like'] = max([(float(np.dot(prints[f['out']]['print'], p)), k) for k, p in taken.items()] or [(0, '')])
            f['score'] -= 6 * max(0, f['twin'] - 0.45)
        f = max(some, key=lambda f: f['score'])
        reads, taken[who] = f['reads'], prints[f['out']]['print']
        heard_as = max(reads, key=reads.get) if reads else 'not checked'
        plain = CAST / f'{who}.flac'
        if not (CAST / f'{who}.json').exists() or not plain.exists() or plain.read_bytes() != Path(f['out']).read_bytes():
            shutil.move(f['out'], plain)
            save_voice({'id': who, 'brief': a['brief'], 'made': f'Invented from a description by MOSS-VoiceGenerator, take {f["n"]}. Not a real person.', 'accent': heard_as, 'reads': reads, 'hz': f['hz'],
                        'clips': {'plain': {'file': plain.name, 'words': a['words'], 'print': taken[who]}}})
            for old in CAST.glob(f'{who}.*.flac'):  # the mood clips belong to the voice they had before
                old.unlink()
        for g in some:
            Path(g['out']).unlink(missing_ok=True)
        print(f'{people.get(who, {}).get("name") or who}: take {f["n"]} of {len(found[who])}. {f["hz"]:.0f} Hz' + (f' after turning it by {f["t"]:+.1f} semitones' if f['t'] else '') + f', reads as {heard_as}' + (f' {reads[heard_as]:.2f}' if reads else '')
              + (f', a bit like {f["like"]} ({f["twin"]:.2f})' if f['twin'] > 0.6 else '') + (f', words to check: {f["wrong"]}' if f['wrong'] else ''), flush=True)


def hush(people):
    """Nobody whispers on request, but everybody whispers after a whisper. So the plain clip loses the buzz of its throat, and the actor copies that."""
    have = voices()
    for who in people:
        plain, f = have[who]['clips']['plain'], CAST / f'{who}.hush.flac'
        write(f, sound.breathe(read(plain['path'], CLIP), CLIP), CLIP)
        add_clip(who, 'hush', f, plain['words'], stage('match', [{'out': str(f)}])[str(f)]['print'])


def add_clip(who, name, file, words, print_):
    v = json.loads((CAST / f'{who}.json').read_text())
    v['clips'][name] = {'file': file.name, 'words': words, 'print': print_}
    save_voice(v)


def save_voice(v):
    """One clip a row, `plain` always last: two branches that each grew one can then be merged by keeping both."""
    save(CAST / f'{v["id"]}.json', dense({k: x for k, x in v.items() if k != 'clips'})[:-1] + ',"clips":' + rows(dict(sorted(v['clips'].items()))) + '}')


# ---- Looking after it

def report(extra=None):
    """What is made, and every line a person should listen to."""
    _, wanted = script(extra)
    cast_, ledger = voices(), load(LEDGER, {})
    have = [(k, ledger[k]) for k in wanted if k in ledger]
    old = [k for k, _ in have if wanted[k]['speaker'] in cast_ and not right(plan(wanted[k], cast_[wanted[k]['speaker']]), ledger)]
    seconds, size = sum(v['s'] for _, v in have), sum(v['kb'] for _, v in have)
    bad = [(k, v) for k, v in have if v['faults']]
    soft = [(k, v) for k, v in have if v['doubts'] and not v['faults']]
    foreign = [(k, v) for k, v in have if v.get('foreign')]
    lost = Counter(x['speaker'] for x in wanted.values() if x['speaker'] not in cast_)
    out = ['# Voices', '', f'{len(have)} of {len(wanted)} lines are made: {seconds / 60:.1f} minutes, {size / 1024:.1f} MB, {size / max(1, len(have)):.0f} KB each on average, {max([v["kb"] for _, v in have] or [0]):.0f} KB at most.', '']
    if old:
        out += [f'**Out of date:** {len(old)} of them, because the words, the voice, the direction or the file changed. Run `npm run voice -- lines`.', '']
    if lost:
        out += [f'**No voice yet** for {len(lost)} people ({sum(lost.values())} lines): {", ".join(f"{w} ({n})" for w, n in lost.most_common())}.', '']
    for title, some in (('Needs attention: the best take still has a fault', bad), ('Worth a listen: the best take has a doubt', soft), ('In another language: the checker only knows English', foreign)):
        if some:
            out += [f'## {title} ({len(some)})', ''] + [f'- `{k}` "{v["text"]}" ... {"; ".join(v["faults"] + v["doubts"]) or "not checked"}' for k, v in some] + ['']
    prints = {k: v['clips']['plain']['print'] for k, v in cast_.items()}
    alike = sorted(((float(np.dot(p, q)), a, b) for a, p in prints.items() for b, q in prints.items() if a < b), reverse=True)
    if alike and alike[0][0] > 0.6:
        out += ['## People who sound a bit alike (1 is the same voice)', ''] + [f'- {a} and {b}: {close:.2f}' for close, a, b in alike[:20] if close > 0.6] + ['']
    save(WORK / 'report.md', '\n'.join(out))
    print(f'{out[2]} {len(old)} are out of date, {len(bad)} need attention, {len(soft)} are worth a listen, {sum(lost.values())} wait for a voice. Details: {WORK / "report.md"}')


def reel(ids, extra):
    """One mp3 to listen to and a list of who says what in it: a line or two from everybody, or exactly the lines named, in that order."""
    people, wanted = script(extra)
    ledger, by = load(LEDGER, {}), defaultdict(list)
    ready = {k for k in wanted if k in ledger and recording(k).exists()}
    for k in wanted:
        if k in ready and (not ids or wanted[k]['speaker'] in ids or k.split('.')[0] in ids):
            by[wanted[k]['speaker']].append(k)
    chosen = [i for i in ids if i in ready] or [k for ks in by.values() for k in sorted(ks, key=lambda k: abs(ledger[k]['s'] - 5))[: 2 if not ids else 12]]
    if not chosen:
        sys.exit('Nothing to play yet.')
    parts, notes, at = [], [], 0.0
    for k in chosen:
        x = np.concatenate([sound.decode(recording(k), 44100), np.zeros(int(0.7 * 44100), np.float32)])
        notes.append(f'- {int(at // 60)}:{int(at % 60):02d} **{people.get(wanted[k]["speaker"], {}).get("name") or wanted[k]["speaker"]}**: {wanted[k]["text"]} `{k}`')
        parts.append(x)
        at += len(x) / 44100
    f = WORK / 'reel.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '44100', '-ac', '1', '-i', 'pipe:0', '-b:a', '160k', str(f)], input=np.concatenate(parts).astype('<f4').tobytes(), check=True)
    save(f.with_suffix('.md'), '\n'.join(notes))
    print(f'{len(chosen)} lines from {len({wanted[k]["speaker"] for k in chosen})} people, {at:.0f} seconds: {f}')


def tidy(extra):
    """Deletes recordings of lines nobody says any more, and clips that belong to no voice."""
    said, cast_ = script(extra)[1], voices()
    wanted = said | {k: v for k, v in load(LEDGER, {}).items() if v.get('kept')}  # a laugh that belongs to a person and to no line
    used = {c['file'] for v in cast_.values() for c in v['clips'].values()}
    gone = [f for f in OUT.glob('*.webm') if f.name[:-5] not in wanted] + [f for f in CAST.glob('*.flac') if f.name not in used]
    for f in gone:
        f.unlink()
    publish({k: v for k, v in load(LEDGER, {}).items() if k in wanted}, said)
    print(f'{len(gone)} old files deleted')


if __name__ == '__main__':
    p = argparse.ArgumentParser(prog='npm run voice --', description=__doc__)
    p.add_argument('command', choices=['cast', 'lines', 'report', 'reel', 'tidy'])
    p.add_argument('ids', nargs='*', help='people, rides or line ids; everything if left out')
    p.add_argument('--from', dest='extra', action='append', help='another list of lines, in the shape of "npm run story -- lines --json"')
    p.add_argument('--again', action='store_true', help='lines: make them again even if nothing changed. cast: more takes to choose from')
    p.add_argument('--takes', type=int, help='lines: how many takes to choose from. cast: how many strangers to listen to for each person (8)')
    p.add_argument('--pick', type=int, help='cast: use this take instead of the one it would choose')
    p.add_argument('--keep', action='store_true', help='cast: do not delete the casting model afterwards')
    a = p.parse_args()
    lock = alone() if a.command in ('lines', 'cast', 'tidy') else None
    {'cast': lambda: cast(a.ids, a.extra, a.takes or 8, a.again, a.pick, a.keep), 'lines': lambda: lines(a.ids, a.extra, a.again, a.takes), 'report': lambda: report(a.extra), 'reel': lambda: reel(a.ids, a.extra),
     'tidy': lambda: tidy(a.extra)}[a.command]()
