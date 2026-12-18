/**
 * The event runner: decides which email arrives, fills in who and what it is
 * about, and applies the player's answer.
 */
import { CFG } from './config.js';
import { rand, pick } from './rng.js';
import { fill, mail } from './state.js';
import { gearWorks } from './formulas.js';
import { applyFx, describeFx } from './fx.js';
import { EVENTS } from '../content/events.js';
import { COMMITTEES } from '../content/text.js';
import { GEAR, GRANTS, FIELDS } from '../content/catalog.js';

const BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
const TRAINEES = ['grad', 'postdoc', 'undergrad'];

/** The pools an event would draw its subject from, or null if it cannot fire. */
function pools(s, ev) {
  const n = ev.need || {};
  const last = s.seen[ev.id];
  if (last !== undefined) {
    if (ev.once !== false) return null;
    if (s.month - last < (ev.cooldown || 14)) return null;
  }
  if (n.after !== undefined && s.month < n.after) return null;
  if (n.before !== undefined && s.month > n.before) return null;
  if (n.flag && !s.flags[n.flag]) return null;
  if (n.noFlag && s.flags[n.noFlag]) return null;
  if (n.minStaff && s.staff.length < n.minStaff) return null;
  if (n.minRep !== undefined && s.rep < n.minRep) return null;
  if (n.minData && s.data < n.minData) return null;
  if (n.minImpact && s.impact < n.minImpact) return null;
  if (n.maxSanity !== undefined && s.sanity > n.maxSanity) return null;
  if (n.special === 'broke' && s.funds >= 0) return null;
  const out = {};
  if (n.gear) {
    out.gear =
      n.gear === true
        ? Object.keys(s.gear).filter((id) => gearWorks(s, id) && GEAR[id].cost >= 9000)
        : gearWorks(s, n.gear) ? [n.gear] : [];
    if (!out.gear.length) return null;
  }
  if (n.person) {
    out.person = s.staff.filter(
      (p) =>
        p.burnout <= 0 &&
        (n.person === 'any' || p.role === n.person || (n.person === 'trainee' && TRAINEES.includes(p.role))),
    );
    if (!out.person.length) return null;
  }
  if (n.paper) {
    out.paper = s.papers.filter((p) => p.stage === n.paper);
    if (!out.paper.length) return null;
  }
  if (n.grant) {
    out.grant = s.grants.filter((g) => g.stage === n.grant && (!n.federal || GRANTS[g.kind].federal));
    if (!out.grant.length) return null;
  }
  return out;
}

function start(s, ev, pool) {
  const ctx = {};
  const vars = {
    pi: s.piName,
    committee: pick(s, COMMITTEES),
    field: FIELDS[s.field].label.toLowerCase(),
  };
  if (pool.gear) {
    ctx.gear = pick(s, pool.gear);
    vars.gear = GEAR[ctx.gear].name;
  }
  if (pool.person) {
    const p = pick(s, pool.person);
    ctx.person = p.id;
    vars.first = p.first;
    vars.last = p.last;
  }
  if (pool.paper) {
    const p = pick(s, pool.paper);
    ctx.paper = p.id;
    vars.paper = p.title;
  }
  if (pool.grant) {
    const g = pick(s, pool.grant);
    ctx.grant = g.id;
    vars.grant = g.title;
  }
  s.seen[ev.id] = s.month;
  s.lastEvent = s.month;
  s.stats.events += 1;
  s.pendingEvent = { id: ev.id, ctx, vars };
}

/** Maybe start a random event this month. */
export function rollEvent(s) {
  if (s.pendingEvent || s.over) return false;
  if (rand(s) >= CFG.EVENT_CHANCE) return false;
  const options = [];
  let total = 0;
  for (const ev of EVENTS) {
    const pool = pools(s, ev);
    if (!pool) continue;
    const w = ev.weight || 2;
    options.push({ ev, pool, w });
    total += w;
  }
  if (!options.length) return false;
  let r = rand(s) * total;
  let chosen = options[options.length - 1];
  for (const o of options) {
    r -= o.w;
    if (r < 0) {
      chosen = o;
      break;
    }
  }
  start(s, chosen.ev, chosen.pool);
  return true;
}

/** Start a specific event if its conditions hold (used for scripted moments). */
export function forceEvent(s, id) {
  const ev = BY_ID[id];
  if (!ev || s.pendingEvent || s.over) return false;
  const pool = pools(s, ev);
  if (!pool) return false;
  start(s, ev, pool);
  return true;
}

function resolveCtx(s, ids) {
  return {
    gear: ids.gear,
    person: s.staff.find((p) => p.id === ids.person),
    paper: s.papers.find((p) => p.id === ids.paper),
    grant: s.grants.find((g) => g.id === ids.grant),
  };
}

const chipNames = (pe) => ({ first: pe.vars.first, gearName: pe.vars.gear });

/** The pending event, ready to show: text filled in and effects described. */
export function viewEvent(s) {
  const pe = s.pendingEvent;
  if (!pe) return null;
  const ev = BY_ID[pe.id];
  const names = chipNames(pe);
  return {
    id: ev.id,
    from: fill(ev.from, pe.vars),
    subj: fill(ev.subj, pe.vars),
    body: fill(ev.body, pe.vars),
    choices: ev.choices.map((c) => ({
      label: fill(c.label, pe.vars),
      chips: describeFx(c.fx, names),
      risky: !!c.roll,
    })),
  };
}

/**
 * Answer the pending event.
 * @returns {{label: string, text: string, chips: {t: string, tone: string}[]}|null}
 */
export function resolveEvent(s, index) {
  const pe = s.pendingEvent;
  if (!pe) return null;
  const ev = BY_ID[pe.id];
  const c = ev.choices[index];
  if (!c) return null;
  const view = viewEvent(s);
  const ctx = resolveCtx(s, pe.ctx);
  const names = chipNames(pe);
  s.pendingEvent = null;

  applyFx(s, c.fx, ctx);
  let chips = describeFx(c.fx, names);
  let text = c.text || '';
  if (c.roll) {
    const r = rand(s);
    let acc = 0;
    let outcome = c.roll[c.roll.length - 1];
    for (const o of c.roll) {
      acc += o.p;
      if (r < acc) {
        outcome = o;
        break;
      }
    }
    applyFx(s, outcome.fx, ctx);
    chips = chips.concat(describeFx(outcome.fx, names));
    text = outcome.text;
  }
  text = fill(text, pe.vars);
  const label = view.choices[index].label;
  mail(s, {
    from: view.from,
    subj: view.subj,
    body: `${view.body}\n\n> ${label}\n\n${text}`,
    tone: 'event',
    read: true,
  });
  return { label, text, chips };
}
