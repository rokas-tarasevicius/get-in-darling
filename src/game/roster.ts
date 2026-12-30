/** Booking order is shared by both drivers. A linked file never makes a second booking. */
import type { Flags, Library, RideScript } from '../story';
import { BREAKFAST, type Half } from './calendar';
import { wants } from './hails';

export const otherHalf = (half: Half): Half => half === 'day' ? 'night' : 'day';
export function bookings(lib: Library, month: number, half: Half): RideScript[] {
  const linked = new Set(lib.rides.map((s) => s.ride.next));
  return lib.rides.filter(({ ride: r }) => !linked.has(r.id) && !r.epilogue && r.month === month && (r.both || r.shift === half))
    .sort((a, b) => a.ride.order - b.ride.order || (b.ride.needs?.length ?? 0) - (a.ride.needs?.length ?? 0) || a.ride.id.localeCompare(b.ride.id));
}
/** Apply only declared choices. Later slots on the other shift can depend on earlier ones. */
export function missed(lib: Library, month: number, half: Half, flags: Flags): Flags {
  const off = otherHalf(half), all = bookings(lib, month, off), result: Flags = {};
  const take = (s: RideScript): void => { for (const [name, value] of Object.entries(s.ride.off ?? {})) if (!Object.hasOwn(flags, name)) result[name] = value; };
  const fits = (s: RideScript): boolean => wants(s.ride.needs, { ...flags, ...result });
  for (const order of new Set(all.map((s) => s.ride.order))) {
    const s = all.find((r) => r.ride.order === order && fits(r));
    if (s && !s.ride.both) take(s);
  }
  for (const s of lib.hails) {
    const w = s.hail!.when;
    // A street fare may have passed us by even on our own shift. A real answer always wins.
    if (w.months.includes(month) && w.shift.length === 1 && fits(s)) take(s);
  }
  for (const s of lib.scenes) if (s.scene!.months.includes(month) && s.scene!.half === off && fits(s)) take(s);
  return result;
}
/** December is the only month with a visit before the shift. A changeover comes after it, when both drivers have had their fares, except by night when it has
 * its own hour: then the day is over, and it is told just before we go out. After Big Ben nobody wants to hear about it. */
export function beforeWork(s: RideScript): boolean {
  const h = s.scene!;
  return h.months.length === 1 && h.months[0] === 12 && !h.finale && (h.changeover ? h.changeover === 'day' && !!h.time : !h.time || h.time === BREAKFAST);
}
export function hutScenes(lib: Library, month: number, half: Half, flags: Flags): RideScript[] {
  const told = (s: RideScript): number => !s.scene!.changeover ? 1 : beforeWork(s) ? 2 : 0;
  return lib.scenes.filter((s) => {
    const h = s.scene!;
    return (!h.finale || month === 12) && (!h.months.length || h.months.includes(month)) && (!h.half || h.half === half) &&
      (!h.changeover || h.changeover === otherHalf(half)) && wants(s.ride.needs, flags);
  }).sort((a, b) => Number(!!a.scene!.finale) - Number(!!b.scene!.finale) || told(a) - told(b)
    || a.scene!.order - b.scene!.order || a.ride.id.localeCompare(b.ride.id));
}
