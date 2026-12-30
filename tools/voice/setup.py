"""Fetches the models into data/work/voice/models: python setup.py for acting (3.8 GB), python setup.py casting for casting (3.2 GB more)."""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORK = HERE.parents[1] / 'data/work/voice'
MODELS = WORK / 'models'
KEEP_FREE_GB = 8
os.environ.update(HF_HOME=str(WORK / 'hub'), HF_HUB_DISABLE_TELEMETRY='1', HF_HUB_DISABLE_IMPLICIT_TOKEN='1', HF_XET_CHUNK_CACHE_SIZE_BYTES='0')
VOX = ('mlx-community/VoxCPM2-8bit', 'd52725898a0675703f7f9ddc5a4d1a3cdbb99032')
EARS = ('mlx-community/cohere-transcribe-2.0-nano-8bit', 'a672c2ff33b580749bd81473b4526a1a0b021e9f')
MATCH = ('mlx-community/Step-Audio-2-token2wav', 'e21026b660069e6d1b9ac5c9a51e08ed0201f30e')
MOSS = ('OpenMOSS-Team/MOSS-VoiceGenerator', '702ec467e43d4eb8c1ab48acc1de2f4c6455305c')
CODEC = ('OpenMOSS-Team/MOSS-Audio-Tokenizer', '3cd226ba2947efa357ef453bcad111b6eafba782')


def room(gb, folder):
    """Refuses to fill the disk. What an interrupted download already fetched does not count twice."""
    have = sum(f.stat().st_size for f in folder.rglob('*') if f.is_file()) / 1e9 if folder.exists() else 0
    free, gb = shutil.disk_usage(WORK).free / 1e9, max(0, gb - have)
    if free - gb < KEEP_FREE_GB:
        sys.exit(f'This needs {gb:.1f} GB and only {free:.0f} GB are free: it would leave less than {KEEP_FREE_GB} GB. Free some space first.')


def ready(folder, repo):
    """There, and the version we ask for. Folders from before we wrote that down count as right."""
    note = folder / 'revision'
    return folder.is_dir() and (not note.exists() or note.read_text() == repo[1])


def fetch(repo, to, files=None):
    """Into <to>.part, which gets its real name only when everything is there. Stopping half way is fine: it goes on from where it was."""
    from huggingface_hub import snapshot_download
    part = to.with_name(to.name + '.part')
    snapshot_download(repo[0], revision=repo[1], local_dir=part, allow_patterns=files)
    shutil.rmtree(part / '.cache', ignore_errors=True)
    (part / 'revision').write_text(repo[1])
    shutil.rmtree(to, ignore_errors=True)
    part.rename(to)


def pieces(repo, file, wanted=lambda name: True):
    """The tensors of a file on the Hub, one at a time, without ever keeping the file."""
    import mlx.core as mx
    import numpy as np
    from huggingface_hub import HfFileSystem
    with HfFileSystem().open(f'{repo[0]}@{repo[1]}/{file}', block_size=2 ** 26) as f:
        start = 8 + (size := int.from_bytes(f.read(8), 'little'))
        tensors = {k: v for k, v in json.loads(f.read(size)).items() if k != '__metadata__' and wanted(k)}
        for name, t in sorted(tensors.items(), key=lambda kv: kv[1]['data_offsets']):
            a, b = t['data_offsets']
            f.seek(start + a)
            raw = np.frombuffer(f.read(b - a), {'BF16': np.uint16, 'F32': np.float32}[t['dtype']]).reshape(t['shape'])
            yield name, mx.array(raw).view(mx.bfloat16) if t['dtype'] == 'BF16' else mx.array(raw)


def small(tensors, big, dtype):
    """Large matrices at 8 bits, the rest in `dtype`. A quarter to a half of the size, and no difference anybody could hear."""
    import mlx.core as mx
    out = {}
    for k, v in tensors:
        if v.ndim == 2 and big(k):
            q, s, b = mx.quantize(v.astype(mx.float32), 64, 8)
            name = k.removesuffix('.weight')
            out[k], out[name + '.scales'], out[name + '.biases'] = q, s.astype(dtype), b.astype(dtype)
        else:
            out[k] = v.astype(dtype)
        mx.eval([x for n, x in out.items() if n.startswith(k.removesuffix('.weight'))])
    return out


