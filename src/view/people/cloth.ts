import { CanvasTexture, SRGBColorSpace } from 'three';
import { type Look, seedFor } from './cast';
import { once } from '../core/slim';

/** A half-metre square in bind space. Projection happens before skinning so
 * darts, folds and the lettering follow the fitted clothes through all poses. */
export function cloth(look: Look) {
  if (!look.outfit) return;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const fill = (colour: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w, h);
  };
  const line = (colour: string, w: number, ...path: number[]) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = w;
    ctx.beginPath();
    for (let i = 0; i < path.length; i += 2) ctx.lineTo(path[i], path[i + 1]);
    ctx.stroke();
  };
  let seed = seedFor(look.name);
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  switch (look.outfit) {
    case 'stripes':
      fill('#ece5d7', 0, 0, 512, 512);
      for (let y = 0; y < 512; y += 29) fill('#224570', 0, y, 512, 11);
      line('#f6f1e1', 24, 162, 0, 256, 112, 347, 0);
      break;
    case 'leopard':
    case 'fox':
    case 'floral': {
      const leopard = look.outfit === 'leopard',
        fox = look.outfit === 'fox';
      fill(leopard ? '#c58956' : fox ? '#869fc2' : '#816282', 0, 0, 512, 512);
      for (let j = 0; j < 512; j += leopard ? 31 : 56)
        for (let i = 0; i < 512; i += leopard ? 34 : 56) {
          const x = i + rand() * 16,
            y = j + rand() * 16;
          if (leopard) {
            ctx.lineWidth = 6;
            ctx.strokeStyle = '#392121';
            ctx.beginPath();
            ctx.ellipse(x, y, 8 + rand() * 5, 7, rand() * 3, 0.3, 5.6);
            ctx.stroke();
            fill('#6d3b26', x - 3, y - 4, 6, 8);
          } else if (fox) {
            ctx.fillStyle = '#ca6242';
            ctx.beginPath();
            ctx.moveTo(x - 14, y - 12);
            ctx.lineTo(x, y - 5);
            ctx.lineTo(x + 14, y - 12);
            ctx.lineTo(x, y + 14);
            ctx.fill();
            fill('#241622', x - 3, y + 10, 6, 5);
          } else {
            for (let i = 0; i < 6; i++) fill('#ebafab', x + 10 * Math.sin(i), y + 10 * Math.cos(i), 9, 10);
            fill('#f2c45f', x, y, 8, 11);
          }
        }
      if (leopard) {
        fill('#282324', 248, 100, 16, 412);
        fill('#d1b270', 247, 91, 17, 41);
      }
      break;
    }
    case 'tailored':
    case 'gilet': {
      const c = '#' + (look.clothes ?? 0x35383b).toString(16).padStart(6, '0');
      fill(c, 0, 0, 512, 512);
      for (let i = 0; i < 9600; i++) fill(rand() > 0.5 ? '#fff2d315' : '#08041a1a', rand() * 512, rand() * 512, 1, 4);
      if (look.outfit === 'gilet') {
        for (let y = 6; y < 512; y += 63) {
          line('#17152272', 5, 0, y, 256, y + 14, 512, y);
          line('#f4eed958', 3, 0, y + 5, 256, y + 18, 512, y + 5);
        }
        fill('#14141b', 248, 0, 16, 512);
        for (let i = 0; i < 512; i += 7) fill('#b7aa96', 251, i, 10, 3);
      } else {
        ctx.beginPath();
        ctx.moveTo(161, 0);
        ctx.lineTo(256, 218);
        ctx.lineTo(351, 0);
        ctx.fillStyle = '#e2e2db';
        ctx.fill();
        line('#442236', 32, 256, 0, 256, 206);
        for (const side of [-1, 1]) {
          line(
            '#130e1888',
            6,
            256 + side * 98,
            0,
            256 + side * 134,
            61,
            256 + side * 97,
            72,
            256 + side * 134,
            103,
            256,
            256
          );
          line('#ffffff56', 3, 256 + side * 91, 0, 256, 219);
        }
        for (let y = 256; y < 512; y += 87) {
          fill('#211e21', 247, y, 18, 18);
          fill('#b8996a', 249, y, 14, 3);
        }
      }
      break;
    }
    case 'tabard':
    case 'hi-vis': {
      const hi = look.outfit === 'hi-vis';
      const edge = hi ? '#58631c' : '#202e49';
      ctx.beginPath();
      ctx.moveTo(90, 500);
      ctx.lineTo(100, 0);
      ctx.lineTo(180, 0);
      ctx.quadraticCurveTo(256, hi ? 230 : 186, 332, 0);
      ctx.lineTo(412, 0);
      ctx.lineTo(422, 500);
      ctx.closePath();
      ctx.fillStyle = hi ? (look.clothes === 0xf38424 || look.clothes === 0xed7831 ? '#fa7423' : '#e1ed29') : '#425679';
      ctx.fill();
      ctx.strokeStyle = edge;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.clip();
      if (hi) {
        for (const x of [120, 362]) fill('#dedfcf', x, 0, 30, 500);
        for (const y of [245, 310]) fill('#c9d0cf', 80, y, 352, 37);
        if (look.label) {
          ctx.translate(256, 159);
          ctx.rotate(-0.048);
          ctx.font = 'italic 900 48px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#1d1a22';
          ctx.fillText(look.label, 0, 0, 212);
          line('#25202a', 3, -88, 7, 98, 4);
        }
      } else {
        for (let i = 0; i < 512; i += 14) fill('#7384a0', i, 0, 2, 512);
        line('#a8b3ca', 4, 110, 250, 206, 250, 206, 343, 110, 345, 110, 250);
      }
      break;
    }
    case 'anorak':
    case 'sheepskin': {
      const wool = look.outfit === 'sheepskin';
      fill(wool ? '#845b3d' : '#344554', 0, 0, 512, 512);
      for (let i = 0; i < 6; i++) {
        const y = 53 + i * 73;
        line('#191a2266', 6, 0, y - 9, 256, y, 512, y - 9);
        line('#e2ddcc4c', 3, 0, y - 6, 256, y + 4, 512, y - 6);
      }
      fill('#131925', 246, 0, 20, 512);
      for (let i = 0; i < 512; i += 7) fill('#96918b', 251, i, 10, 3);
      for (const d of [-1, 1]) {
        line(wool ? '#dfccaf' : '#29323b', wool ? 43 : 20, 256 + d * 118, 0, 256 + d * 48, 118, 256, 202);
        if (!wool) line('#ff8e46', 9, 256 + d * 49, 70, 256 + d * 62, 218);
      }
      break;
    }
    case 'tweed': {
      fill(
        look.clothes === 0xfda99c ? '#dd9e94' : '#' + (look.clothes ?? 0x816754).toString(16).padStart(6, '0'),
        0,
        0,
        512,
        512
      );
      for (let i = -510; i < 1024; i += 12) {
        line('#36252c7f', 4, i, 0, i - 512, 512);
        line('#ffe4ba88', 3, i, 0, i + 512, 512);
        if (i % 60 === 6) {
          fill('#602c397f', 0, i, 512, 7);
          fill('#4724337f', i, 0, 7, 512);
        }
      }
      line('#493939', 9, 136, 0, 256, 251, 376, 0);
      ctx.beginPath();
      ctx.moveTo(166, 0);
      ctx.lineTo(256, 217);
      ctx.lineTo(346, 0);
      ctx.fillStyle = '#c1cad5';
      ctx.fill();
      break;
    }
    case 'sari': {
      fill('#892041', 0, 0, 512, 512);
      ctx.translate(141, -55);
      ctx.rotate(-0.65);
      fill('#136672', -108, 0, 215, 850);
      for (let i = -104; i < 106; i += 30) fill('#93d8b235', i, 0, 9, 850);
      for (const x of [-102, 82]) {
        fill('#edbe65', x, 0, 20, 850);
        fill('#894727', x + 5, 0, 4, 850);
        for (let y = 0; y < 820; y += 15) fill('#fff4a6', x + 11, y, 6, 6);
      }
      break;
    }
    case 'football':
      fill('#9b1828', 0, 0, 512, 512);
      for (let i = 0; i < 512; i += 42) fill('#b72732', i, 0, 22, 512);
      for (const x of [0, 413]) fill('#eee7d7', x, 0, 99, 512);
      line('#f6eddf', 14, 156, 0, 256, 140, 356, 0);
      line('#dbb760', 6, 320, 129, 361, 129, 361, 167, 340, 182, 320, 167, 320, 129);
      ctx.font = 'bold 32px sans-serif';
      ctx.fillStyle = '#f6eddf';
      ctx.fillText('11', 322, 161);
      break;
    case 'sequins':
      fill('#411431', 0, 0, 512, 512);
      for (let y = 0; y < 512; y += 8)
        for (let x = 0; x < 512; x += 9) {
          const v = rand();
          fill(
            v > 0.94 ? '#fff0c7' : v > 0.74 ? '#cf729f' : v > 0.48 ? '#933872' : '#631f46',
            x + (y % 16 ? 3 : 0),
            y,
            7,
            6
          );
        }
      break;
  }
  const map = once(new CanvasTexture(canvas));
  map.colorSpace = SRGBColorSpace;
  return map;
}
