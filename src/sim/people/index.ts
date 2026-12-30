import type { PeopleSystem, SystemHost } from '../../contracts';
import { Crowd } from './crowd';

export { Crowd } from './crowd';
/** Everyone on foot. Plug it into the world as `people`. */
export const createPeople = (host: SystemHost): PeopleSystem => new Crowd(host);
