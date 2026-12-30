"""Tests for everything that needs no model: data/work/voice/venv/bin/python -B -m unittest discover tools/voice"""
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import mouth  # noqa: E402
import sound  # noqa: E402
import voice  # noqa: E402
import direction  # noqa: E402
from direction import MOODS, aloud, direct, lead, say, which  # noqa: E402
from judge import best, judge, worth_another  # noqa: E402
from listen import compare, words  # noqa: E402

SR = 24000


def hum(seconds, hz=120, sr=SR):
    """Something with the ups and downs of a voice."""
    t = np.arange(int(seconds * sr)) / sr
    f = hz * (1 + 0.15 * np.sin(2 * np.pi * 0.7 * t))
    return (0.3 * np.sign(np.sin(2 * np.pi * np.cumsum(f) / sr)) * np.maximum(0.001, np.sin(2 * np.pi * 2 * t + 0.4))).astype(np.float32)


class Words(unittest.TestCase):
    def test_lets_harmless_differences_through(self):
        for want, got in [("I failed him eleven times.", "I failed him 11 times."), ("It opened in 1979 at 22:35.", "It opened in nineteen seventy nine at twenty two thirty five."), ("Comply with the Aldwych.", "Comply with the Oldwick."),
                          ("On that lamp post since Tuesday.", "On that lamppost since Tuesday."), ("Alright, mum, he is ninety-one.", "All right, mom, he is 91."), ("Then Chantelle went for chips.", "Then Chantel went for chips."),
                          ("Forty years I've been doing this.", "Ugh. Forty years I have been doing this."), ("You will apologise.", "You will apologize."), ("I think so, brother.", "I fink so, bruvver."), ("Bruv, their cab is over there.", "Bruff, there cab is over their."),
                          ("She has not got ten minutes!", "She hasn't got ten minutes!"), ("Manor House, guv.", "Mano House, gov."), ("It's been a long day.", "It has been a long day."),
                          ("You've cancelled. No offence.", "You've canceled. No offense."), ("A cheque for the jewellery, in grey pyjamas.", "A check for the jewelry, in gray pajamas."), ("Travelling by tyre.", "Traveling by tire.")]:
            self.assertEqual(compare(want, got), [], (want, got))

    def test_catches_what_a_player_would_notice(self):
        self.assertEqual(compare("Drive. Just drive.", "Just drive. Just drive."), [('added', '', 'just')])
        self.assertEqual(len(compare("Quick as you can.", "Quick as you can. Quick as you can.")), 4)
        self.assertEqual(compare("So it's cheese.", "So it's teas."), [('wrong', 'cheese', 'teas')])
        self.assertEqual([k for k, _, _ in compare("The wee girl looked at me.", "Voice breaking. The wee girl looked at me.")], ['added', 'added'])
        self.assertEqual(compare("That's my fucking beard.", "That's my beard."), [('missing', 'fucking', '')])
        for want, got in [("There is no way.", "There is one way."), ("Ask my mum.", "Ask my wife."), ("He said he knew.", "He said she knew."), ("I love her.", "I lost her."), ("Turn left here.", "Turn right here."), ("It was hot.", "It was hut in.")]:
            self.assertTrue([k for k, _, _ in compare(want, got) if k != 'vowel'], (want, got))

    def test_two_everyday_words_are_never_quite_the_same_word(self):
        for want, got in [("There's a duck on it!", "There's a dock on it!"), ("The lift is working!", "The left is working!"), ("I've taken a small house there.", "I've taken a small horse there."), ("Morning, London.", "Morning, Leonard."),
                          ("He ticked the wrong box.", "He ticked the wrong bus."), ("She tells everybody.", "She tell everybody."), ("Oh, Ray.", "Ray.")]:
            self.assertEqual(len(compare(want, got)), 1, (want, got))
        for want, got in [("You never looked.", "We never looked."), ("Thirty-four degrees.", "Forty-four degrees."), ("She's at the window.", "Cheese at the window."), ("Asking about the hole.", "Asking about fool.")]:
            self.assertTrue([d for d in compare(want, got) if d[0] not in ('vowel', 'swallowed')], (want, got))
        for want, got in [("Leave on left, Green Lanes.", "Levon left, Green Lanes."), ("It's their tyre.", "It's there tire."), ("I heard him.", "I herd im.")]:
            self.assertEqual(compare(want, got), [], (want, got))

    def test_a_cue_read_out_loud_is_not_part_of_the_next_word(self):
        self.assertEqual(compare("Thirteen hours, and nobody died.", "Yawn, thirteen hours, and nobody died."), [('added', '', 'yawn')])

    def test_never_loses_a_not(self):
        self.assertEqual(compare("He can.", "He can't."), [('added', '', 'not')])
        self.assertEqual(compare("I couldn't lie to her.", "I could lie to her."), [('missing', 'not', '')])
        self.assertTrue(compare("They count you on the bridge.", "They can't you on the bridge."))

    def test_a_slipped_vowel_is_only_a_doubt(self):
        self.assertEqual(compare("Mind the bollards.", "Mind the ballards."), [('vowel', 'bollards', 'ballards')])
        self.assertEqual(compare("No.", "Now."), [('vowel', 'no', 'now')])

    def test_a_swallowed_is_is_only_a_doubt(self):
        self.assertEqual(compare("He's sent a thumbs up.", "He sent a thumbs up."), [('swallowed', 'is', '')])
        self.assertEqual([k for k, _, _ in compare("She has not got ten.", "She not got ten.")], ['swallowed'])

    def test_numbers_however_they_are_written(self):
        for want, got in [("That's £120.", "That's a hundred and twenty pounds."), ("£4.50, love.", "Four pounds fifty, love."), ("1983", "nineteen eighty-three"), ("The 159 bus.", "The one five nine bus."), ("The 159 bus.", "The one fifty nine bus."),
                          ("On the 3rd.", "On the third."), ("A hundred quid.", "100 quid."), ("In 2006.", "In two thousand and six."), ("At 3.15.", "At three fifteen."), ("80p", "eighty pence"),
                          ("Four hundred watts, bearing one six five.", "400 watts, bearing 165."), ("The ninth floor, not the twelfth.", "The 9th floor, not the 12th."), ("Back in the eighties.", "Back in the 80s.")]:
            self.assertEqual(compare(want, got), [], (want, got, words(want), words(got)))
        for want, got in [("That's £120.", "That's a hundred and thirty pounds."), ("The 159 bus.", "The one five eight bus."), ("Ninety pounds.", "Nineteen pounds.")]:
            self.assertTrue(compare(want, got), (want, got))


