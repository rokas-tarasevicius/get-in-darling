/**
 * What the game is called. It stands in `name.json` and nowhere else: the page, the title screen, the share texts, the release and its addresses all read it from there.
 * To change it, change it there, and in the few files that have to spell it out: package.json, package-lock.json, sites.json and the documents.
 */
import given from '../../name.json';

export const NAME: string = given.name, /** In addresses, file names and the browser's storage. */ SLUG: string = given.slug, TAGLINE: string = given.tagline, /** On the front and the back of the player's cab. */ PLATE: string = given.plate;
/** What it was called before. Saves from then are brought over (`src/app/storage.ts`) and log books from then can still be read. */ export const BEFORE: readonly string[] = given.before;
