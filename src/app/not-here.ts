/** Somebody asked about a square of the map (`src/map/pieces.ts`) that is not here and cannot be had at the moment. */
export class NotHere extends Error { constructor(readonly k: number, what: string) { super(what); } }
