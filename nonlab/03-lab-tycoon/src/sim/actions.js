/**
 * Everything the player can do. Each action checks its own preconditions and
 * returns `{ ok: true }` or `{ ok: false, why }`; the UI shows `why` as-is.
 */
import { CFG, money } from './config.js';
import { pick, randInt } from './rng.js';
import { bumpMorale, bumpSanity, mail, makeTitle, refreshCandidates } from './state.js';
import { capacity, drafts, hasRole, salaryOf } from './formulas.js';
import { freeSpot, leave } from './staffing.js';
import { ROLES } from '../content/people.js';
import { GEAR, GRANTS, GRANT_TITLES, JOURNALS, JOURNAL_ORDER, PAPER_TITLES } from '../content/catalog.js';

const OK = { ok: true };
const no = (why) => ({ ok: false, why });

export const FOCI = ['bench', 'write', 'grants', 'mentor', 'rest'];

const STAY = {
  undergrad: [14, 26],
  tech: [22, 40],
  postdoc: [30, 48],
  grad: [54, 66],
  manager: [999, 999],
};

export function setFocus(s, focus) {
  if (!FOCI.includes(focus)) return no('That is not a thing a PI does.');
  s.focus = focus;
  return OK;
}

// ───────────────────────────── people

export function canHire(s, c) {
  if (s.staff.length >= capacity(s)) return no('No bench space left.');
  if (c.role === 'manager' && hasRole(s, 'manager')) return no('One lab manager is all any lab deserves.');
  if (s.funds < ROLES[c.role].hireCost) return no('You cannot afford the recruiting cost.');
  if (s.flags.locked > 0) return no('Your accounts are locked.');
  return OK;
}

export function hire(s, id) {
  const i = s.candidates.findIndex((c) => c.id === id);
  if (i < 0) return no('That candidate has taken another offer.');
  const c = s.candidates[i];
  const check = canHire(s, c);
  if (!check.ok) return check;
  s.funds -= ROLES[c.role].hireCost;
  s.candidates.splice(i, 1);
  c.joined = s.month;
  c.morale = 72;
  c.pubs = 0;
  const [lo, hi] = STAY[c.role];
  c.leaveAt = s.month + randInt(s, lo, hi);
  c.spot = freeSpot(s);
  s.staff.push(c);
  s.stats.hired += 1;
  return OK;
}

export function fire(s, id) {
  const p = s.staff.find((x) => x.id === id);
  if (!p) return no('They are already gone.');
  s.funds -= salaryOf(p);
  const fate = leave(s, p, 'fired');
  bumpMorale(s, -5);
  bumpSanity(s, -3);
  mail(s, {
    from: 'Human Resources',
    subj: `Separation complete: ${p.name}`,
    tone: 'bad',
    body: `${p.name} has been "transitioned". One month of severance was charged to your account. ${fate}`,
    read: true,
  });
  return OK;
}

export function advertise(s) {
  if (s.funds < CFG.ADVERTISE_COST) return no('You cannot afford to post the ad.');
  s.funds -= CFG.ADVERTISE_COST;
  refreshCandidates(s, 4);
  return OK;
}

// ───────────────────────────── equipment

export function canBuy(s, id) {
  const g = GEAR[id];
  if (!g) return no('No such instrument.');
  if (s.gear[id]) return no('You already have one.');
  if (s.funds < g.cost) return no(`You need ${money(g.cost)}.`);
  if (s.flags.locked > 0) return no('Your accounts are locked.');
  return OK;
}

export function buyGear(s, id) {
  const check = canBuy(s, id);
  if (!check.ok) return check;
  s.funds -= GEAR[id].cost;
  s.gear[id] = true;
  return OK;
}

/** Subscriptions (no purchase price) can be cancelled; instruments cannot be un-bought. */
export function cancelGear(s, id) {
  if (!s.gear[id]) return no('You do not have that.');
  if (GEAR[id].cost > 0) return no('The vendor does not accept returns. Or calls.');
  delete s.gear[id];
  delete s.broken[id];
  return OK;
}

// ───────────────────────────── papers

export function canStartPaper(s, tier) {
  const t = JOURNALS[tier];
  if (!t) return no('No such journal.');
  if (drafts(s.papers).length >= CFG.MAX_DRAFTS) return no('You are already writing two papers.');
  if (s.data < t.data) return no(`Needs ${t.data} data.`);
  return OK;
}

export function startPaper(s, tier) {
  const check = canStartPaper(s, tier);
  if (!check.ok) return check;
  const t = JOURNALS[tier];
  s.data -= t.data;
  s.papers.push({
    id: s.nextId++,
    title: makeTitle(s, PAPER_TITLES),
    tier,
    journal: pick(s, t.names),
    stage: 'draft',
    effort: 0,
    need: t.effort,
    due: 0,
    round: 1,
    revised: false,
    spent: t.data,
  });
  return OK;
}

/** Do what Reviewer 2 asked. */
export function revisePaper(s, id) {
  const p = s.papers.find((x) => x.id === id);
  if (!p || p.stage !== 'revise') return no('Nothing to revise.');
  const cost = JOURNALS[p.tier].reviseData;
  if (s.data < cost) return no(`The new experiments need ${cost} data.`);
  s.data -= cost;
  p.stage = 'draft';
  p.effort = 0;
  p.need = 1.5;
  p.revised = true;
  return OK;
}

