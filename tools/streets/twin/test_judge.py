import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import board
from judge import validate


class Scores(unittest.TestCase):
    def test_bad_judgements_are_not_reused(self):
        r = dict(ratings=[5]*9, issues=[['map', 'A tower differs between A and B.']]*3)
        self.assertEqual(validate(dict(pairs=[r]), 1), [r])
        for bad in [dict(r, ratings=[10]*8), dict(r, ratings=[11]*9),
                    dict(r, issues=[['cars', 'Example observation.']]*3), dict(r, issues=[])]:
            with self.assertRaises(ValueError):
                validate(dict(pairs=[bad]), 1)
        with self.assertRaises(ValueError):
            validate(dict(pairs=[r]), 2)

    def test_history_only_compares_complete_sets(self):
        places = [dict(key=k, id=i, group=k, street='</script>', x=-1, z=2)
                  for k, i in [('soho', '1'), ('story', '2')]]
        with TemporaryDirectory() as tmp, patch.object(board, 'ROOT', Path(tmp)):
            for p in places:
                d = Path(tmp, 'photos', p['id'])
                d.mkdir(parents=True)
                (d/'source.json').write_text('{"owner":"test"}')
            for n, subset in enumerate([places, places[:1]]):
                folder = Path(tmp, 'runs', str(n))
                board.begin(folder, str(n), places)
                for p in subset:
                    d = folder/p['key']
                    d.mkdir()
                    (d/'score.json').write_text(json.dumps(dict(score=10+n, game='B', issues=[])))
            rows = board.board(places)
            self.assertEqual([p['score'] for p in rows], [10, 11])
            self.assertNotIn('first', rows[0])
            self.assertEqual(rows[1]['first']['run'], '0')
            self.assertEqual(rows[1]['first']['score'], 10)
            history = json.loads(Path(tmp, 'board.json').read_text())['history']
            self.assertEqual([x['mean'] for x in history if x['group']=='all'], [10])
            self.assertEqual([x['mean'] for x in history if x['group']=='soho'], [10, 11])
            self.assertIn(r'\u003c/script>', Path(tmp, 'index.html').read_text())
