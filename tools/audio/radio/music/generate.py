"""Asks a local ACE-Step 1.5 server (acestep.cpp, MIT) for takes of the tracks in tracks.json.

  python generate.py tracks.json out/ --only contraflow,low-water --takes 3 [--dit turbo] [--no-lm]

Each take leaves three files: <id>.<take>.wav, <id>.<take>.vae (its latent, for repairs and loops) and <id>.<take>.json (the exact request).
Takes that already exist are skipped, so it can be stopped and started.
"""
import argparse, json, pathlib, sys, time, urllib.error, urllib.request, uuid

BASE = 'http://127.0.0.1:8099'
DIT = {'turbo': 'acestep-v15-xl-turbo-Q8_0.gguf', 'sft': 'acestep-v15-xl-sft-Q8_0.gguf'}
STEPS = {'turbo': dict(inference_steps=8, guidance_scale=1.0, shift=3.0), 'sft': dict(inference_steps=32, guidance_scale=1.0, shift=1.0)}


def http(method, path, body=None, ctype='application/json'):
    r = urllib.request.Request(BASE + path, data=body, method=method, headers={'Content-Type': ctype} if body is not None else {})
    with urllib.request.urlopen(r, timeout=120) as f:
        return f.headers.get('Content-Type', ''), f.read()


def ready():
    """Waits for the server to be there: it may be restarting."""
    while True:
        try: http('GET', '/health'); return
        except OSError: time.sleep(5)


def job(path, body, ctype='application/json'):
    """Submits, waits, and returns the finished result."""
    ready()
    jid = json.loads(http('POST', path, body, ctype)[1])['id']
    while True:
        time.sleep(1.5)
        st = json.loads(http('GET', f'/job?id={jid}')[1])['status']
        if st == 'done':
            return http('GET', f'/job?id={jid}&result=1')
        if st in ('failed', 'cancelled'):
            raise RuntimeError(f'{path} {st}')


def parts(ctype, data):
    """Splits a multipart/mixed reply into (content type, bytes)."""
    if 'multipart' not in ctype:
        return [(ctype, data)]
    b = ctype.split('boundary=')[1].strip().strip('"').encode()
    out = []
    for p in data.split(b'--' + b)[1:]:
        if p[:2] == b'--':
            break
        head, _, body = p.lstrip(b'\r\n').partition(b'\r\n\r\n')
        out.append((head.decode('latin1').lower(), body[:-2] if body.endswith(b'\r\n') else body))
    return out


def form(fields):
    b = uuid.uuid4().hex
    out = b''
    for name, (ctype, filename, data) in fields.items():
        out += f'--{b}\r\nContent-Disposition: form-data; name="{name}"' .encode() + (f'; filename="{filename}"'.encode() if filename else b'') + f'\r\nContent-Type: {ctype}\r\n\r\n'.encode() + data + b'\r\n'
    return out + f'--{b}--\r\n'.encode(), f'multipart/form-data; boundary={b}'


def synth(req, src=None, ref=None):
    """Renders a request. `src` and `ref` are latents (raw .vae bytes) for repaint and cover."""
    if src is None:
        ctype, data = job('/synth', json.dumps(req).encode())
    else:
        f = {'request': ('application/json', '', json.dumps(req).encode()), 'src_latents': ('application/octet-stream', 'src.vae', src)}
        if ref is not None:
            f['ref_latents'] = ('application/octet-stream', 'ref.vae', ref)
        ctype, data = job('/synth', *form(f))
    wav = vae = None
    for h, body in parts(ctype, data):
        if 'audio' in h: wav = body
        elif 'octet' in h: vae = body
    return wav, vae


def request_for(t, take, dit, fmt='wav24'):
    r = {k: t[k] for k in ('caption', 'bpm', 'duration', 'keyscale', 'timesignature') if k in t}
    r['lyrics'] = t.get('lyrics', '[Instrumental]')
    r['vocal_language'] = t.get('vocal_language', 'en' if 'lyrics' in t else 'unknown')
    r |= STEPS[dit] | {'seed': 1000 * t.get('salt', 1) + take, 'lm_seed': 7000 * t.get('salt', 1) + take, 'synth_model': DIT[dit], 'lm_model': 'acestep-5Hz-lm-4B-Q8_0.gguf', 'output_format': fmt, 'use_cot_caption': False}
    return r


def main():
    a = argparse.ArgumentParser()
    a.add_argument('tracks'); a.add_argument('out'); a.add_argument('--only', default=''); a.add_argument('--takes', type=int, default=1); a.add_argument('--first', type=int, default=0)
    a.add_argument('--dit', default='turbo'); a.add_argument('--no-lm', action='store_true')
    o = a.parse_args()
    out = pathlib.Path(o.out); out.mkdir(parents=True, exist_ok=True)
    tracks = json.loads(pathlib.Path(o.tracks).read_text())
    only = [s for s in o.only.split(',') if s]
    for take in range(o.first, o.first + o.takes):
        for t in tracks:
            if only and t['id'] not in only: continue
            stem = out / f"{t['id']}.{o.dit}{'-nolm' if o.no_lm else ''}{take}"
            if stem.with_name(stem.name + '.wav').exists(): continue
            t0, plan = time.time(), stem.with_name(stem.name + '.json')
            for attempt in range(4):
                try:
                    # The plan is kept as soon as it is made, so a crash only costs the half that crashed.
                    if plan.exists(): r = json.loads(plan.read_text())
                    else:
                        r = request_for(t, take, o.dit)
                        if not o.no_lm:
                            r = json.loads(job('/lm', json.dumps(r).encode())[1]); r = r[0] if isinstance(r, list) else r
                            r |= {'synth_model': DIT[o.dit], 'output_format': 'wav24'}
                        plan.write_text(json.dumps(r))
                    t1 = time.time(); wav, vae = synth(r); break
                except (RuntimeError, OSError) as e:
                    print('RETRY', stem.name, e, flush=True); time.sleep(5)
            else:
                print('FAILED', stem.name, flush=True); continue
            for ext, data in (('.vae', vae), ('.wav', wav)):
                if data: stem.with_name(stem.name + ext).write_bytes(data)
            print(f'done {stem.name} lm {t1 - t0:.0f}s synth {time.time() - t1:.0f}s', flush=True)
    print('BATCH DONE', flush=True)


if __name__ == '__main__':
    sys.exit(main())
