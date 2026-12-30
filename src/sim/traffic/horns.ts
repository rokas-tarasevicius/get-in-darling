import type { Car } from './car';
import type { Scene } from './drive';

/**
 * Horns with a reason. Someone in front who could go and does not, someone who cut in, a van that will only be a minute.
 * Londoners hoot less than New Yorkers and mean it more; at night the law asks them not to, and most comply.
 */
export const hoot = (sc: Scene, c: Car): void => {
  const t = c.temper, late = sc.host.clock.minutes > 1410 || sc.host.clock.minutes < 420; if (c.kind === 'cycle' || c.kind === 'ebike' || c.hornRest > 0) { c.urge = 0; return; }
  if (c.urge > 0) { // had to brake for someone
    const hard = c.urge; c.urge = 0; if (hard > 3.2 + 1.5 * t.courtesy && sc.rng.chance(late ? 0.45 : 0.85)) sc.horn(c, hard > 6 ? 'anger' : 'warning', hard > 6 ? 1.1 : 0.35); return;
  }
  const o = c.lead; if (!o || c.speed > 0.4 || c.leadGap > 7 || c.leadCos < 0.4) { if (c.speed > 1) c.fuse = 0; return; }
  const cab = o === sc.host.cab, lead = o as Car; let holding = false;
  if (cab) holding = sc.cabStill > 2 && !sc.cabWaits; else holding = lead.why === 'thinking' || (lead.halt?.stopped === true && lead.halt.kind !== 'bus') || (lead.speed < 0.1 && lead.why === 'go' && lead.wait > 2 && lead.leadGap > 9);
  if (!holding) return;
  const patience = (2.5 + 7 * (1 - t.hurry)) * (late ? 1.8 : 1) * (1 + c.hoots * 0.6); if ((c.fuse += 0.1) < patience) return;
  c.fuse = 0; c.hoots++; const cross = c.hoots > 1 && t.hurry > 0.55; sc.horn(c, cross ? 'anger' : 'hurry', cross ? 0.8 + t.hurry : 0.25);
};
