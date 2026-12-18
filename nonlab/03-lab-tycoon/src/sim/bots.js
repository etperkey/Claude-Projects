/**
 * Scripted players. They exist so the tests can prove the game ends, and so
 * tools/balance.mjs can measure how hard it is. Each bot is called once per
 * month, before time advances, and only uses the public actions.
 */
import * as G from './index.js';
import { JOURNALS, GRANTS, GEAR } from '../content/catalog.js';
import { ROLES } from '../content/people.js';

const drafts = (list) => list.filter((x) => x.stage === 'draft').length;

/** Hire toward a plan, but only while the money would still last `minRunway` months. */
function hireUpTo(s, plan, minRunway = 0) {
  for (const [role, want] of Object.entries(plan)) {
    let have = s.staff.filter((p) => p.role === role).length;
    for (const c of [...s.candidates]) {
      if (have >= want) break;
      if (c.role !== role) continue;
      if (minRunway) {
        const R = ROLES[role];
        const net = G.burnParts(s).total + R.salary + R.supplies - G.monthlyIncome(s);
        if (net > 0 && s.funds / net < minRunway) continue;
      }
      if (G.hire(s, c.id).ok) have += 1;
    }
  }
}

function buy(s, ids, reserve) {
  for (const id of ids) {
    if (!s.gear[id] && s.funds - GEAR[id].cost > reserve) G.buyGear(s, id);
  }
}

function papers(s, firstTier, keep) {
  for (const p of [...s.papers]) {
    if (p.stage === 'revise') {
      if (s.data >= JOURNALS[p.tier].reviseData) G.revisePaper(s, p.id);
      else if (s.month > 60) G.cascadePaper(s, p.id);
    } else if (p.stage === 'rejected') {
      if (p.tier === 'low') G.shelvePaper(s, p.id);
      else G.cascadePaper(s, p.id);
    }
  }
  if (drafts(s.papers) < 1 && s.month < 66) {
    const late = s.month > 56;
    const tier = late ? 'low' : firstTier(s);
    if (s.data - JOURNALS[tier].data >= keep) G.startPaper(s, tier);
  }
}

function grants(s, kinds) {
  for (const g of [...s.grants]) {
    if (g.stage === 'rejected' && G.canResubmit(s, g).ok) G.resubmitGrant(s, g.id);
  }
  if (drafts(s.grants) >= 1 || s.month > 62) return;
  for (const kind of kinds) {
    if (G.canStartGrant(s, kind).ok) {
      G.startGrant(s, kind);
      return;
    }
  }
}

function focus(s) {
  if (s.sanity < 28) return G.setFocus(s, 'rest');
  if (drafts(s.grants)) return G.setFocus(s, 'grants');
  if (drafts(s.papers)) return G.setFocus(s, 'write');
  if (G.avgMorale(s) < 45 && s.staff.length) return G.setFocus(s, 'mentor');
  return G.setFocus(s, 'bench');
}

/** Lay people off when the money is nearly gone. */
function triage(s) {
  if (G.runway(s) < 5 && s.staff.length > 1) {
    const worst = [...s.staff].sort((a, b) => G.personOutput(s, a) / (G.salaryOf(a) + 1) - G.personOutput(s, b) / (G.salaryOf(b) + 1))[0];
    G.fire(s, worst.id);
  }
}

export const BOTS = {
  /** Does nothing at all. Must never get tenure. */
  idle() {},

  /** Hires a big lab and never applies for money. Must go broke. */
  spender(s) {
    hireUpTo(s, { postdoc: 4, tech: 2, grad: 2 });
    buy(s, ['coffee', 'pcr', 'minus80', 'seq', 'flow'], 0);
    papers(s, () => 'solid', 0);
    focus(s);
  },

  /** A sensible first-time player. */
  steady(s) {
    hireUpTo(s, { grad: 2, tech: 1, postdoc: 1 }, 16);
    if (s.month > 8) hireUpTo(s, { manager: 1 }, 20);
    buy(s, ['coffee', 'pcr', 'minus80'], 500000);
    if (s.stats.grantsWon) buy(s, ['copilot', 'robot'], 300000);
    grants(s, ['career', 'r01', 'found', 'pilot', 'conj', 'r21']);
    papers(s, () => 'solid', 10);
    triage(s);
    focus(s);
  },

  /** Knows the game: applies widely, aims high first, cascades, protects morale. */
  shrewd(s) {
    hireUpTo(s, { grad: 2, postdoc: 1, tech: 1, manager: 1 }, 16);
    hireUpTo(s, { grad: 3, postdoc: 2, tech: 2, manager: 1 }, 26);
    buy(s, ['coffee', 'pcr', 'minus80', 'copilot'], 450000);
    if (s.stats.grantsWon) buy(s, ['robot', 'seq'], 250000);
    grants(s, ['career', 'r01', 'conj', 'pilot', 'found', 'dod', 'r21', 'bill']);
    papers(s, (st) => (st.data >= 70 && st.month < 44 ? 'glam' : 'solid'), 8);
    triage(s);
    focus(s);
  },

  /** Publishes only in predatory journals and takes the wellness money. */
  cynic(s) {
    hireUpTo(s, { undergrad: 3, grad: 1 });
    buy(s, ['coffee', 'copilot'], 0);
    grants(s, ['maha', 'pharma', 'pilot']);
    if (drafts(s.papers) < 2 && s.data >= JOURNALS.pred.data) G.startPaper(s, 'pred');
    focus(s);
  },
};

/** How bots answer events: 'first', 'safe' (never gamble) or a function. */
function answer(s, policy) {
  const view = G.viewEvent(s);
  if (!view) return;
  let i = 0;
  if (policy === 'safe') {
    i = view.choices.findIndex((c) => !c.risky && !c.chips.some((x) => x.t === 'Ends the game'));
    if (i < 0) i = 0;
  } else if (typeof policy === 'function') {
    i = policy(s, view);
  }
  G.resolveEvent(s, i);
}

/**
 * Play a whole game.
 * @returns the finished state
 */
export function play(seed, botName, { policy = 'safe', maxMonths = 200 } = {}) {
  const s = G.createGame({ seed, piName: 'Bot' });
  const bot = BOTS[botName];
  let guard = 0;
  while (!s.over && guard++ < maxMonths * 3) {
    if (s.pendingEvent) {
      answer(s, policy);
      continue;
    }
    bot(s);
    G.advanceMonth(s);
  }
  return s;
}

export { GRANTS };
