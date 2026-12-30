/** The answers lie where thumbs drive. A finger that is short and still on one means it; one that slides or stays has come down to drive. */
export const SLIP = 12, STAYS = 420;
export const slid = (dx: number, dy: number): boolean => Math.hypot(dx, dy) > SLIP;
export const isTap = (dx: number, dy: number, ms: number): boolean => !slid(dx, dy) && ms <= STAYS;
