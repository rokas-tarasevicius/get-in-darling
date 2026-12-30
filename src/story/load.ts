import type { Library } from './script';
/** Fetches the words. In Node, bots use tools/story/files.ts instead. */
export const loadLibrary = async (): Promise<Library> => (await import('./all')).library;
