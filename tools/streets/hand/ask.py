"""Questions to Mapillary. "There is no such picture" is an answer and comes back as None. Silence is not an answer: it is waited out, and when it lasts, `NoAnswer` ends the
work, so that nobody takes a broken line for a street without photographs."""
import http.client
import json
import os
import time
import urllib.error
import urllib.request

GRAPH = os.environ.get('MAPILLARY_GRAPH', 'https://graph.mapillary.com')   # a machine without the key asks through one that has it
PATIENCE = 420.                                                             # seconds; `prep.opened` gives a whole street 1500
_silent, why = False, 'nobody answers'


class NoAnswer(RuntimeError): pass


def get(url, headers={}, timeout=90, patience=None):
    """What stands there, or None where they say that there is nothing."""
    global _silent, why
    end = time.time() + (PATIENCE if patience is None else patience); k = 0
    while True:
        if _silent and patience is None: raise NoAnswer(why)                # sixteen ask side by side: when one has waited in vain, all have
        try: return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0', **headers}), timeout=timeout).read()
        except urllib.error.HTTPError as e:
            why = f'HTTP {e.code}'
            try: said = e.read()
            except (OSError, http.client.HTTPException): said = b'limit'
            if e.code < 500 and e.code not in (408, 429) and b'limit' not in said: return None
        except (OSError, http.client.HTTPException) as e: why = type(e).__name__
        if time.time() > end: _silent = _silent or patience is None; raise NoAnswer(why)
        time.sleep(min(20, 1 + 2 * k, max(.1, end - time.time() + .1))); k += 1


def picture(i, fields, key, good):
    """Facts and bytes of one picture, or None: gone, or its facts are not `good` enough. Its signed address lives for minutes only: refused, it is asked for once more."""
    for _ in range(2):
        b = get(f'{GRAPH}/{i}?fields={fields}', {'Authorization': 'OAuth ' + key})
        if b is None: return None
        m = json.loads(b); url = m.pop('thumb_original_url', None)
        if not url or not good(m): return None
        b = get(url)
        if b: return m, b
    return None


def answers():
    """Does anybody answer at all? A question whose answer nobody on the way can know by heart."""
    try: get(f'{GRAPH}/1?fields=id', timeout=30, patience=0); return True
    except NoAnswer: return False
