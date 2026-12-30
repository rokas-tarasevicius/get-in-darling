"""Assemble a local, portable board. No server or network requests on open."""
import datetime as dt
import json
from statistics import mean

from judge import CREWS, HERE, ROOT


def save(path, text):
    tmp = path.with_suffix(path.suffix + '.tmp')
    tmp.write_text(text)
    tmp.replace(path)


def board(places):
    cautions = json.loads((HERE / 'cautions.json').read_text())
    panel = {p['key']: p for p in places}
    first, latest, history = {}, {}, []
    for run in (ROOT / 'runs').glob('*'):
        meta = run / 'run.json'
        if not meta.exists():
            continue
        info = json.loads(meta.read_text())
        scores = {}
        for path in run.glob('*/score.json'):
            key = path.parent.name
            if key not in panel or info['photos'].get(key) != panel[key]['id']:
                continue
            result = json.loads(path.read_text())
            scores[key] = result['score']
            if key not in first or first[key]['time'] > info['time']:
                first[key] = dict(time=info['time'], run=run.name, score=result['score'])
            if key not in latest or latest[key]['time'] < info['time']:
                latest[key] = dict(result, time=info['time'], run=run.name, rev=info['rev'])
        # Never let 60 West End pictures move the London-wide average.
        for group in ['all', 'soho', 'story', 'zone', 'famous']:
            keys = [k for k, p in panel.items() if group in ('all', p['group'])]
            if keys and all(k in scores for k in keys):
                history.append(dict(group=group, time=info['time'], rev=info['rev'],
                                    mean=round(mean(scores[k] for k in keys), 1)))
    rows = []
    for k, result in latest.items():
        p = panel[k]
        if result['run'] != first[k]['run']:
            result['first'] = first[k]
        source = json.loads((ROOT / 'photos' / p['id'] / 'source.json').read_text())
        rows.append({**{a: b for a, b in p.items() if a != 'R'}, **result, 'owner': source['owner'], 'caution': cautions.get(k)})
    rows.sort(key=lambda r: (r['score'], r['key']))
    data = dict(rows=rows, total=len(panel), history=sorted(history, key=lambda x: x['time']))
    encoded = json.dumps(data, ensure_ascii=False)
    save(ROOT / 'board.json', encoded)
    save(ROOT / 'index.html', (HERE / 'board.html').read_text().replace('/*DATA*/', encoded.replace('<', r'\u003c')))
    for crew in CREWS:
        lines = ['score\tkey\tstreet\ttile\trevision\tgame column\tobservation\tcamera check']
        for p in rows:
            for owner, issue in p['issues']:
                if owner != crew:
                    continue
                tile = f"{int(p['x']//256)}_{int(p['z']//256)}"
                fields = [p['score'], p['key'], p['street'], tile, p['rev'], p['game'], issue, p['caution'] or '']
                lines.append('\t'.join(' '.join(str(v).split()) for v in fields))
        save(ROOT / (crew + '.tsv'), '\n'.join(lines)+'\n')
    return rows


def begin(folder, rev, rows):
    folder.mkdir(exist_ok=True, parents=True)
    stamp = folder / 'run.json'
    if not stamp.exists():
        data = dict(rev=rev, time=dt.datetime.now(dt.UTC).isoformat(timespec="microseconds"),
                    photos={p['key']: p['id'] for p in rows})
        save(stamp, json.dumps(data))