def mlx_name(k):
    return k.replace('.linear1.', '.ffn.0.').replace('.linear2.', '.ffn.2.').replace('_projs.0.', '_proj.')


def casting():
    """MOSS-VoiceGenerator and the half of its codec that makes sound. The originals are 11 GB; they are made small on their way in."""
    import mlx.core as mx
    from huggingface_hub import hf_hub_download
    to, part = MODELS / 'moss', MODELS / 'moss.part'
    if ready(to, MOSS):
        return
    room(3.3, part)
    print('Fetching the caster (8 GB pass by, 3.2 GB stay)...', flush=True)
    shutil.rmtree(part, ignore_errors=True)
    (part / 'codec').mkdir(parents=True)
    for f in ('config.json', 'tokenizer.json', 'tokenizer_config.json', 'vocab.json', 'merges.txt', 'special_tokens_map.json', 'added_tokens.json'):
        shutil.copy(hf_hub_download(MOSS[0], f, revision=MOSS[1]), part / f)
    shutil.copy(hf_hub_download(CODEC[0], 'config.json', revision=CODEC[1]), part / 'codec/config.json')
    config = json.loads((part / 'config.json').read_text())
    config['quantization'] = {'group_size': 64, 'bits': 8}
    (part / 'config.json').write_text(json.dumps(config, indent=1))
    mx.save_safetensors(str(part / 'model.safetensors'), small(pieces(MOSS, 'model.safetensors'), lambda k: not k.startswith('emb_ext'), mx.bfloat16), metadata={'format': 'mlx'})
    codec = {}
    for f in ('model-00001-of-00002.safetensors', 'model-00002-of-00002.safetensors'):
        named = ((mlx_name(k), v) for k, v in pieces(CODEC, f, lambda k: not k.startswith('encoder.')))
        codec.update(small(named, lambda k: '.transformer.' in k, mx.float32))
    mx.save_safetensors(str(part / 'codec/model.safetensors'), codec, metadata={'format': 'mlx'})
    (part / 'revision').write_text(MOSS[1])
    shutil.rmtree(to, ignore_errors=True)
    part.rename(to)


def sounds():
    """macOS can hear a laugh, a sob, a whisper. The little program that asks it needs Apple's compiler."""
    tool, source = WORK / 'bin/sounds', HERE / 'sounds.swift'
    if sys.platform != 'darwin' or tool.exists() and tool.stat().st_mtime >= source.stat().st_mtime:
        return
    tool.parent.mkdir(parents=True, exist_ok=True)
    if subprocess.run(['xcode-select', '-p'], capture_output=True).returncode or subprocess.run(['swiftc', '-O', str(source), '-o', str(tool)], capture_output=True).returncode:
        print('Without the Command Line Tools (xcode-select --install) nobody checks whether a laugh is really a laugh. Carrying on.')


if __name__ == '__main__':
    MODELS.mkdir(parents=True, exist_ok=True)
    if sys.argv[1:] == ['casting']:
        casting()
        shutil.rmtree(WORK / 'hub', ignore_errors=True)
        sys.exit()
    sounds()
    if not ready(MODELS / 'voxcpm2', VOX):
        room(3.3, MODELS / 'voxcpm2.part')
        print('Fetching the actor (3.2 GB)...', flush=True)
        fetch(VOX, MODELS / 'voxcpm2')
    if not ready(MODELS / 'ears', EARS):
        room(0.6, MODELS / 'ears.part')
        print('Fetching the checker (0.6 GB)...', flush=True)
        fetch(EARS, MODELS / 'ears')
    if not ready(MODELS / 'match', MATCH):
        fetch(MATCH, MODELS / 'match', ['campplus.safetensors'])
    shutil.rmtree(WORK / 'hub', ignore_errors=True)
