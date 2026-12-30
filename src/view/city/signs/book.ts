import type { FrontFile, Shopfront } from '../../../contracts/front';
import type { Brand, SignLight } from '../../../contracts/signs';
import type { SkinFile } from '../../../contracts/skins';

/** The chains of London with their boards, colours and logos, as `tools/streets/signs/book.mjs` packs them out of `content/brands.json`. */
export interface Mark { /** Beside the sign files. */ file: string; /** Width over height. */ aspect: number; /** Colours it is painted in, one picture each. */ inks: string[] }
export interface Chain { name: string; shop: Omit<Brand['shop'], 'x0' | 'x1'>; lit: SignLight; blade?: { shape: 'disc' | 'board' | 'oval'; colour: string; lit: SignLight }; /** Owns pubs or hotels that trade under names of their own. */ operator?: boolean; mark?: Mark; /** Station boards by the name on the map. */ boards?: Record<string, Mark> }
export interface Book { v: 1; /** Tiles that have a sign file. */ tiles: string[]; /** Names nobody wants to see on our streets. */ hide: string[]; brands: Record<string, Chain> }

/** A name without case, accents, spaces and signs: 'Caffè Nero' and 'CAFFE NERO' are the same shop. */
export const plain = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]/gu, '');
let brands: Record<string, Chain> = {}, hidden = new Set<string>(), byName = new Map<string, string>();
export function setBook(b: Book | null): void { brands = b?.brands ?? {}; hidden = new Set((b?.hide ?? []).map(plain)); byName = new Map(Object.entries(brands).map(([id, c]) => [plain(c.name), id])); }
export const chain = (id: string | undefined): Chain | undefined => (id && !hidden.has(plain(id)) ? brands[id] : undefined);
/** The chain that trades under this name. */
export const chainOf = (name: string): Chain | undefined => (name ? chain(byName.get(plain(name))) : undefined);
export const wanted = (name: string): boolean => !hidden.size || !hidden.has(plain(name));
/**
 * The same for walls measured from photographs. The shop keeps its shape and loses its name, its letters and what hangs over its door. The whole front wears no photograph any more, because
 * that would show the sign.
 */
export function forget(file: FrontFile | null, skin: SkinFile | null): [FrontFile | null, SkinFile | null] {
  if (!hidden.size || !file) return [file, skin]; const gone = (t?: string): boolean => !!t && hidden.has(plain(t)), theirs = (q: Shopfront): boolean => gone(q.name) || gone(q.brand) || [...(q.fascia?.signs ?? []), ...(q.awning?.signs ?? []), ...(q.signs ?? [])].some((l) => gone(l.text)), bare = new Set<string>();
  const fronts = file.fronts.map((f) => {
    if (!f.houses.some((h) => h.ground.shops.some(theirs) || h.things?.some((t) => gone(t.text)))) return f; bare.add(`${f.building}/${f.edges[0]}`);
    return { ...f, houses: f.houses.map((h) => { const off = h.ground.shops.filter(theirs); return { ...h, things: h.things?.filter((t) => !gone(t.text) && !(/^(blade|flag|banner|neon|mural|crest|screen)$/.test(t.kind) && off.some((q) => t.x > q.x0 - .5 && t.x < q.x1 + .5))), ground: { ...h.ground, shops: h.ground.shops.map((q) => (off.includes(q) ? { ...q, name: '', unread: true, brand: undefined, signs: undefined, fascia: q.fascia && { ...q.fascia, signs: [] }, awning: q.awning && { ...q.awning, signs: undefined } } : q)) } }; }) };
  });
  return [{ ...file, fronts }, skin && { ...skin, fronts: skin.fronts.filter((f) => !bare.has(`${f.building}/${f.edge}`)) }];
}
