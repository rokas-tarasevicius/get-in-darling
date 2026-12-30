import { expect, test } from 'vitest';
// @ts-expect-error plain JavaScript, shared with the build
import { unfold } from '../../tools/build/widths.mjs';

test('a narrow face keeps its size and family after the minifier', () => {
  expect(unfold('.a{color:red;font:700 62% 14px/1 BL Sign,sans-serif}')).toBe('.a{color:red;font:700 14px/1 BL Sign,sans-serif;font-stretch:62%}');
  expect(unfold('.b{font:800 80% max(14px,.95rem)/1.1 BL Sign,sans-serif;top:1px}')).toBe('.b{font:800 max(14px,.95rem)/1.1 BL Sign,sans-serif;font-stretch:80%;top:1px}');
  expect(unfold('.c{font:800 112% 1em/1 BL Sign}')).toBe('.c{font:800 1em/1 BL Sign;font-stretch:112%}');
});
test('everything else is left alone', () => {
  for (const css of ['.a{font:700 14px/1 BL Sign}', '.a{font:700 120%/1 BL Cab}', '.a{font:inherit;width:80%}', '@font-face{font-family:BL;font-stretch:62% 112%;src:url(x)}']) expect(unfold(css)).toBe(css);
});
