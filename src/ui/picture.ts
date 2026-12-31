/** What the settings say about the picture as it is being drawn at this moment. */
export interface PictureNow {
  level: 'low' | 'medium' | 'high' | 'ultra'; /** Share of the sharpness this level has when all is well. */ scale: number; /** Pictures a second lately, or null while nobody knows yet. */ fps: number | null;
  /** The game picks the level. */ auto: boolean; /** A chip that can do the best picture on an ordinary day. */ strong: boolean; /** What this machine is given while its owner has not said what goes first. */ suits: 'sharp' | 'smooth';
}
const NAMES = { low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra' } as const;
export const nowWords = ({ level, scale, fps }: PictureNow): string => `Now: ${NAMES[level]}, ${Math.round(scale * 100)}% sharp${fps === null ? '' : `, ${Math.round(fps)} a second`}`;
/** A strong chip that is far from what it can do is nearly always being held back. The browser does not tell us by what, so this only says what it may be. */
export const HELD_BACK = 'Your computer can do better than this. Low Power Mode or battery saving slows the picture, and so do other busy programs.';
export const heldBack = ({ level, scale, fps, auto, strong }: PictureNow): boolean => strong && fps !== null && (fps < 50 || (auto && (level !== 'ultra' || scale < 0.75)));
