/** Maps for the bot: the real one, or the little invented grid from the tests. */
import type { SimMap } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { gridMap } from '../../tests/fixtures/gridMap';

export const mapFor = async (kind: string): Promise<SimMap> => (kind === 'grid' ? gridMap() : loadSimMap(fileSource(`${process.cwd()}/public/map`)));
