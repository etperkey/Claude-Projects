/**
 * Effects. Events describe what they do as data (`fx`), and this module both
 * applies it and describes it, so the chips shown on a choice can never drift
 * from what the choice actually does.
 */
import { money } from './config.js';
import { pick } from './rng.js';
import { addMod, addOpp, bumpMorale, bumpSanity, makePerson, makeTitle } from './state.js';
import { leave } from './staffing.js';
import { finish } from './tenure.js';
import { GEAR, GRANTS, JOURNALS, PAPER_TITLES } from '../content/catalog.js';

const round2 = (x) => Math.round(x * 100) / 100;

function reject(s, item, note) {
  item.stage = 'rejected';
  item.note = note;
  s.stats.rejections += 1;
  s.lastRejection = s.month;
}

/** Special operations, written in fx as 'name' or 'name:arg:arg'. */
const OPS = {
  break(s, ctx, n) {
    if (ctx.gear) s.broken[ctx.gear] = Number(n);
  },
  skill(s, ctx) {
    if (ctx.person) ctx.person.skill = Math.min(1.5, round2(ctx.person.skill + 0.1));
  },
  raise(s, ctx) {
    if (!ctx.person) return;
    ctx.person.raise = round2((ctx.person.raise || 1) * 1.2);
    ctx.person.leaveAt += 12;
  },
  leave(s, ctx, how) {
    if (ctx.person) leave(s, ctx.person, how);
  },
  retract(s, ctx) {
    let target = ctx.paper && ctx.paper.stage === 'published' ? ctx.paper : null;
    if (!target) {
      for (const p of s.papers) if (p.stage === 'published' && (!target || p.impact > target.impact)) target = p;
    }
    if (!target) return;
    s.impact = Math.max(0, s.impact - (target.impact || 0));
    s.stats.pubs[target.tier] = Math.max(0, s.stats.pubs[target.tier] - 1);
    s.stats.retracted += 1;
    target.stage = 'retracted';
  },
  star(s) {
    s.candidates.unshift(makePerson(s, 'postdoc', { star: true }));
  },
  teach(s, ctx, n) {
    s.flags.teach = (s.flags.teach || 0) + Number(n);
  },
  lock(s, ctx, n) {
    s.flags.locked = Number(n);
  },
  grantDelay(s, ctx, n) {
    if (!ctx.grant) return;
    if (ctx.grant.stage === 'review') ctx.grant.due += Number(n);
    else ctx.grant.delay = (ctx.grant.delay || 0) + Number(n);
  },
  grantKill(s, ctx) {
    if (!ctx.grant) return;
    reject(s, ctx.grant, 'Withdrawn before review.');
    ctx.grant.dead = true;
  },
  grantBoost(s) {
    s.flags.nextFedBoost = 0.04;
  },
  mod(s, ctx, key, delta, months) {
    addMod(s, key, Number(delta), Number(months));
  },
  fedDelay(s, ctx, n) {
    for (const g of s.grants) if (g.stage === 'review' && GRANTS[g.kind].federal) g.due += Number(n);
  },
  paperBoost(s, ctx) {
    if (ctx.paper) ctx.paper.boost = (ctx.paper.boost || 0) + 0.15;
  },
  paperKill(s, ctx) {
    if (ctx.paper && ctx.paper.stage === 'review') reject(s, ctx.paper, 'Rejected. Reviewer 2 sends best wishes.');
  },
  whim(s) {
    addOpp(s, 'bill', 2);
  },
  opp(s, ctx, kind) {
    addOpp(s, kind, 4);
  },
  end(s, ctx, ending) {
    finish(s, ending);
  },
  quickPaper(s) {
    s.papers.push({
      id: s.nextId++,
      title: makeTitle(s, PAPER_TITLES),
      tier: 'low',
      journal: pick(s, JOURNALS.low.names),
      stage: 'review',
      effort: 0,
      need: 0,
      due: s.month + 2,
      round: 1,
      revised: false,
      rushed: true,
    });
    s.stats.papersSent += 1;
  },
};

