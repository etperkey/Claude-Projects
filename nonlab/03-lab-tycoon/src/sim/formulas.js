/**
 * Derived numbers. Pure functions of the state: nothing here mutates anything
 * or draws a random number, so the UI can call them freely to show forecasts.
 */
import { CFG, clamp } from './config.js';
import { modSum } from './state.js';
import { ROLES, TRAITS } from '../content/people.js';
import { GEAR, GRANTS, JOURNALS } from '../content/catalog.js';

export const traitOf = (p) => (p.trait ? TRAITS[p.trait] : {});

export const hasGear = (s, id) => !!s.gear[id];
export const gearWorks = (s, id) => !!s.gear[id] && !(s.broken[id] > 0);

export function capacity(s) {
  return CFG.MAX_STAFF + (s.flags.space || 0);
}

export function hasRole(s, role) {
  return s.staff.some((p) => p.role === role);
}

export function salaryOf(p) {
  return Math.round(ROLES[p.role].salary * (p.raise || 1));
}

/** Monthly spend, itemized. */
export function burnParts(s) {
  let salaries = 0;
  let supplies = 0;
  for (const p of s.staff) {
    salaries += salaryOf(p);
    supplies += ROLES[p.role].supplies;
  }
  let service = 0;
  for (const id of Object.keys(s.gear)) if (s.gear[id]) service += GEAR[id].service;
  const other = CFG.BASE_COST + (s.flags.extraCost || 0);
  return { salaries, supplies, service, other, total: salaries + supplies + service + other };
}

export function monthlyIncome(s) {
  let t = 0;
  for (const g of s.grants) if (g.stage === 'active') t += g.monthly;
  return t;
}

/** Months of money left at the current net burn. Infinity when income covers costs. */
export function runway(s) {
  const net = burnParts(s).total - monthlyIncome(s);
  if (net <= 0) return Infinity;
  return Math.max(0, s.funds) / net;
}

export function gearMult(s) {
  let m = 1;
  for (const id of Object.keys(s.gear)) if (gearWorks(s, id)) m += GEAR[id].data || 0;
  return m;
}

/** How much of the PI is left after meetings and a fraying mind. */
export function piEff(s) {
  let e = clamp(1 - CFG.MEETING_DRAG * s.meetings, CFG.MIN_PI_EFF, 1);
  if (s.sanity < 25) e *= 0.7;
  if (s.flags.locked > 0) e *= 0.3;
  return e;
}

export const moraleFactor = (morale) => 0.55 + 0.6 * (morale / 100);

export function personOutput(s, p) {
  if (p.burnout > 0) return 0;
  return ROLES[p.role].output * p.skill * moraleFactor(p.morale) * (traitOf(p).out || 1);
}

/** Data produced per month. */
export function dataRate(s) {
  let bench = 0;
  for (const p of s.staff) bench += personOutput(s, p);
  if (hasRole(s, 'manager')) bench *= 1.12;
  if (s.focus === 'mentor') bench *= 1 + CFG.MENTOR_OUT * piEff(s);
  if (s.focus === 'bench') bench += CFG.PI_BENCH * piEff(s);
  let rate = bench * gearMult(s) * CFG.DATA_SCALE;
  if (s.grants.some((g) => g.stage === 'active' && g.kind === 'pharma')) rate *= 0.92;
  return rate;
}

/** Writing effort per month for papers and for grants. */
export function writeRates(s) {
  const e = piEff(s);
  let help = 0;
  for (const p of s.staff) if (p.burnout <= 0) help += traitOf(p).write || 0;
  for (const id of Object.keys(s.gear)) if (gearWorks(s, id)) help += GEAR[id].write || 0;
  let postdocs = 0;
  for (const p of s.staff) if (p.role === 'postdoc' && p.burnout <= 0) postdocs += CFG.POSTDOC_WRITE * p.skill;
  const share = (f) => (s.focus === f ? 1 : s.focus === 'rest' ? 0 : CFG.PI_BACKGROUND);
  return {
    paper: CFG.PI_WRITE * e * share('write') + postdocs + help,
    grant: CFG.PI_GRANT * e * share('grants') + help * 0.6,
  };
}

/** Chance a grant application is funded. */
export function grantOdds(s, g) {
  const G = GRANTS[g.kind];
  if (G.fixedOdds) return G.base;
  if (G.whim) return clamp(G.base + (s.rep > 15 ? 0.03 : 0) + (g.boost || 0), 0.01, 0.5);
  let p = G.base * (1 + (0.45 * Math.min(s.impact, 30)) / 10);
  p += clamp(s.rep * 0.004, -0.05, 0.06);
  if (g.a1) p += 0.07;
  if (G.federal) p += modSum(s, 'fedOdds');
  if (s.flags.studySection) p += 0.03;
  p += g.boost || 0;
  return clamp(p, 0.01, 0.85);
}

/** Chance a submitted paper is accepted outright this round. */
export function paperOdds(s, p) {
  const t = JOURNALS[p.tier];
  if (p.tier === 'pred') return 1;
  let a = p.revised ? (p.tier === 'glam' ? 0.7 : 0.88) : t.accept;
  for (const q of s.staff) a += traitOf(q).paperOdds || 0;
  if (p.tier === 'glam' && gearWorks(s, 'scope')) a += 0.04;
  a += p.boost || 0;
  return clamp(a, 0.02, 0.97);
}

/** Overall chance of eventually getting in at this tier, counting one revision. */
export function paperOddsOverall(s, tier) {
  const t = JOURNALS[tier];
  const first = paperOdds(s, { tier, revised: false });
  const second = paperOdds(s, { tier, revised: true });
  return clamp(first + (1 - first) * t.revise * second, 0, 1);
}

export function avgMorale(s) {
  if (!s.staff.length) return 60;
  let t = 0;
  for (const p of s.staff) t += p.morale;
  return t / s.staff.length;
}

export const drafts = (list) => list.filter((x) => x.stage === 'draft');

export function publishedCount(s) {
  const p = s.stats.pubs;
  return p.glam + p.solid + p.low + p.pred;
}
