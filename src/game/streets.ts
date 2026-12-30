/** The learned-streets map: every street you have driven, for the hut wall and for the examiner. */
import type { SimMap } from '../contracts';
import { spelled } from '../map/names';
import { hashString } from '../sim/rng';

export interface StreetsSave { /** Which map the edge ids belong to. */ map: string; /** One bit an edge, base 64. */ edges: string; names: string[] }
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const pack = (bytes: Uint8Array): string => { let out = ''; for (let i = 0; i < bytes.length; i += 3) { const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0); out += B64[n >> 18] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63]; } return out; };
const unpack = (text: string, size: number): Uint8Array => { const out = new Uint8Array(size); for (let i = 0, o = 0; i + 3 < text.length; i += 4) { const n = (B64.indexOf(text[i]) << 18) | (B64.indexOf(text[i + 1]) << 12) | (B64.indexOf(text[i + 2]) << 6) | B64.indexOf(text[i + 3]); for (const s of [16, 8, 0]) if (o < size) out[o++] = (n >> s) & 255; } return out; };
export const mapPrint = (map: SimMap): string => { const g = map.graph; let h = g.edges.length; for (let i = 0; i < g.edges.length; i += 97) h = Math.imul(h, 31) + Math.round(g.edges[i].length); return `${g.edges.length}-${(hashString(g.names.join('|'), h)).toString(36)}`; };

export class Streets {
  private readonly bits: Uint8Array; private readonly names = new Set<string>(); private readonly print: string; private known = 0; private total = 0;
  /** Goes up when something new is learned. */ revision = 0;
  constructor(private readonly map: SimMap, saved?: StreetsSave) {
    const edges = map.graph.edges;
    this.print = mapPrint(map);
    // Street names outlive a new version of the map; edge numbers do not.
    this.bits = saved && saved.map === this.print ? unpack(saved.edges, Math.ceil(edges.length / 8)) : new Uint8Array(Math.ceil(edges.length / 8));
    for (const n of saved?.names ?? []) this.names.add(spelled(n)); // a street learned under another spelling is still learned
    for (const e of edges) { if (!e.cab && !e.cabBack) continue; this.total += e.length; if (this.has(e.id)) this.known += e.length; }
  }
  has(edge: number): boolean { return edge >= 0 && (this.bits[edge >> 3] & (1 << (edge & 7))) !== 0; }
  /** Drives an edge. Returns the street's name if it is a street never driven before. */
  learn(edge: number): string | null {
    if (edge < 0 || edge >= this.map.graph.edges.length || this.has(edge)) return null;
    const e = this.map.graph.edges[edge]; this.bits[edge >> 3] |= 1 << (edge & 7); this.known += e.length; this.revision++;
    const name = this.map.graph.names[e.name];
    if (!name || this.names.has(name)) return null;
    this.names.add(name); return name;
  }
  knows(name: string): boolean { return this.names.has(name); }
  get count(): number { return this.names.size; }
  /** Share of the whole map's road length, 0 to 1. */ get share(): number { return this.total ? Math.min(1, this.known / this.total) : 0; }
  save(): StreetsSave { return { map: this.print, edges: pack(this.bits), names: [...this.names] }; }
}
