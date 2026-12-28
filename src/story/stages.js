import { survival, menu } from './survival.js';
import { chapter1 } from './chapter1.js';
import { interrogation, escape } from './base.js';
import { hq } from './hq.js';
import { city } from './city.js';
import { chapter3 } from './chapter3.js';

/** Registry of every playable stage, in story order. */
export const STAGES = Object.fromEntries([menu, survival, ...chapter1, interrogation, escape, hq, city, ...chapter3].map((s) => [s.id, s]));
