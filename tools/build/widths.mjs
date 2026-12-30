/**
 * The minifier folds `font: 700 14px/1 X; font-stretch: 80%` into `font: 700 80% 14px/1 X`. Inside `font` a width may only be a word, so browsers throw the whole
 * line away: the published game lost the type of its signs while the one on the workbench was fine. This takes the width out again.
 */
export const unfold = (css) => css.replace(/([;{\s])font:([^;{}]*?)(?<=[:\s])(\d+(?:\.\d+)?%)\s+((?:max|min|clamp|calc)\(|[\d.]+(?:r?em|px|v[wh]|pt|ch)\b)/g, (_, before, first, width, size) => `${before}font-stretch:${width};font:${first}${size}`)
  // `font` sets the width back to normal, so the width has to come after it.
  .replace(/font-stretch:([\d.]+%);(font:[^;{}]*)/g, '$2;font-stretch:$1');
export const widths = () => ({
  name: 'font-widths', enforce: 'post', apply: 'build',
  generateBundle(_, bundle) { for (const f of Object.values(bundle)) if (f.type === 'asset' && f.fileName.endsWith('.css')) f.source = unfold(typeof f.source === 'string' ? f.source : new TextDecoder().decode(f.source)); },
});
