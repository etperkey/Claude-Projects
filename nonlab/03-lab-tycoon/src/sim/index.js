/**
 * The simulation's public face. The UI, the tests and the balance tool import
 * from here and nowhere deeper.
 */
import { newGame, mail } from './state.js';
import { money, CFG } from './config.js';

export * from './config.js';
export * from './formulas.js';
export * from './actions.js';
export { advanceMonth } from './tick.js';
export { viewEvent, resolveEvent, forceEvent } from './events.js';
export { buildCase, score } from './tenure.js';
export { describeFx, applyFx, KNOWN_OPS } from './fx.js';
export { save, load, newGame, SAVE_VERSION, modSum } from './state.js';

/** A new game, with the first morning's email already waiting. */
export function createGame(opts) {
  const s = newGame(opts);
  mail(s, {
    from: 'Human Resources',
    subj: 'Welcome! 14 trainings are already overdue',
    tone: 'junk',
    body: 'Welcome to the University! Your onboarding trainings were due before your start date. Your parking permit has been assigned to Lot Q. Lot Q is in a different zip code.',
  });
  mail(s, {
    from: 'A senior colleague',
    subj: 'How this actually works (read this one)',
    tone: 'info',
    body: [
      'Nobody will tell you this, so:',
      '1. Hire people (Lab tab). People at benches make Data.',
      '2. Spend Data on papers (Papers tab) and on grant applications (Grants tab).',
      '3. Your own time is the Focus buttons under the lab. Writing papers, writing grants, bench work, mentoring, or resting. You can only do one.',
      '4. Grants keep the lights on. Papers and grants get you tenure.',
      '5. Watch two bars: money and Sanity. Run out of either and it is over.',
      'You have six years. Good luck. I am on sabbatical.',
    ].join('\n'),
  });
  mail(s, {
    from: 'Department Chair',
    subj: `Welcome aboard, Dr. ${s.piName}!`,
    tone: 'info',
    body: `Your laboratory is B-014, in the basement, between the autoclave and a door nobody has the key to. Your startup package is ${money(CFG.STARTUP)}, which sounds like a lot. It is not.\n\nYour tenure clock is six years and has started. The committee will want papers, funding and trainees, in an order it will not disclose.\n\nP.S. I have put you on one committee, to help you "get to know people".`,
  });
  return s;
}
