import { expect, it } from 'vitest';
import { creditedHandles } from './Photographers';

it('includes named surveys outside the shopfront index, leaving out group notices and unrelated pictures', () => {
  const source = 'https://www.mapillary.com/app/';
  expect(creditedHandles([
    { source, author: 'Mapillary contributor @survey' },
    { source, author: 'signs, doors on Mapillary' },
    { source, author: 'Mapillary contributors' },
    { source: source + 'user/kerbs', author: 'kerbs and other contributors to Mapillary' },
    { source: 'https://example.org/', author: 'Studio' },
  ])).toEqual(['survey', 'signs', 'doors', 'kerbs']);
});
