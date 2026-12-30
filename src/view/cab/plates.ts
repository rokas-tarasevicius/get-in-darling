/** The number plates, with their letters drawn here: they belong to the game's name (`name.json`), and a name can change without building the cab again. */
import { CanvasTexture, Group, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, type Object3D, PlaneGeometry, SRGBColorSpace } from 'three';
import type { CityView } from '../contracts';

const WIDE = 0.516, TALL = 0.107;
export class Plates {
  readonly root = new Group(); private readonly drawn: { map: CanvasTexture; yellow: boolean; paint: MeshStandardMaterial }[] = [];
  constructor(city: CityView, private readonly words: string, node: (name: string) => Object3D | undefined) {
    for (const yellow of [false, true]) {
      const at = node(yellow ? 'PlateRear' : 'PlateFront'); if (!at) continue; const c = document.createElement('canvas'); c.width = 772; c.height = 160; const map = new CanvasTexture(c); Object.assign(map, { colorSpace: SRGBColorSpace, anisotropy: 8, minFilter: LinearMipmapLinearFilter, generateMipmaps: true });
      const paint = city.adopt(new MeshStandardMaterial({ map, roughness: 0.42, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'vehicle'), m = new Mesh(new PlaneGeometry(WIDE, TALL), paint);
      // Just proud of the pressed letters underneath.
      m.position.copy(at.position); if (yellow) { m.position.y += 0.024; m.position.z += -0.0205; } else { m.position.z -= 0.0062; m.rotation.y = Math.PI; } this.root.add(m); this.drawn.push({ map, yellow, paint });
    }
    this.paint(); void document.fonts?.load('700 100px "BL Sign"').then(() => this.paint(), () => undefined);
  }
  /** The one at the back has two small lamps of its own over it, which come on with the headlamps. */
  light(on: boolean): void { for (const d of this.drawn) d.paint.emissiveIntensity = on && d.yellow ? 0.75 : 0; }
  private paint(): void {
    for (const { map, yellow } of this.drawn) {
      const c = map.image as HTMLCanvasElement, g = c.getContext('2d')!, { width: w, height: h } = c; g.fillStyle = yellow ? '#d9a70f' : '#cfd0c9'; g.fillRect(0, 0, w, h);
      // Electric cars carry a green flash.
      g.fillStyle = '#0c7a45'; g.fillRect(0, 0, 62, h); g.fillStyle = '#e8ebe4'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '700 34px "BL Sign", sans-serif'; g.fillText('UK', 31, h - 26);
      const p = g as { fontStretch?: string; letterSpacing?: string }; p.fontStretch = 'semi-condensed'; p.letterSpacing = '9px'; g.fillStyle = '#0d0d0c'; g.font = '700 154px "BL Sign", "Arial Narrow", sans-serif'; const room = w - 62 - 44, own = g.measureText(this.words), k = Math.min(1, room / own.width); g.save(); g.translate(62 + (w - 62) / 2 + 4, h / 2 + own.actualBoundingBoxAscent / 2); g.scale(k, 1); g.fillText(this.words, 0, 0); g.restore(); p.fontStretch = 'normal'; p.letterSpacing = '0px'; map.needsUpdate = true;
    }
  }
  dispose(): void { for (const d of this.drawn) d.map.dispose(); for (const m of this.root.children) if (m instanceof Mesh) { (m as Mesh).geometry.dispose(); ((m as Mesh).material as MeshStandardMaterial).dispose(); } }
}