/** Reformat and send to the next tier down. */
export function cascadePaper(s, id) {
  const p = s.papers.find((x) => x.id === id);
  if (!p || (p.stage !== 'revise' && p.stage !== 'rejected')) return no('That paper is not available to resubmit.');
  const next = JOURNAL_ORDER[JOURNAL_ORDER.indexOf(p.tier) + 1];
  if (!next) return no('There is nowhere lower to send it.');
  p.tier = next;
  p.journal = pick(s, JOURNALS[next].names);
  p.stage = 'draft';
  p.effort = 0;
  p.need = 1;
  p.revised = false;
  p.boost = 0;
  p.round += 1;
  return OK;
}

/** Put it in the drawer. An unsubmitted first draft gives half its data back. */
export function shelvePaper(s, id) {
  const i = s.papers.findIndex((x) => x.id === id);
  if (i < 0) return no('No such paper.');
  const p = s.papers[i];
  if (!['draft', 'revise', 'rejected'].includes(p.stage)) return no('It is out of your hands.');
  if (p.stage === 'draft' && p.round === 1 && !p.revised) s.data += (p.spent || 0) / 2;
  s.papers.splice(i, 1);
  return OK;
}

// ───────────────────────────── grants

/** Is this mechanism open right now? Returns the opportunity for rotating calls. */
export function grantOpen(s, kind) {
  const G = GRANTS[kind];
  if (!G) return null;
  if (G.always) return { kind, deadline: 0 };
  if (kind === 'career') return s.month <= G.untilMonth ? { kind, deadline: 0 } : null;
  return s.opps.find((o) => o.kind === kind) || null;
}

export function canStartGrant(s, kind) {
  const G = GRANTS[kind];
  const opp = grantOpen(s, kind);
  if (!opp) return no('That call is closed.');
  if (s.grants.some((g) => g.kind === kind && (g.stage === 'draft' || g.stage === 'review'))) {
    return no('You already have one of these in progress.');
  }
  if (kind === 'career' && s.grants.some((g) => g.kind === 'career' && g.stage !== 'rejected')) {
    return no('You may hold only one of these in a career.');
  }
  if (drafts(s.grants).length >= CFG.MAX_DRAFTS) return no('You are already writing two grants.');
  if (s.data < G.data) return no(`Needs ${G.data} data as preliminary results.`);
  if (s.flags.locked > 0) return no('Your accounts are locked.');
  return OK;
}

export function startGrant(s, kind) {
  const check = canStartGrant(s, kind);
  if (!check.ok) return check;
  const G = GRANTS[kind];
  const opp = grantOpen(s, kind);
  s.data -= G.data;
  const g = {
    id: s.nextId++,
    kind,
    title: makeTitle(s, GRANT_TITLES),
    stage: 'draft',
    effort: 0,
    need: G.effort,
    due: 0,
    deadline: opp.deadline || 0,
    a1: false,
    spent: G.data,
  };
  if (G.federal && s.flags.nextFedBoost) {
    g.boost = s.flags.nextFedBoost;
    s.flags.nextFedBoost = 0;
  }
  s.grants.push(g);
  if (opp.id) s.opps = s.opps.filter((o) => o.id !== opp.id);
  return OK;
}

export const a1Cost = (kind) => Math.ceil(GRANTS[kind].data * 0.4);

export function canResubmit(s, g) {
  const G = GRANTS[g.kind];
  if (g.stage !== 'rejected' || g.a1 || g.dead) return no('This one cannot be resubmitted.');
  if (!G.federal || G.fixedOdds) return no('That call has closed.');
  if (g.kind === 'career' && s.month > G.untilMonth) return no('You are no longer "early-career". Congratulations?');
  if (s.grants.some((x) => x !== g && x.kind === g.kind && (x.stage === 'draft' || x.stage === 'review'))) {
    return no('You already have one of these in progress.');
  }
  if (drafts(s.grants).length >= CFG.MAX_DRAFTS) return no('You are already writing two grants.');
  if (s.data < a1Cost(g.kind)) return no(`Needs ${a1Cost(g.kind)} data to answer the critiques.`);
  return OK;
}

/** The A1: answer the summary statement and try once more, with better odds. */
export function resubmitGrant(s, id) {
  const g = s.grants.find((x) => x.id === id);
  if (!g) return no('No such application.');
  const check = canResubmit(s, g);
  if (!check.ok) return check;
  s.data -= a1Cost(g.kind);
  g.stage = 'draft';
  g.effort = 0;
  g.need = GRANTS[g.kind].effort * 0.5;
  g.a1 = true;
  g.deadline = 0;
  return OK;
}

export function dropGrant(s, id) {
  const i = s.grants.findIndex((x) => x.id === id);
  if (i < 0) return no('No such application.');
  const g = s.grants[i];
  if (g.stage !== 'draft' && g.stage !== 'rejected') return no('It is out of your hands.');
  if (g.stage === 'draft' && !g.a1) s.data += (g.spent || 0) / 2;
  s.grants.splice(i, 1);
  return OK;
}

export function markRead(s, id) {
  for (const m of s.inbox) if (id === undefined || m.id === id) m.unread = false;
  return OK;
}
