/**
 * Game state: creation, people, mail, and the small helpers every other sim
 * module uses. The state is plain JSON, so saving is JSON.stringify.
 */
import { CFG, clamp } from './config.js';
import { hashSeed, rand, pick, randInt, weighted } from './rng.js';
import {
  ROLES, ROLE_WEIGHTS, TRAIT_IDS, FIRST_NAMES, LAST_NAMES, CANDIDATE_BLURBS,
} from '../content/people.js';
import { FIELDS } from '../content/catalog.js';

export const SAVE_VERSION = 2;

/** Months a new hire stays before moving on by themselves. */
const TENURE_IN_LAB = {
  undergrad: [14, 26],
  tech: [22, 40],
  postdoc: [30, 48],
  grad: [54, 66],
  manager: [999, 999],
};

export function makePerson(s, role, opts = {}) {
  const first = pick(s, FIRST_NAMES);
  const last = pick(s, LAST_NAMES);
  const repBonus = Math.min(0.15, s.rep * 0.008);
  const p = {
    id: s.nextId++,
    first,
    last,
    name: `${first} ${last}`,
    role,
    skill: Math.round((0.7 + rand(s) * 0.55 + repBonus) * 100) / 100,
    trait: rand(s) < 0.85 ? pick(s, TRAIT_IDS) : null,
    morale: 72,
    burnout: 0,
    joined: s.month,
    leaveAt: 0,
    blurb: pick(s, CANDIDATE_BLURBS[role]),
    look: { hair: randInt(s, 0, 5), skin: randInt(s, 0, 4), style: randInt(s, 0, 3), shirt: randInt(s, 0, 5) },
    spot: -1,
  };
  if (opts.star) {
    p.skill = 1.4;
    p.trait = 'golden';
    p.blurb = 'Inexplicably excellent. Chose you anyway. Do not ask why; it can only make things worse.';
  }
  return p;
}

export function refreshCandidates(s, n = 4) {
  s.candidates = [];
  const roles = [];
  // Always at least one grad student and one person who costs money.
  roles.push('grad', rand(s) < 0.5 ? 'tech' : 'postdoc');
  while (roles.length < n) roles.push(weighted(s, ROLE_WEIGHTS));
  for (const r of roles) s.candidates.push(makePerson(s, r));
  s.candidatesAt = s.month;
}

/**
 * @param {{seed?: string|number, piName?: string, field?: string}} opts
 */
export function newGame(opts = {}) {
  const seed = opts.seed ?? Math.floor(Math.random() * 1e9);
  const field = FIELDS[opts.field] ? opts.field : 'immuno';
  const piName = (opts.piName || 'Doe').trim().slice(0, 18) || 'Doe';
  const s = {
    v: SAVE_VERSION,
    seed: String(seed),
    rng: hashSeed(seed),
    piName,
    field,
    month: 0,
    funds: CFG.STARTUP,
    data: 0,
    sanity: CFG.SANITY_START,
    impact: 0,
    rep: 0,
    focus: 'bench',
    meetings: 1,
    staff: [],
    alumni: [],
    candidates: [],
    candidatesAt: 0,
    gear: {},
    broken: {},
    papers: [],
    grants: [],
    opps: [],
    mods: [],
    flags: {},
    seen: {},
    inbox: [],
    pendingEvent: null,
    deficit: 0,
    thirdYear: null,
    lastRejection: -1,
    lastEvent: -9,
    nextId: 1,
    history: [CFG.STARTUP],
    stats: {
      hired: 0, fired: 0, quit: 0, graduated: 0, placed: 0, awarded: 0, credit: 0, grantsWon: 0,
      grantsSent: 0, papersSent: 0, rejections: 0, pubs: { glam: 0, solid: 0, low: 0, pred: 0 },
      retracted: 0, restMonths: 0, events: 0,
    },
    over: null,
  };
  refreshCandidates(s, 4);
  return s;
}

/** Deliver an email. `tone` drives the icon and color: good, bad, info, junk, event. */
export function mail(s, m) {
  s.inbox.push({
    id: s.nextId++,
    m: s.month,
    from: m.from,
    subj: m.subj,
    body: m.body,
    tone: m.tone || 'info',
    unread: !m.read,
  });
  if (s.inbox.length > CFG.INBOX_CAP) s.inbox.splice(0, s.inbox.length - CFG.INBOX_CAP);
}

/** Add a timed modifier, e.g. a payline squeeze. */
export function addMod(s, key, delta, months) {
  s.mods.push({ key, delta, until: s.month + months });
}

export function modSum(s, key) {
  let t = 0;
  for (const m of s.mods) if (m.key === key && m.until > s.month) t += m.delta;
  return t;
}

/** Put a funding call on the Grants board for `months` months. */
export function addOpp(s, kind, months) {
  if (s.opps.some((o) => o.kind === kind)) return;
  s.opps.push({ id: s.nextId++, kind, deadline: s.month + months });
}

export function bumpMorale(s, delta, person) {
  if (person) {
    person.morale = clamp(person.morale + delta, 0, 100);
    return;
  }
  for (const p of s.staff) p.morale = clamp(p.morale + delta, 0, 100);
}

export function bumpSanity(s, delta) {
  s.sanity = clamp(s.sanity + delta, 0, 100);
}

/** Fill `{placeholders}` from a context object. Unknown keys are left alone. */
export function fill(text, ctx) {
  return String(text).replace(/\{(\w+)\}/g, (m, k) => (ctx[k] !== undefined ? ctx[k] : m));
}

/** A paper or grant title in the lab's field. */
export function makeTitle(s, templates) {
  const f = FIELDS[s.field];
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  return cap(fill(pick(s, templates), { X: pick(s, f.x), Y: pick(s, f.y) }));
}

export function roleLabel(p) {
  return ROLES[p.role].label;
}

export function save(s) {
  return JSON.stringify(s);
}

export function load(json) {
  try {
    const s = JSON.parse(json);
    if (!s || s.v !== SAVE_VERSION || typeof s.month !== 'number') return null;
    return s;
  } catch {
    return null;
  }
}
