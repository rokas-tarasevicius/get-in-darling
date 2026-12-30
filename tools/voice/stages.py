"""The parts that need a model. Each runs as its own process, loads one model, does its whole list and exits, so there is never
more than one in memory: python stages.py speak|design|hear|match|accent <jobs.json>. The answers go beside the list, in <jobs>.out.
"""
import json
import os
import subprocess
import sys
import time
import wave
from pathlib import Path

import numpy as np

WORK = Path(__file__).resolve().parents[2] / 'data/work/voice'
MODELS = WORK / 'models'
TOGETHER = 16  # lines spoken at once; more is hardly faster, and hungrier
STRANGERS = 6  # people invented at once for one description


def _cap(gb=5.0):
    import mlx.core as mx
    mx.set_cache_limit(int(0.4e9))
    mx.set_memory_limit(int(gb * 1e9))
    return mx


def orphaned():
    """The program that asked has been stopped: stop too, rather than work on for nobody."""
    if os.getppid() == 1:
        sys.exit('Nobody is waiting for this any more.')


def read(path, sr):
    """Any audio file as mono floats at `sr`."""
    if Path(path).suffix == '.wav':  # our own takes: starting ffmpeg for each costs a tenth of a second
        with wave.open(str(path)) as f:
            if (f.getframerate(), f.getnchannels(), f.getsampwidth()) == (sr, 1, 2):
                return np.frombuffer(f.readframes(f.getnframes()), '<i2').astype(np.float32) / 32768
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(sr), '-f', 'f32le', 'pipe:1'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').copy()


def write(path, x, sr):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.suffix == '.wav':
        with wave.open(str(path), 'wb') as f:
            f.setparams((1, 2, sr, 0, 'NONE', ''))
            f.writeframes(np.clip(np.rint(np.asarray(x, np.float32) * 32768), -32768, 32767).astype('<i2').tobytes())
        return
    kind = ['-c:a', 'flac', '-sample_fmt', 's16'] if path.suffix == '.flac' else ['-c:a', 'pcm_s16le']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', 'pipe:0', *kind, '-map_metadata', '-1', '-fflags', '+bitexact', str(path)],
                   input=np.asarray(x, '<f4').tobytes(), check=True)


def speak(jobs):
    """[{clip, text, note, most, seed, out}] -> writes each `out`; answers whether it stopped by itself."""
    mx = _cap(6.5)
    from actor import EAR, SR, Actor
    actor, out, start, done = Actor(MODELS / 'voxcpm2'), {}, time.time(), 0.0
    todo = sorted(jobs, key=lambda j: j['most'])  # lines of a length together: a batch lasts as long as its longest
    for i in range(0, len(todo), TOGETHER):
        orphaned()
        batch = todo[i: i + TOGETHER]
        for j in batch:
            if j['clip'] not in actor.clips:
                actor.clip(j['clip'], read(j['clip'], EAR))
        seed = sum(j['seed'] for j in batch) * 1009 + i  # each batch rolls its own dice, or takes would come out as twins
        for j, take in zip(batch, actor.perform(batch, seed)):
            write(j['out'], take.audio, SR)
            out[j['out']] = {'finished': bool(take.finished)}
            done += len(take.audio) / SR
        print(f'  spoke {len(out)} of {len(jobs)}: {done:.0f}s of speech in {time.time() - start:.0f}s, {mx.get_peak_memory() / 1e9:.1f} GB', flush=True)
        time.sleep(0.5)  # others need the graphics chip too
    return out


def design(jobs):
    """[{brief, words, seed, out}] -> writes each `out`: somebody new who fits the description, saying the words."""
    mx = _cap()
    from caster import SR, Caster
    caster, done, start = Caster(MODELS / 'moss'), 0, time.time()
    people = {}
    for j in jobs:
        people.setdefault((j['brief'], j['words']), []).append(j)
    for (brief, words), some in people.items():
        for i in range(0, len(some), STRANGERS):
            orphaned()
            batch = some[i: i + STRANGERS]
            for j, x in zip(batch, caster.invent(brief, words, len(batch), batch[0]['seed'])):
                if len(x) > SR:
                    write(j['out'], x, SR)
                    Path(j['out']).with_suffix('.json').write_text(json.dumps({'brief': brief, 'words': words}, ensure_ascii=False))
            done += len(batch)
            mx.clear_cache()
        print(f'  invented {done} of {len(jobs)} in {time.time() - start:.0f}s, {mx.get_peak_memory() / 1e9:.1f} GB', flush=True)
    return {}


def hear(jobs):
    """[{out}] -> the words it hears in each, and when."""
    mx = _cap()
    from listen import Ears
    ears, out, start = Ears(MODELS / 'ears'), {}, time.time()
    for j in jobs:
        orphaned()
        out[j['out']] = ears.hear(j['out'])
    print(f'  heard {len(jobs)} in {time.time() - start:.0f}s, {mx.get_peak_memory() / 1e9:.1f} GB', flush=True)
    return out


def match(jobs):
    """[{out, listen}] -> a print of the voice (192 numbers), and where it matters what macOS's sound classifier hears."""
    _cap()
    start = time.time()
    from mlx_audio.tts.models.lingv3_tts.speaker import SpeakerEncoder
    net, out = SpeakerEncoder(MODELS / 'match/campplus.safetensors'), {}
    for j in jobs:
        x = read(j['out'], 16000)
        if len(x) < 8000:
            x = np.tile(x, 8000 // max(1, len(x)) + 1)
        v = np.array(net(x, 16000)).reshape(-1)
        out[j['out']] = {'print': [round(float(a), 4) for a in v / np.linalg.norm(v)], 'sounds': None}
    tool = WORK / 'bin/sounds'  # built by setup.py; without it nobody checks whether a laugh is a laugh
    if tool.exists():
        moods = [j for j in jobs if j.get('listen')]
        for i in range(0, len(moods), 100):
            some = {Path(j['out']).name: j['out'] for j in moods[i: i + 100]}
            for line in subprocess.run([str(tool), *some.values()], capture_output=True, text=True).stdout.splitlines():
                name, _, scores = line.partition('\t')
                out[some[name]]['sounds'] = {k: float(v) for k, v in (s.split('=') for s in scores.split())}
    print(f'  matched {len(jobs)} in {time.time() - start:.0f}s', flush=True)
    return out


def accent(jobs):
    """[{out}] -> how much each voice sounds Scottish, Irish, American... Empty if Whisper is not on this Mac."""
    from accent import WHISPER, Reader
    if not WHISPER.exists():
        return {}
    _cap()
    reader = Reader()
    return {j['out']: reader.read(read(j['out'], 16000)) for j in jobs}


if __name__ == '__main__':
    name, path = sys.argv[1], Path(sys.argv[2])
    answer = {'speak': speak, 'design': design, 'hear': hear, 'match': match, 'accent': accent}[name](json.loads(path.read_text()))
    path.with_suffix('.out').write_text(json.dumps(answer))
