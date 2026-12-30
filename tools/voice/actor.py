"""The actor: VoxCPM2 (OpenBMB, Apache-2.0) on this Mac's graphics chip. Chosen over another in an audition, for how it acts.

It hears a clip of the character for the voice, and reads a note on how to play the line: "(cracking up at her own joke)Nine years we've not spoken."
The network comes from mlx-audio; the loop is here because the library speaks one line at a time, and a dozen at once take little longer than three.
"""
import math
from dataclasses import dataclass
from pathlib import Path

import mlx.core as mx
import mlx.nn as nn
import numpy as np

SR, EAR = 48000, 16000            # it speaks at one rate and listens at another
PACE = 6.25                       # steps of sound per second
STEPS, GUIDE = 10, 2.0            # the published settings
BEFORE, PIECE = 24, 40            # the decoder looks back less than 24 frames (a second); it works on 40 at a time, or a long line would need 6 GB


@dataclass
class Take:
    audio: np.ndarray
    finished: bool                # it stopped by itself rather than running into the limit


def longest(text, slow=1.0):
    """Steps a line may take before we call it a runaway."""
    words = max(len(text.split()), sum(3 if c > '⺀' else 0.12 for c in text))  # not every language puts spaces between its words
    return int(PACE * (2.5 + words * 0.75 * slow))


