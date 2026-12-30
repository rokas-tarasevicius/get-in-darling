import type { StationMark } from '../../contracts/stations';
import { inUse, mouth, STATIONS } from '../../map/stations';

/** Where the map book prints the mark of a station: once in its middle on the small scales, at its ways in on the large ones, never two on top of each other. */
interface Spot { x: number; z: number; marks: readonly StationMark[] }
const doors: Spot[] = STATIONS.stations.flatMap((s) => { const out: Spot[] = []; for (const e of STATIONS.entrances) { if (e.station !== s.id || !inUse(e)) continue; const m = mouth(e); if (out.every((o) => Math.hypot(o.x - m.x, o.z - m.z) > 38)) out.push({ x: m.x, z: m.z, marks: s.marks }); } return out.length ? out : [{ x: s.x, z: s.z, marks: s.marks }]; });
/** The marks of a level, by its number. The largest scales show the doors. */
export const spots = (level: number): readonly Spot[] => (level < 2 ? [] : level < 4 ? STATIONS.stations : doors);
/** Pixels across. */ export const markSize = (level: number): number => (level < 3 ? 13 : level < 4 ? 15 : 18);

const RING: Record<StationMark, string> = { underground: '#dc241f', elizabeth: '#6950a1', overground: '#ee7c0e', dlr: '#00afad', rail: '#dc241f' };
/** A roundel, or the double arrow where only trains go, `w` wide round (x, z). */
function mark(g: CanvasRenderingContext2D, x: number, z: number, w: number, marks: readonly StationMark[]): void {
  const m = marks[0] ?? 'rail'; g.save(); g.translate(x, z);
  if (m === 'rail') { const k = w / 62; g.scale(k, k); g.fillStyle = '#fffdf6'; g.fillRect(-37, -27, 74, 54); g.beginPath(); g.rect(-31, -19.5, 62, 39); g.clip(); g.strokeStyle = RING.rail; g.lineWidth = 6; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(-31, -7.1); g.lineTo(31, -7.1); g.moveTo(-31, 7.1); g.lineTo(31, 7.1); g.moveTo(-30, -28.4); g.lineTo(15, -7.1); g.lineTo(-15, 7.1); g.lineTo(30, 28.4); g.stroke(); g.restore(); return; }
  g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(0, 0, w * 0.47, 0, 7); g.fill(); g.strokeStyle = RING[m]; g.lineWidth = w * 0.14; g.beginPath(); g.arc(0, 0, w * 0.35, 0, 7); g.stroke(); g.fillStyle = '#12308c'; g.fillRect(-w * 0.52, -w * 0.1, w * 1.04, w * 0.2); g.restore();
}
/** Prints the marks that touch a tile. `m` is metres per pixel. */
export function printMarks(g: CanvasRenderingContext2D, level: number, m: number, x0: number, z0: number, span: number): void {
  const w = markSize(level) * m; for (const s of spots(level)) if (s.x > x0 - w && s.x < x0 + span + w && s.z > z0 - w && s.z < z0 + span + w) mark(g, s.x, s.z, w, s.marks);
}