class Direction(unittest.TestCase):
    def test_covers_every_emotion_in_the_contract(self):
        source = (Path(__file__).parents[2] / 'src/contracts/story.ts').read_text()
        listed = source.split('export type Emotion =')[1].split(';')[0]
        self.assertEqual({e.strip(" '") for e in listed.split('|')}, set(MOODS))

    def test_subtitle_marks_never_reach_the_actor(self):
        self.assertEqual(say('I can’t — I can’t “now”. STOP…'), "I can't, I can't now. Stop...")
        self.assertEqual(say('...Oh. Doing well, my lovely. ...The dog. What? ...No.'), 'Oh. Doing well, my lovely... The dog. What? No.')
        self.assertEqual(say('THIS IS KEITH! From the BBC.'), 'This is keith! From the BBC.')
        self.assertEqual(say("Uber for AJ? And I'd come up, and I'M NOT GOING."), "Uber for AJ? And I'd come up, and I'm not going.")
        self.assertEqual(say('- and then she left. -'), 'And then she left. —')
        self.assertEqual(say('The bridge (the good one) is shut.'), 'The bridge, the good one, is shut.')

    def line(self, text, emotion='neutral', also=None, id_='r.dave.1', foreign=False):
        return {'id': id_, 'text': text, 'emotion': emotion, 'also': also, 'foreign': foreign}

    def test_a_laugh_is_written_out_for_the_actor_but_not_for_the_checker(self):
        said, act, note = direct(self.line("His arse keeps in touch. Doesn't it?", 'laugh'))
        self.assertEqual(said, "His arse keeps in touch. Doesn't it?")
        self.assertEqual(act, "His arse keeps in touch. Ha ha ha! Doesn't it?")
        self.assertIn('laughing', note)
        self.assertEqual(compare(said, act), [])

    def test_a_note_for_one_line_beats_the_note_for_its_mood(self):
        with mock.patch.dict(direction.NOTES, {'r.dave.1': 'wheezing', 'r.dave.2': ['wheezing', 'Heh. No.']}):
            self.assertEqual(direct(self.line('No.', 'tired')), ('No.', '[sigh] No.', 'wheezing'))
            self.assertEqual(direct(self.line('No.', 'laugh', id_='r.dave.2')), ('No.', 'Heh. No.', 'wheezing'))
            self.assertEqual(direct(self.line('Nope.', id_='r.dave.2-clean')), ('Nope.', 'Nope.', 'wheezing'))
            self.assertEqual(direct(self.line('No.', 'sad', 'whisper'))[2], 'whispering, wheezing')
            self.assertNotIn('wheezing', direct(self.line('Non.', foreign=True))[2])
            self.assertEqual(direct(self.line('No.'), 'A man from Cork with a soft Irish accent. Old.')[2], 'a soft Irish accent, wheezing')

    def test_somebody_with_two_voices_uses_the_one_the_note_names(self):
        with mock.patch.dict(direction.NOTES, {'r.sandra.1': ['serene', None, 'lift'], 'r.sandra.2': ['cackling']}):
            self.assertEqual(which(self.line('Doors closing.', id_='r.sandra.1')), 'lift')
            self.assertEqual(which(self.line('Doors closing.', None, 'whisper', id_='r.sandra.2')), 'hush')
            self.assertEqual(direct(self.line('Doors closing.', id_='r.sandra.1')), ('Doors closing.', 'Doors closing.', 'serene'))

    def test_every_note_can_be_read_by_the_actor(self):
        for k, v in direction.NOTES.items():
            note, act = (v[0], v[1] or 'x') if isinstance(v, list) else (v, 'x')
            self.assertFalse(set('()[]') & set(note), k)
            self.assertTrue(act and 3 <= len(note) <= 90, k)

    def test_an_interrupted_line_ends_on_its_last_word(self):
        self.assertTrue(direct(self.line('I never said—'))[0].endswith('said —'))

    def test_the_actor_reads_names_as_londoners_say_them(self):
        self.assertEqual(aloud("Southwark, then Holborn's back door."), "Suthuk, then Hoeburn's back door.")
        for heard in ('Southwark, then Holborn.', 'Suthuk, then Hoeburn.', 'Sudok, then Hoban.'):
            self.assertEqual([d for d in compare('Southwark, then Holborn.', heard) if d[0] != 'vowel'], [], heard)

    def test_figures_are_written_out_for_the_actor(self):
        self.assertEqual(aloud('St Pancras Town Hall, 1959. The number 7 bus, the N29 to SE1.'), 'St Pancras Town Hall, nineteen fifty nine. The number seven bus, the N twenty nine to S E one.')
        self.assertEqual([aloud(t) for t in ('2008', '2016', '1905', '1900', '321', '£120', '7.30', '1,300', '50p')], ['Two thousand and eight', 'Twenty sixteen', 'Nineteen oh five', 'Nineteen hundred', 'Three hundred and twenty one', '£120', '7.30', '1,300', '50p'])

    def test_one_mood_leads(self):
        self.assertEqual([lead('angry', 'whisper'), lead('drunk', 'angry'), lead('drunk'), lead('shocked', 'shout'), lead('sad', 'happy'), lead('laugh', 'cry')], ['whisper', 'angry', 'drunk', 'shout', 'sad', 'laugh'])


