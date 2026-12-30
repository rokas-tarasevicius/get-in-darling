/** Node only: read the baked map from disk, for tests and bots. Never import this from browser code. */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { MapSource } from './blt';

/** `BL_MAP` points the tests at a bake that is not in `public/map` yet. */
export const fileSource = (dir = process.env.BL_MAP ?? fileURLToPath(new URL('../../public/map/', import.meta.url))): MapSource => (path) => readFile(`${dir}/${path}`);