class Actor:
    def __init__(self, folder: Path):
        from mlx_audio.tts.utils import load_model
        self.m = load_model(str(folder))
        self.vae, self.size = self.m.audio_vae, self.m.patch_size
        self.kind = self.m.base_lm.embed_tokens(mx.array([[0]])).dtype
        self.clips = {}
        # Nine tenths of the work is the diffusion step and the decoder, always on the same shapes, so both are compiled.
        flow = self.m.feat_decoder
        rope = flow.estimator.decoder.rope(mx.arange(2 + 1 + 2 * self.size).astype(mx.int32))
        flow.estimator.decoder.rope = lambda _: rope
        t = mx.linspace(1, 0, STEPS + 1)
        t = (t + (mx.cos(math.pi / 2 * t) - 1 + t)).astype(self.kind)
        mx.eval(rope, t)
        self.flow = mx.compile(lambda mind, last, dice: flow.solve_euler(dice, t, mind, last, cfg_value=GUIDE))
        self.wave = mx.compile(self.vae.decode)

    def clip(self, name, audio16k):
        """Listens to a clip once and remembers it: [steps, 4, 64]."""
        if name not in self.clips:
            n = self.size * self.vae.chunk_size
            z = self.vae.encode(mx.array(np.pad(audio16k, (0, -len(audio16k) % n)).astype(np.float32))[None, None], EAR)[0]
            self.clips[name] = z.reshape(-1, self.size, z.shape[-1])
            mx.eval(self.clips[name])
            mx.clear_cache()

    def _prompt(self, job):
        """(tokens, sound, where it is sound) for one job."""
        m, voice = self.m, self.clips[job['clip']]
        words = m._tokenize((f'({job["note"]})' if job['note'] else '') + job['text']) + [m.audio_start_token]
        tokens = [m.ref_audio_start_token, *[0] * voice.shape[0], m.ref_audio_end_token, *words]
        still = mx.zeros((1, *voice.shape[1:]), voice.dtype)
        sound = mx.concatenate([still, voice, still, mx.zeros((len(words), *voice.shape[1:]), voice.dtype)])
        return tokens, sound, [False, *[True] * voice.shape[0], False, *[False] * len(words)]

    def perform(self, jobs, seed) -> list[Take]:
        """`jobs`: [{clip, text, note, most}], all spoken at once."""
        m = self.m
        mx.random.seed(seed)
        prompts = [self._prompt(j) for j in jobs]
        size, width = len(jobs), max(len(p[0]) for p in prompts)
        tokens, there, heard = np.zeros((size, width), np.int32), np.zeros((size, width), bool), np.zeros((size, width), bool)
        rows = []
        for i, (t, sound, where) in enumerate(prompts):  # short prompts are padded at the front, so that everybody starts to speak at once
            tokens[i, width - len(t):], there[i, width - len(t):], heard[i, width - len(t):] = t, True, where
            rows.append(mx.pad(sound, [(width - len(t), 0), (0, 0), (0, 0)]))
        sound, there = mx.stack(rows).astype(self.kind), mx.array(there)
        is_sound = mx.array(heard).astype(self.kind)[:, :, None]
        is_text = mx.array(~heard).astype(self.kind)[:, :, None]
        scale = m.args.lm_config.scale_emb if m.args.lm_config.use_mup else 1.0
        felt = m.enc_to_lm_proj(m.feat_encoder(sound))
        x = is_text * m.base_lm.embed_tokens(mx.array(tokens)) * scale + is_sound * felt
        look = mx.tril(mx.ones((width, width), mx.bool_)) & there[:, None, None, :] | mx.eye(width, dtype=mx.bool_)
        out, memory = m.base_lm(inputs_embeds=x, mask=look)
        out = m.fsq_layer(out) * is_sound + out * is_text
        rest, memory2 = m.residual_lm(inputs_embeds=m.fusion_concat_proj(mx.concatenate([out, is_sound * felt], axis=-1)), mask=look)
        mind, mind2, last = out[:, -1], rest[:, -1], sound[:, -1]
        limits, who = np.array([j['most'] for j in jobs]), np.arange(size)  # who is still speaking
        done, made = np.zeros(size, bool), [[] for _ in jobs]
        for step in range(int(limits.max())):
            dice = mx.random.normal((len(who), last.shape[-1], self.size)).astype(self.kind)
            piece = self.flow(mx.concatenate([m.lm_to_dit_proj(mind), m.res_to_dit_proj(mind2)], axis=-1), last.transpose(0, 2, 1), dice).transpose(0, 2, 1)
            stop = mx.argmax(m.stop_head(nn.silu(m.stop_proj(mind))), axis=-1)
            felt = m.enc_to_lm_proj(m.feat_encoder(piece[:, None]))
            there = mx.concatenate([there, mx.ones((len(who), 1), mx.bool_)], axis=1)
            look = there[:, None, None, :]
            out, memory = m.base_lm(inputs_embeds=felt, mask=look, cache=memory)
            mind, last = m.fsq_layer(out[:, -1]), piece
            rest, memory2 = m.residual_lm(inputs_embeds=m.fusion_concat_proj(mx.concatenate([mind[:, None], felt], axis=-1)), mask=look, cache=memory2)
            mind2 = rest[:, -1]
            mx.eval(piece, stop, mind, mind2, memory, memory2)
            for row, i in enumerate(who):
                if not done[i]:
                    made[i].append(piece[row])
            done[who] |= (np.array(stop) == 1) & (step > 2) | (step + 1 >= limits[who])
            if done.all():
                break
            left = np.flatnonzero(~done[who])
            if len(left) <= len(who) - 4 or len(left) <= len(who) // 2:  # no work for those who have finished
                keep, who = mx.array(left), who[left]
                there, mind, mind2, last = there[keep], mind[keep], mind2[keep], last[keep]
                memory, memory2 = ([(k[keep], v[keep]) for k, v in c] for c in (memory, memory2))
        del memory, memory2
        mx.clear_cache()
        return [Take(self._sound(mx.concatenate(made[i])), len(made[i]) < limits[i]) for i in range(size)]

    def _sound(self, frames):
        z, parts = np.array(frames.astype(mx.float32)), []
        for a in range(0, len(z), PIECE):
            start = max(0, a - BEFORE)
            part = z[start: a + PIECE]
            wave = self.wave(mx.array(np.pad(part, ((0, BEFORE + PIECE - len(part)), (0, 0))))[None])[0, (a - start) * self.vae.decode_chunk_size: len(part) * self.vae.decode_chunk_size]
            parts.append(np.array(wave.astype(mx.float32)))
        mx.clear_cache()
        return np.concatenate(parts)