class Judging(unittest.TestCase):
    def take(self, text, said, **about):
        me = np.eye(192)[0]
        x = hum(max(1.0, 0.075 * len(text)))
        return judge({'finished': True, 'text': said, 'print': me.tolist(), 'sounds': {}, **about.pop('take', {})}, x, SR, {'text': text, 'lead': 'neutral', 'mood': MOODS['neutral'], 'print': me.tolist(), **about})

    def test_a_good_take_has_nothing_against_it(self):
        t = self.take('I failed him eleven times, and he still sends a card.', 'I failed him 11 times and he still sends a card.')
        self.assertEqual((t['faults'], t['doubts']), ([], []))

    def test_somebody_else_in_the_voice(self):
        me, you = np.eye(192)[0], np.eye(192)[1]
        t = self.take('Anywhere here is fine, thank you.', 'Anywhere here is fine, thank you.', take={'print': (0.62 * me + 0.78 * you).tolist()}, others={'dave': you.tolist()})
        self.assertIn('sounds more like dave', t['doubts'][0])
        self.assertIn('does not sound like them', self.take('Anywhere here is fine, thank you.', 'Anywhere here is fine, thank you.', take={'print': you.tolist()})['faults'][0])

    def test_the_liveliest_right_take_wins(self):
        self.assertEqual(best([{'faults': faults, 'doubts': [], 'score': n} for n, faults in ((9, ['x']), (1, []), (2, []))])['score'], 2)

    def test_an_accent_that_slips_to_america_is_tried_again(self):
        said, home = 'He is in the river with the hat on, and he will not come out.', {'irish': 0.8, 'american': 0.0}
        near, far = (self.take(said, said, reads=home, take={'reads': r}) for r in ({'irish': 0.7, 'american': 0.1}, {'irish': 0.1, 'american': 0.7}))
        self.assertEqual((worth_another(near), worth_another(far)), (False, True))
        self.assertGreater(near['score'], far['score'])
        self.assertFalse(worth_another(self.take(said, said, reads=home)))

    def test_a_calm_line_stays_near_their_own_pitch(self):
        said = 'He is in the river with the hat on, and he will not come out.'
        near, far = (self.take(said, said, hz=hz)['score'] for hz in (120, 85))
        self.assertGreater(near, far)
        self.assertEqual(self.take(said, said, hz=85, lead='shout')['faults'], [])

    def test_a_sigh_that_was_asked_for_is_not_a_word(self):
        said, heard = 'Forty years I have been doing this.', 'Aye, forty years I have been doing this.'
        self.assertEqual(self.take(said, heard, act='[sigh] ' + said)['faults'], [])
        self.assertTrue(self.take(said, heard)['faults'])

    def test_a_swallowed_is_is_no_reason_to_try_again_but_a_missing_laugh_is(self):
        said = 'He is in the river with the hat on, and he will not come out.'
        self.assertFalse(worth_another(self.take(said, 'He in the river with the hat on, and he will not come out.')))
        self.assertTrue(worth_another(self.take(said, said, lead='laugh', mood=MOODS['laugh'])))
        self.assertFalse(worth_another(self.take(said, said, lead='laugh', mood=MOODS['laugh'], take={'sounds': {'laughter': 0.5}})))


