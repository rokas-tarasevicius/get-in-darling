import { CanvasTexture, SRGBColorSpace, type Texture } from 'three';
import { seedFor, type Look } from './cast';
import { maturity } from './sculpt';
import { once } from '../core/slim';

const colours = { fair: '#dcac68', silver: '#cfc9c2', copper: '#bb5932', plum: '#993562', espresso: '#301f1b' };

/** Safari cannot blur on a canvas. Without a stand-in children there had an adult's stubble, and dyed hair ended in a hard line across the forehead. */
const blurs = () => 'filter' in CanvasRenderingContext2D.prototype;
/** A picture gone soft: made very small, and drawn large again by whoever uses it. */
function small(image: ImageBitmap, pixels: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(image.width / pixels));
  c.height = Math.max(1, Math.round(image.height / pixels));
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(image, 0, 0, c.width, c.height);
  return c;
}

/** The supplied face atlases all use the same unwrap. Paint into a private copy
 * once, including a feathered hairline. Eyes and teeth occupy the bottom strip. */
export function makeup(map: Texture, look: Look, hairCards: boolean) {
  const age = maturity(look.age);
  if (look.age >= 18 && !look.tired && !look.style && !look.hair && !look.freckles && !look.makeup && !age) return map;
  let seed = seedFor(look.name + look.height);
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const canvas = document.createElement('canvas');
  const image = map.image as ImageBitmap;
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  ctx.scale(image.width / 1000, image.height / 1000);
  if (look.age < 18 && !hairCards) {
    // Soften stubble and deep folds on the adult atlas while keeping the lip
    // edge, eyes and hairline. The mouth interior has a separate UV island.
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(500, 384, 154, 116, 0, 0, 2 * Math.PI);
    ctx.moveTo(555, 403);
    ctx.ellipse(500, 403, 55, 17, 0, 0, 2 * Math.PI);
    ctx.moveTo(539, 343);
    ctx.ellipse(500, 343, 39, 24, 0, 0, 2 * Math.PI);
    for (const x of [430, 570]) {
      ctx.moveTo(x + 41, 284);
      ctx.ellipse(x, 284, 41, 22, 0, 0, 2 * Math.PI);
    }
    ctx.clip('evenodd');
    ctx.globalAlpha = 0.85;
    if (blurs()) {
      ctx.filter = 'blur(10px)';
      ctx.drawImage(image, 0, 0, 1000, 1000);
    } else {
      ctx.imageSmoothingQuality = 'high';
      const soft = small(image, 20);
      ctx.drawImage(soft, 0, 0, 1000, 1000);
      soft.width = soft.height = 0;
    }
    ctx.restore();
  }
  if (look.hair) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = look.hair === 'silver' ? 0.63 : 0.42;
    ctx.fillStyle = colours[look.hair];
    if (hairCards) ctx.fillRect(0, 0, 1000, 1000);
    else {
      let aside = 0;
      if (blurs()) ctx.filter = 'blur(13px)';
      else {
        // Only the shadow falls on the picture: the shape itself stands beside it. A shadow is as soft as a blur of half its size.
        aside = 3000;
        ctx.shadowColor = colours[look.hair];
        ctx.shadowBlur = 26;
        ctx.shadowOffsetX = (aside * image.width) / 1000;
      }
      ctx.beginPath();
      ctx.rect(-aside, 0, 1000, 486);
      // The face stays out of it, down to the edge of the dye and no further: the rest of the oval used to colour the throat.
      const jaw = Math.asin((486 - 380) / 241);
      ctx.moveTo(500 - aside - 235 * Math.cos(jaw), 486);
      ctx.ellipse(500 - aside, 380, 235, 241, 0, Math.PI - jaw, 2 * Math.PI + jaw);
      ctx.closePath();
      ctx.fill('evenodd');
    }
    ctx.restore();
  }
  if (hairCards && age > 0) {
    // Thin the outer layer, leaving the painted roots underneath.
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = age * 0.24;
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, 1000, 1000);
  }
  if (!hairCards) {
    const oval = (x: number, y: number, w: number, h: number, colour: string, alpha: number, angle = 0) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(w, h);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, colour);
      g.addColorStop(1, 'transparent');
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    };
    // Paired shadow and reflected light along each crease. Taper the ends
    // so lines survive mipmapping without reading as ink up close.
    function line(x: number, y: number, cx: number, cy: number, ex: number, ey: number, width: number, amount: number) {
      ctx.lineCap = 'round';
      for (const offset of [width * 0.85, 0]) {
        const gradient = ctx.createLinearGradient(x, y, ex, ey);
        gradient.addColorStop(0, 'transparent');
        gradient.addColorStop(0.48, offset ? '#ffdfb6' : '#331618');
        gradient.addColorStop(1, 'transparent');
        ctx.globalAlpha = amount * (offset ? 0.58 : 1);
        ctx.strokeStyle = gradient;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x, y + offset);
        ctx.quadraticCurveTo(cx, cy + offset, ex, ey + offset);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    for (const side of [-1, 1]) {
      const at = (x: number) => 500 + x * side;
      const degree = age * (0.92 + 0.13 * rand());
      if (look.freckles || degree > 0.08) {
        for (let i = 0; i < 96; i++) {
          const spot = i % 6 === 0 && !look.freckles;
          const x = (look.freckles ? 10 : 78) + rand() * 110;
          const y = i % 5 === 0 ? 170 + rand() * 68 : 316 + rand() * (look.freckles ? 49 : 96);
          const size = (spot ? 5.6 : 2.6) * (0.45 + rand());
          oval(at(x), y, size, size * 0.84, '#78371f', rand() * (look.freckles ? 0.72 : degree * 0.38));
        }
      }
      if (look.tired) oval(at(68), 307, 55, 21, '#4e1d35', 0.55);
      if (look.style === 'moustache')
        oval(at(28), 386, 43, 12, look.hair === 'silver' ? '#e0d6c9' : '#241512', 0.98, side * 0.19);
      if (degree < 0.04) continue;
      oval(at(68), 299, 55, 23, '#4c2830', degree * 0.49);
      oval(at(73), 308, 42, 9, '#ffdfb8', degree * 0.27);
      oval(at(116), 344, 60, 39, '#a63729', degree * 0.22);
      oval(at(58), 376, 12, 52, '#482022', degree * 0.4, -side * 0.49);
      oval(at(66), 421, 8, 29, '#492222', degree * 0.33, -side * 0.3);
      oval(at(85), 449, 34, 21, '#58372b', degree * 0.22);
      line(at(23), 291, at(62), 332, at(110), 298, 5, degree * 0.61);
      line(at(39), 305, at(66), 334, at(103), 306, 2.4, degree * 0.43);
      line(at(18), 231, at(3), 254, at(25), 276, 4, degree * 0.5);
      line(at(26), 348, at(66), 374, at(67), 412, 4, degree * 0.81);
      line(at(42), 399, at(65), 412, at(69), 446, 3.5, degree * 0.59);
      line(at(129), 431, at(81), 490, at(14), 474, 6, degree * 0.36);
      for (let i = -2; i <= 2; i++)
        line(at(99), 283, at(121), 283 + i * 7, at(136 + rand() * 20), 287 + i * 13, 2.8, degree * 0.61);
      for (let i = 0; i < 6; i++) line(at(10 + i * 6), 389, at(9 + i * 6), 392, at(8 + i * 6), 404, 1.9, degree * 0.48);
    }
    for (let i = 0; age > 0 && i < 4; i++) {
      const y = 177 + i * 13 + rand() * 5;
      line(390 + rand() * 33, y, 488, y + rand() * 21 - 7, 570 + rand() * 41, y - 3, 3.6, age * 0.29);
    }
    if (age > 0.45) {
      // Softening temples with a few surviving pale wisps.
      for (const side of [-1, 1]) {
        oval(500 + side * 154, 201, 33, 67, '#d6c2b7', age * 0.27, side * 0.35);
        for (let i = 0; i < 52; i++) {
          const x = 500 + side * (120 + rand() * 57),
            y = 158 + rand() * 63;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + side * 7, y - 17, x + side * 39, y - 40);
          ctx.lineWidth = 0.9;
          ctx.strokeStyle = 'rgba(243,222,199,' + age * 0.39 + ')';
          ctx.stroke();
        }
      }
    }
    if (look.style === 'beard') {
      for (const side of [-1, 1]) {
        oval(500 + side * 85, 443, 93, 49, '#2e1f1d', 0.94, -side * 0.59);
        oval(500 + side * 131, 395, 32, 78, '#23181b', 0.86, side * 0.42);
        oval(500 + side * 26, 393, 39, 11, '#211615', 0.91, side * 0.24);
      }
      oval(500, 460, 100, 43, '#211517', 0.96);
    }
    if (look.makeup) {
      oval(500, 406, 54, 16, look.makeup === 'coral' ? '#e55036' : '#970633', 0.88);
      for (const side of look.makeup === 'half' ? [1] : [-1, 1]) {
        oval(500 + side * 122, 341, 60, 33, '#bd224a', 0.42, -side * 0.4);
        if (look.makeup === 'wine' || look.makeup === 'coral') continue;
        oval(500 + side * 73, 258, 68, 31, '#522053', 0.95, -side * 0.22);
        oval(500 + side * 105, 272, 45, 7, '#180c18', 1, -side * 0.4);
        oval(500 + side * 56, 262, 25, 9, '#ebe1cf', 0.72);
      }
    }
  }
  const result = once(new CanvasTexture(canvas));
  result.flipY = false;
  result.colorSpace = SRGBColorSpace;
  return result;
}
