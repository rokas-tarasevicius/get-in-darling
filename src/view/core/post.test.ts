import { describe, expect, it } from 'vitest';
import { Post } from './post';

describe('the size of the picture', () => {
  it('is known to its depth at once, not only when the next picture is drawn', () => {
    const post = new Post({ ao: true, taa: true, scale: 1 } as unknown as ConstructorParameters<typeof Post>[0]), depth = (): number[] => { const i = post.hdr.depthTexture!.image as { width: number; height: number }; return [i.width, i.height]; };
    post.resize(1920, 1080); expect(depth()).toEqual([1920, 1080]);
    post.set.scale = 0.5; post.resize(1920, 1080); expect(depth()).toEqual([960, 540]); expect(depth()).toEqual([post.hdr.width, post.hdr.height]);
  });
});