class Mouth(unittest.TestCase):
    def test_spelling_to_shapes(self):
        self.assertEqual([mouth.shapes(w).strip('.') for w in ('me', 'boom', 'cake', 'my')], ['pe', 'pop', 'e', 'pae'])

    def test_a_track_lasts_as_long_as_the_sound_and_never_repeats_a_shape(self):
        x = np.concatenate([np.zeros(SR // 2, np.float32), hum(1.5), np.zeros(SR // 4, np.float32)])
        m = mouth.track([('moon', 0.5, 1.2), ('over', 1.2, 2.0)], x, SR)
        moves = mouth.re.findall(r'([-aeop])(\d+)', m, mouth.re.I)
        self.assertEqual(moves[0], ('-', '25'))
        self.assertLessEqual(sum(int(n) for _, n in moves), 113)
        self.assertFalse([1 for a, b in zip(moves, moves[1:]) if a[0].lower() == b[0].lower()])


class Finishing(unittest.TestCase):
    LINE = {'said': 'That bastard owes me money.', 'pause': 0.75, 'lead': 'neutral', 'via': None, 'mute': True}

    def finish(self, x, spoken, **line):
        with tempfile.TemporaryDirectory() as d:
            wav, webm = Path(d) / 'a.wav', Path(d) / 'a.webm'
            voice.write(wav, x, SR)
            self.take = {'file': str(wav), 'words': spoken, 'doubts': []}
            clip = voice.finish(self.take, {**self.LINE, **line}, webm)
            return clip, sound.decode(webm), webm.stat().st_size

    def test_silence_goes_and_the_words_move_with_it(self):
        x = np.concatenate([np.zeros(SR, np.float32), hum(1.0), np.zeros(2 * SR, np.float32), hum(1.0), np.zeros(SR, np.float32)])
        clip, heard, size = self.finish(x, [('that', 1.0, 2.0), ('bastard', 4.0, 5.0)])
        self.assertAlmostEqual(clip['s'], 2.88, delta=0.12)
        self.assertAlmostEqual(len(heard) / sound.RATE, clip['s'], delta=0.03)
        self.assertAlmostEqual(clip['x'][0][0], 1.75, delta=0.1)
        self.assertLess(size, 30000)
        self.assertNotIn('x', self.finish(x, [('bastard', 4.0, 5.0)], mute=False)[0])
        self.assertNotIn('x', self.finish(x, [('custard', 4.0, 5.0)])[0])
        self.assertIn('cannot be muted', self.take['doubts'][0])

    def test_a_muffled_clip_gets_its_treble_back_and_a_clear_one_is_left_alone(self):
        clear = hum(4) + 0.02 * np.random.default_rng(1).normal(0, 1, 4 * SR).astype(np.float32) * (np.abs(hum(4)) > 0.05)
        muffled = sound.sosfiltfilt(sound.butter(8, 4000, fs=SR, output='sos'), clear).astype(np.float32)
        self.assertGreater(sound.treble(clear, SR), -31)
        self.assertIs(sound.brighten(clear, SR), clear)
        self.assertLess(sound.treble(muffled, SR), -40)
        mended = sound.brighten(muffled, SR)
        self.assertAlmostEqual(sound.treble(mended, SR), -24, delta=2)
        self.assertEqual(len(mended), len(muffled))

    def test_a_voice_can_be_turned_down_without_slowing_down(self):
        x = hum(4, hz=200)
        y = sound.turn(x, SR, -4)
        self.assertAlmostEqual(12 * np.log2(sound.prosody(y, SR)['hz'] / sound.prosody(x, SR)['hz']), -4, delta=0.6)
        self.assertAlmostEqual(len(y) / len(x), 1, delta=0.03)

    def test_knows_swearing_from_football(self):
        self.assertEqual([bool(voice.SWEARING.search(w)) for w in ('Arse', 'motherfucker', 'cocked', 'Arsenal', 'Bullock', 'cocktail', 'peacock')], [True, True, False, False, False, False, False])
        self.assertIn('x', self.finish(hum(2), [('ass', 0.5, 0.9)], said='Mind your arse.')[0])
        self.assertNotIn('x', self.finish(hum(2), [('bullock', 0.5, 0.9)], said='We had the Stray Bullock.')[0])

    def test_every_line_ends_up_equally_loud(self):
        for gain in (0.02, 1.0):
            for via in (None, 'phone', 'radio', 'outside'):
                _, heard, _ = self.finish(hum(2.5) * gain, [('that', 0, 2.4)], via=via)
                self.assertAlmostEqual(sound.loudness(heard, sound.RATE), sound.LOUDNESS, delta=1.0, msg=(gain, via))
                self.assertLess(sound.true_peak(heard), 0)


class Casting(unittest.TestCase):
    """What the caster is asked for when nobody has written a brief, only the writers' note."""
    PEOPLE = {'a': {'age': 74, 'voice': 'Swansea, twelve years in London. Deep and slow. She never laughs at her own lines.', 'bio': 'He left her.'},
              'b': {'age': 30, 'voice': 'Peckham, Irish parents. High, quick.', 'bio': 'Has never been out with anyone. His mum minds.'},
              'c': {'age': 41, 'voice': 'Paris, very French accent. A man who shrugs.'}, 'd': {'age': 20, 'bio': 'Nobody.'}}

    def test_reads_the_note(self):
        said = 'I have been waiting here since a quarter past four, and it is the same cloud, and nobody has come to say a word about it.'
        lines = {f'{w}.{i}': {'id': f'{w}.{i}', 'speaker': w, 'text': said, 'emotion': 'neutral', 'also': None, 'via': None, 'foreign': False, 'mute': True} for w in 'abcd' for i in range(2)}
        with mock.patch.object(voice, 'script', lambda extra=None: (self.PEOPLE, lines)), mock.patch.object(voice, 'load', lambda path, empty: empty), mock.patch.object(voice, 'voices', dict):
            asked = voice.briefs([], None)
        self.assertEqual({k: (v['sex'], v['accent']) for k, v in asked.items()}, {'a': ('f', 'welsh'), 'b': ('m', None), 'c': ('m', None)})
        self.assertTrue(asked['a']['brief'].startswith('A 74-year-old woman with a British accent. Swansea'))
        self.assertTrue(asked['c']['brief'].startswith('A 41-year-old man. Paris'))
        self.assertLess(asked['a']['hz'][1], 240)
        self.assertGreater(asked['b']['hz'][0], 90)
        self.assertTrue(20 <= len(asked['a']['words'].split()) <= 36)


class Bookkeeping(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        d = Path(self.dir.name)
        for name, value in {'OUT': d / 'out', 'CAST': d / 'cast', 'LEDGER': d / 'takes.json', 'WORK': d / 'work'}.items():
            patch = mock.patch.object(voice, name, value)
            patch.start()
            self.addCleanup(patch.stop)
        self.addCleanup(self.dir.cleanup)
        (d / 'cast').mkdir()
        voice.write(d / 'cast/dave.flac', hum(3), SR)
        voice.save(d / 'cast/dave.json', voice.dense({'id': 'dave', 'made': 'Invented.', 'hz': 110, 'clips': {'plain': {'file': 'dave.flac', 'words': 'Hello there.', 'print': np.eye(192)[0].tolist()}, 'hush': {'file': 'gone.flac', 'words': 'x', 'print': []}}}))
        base = {'speaker': 'dave', 'emotion': 'neutral', 'also': None, 'via': None, 'foreign': False, 'mute': True}
        self.wanted = {f'r.{i}': {'id': f'r.{i}', 'text': f'Line number {w}, my friend.', **base} for i, w in enumerate(('one', 'two', 'three'))}
        self.spoken = []

        def perform(asks):
            out = {}
            for a in asks:
                f = d / 'work' / f'{a["id"]}-{a["seed"]}.wav'
                voice.write(f, hum(2.2), SR)
                self.spoken.append((a['id'], a['seed']))
                out[a['id']] = [{'file': str(f), 'finished': True, 'text': a['text'], 'words': [('line', 0.1, 0.6)], 'print': np.eye(192)[0].tolist(), 'sounds': {}}]
            return out
        for name, value in {'perform': perform, 'script': lambda extra=None: ({}, self.wanted)}.items():
            patch = mock.patch.object(voice, name, value)
            patch.start()
            self.addCleanup(patch.stop)

    def run_(self, *ids, again=False):
        self.spoken.clear()
        voice.lines(list(ids), None, again)
        return sorted({i for i, _ in self.spoken})

    def test_makes_only_what_is_not_right_yet(self):
        self.assertEqual(self.run_(), ['r.0', 'r.1', 'r.2'])
        self.assertEqual(self.run_(), [])
        self.wanted['r.1']['text'] = 'Something else altogether, my friend.'
        self.assertEqual(self.run_(), ['r.1'])
        (voice.OUT / 'r.0.webm').write_bytes(b'cut short')
        (voice.OUT / 'r.2.webm').unlink()
        self.assertEqual(self.run_(), ['r.0', 'r.2'])
        self.wanted['r.2']['emotion'] = 'drunk'
        self.assertEqual(self.run_(), ['r.2'])
        index = json.loads((voice.OUT / 'index.json').read_text())
        self.assertEqual((sorted(index['clips']), index['voices']), (['r.0', 'r.1', 'r.2'], {'dave': 'Invented.'}))

    def test_a_bad_take_goes_round_again_with_the_next_lines_and_then_gives_up(self):
        said = self.wanted['r.0']['text']
        with mock.patch.object(voice, 'CHUNK', 2), mock.patch('judge.compare', lambda want, got: [('missing', 'my', '')] if want == said else []):
            self.run_()
        rounds = [[i for i, s in self.spoken if s == seed] for seed in (1, 2, 3)]
        self.assertEqual(rounds, [['r.0', 'r.1', 'r.2'], ['r.0'], ['r.0']])
        made = json.loads(voice.LEDGER.read_text())
        self.assertEqual((made['r.0']['faults'], made['r.0']['takes'], made['r.1']['takes']), (['left out "my"'], 3, 1))
        self.assertEqual(list((voice.WORK).glob('*.wav')), [])

    def test_another_go_rolls_new_dice(self):
        self.run_('r.0')
        first = set(self.spoken)
        self.assertEqual(self.run_('r.0', again=True), ['r.0'])
        self.assertFalse(first & set(self.spoken))

    def test_tidy_forgets_lines_that_were_cut(self):
        self.run_()
        del self.wanted['r.1']
        voice.tidy(None)
        self.assertEqual(sorted(f.name for f in voice.OUT.glob('*')), ['index.json', 'r.0.webm', 'r.2.webm'])
        self.assertEqual(sorted(json.loads((voice.OUT / 'index.json').read_text())['clips']), ['r.0', 'r.2'])

    def test_tidy_keeps_a_laugh_that_belongs_to_no_line(self):
        self.run_()
        (voice.OUT / 'dave.the-laugh.webm').write_bytes(b'ha')
        voice.publish({**json.loads(voice.LEDGER.read_text()), 'dave.the-laugh': {'key': 'by hand', 'file': 'f', 'who': 'dave', 's': 1, 'm': '', 'kept': 'his laugh'}})
        voice.tidy(None)
        self.assertTrue((voice.OUT / 'dave.the-laugh.webm').exists())
        self.assertIn('dave.the-laugh', json.loads((voice.OUT / 'index.json').read_text())['clips'])

    def test_a_second_voice_has_its_own_pitch_and_accent(self):
        v = json.loads((voice.CAST / 'dave.json').read_text())
        voice.write(voice.CAST / 'dave.lift.flac', hum(3, 220), SR)
        v['clips']['lift'] = {'file': 'dave.lift.flac', 'words': 'Doors.', 'print': np.eye(192)[0].tolist(), 'hz': 220, 'brief': 'A lift with a standard British accent.'}
        voice.save_voice(v)
        with mock.patch.dict(direction.NOTES, {'r.1': ['serene', None, 'lift']}), mock.patch.dict(direction.MANNERS, clear=True):
            p = [voice.plan(self.wanted[k], voice.voices()['dave']) for k in ('r.0', 'r.1')]
        self.assertEqual([(q['clip'], q['note']) for q in p], [('plain', MOODS['neutral'].note), ('lift', 'a standard British accent, serene')])

    def test_a_line_without_a_note_is_played_in_the_manner_of_the_person(self):
        with mock.patch.dict(direction.MANNERS, {'*': {'dave': 'low, urgent'}, 'r': {'dave': 'half asleep'}}, clear=True):
            notes = [direct({'id': i, 'speaker': 'dave', 'text': 'No.', 'emotion': e, 'also': None, 'foreign': False})[2] for i, e in (('r.9', 'neutral'), ('q.9', 'neutral'), ('q.9', 'happy'))]
        self.assertEqual(notes, ['half asleep', 'low, urgent', f"{MOODS['happy'].note}, low, urgent"])

    def test_a_clip_whose_file_is_gone_is_not_a_clip(self):
        self.assertEqual(list(voice.voices()['dave']['clips']), ['plain'])

    def test_whatever_changes_a_line_makes_it_again(self):
        self.run_()
        with mock.patch.dict(voice.MOODS, {'neutral': voice.MOODS['neutral'].__class__(pause=0.2)}):
            self.assertEqual(len(self.run_()), 3)
        self.assertEqual(len(self.run_()), 3)
        voice.write(voice.CAST / 'dave.flac', hum(3, hz=140), SR)
        self.assertEqual(len(self.run_()), 3)

    def test_the_index_is_put_right_even_with_nothing_to_make(self):
        self.run_()
        (voice.OUT / 'index.json').write_text('<<<<<<< a merge')
        self.assertEqual(self.run_(), [])
        self.assertEqual(len(json.loads((voice.OUT / 'index.json').read_text())['clips']), 3)

    def test_saves_as_it_goes_and_keeps_what_others_merged_meanwhile(self):
        saved, publish = [], voice.publish

        def spy(ledger, wanted=None):
            publish({**ledger, 'theirs.1': {'key': 'k', 'file': 'f', 'who': 'dave', 's': 1, 'm': ''}} if not saved else ledger, wanted)
            saved.append(sorted(json.loads(voice.LEDGER.read_text())))
        with mock.patch.object(voice, 'CHUNK', 1), mock.patch.object(voice, 'publish', spy):
            self.run_()
        self.assertEqual(saved[0], ['r.0', 'theirs.1'])
        self.assertEqual(saved[-1], ['r.0', 'r.1', 'r.2', 'theirs.1'])

    def test_a_ride_plays_without_voices_until_it_is_whole(self):
        clips = lambda: sorted(json.loads((voice.OUT / 'index.json').read_text())['clips'])
        self.run_('r.0', 'r.1')
        self.assertEqual(clips(), [])
        self.assertEqual(self.run_(), ['r.2'])
        self.assertEqual(clips(), ['r.0', 'r.1', 'r.2'])

    def test_a_ride_is_not_whole_with_one_silent_person_in_it(self):
        said = {f'r.{i}': {'speaker': 'dave'} for i in range(40)} | {'r.x': {'speaker': 'ann'}, 'r.0-clean': {'speaker': 'dave'}, 'radio-minuet.vi.1': {'speaker': 'vi'}}
        self.assertEqual(voice.halves(set(said) - {'r.x'}, said), {'r'})
        self.assertEqual(voice.halves(set(said) - {'r.1', 'r.2', 'r.0-clean', 'radio-minuet.vi.1'}, said), set())

    def test_the_report_knows_what_is_out_of_date(self):
        self.run_()
        self.wanted['r.1']['text'] = 'Something else altogether, my friend.'
        (voice.OUT / 'r.2.webm').write_bytes(b'cut short')
        voice.report()
        self.assertIn('**Out of date:** 2 of them', (voice.WORK / 'report.md').read_text())

    def test_a_whisper_is_made_from_the_plain_clip_when_a_line_needs_it(self):
        self.wanted['r.1']['emotion'] = 'whisper'
        with mock.patch.object(voice, 'stage', lambda name, jobs: {j['out']: {'print': np.eye(192)[0].tolist()} for j in jobs}):
            self.run_('r.0')
            self.assertEqual(list(voice.voices()['dave']['clips']), ['plain'])
            voice.report()  # a whisper nobody has recorded yet is no reason to fall over
            self.run_()
            self.assertEqual(sorted(voice.voices()['dave']['clips']), ['hush', 'plain'])
        self.assertEqual(json.loads((voice.CAST / 'dave.json').read_text())['made'], 'Invented.')

    def test_casting_keeps_the_best_stranger_and_drops_the_old_moods(self):
        asked = {'dave': {'brief': 'A man.', 'words': 'Hello there, my friend, how are you?', 'sex': 'm', 'accent': 'scottish', 'hz': (80, 150)}}
        voice.write(voice.CAST / 'dave.hush.flac', hum(1), SR)

        def stage(name, jobs):
            for j in jobs if name == 'design' else []:
                voice.write(j['out'], hum(6, hz={0: 400, 1: 120, 2: 125, 3: 118}[j['seed']]), SR)
                Path(j['out']).with_suffix('.json').write_text(json.dumps({'brief': j['brief'], 'words': j['words']}))
            n = lambda j: Path(j['out']).stem[-1]
            return {j['out']: {'hear': {'text': 'Hello there, my friend, how are you?' if n(j) != '1' else 'Goodbye to you all, I am off home to bed now.'}, 'match': {'print': np.eye(192)[3].tolist()}, 'accent': {'scottish': 0.9 if n(j) == '2' else 0.2}}.get(name) for j in jobs}
        with mock.patch.object(voice, 'briefs', lambda ids, extra: asked), mock.patch.object(voice, 'stage', stage), mock.patch.object(voice.subprocess, 'run', wraps=voice.subprocess.run) as run:
            run.side_effect = lambda cmd, *a, **k: mock.Mock(returncode=0) if str(cmd[-1]) == 'casting' else mock.DEFAULT
            voice.cast(['dave'], None, takes=4)
            self.assertFalse((voice.CAST / 'dave.hush.flac').exists())
            voice.write(voice.CAST / 'dave.hush.flac', hum(1), SR)
            voice.cast(['dave'], None, takes=4)  # the same choice again changes nothing
            self.assertTrue((voice.CAST / 'dave.hush.flac').exists())
        v = voice.voices()['dave']
        self.assertIn('take 2', v['made'])
        self.assertEqual((list(v['clips']), v['clips']['plain']['words'], v['accent']), (['plain'], asked['dave']['words'], 'scottish'))


if __name__ == '__main__':
    unittest.main()
