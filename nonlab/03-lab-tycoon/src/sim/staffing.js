/** People leaving, by whatever door. */
import { fill } from './state.js';
import { pick } from './rng.js';
import { ALUMNI_FATES } from '../content/people.js';

/** Lowest free bench position, for the lab view. */
export function freeSpot(s) {
  const used = new Set(s.staff.map((p) => p.spot));
  for (let i = 0; i < 12; i++) if (!used.has(i)) return i;
  return 0;
}

/**
 * Remove someone from the lab and record what became of them.
 * @param {'graduated'|'industry'|'placed'|'quit'|'medschool'|'moved'|'fired'|'poached'} how
 * @returns {string} their fate, for the goodbye email
 */
export function leave(s, p, how) {
  const i = s.staff.indexOf(p);
  if (i < 0) return '';
  s.staff.splice(i, 1);
  const years = Math.max(1, Math.round((s.month - p.joined) / 12));
  const fate = fill(pick(s, ALUMNI_FATES[how]), { y: years, last: p.last, first: p.first });
  s.alumni.push({ name: p.name, role: p.role, how, fate, m: s.month });
  if (how === 'quit') s.stats.quit += 1;
  if (how === 'fired') s.stats.fired += 1;
  if (how === 'graduated') {
    s.stats.graduated += 1;
    s.rep += 1;
  }
  if (how === 'placed') {
    s.stats.placed += 1;
    s.rep += 3;
  }
  return fate;
}