const OP_LABELS = {
  break: (ctx, n) => [`${ctx.gearName || 'Equipment'} down ${n} mo`, 'bad'],
  skill: (ctx) => [`${ctx.first || 'They'} gets better`, 'good'],
  raise: () => ['Salary +20%', 'bad'],
  leave: (ctx) => [`${ctx.first || 'They'} leaves`, 'bad'],
  retract: () => ['Retraction', 'bad'],
  star: () => ['New candidate', 'good'],
  teach: () => ['Teaching record', 'good'],
  lock: (ctx, n) => [`Accounts locked ${n} mo`, 'bad'],
  grantDelay: (ctx, n) => [`Grant delayed ${n} mo`, 'bad'],
  grantKill: () => ['Application lost', 'bad'],
  grantBoost: () => ['Next federal grant +4%', 'good'],
  mod: (ctx, key, delta, months) => [`Federal odds ${Number(delta) > 0 ? '+' : ''}${Math.round(delta * 100)}% for ${months} mo`, Number(delta) > 0 ? 'good' : 'bad'],
  fedDelay: (ctx, n) => [`Federal reviews +${n} mo`, 'bad'],
  paperBoost: () => ['Paper odds +15%', 'good'],
  paperKill: () => ['Paper rejected', 'bad'],
  whim: () => ['New funding call', 'good'],
  opp: () => ['New funding call', 'good'],
  end: () => ['Ends the game', 'neutral'],
  quickPaper: () => ['Paper submitted', 'good'],
};

function eachOp(fx, fn) {
  if (!fx || !fx.op) return;
  for (const op of [].concat(fx.op)) {
    const [name, ...args] = op.split(':');
    fn(name, args);
  }
}

/**
 * Apply an effect bundle.
 * @param ctx resolved objects: { person, gear (id), paper, grant }
 */
export function applyFx(s, fx, ctx = {}) {
  if (!fx) return;
  if (fx.funds) s.funds += fx.funds;
  if (fx.data) s.data = Math.max(0, s.data + fx.data);
  if (fx.dataPct) s.data = Math.max(0, s.data * (1 + fx.dataPct));
  if (fx.sanity) bumpSanity(s, fx.sanity);
  if (fx.morale) bumpMorale(s, fx.morale);
  if (fx.moraleOne && ctx.person) bumpMorale(s, fx.moraleOne, ctx.person);
  if (fx.rep) s.rep += fx.rep;
  if (fx.impact) s.impact = Math.max(0, s.impact + fx.impact);
  if (fx.meetings) s.meetings = Math.max(0, s.meetings + fx.meetings);
  if (fx.cost) s.flags.extraCost = (s.flags.extraCost || 0) + fx.cost;
  if (fx.space) s.flags.space = (s.flags.space || 0) + fx.space;
  if (fx.flag) Object.assign(s.flags, fx.flag);
  eachOp(fx, (name, args) => {
    if (!OPS[name]) throw new Error(`Unknown op: ${name}`);
    OPS[name](s, ctx, ...args);
  });
}

export const KNOWN_OPS = Object.keys(OPS);

const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

/**
 * Describe an effect bundle as chips: [{ t, tone }].
 * @param names display names: { first, gearName }
 */
export function describeFx(fx, names = {}) {
  const out = [];
  if (!fx) return out;
  const add = (t, good) => out.push({ t, tone: good ? 'good' : 'bad' });
  if (fx.funds) add(`${fx.funds > 0 ? '+' : ''}${money(fx.funds)}`, fx.funds > 0);
  if (fx.cost) add(`${fx.cost > 0 ? '+' : ''}${money(fx.cost)}/mo costs`, fx.cost < 0);
  if (fx.data) add(`Data ${signed(fx.data)}`, fx.data > 0);
  if (fx.dataPct) add(`Data ${signed(Math.round(fx.dataPct * 100))}%`, fx.dataPct > 0);
  if (fx.sanity) add(`Sanity ${signed(fx.sanity)}`, fx.sanity > 0);
  if (fx.morale) add(`Lab morale ${signed(fx.morale)}`, fx.morale > 0);
  if (fx.moraleOne) add(`${names.first || 'Their'} morale ${signed(fx.moraleOne)}`, fx.moraleOne > 0);
  if (fx.rep) add(`Reputation ${signed(fx.rep)}`, fx.rep > 0);
  if (fx.impact) add(`Impact ${signed(fx.impact)}`, fx.impact > 0);
  if (fx.meetings) add(`${signed(fx.meetings)} committee${Math.abs(fx.meetings) === 1 ? '' : 's'}`, fx.meetings < 0);
  if (fx.space) add(`${signed(fx.space)} bench`, fx.space > 0);
  eachOp(fx, (name, args) => {
    const label = OP_LABELS[name];
    if (!label) return;
    const [t, tone] = label(names, ...args);
    out.push({ t, tone });
  });
  return out;
}

export const gearName = (id) => (GEAR[id] ? GEAR[id].name : '');
