"""The caster: MOSS-VoiceGenerator (Apache-2.0) invents a person from a written description and lets them say a few words. Used once for each character.

The network comes from mlx-audio, made small enough for this Mac by setup.py. The loop is here because the library makes one take at a time, and several
strangers who fit the same description take hardly longer than one.
"""
import re
from pathlib import Path

import mlx.core as mx
import mlx.nn as nn
import numpy as np

SR = 24000
LONGEST = 400                                                # steps, 32 seconds
HEAT, TOP_P, TOP_K, REPEAT = 1.5, 0.6, 50, 1.1               # the published settings
NEVER = 10 ** 9


def tidy(text, marks):
    """The clean-up its makers do before the model sees a text."""
    text = re.sub(r'\[.*?\]|\{.*?\}|"', '', text.replace('\n', ' '))
    for mark in marks:
        text = text.replace(mark, '，')
    return re.sub(r'([，。！？,.!?;；])+', r'\1', text).strip()


class Caster:
    def __init__(self, folder: Path):
        from mlx_audio.codec.models.moss_audio_tokenizer.moss_audio_tokenizer import AudioTokenizerConfig, MossAudioTokenizer
        from mlx_audio.tts.utils import load_model
        self.model = load_model(str(folder))
        config, weights = AudioTokenizerConfig.from_file(folder / 'codec/config.json'), mx.load(str(folder / 'codec/model.safetensors'))
        config.encoder_kwargs = []  # that half is for copying somebody's voice, which is not what we do
        codec = MossAudioTokenizer(config, projection_keys={k for k in weights if k.endswith(('.input_proj.weight', '.output_proj.weight'))})
        nn.quantize(codec, 64, 8, class_predicate=lambda path, m: f'{path}.scales' in weights)
        codec.load_weights(list(weights.items()))
        self.model.audio_tokenizer = codec

    def prompt(self, brief, words):
        desk = self.model._processor()
        return desk([[desk.build_user_message(text=tidy(words, ''), instruction=tidy(brief, '-_'))]], mode='generation')['input_ids']

    def invent(self, brief, words, count, seed):
        """`count` strangers who fit the brief, each saying the words."""
        mx.random.seed(seed)
        rows = self.codes(self.prompt(brief, words), count)
        return [np.array(self.model._decode_generated_audio([(0, row)])[0]).reshape(-1).astype(np.float32) for row in rows]

    def codes(self, prompt, count, dice=True):
        """The sound as numbers, [count, steps, 17]. The first channel is text and says what comes next; the other sixteen are sound, each one step behind the last."""
        from mlx_audio.tts.models.moss_tts.sampling import sample_token
        m, c = self.model, self.model.config
        start, go, slow, end, stop, nothing, quiet, n = c.audio_start_token_id, c.audio_assistant_gen_slot_token_id, c.audio_assistant_delay_slot_token_id, c.audio_end_token_id, c.im_end_token_id, c.pad_token_id, c.audio_pad_code, c.n_vq
        text, channel, two = m.lm_heads[0], np.arange(n), mx.array([go, slow])
        step, cache = mx.repeat(prompt, count, axis=0), m.make_cache()
        said = step
        speaking, over = np.zeros(count, bool), np.zeros(count, bool)
        length, tail = np.zeros(count, int), np.full(count, NEVER)  # steps of sound so far; steps since the last one, while the channels run out one by one
        for t in range(LONGEST):
            hidden = m.language_model(mx.zeros(step.shape[:2], dtype=mx.int32), cache=cache, input_embeddings=m._build_inputs_embeds(step))[:, -1:]
            word = np.where(tail < n, slow, end)
            speaking &= tail != n
            free = (tail == NEVER) & ~over
            if (free & ~speaking).any():
                ban = np.zeros((count, c.vocab_size), bool)
                ban[:, [nothing, go, slow, end]] = True
                ban[:, stop] = t <= n
                ban[speaking] = True
                ban[speaking, go] = ban[speaking, slow] = False
                logits = mx.where(mx.array(ban), -mx.inf, m._head_logits(hidden, 0)[:, 0].astype(mx.float32) / HEAT)
                word[free] = np.array(sample_token(logits, top_k=TOP_K, top_p=1.0, do_sample=dice))[free]
            elif free.any():  # in the middle of speech there are only two things to say: go on, or stop
                logits = mx.quantized_matmul(hidden, text.weight[two], text.scales[two], text.biases[two], transpose=True, group_size=64, bits=8)[:, 0].astype(mx.float32) / HEAT
                word[free] = np.array(two[sample_token(logits, do_sample=dice)])[free]
            word[over] = nothing
            sound = mx.stack([m._head_logits(hidden, i + 1)[:, 0] for i in range(n)], axis=1).astype(mx.float32) / HEAT
            picked = sample_token(sound, prev_tokens=said[:, :, 1:], repetition_penalty=REPEAT, top_p=TOP_P, top_k=TOP_K, do_sample=dice)
            active = (length[:, None] > channel) & (channel > np.where(tail == NEVER, -1, tail - 1)[:, None]) & ~over[:, None]
            step = mx.concatenate([mx.array(word.astype(np.int32))[:, None], mx.where(mx.array(active), picked, quiet)], axis=1)[:, None].astype(mx.int32)
            said = mx.concatenate([said, step], axis=1)
            mx.eval(said)
            speaking |= word == start
            over |= word == stop
            length = np.where(word == end, 0, length + np.isin(word, (start, go, slow)))
            tail = np.where((tail == NEVER) & (word == slow), 0, tail)
            tail = np.where(tail < n, tail + 1, NEVER)
            if over.all():
                break
        return said[:, prompt.shape[1]:]
