import type { PropLib } from '../kit/prop';
import { PROPS as CARS } from './cars';
import { PROPS as A } from './furniture-a';
import { PROPS as B } from './furniture-b';
import { PROPS as MARKET } from './market-stall';
import { PROPS as PICCADILLY } from './piccadilly';
import { PROPS as RIVER } from './river';
import { PROPS as TREES } from './trees';

/** Everything that stands in the street, by kind. */
export const PROPS: PropLib = { ...A, ...B, ...CARS, ...TREES, ...PICCADILLY, ...RIVER, ...MARKET };
