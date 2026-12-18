/**
 * One month of lab life. `advanceMonth` is the only place time moves.
 */
import { CFG, calendar, clamp, money } from './config.js';
import { rand, chance, pick, randInt, weighted } from './rng.js';
import { addOpp, bumpMorale, bumpSanity, fill, mail, refreshCandidates } from './state.js';
import {
  burnParts, dataRate, gearWorks, grantOdds, hasRole, paperOdds, piEff, runway, traitOf, writeRates,
} from './formulas.js';
import { leave } from './staffing.js';
import { forceEvent, rollEvent } from './events.js';
import { decideTenure, finish, thirdYearReview } from './tenure.js';
import { GEAR, GRANTS, JOURNALS, ROTATING } from '../content/catalog.js';
import {
  BURNOUT_NOTES, COMMITTEES, FLAVOR, GRANT_FUNDED, GRANT_STRONG, GRANT_WEAK, MISHAPS, PAPER_ACCEPT,
  PAPER_REJECT, PAPER_REVISE, PRED_ACCEPT,
} from '../content/text.js';

/** How much of each award the tenure committee is willing to call "funding". */
const CREDIT = { pharma: 0.5, maha: 0.25, bill: 0.6 };
const REP_FOR_GRANT = { r01: 5, r21: 2, career: 3, dod: 3, found: 1.5, pilot: 0.5, conj: 1, pharma: 0, maha: -3, bill: 3 };
const REP_FOR_PAPER = { glam: 4, solid: 1.5, low: 0.5, pred: -1.5 };

const twoOf = (s, list) => {
  const a = pick(s, list);
  let b = pick(s, list);
  if (b === a) b = list[(list.indexOf(a) + 1) % list.length];
  return [a, b];
};

/** Spend writing effort on drafts in order; call `done` for each one finished. */
function pour(list, amount, done) {
  for (const d of list) {
    if (amount <= 1e-9) break;
    const use = Math.min(d.need - d.effort, amount);
    d.effort += use;
    amount -= use;
    if (d.effort >= d.need - 1e-9) done(d);
  }
}

function submitPaper(s, p) {
  const t = JOURNALS[p.tier];
  p.stage = 'review';
  p.due = s.month + Math.max(1, t.reviewMonths + randInt(s, -1, 1));
  s.stats.papersSent += 1;
}

function submitGrant(s, g) {
  g.stage = 'review';
  g.due = s.month + GRANTS[g.kind].reviewMonths + (g.delay || 0);
  g.delay = 0;
  s.stats.grantsSent += 1;
}

function decidePaper(s, p, cues) {
  const t = JOURNALS[p.tier];
  const from = `${p.journal} (Editorial Office)`;
  if (rand(s) < paperOdds(s, p)) {
    const gain = Math.round(t.impact * (p.rushed ? 0.7 : 1) * (0.85 + rand(s) * 0.4) * 10) / 10;
    p.stage = 'published';
    p.impact = gain;
    p.at = s.month;
    s.impact += gain;
    s.funds -= t.apc;
    s.rep += REP_FOR_PAPER[p.tier];
    s.stats.pubs[p.tier] += 1;
    for (const q of s.staff) q.pubs = (q.pubs || 0) + 1;
    const pred = p.tier === 'pred';
    bumpMorale(s, pred ? 0 : p.tier === 'glam' ? 14 : 6);
    bumpSanity(s, pred ? -1 : p.tier === 'glam' ? 10 : 4);
    mail(s, {
      from,
      subj: `ACCEPTED: "${p.title}"`,
      tone: pred ? 'junk' : 'good',
      body: `${fill(pick(s, pred ? PRED_ACCEPT : PAPER_ACCEPT), { apc: money(t.apc) })}\n\nImpact +${gain}. Publication fee: ${money(t.apc)}.`,
    });
    cues.push(pred ? 'mail' : 'accept');
    return;
  }
  if (!p.revised && rand(s) < t.revise) {
    p.stage = 'revise';
    const [a, b] = twoOf(s, PAPER_REVISE);
    mail(s, {
      from,
      subj: `Decision: MAJOR REVISION for "${p.title}"`,
      tone: 'info',
      body: `The reviewers found merit in your manuscript and would like a different one.\n\nReviewer 2: "${a}"\nReviewer 2, continued: "${b}"\n\nRevising costs ${t.reviseData} data. Or send it somewhere less demanding (Papers tab).`,
    });
    cues.push('mail');
    return;
  }
  p.stage = 'rejected';
  p.note = pick(s, PAPER_REJECT);
  s.stats.rejections += 1;
  s.lastRejection = s.month;
  bumpMorale(s, -3);
  bumpSanity(s, p.tier === 'glam' ? -2 : -3);
  mail(s, {
    from,
    subj: `Decision on "${p.title}"`,
    tone: 'bad',
    body: `${p.note}\n\nYou can reformat it for a lower tier at no data cost (Papers tab).`,
  });
  cues.push('reject');
}

function decideGrant(s, g, cues) {
  const G = GRANTS[g.kind];
  const odds = grantOdds(s, g);
  const won = rand(s) < odds;
  const from = G.federal ? 'eRA Commoners' : G.whim ? 'Office of a Very Busy Person' : 'Grants Office';
  if (won) {
    g.stage = 'active';
    g.monthly = Math.round(G.total / G.months);
    g.left = G.months;
    g.pct = randInt(s, 1, 9);
    s.stats.awarded += G.total;
    s.stats.credit += G.total * (CREDIT[g.kind] ?? 1);
    s.stats.grantsWon += 1;
    s.rep += REP_FOR_GRANT[g.kind] ?? 1;
    if (g.kind === 'maha') s.flags.maha = 1;
    bumpSanity(s, g.kind === 'r01' ? 18 : 8);
    bumpMorale(s, 8);
    mail(s, {
      from,
      subj: `NOTICE OF AWARD: ${G.name}`,
      tone: 'good',
      body: `"${g.title}"\n\n${G.federal ? `Percentile: ${g.pct}. ` : ''}${pick(s, GRANT_FUNDED)}\n\n${money(G.total)} over ${G.months} months (${money(g.monthly)}/mo).`,
    });
    cues.push('funded');
    return;
  }
  g.stage = 'rejected';
  g.pct = randInt(s, 14, 68);
  const [a, b] = twoOf(s, GRANT_WEAK);
  const scored = g.pct <= 50;
  g.note = scored ? `Percentile ${g.pct}. Not funded.` : 'Not discussed.';
  s.stats.rejections += 1;
  s.lastRejection = s.month;
  bumpSanity(s, g.kind === 'r01' ? -7 : -4);
  bumpMorale(s, -2);
  const again = G.federal && !G.fixedOdds && !g.a1 ? '\n\nYou may resubmit once (A1) with better odds (Grants tab).' : '';
  mail(s, {
    from,
    subj: `Summary Statement: ${G.name}`,
    tone: 'bad',
    body: `"${g.title}"\n\n${g.note}\n\nStrengths: ${pick(s, GRANT_STRONG)}\nWeaknesses: ${a} ${b}${again}`,
  });
  cues.push('reject');
}

function peopleMonth(s, cues) {
  const crowd = Math.max(0, s.staff.length - 6);
  const lowRunway = runway(s) < 4;
  const mgr = hasRole(s, 'manager');
  const mentor = s.focus === 'mentor' ? CFG.MENTOR_MORALE * piEff(s) : 0;
  let lab = 0;
  for (const p of s.staff) lab += traitOf(p).labMorale || 0;
  for (const id of Object.keys(s.gear)) if (gearWorks(s, id)) lab += GEAR[id].morale || 0;

  for (const p of [...s.staff]) {
    const t = traitOf(p);
    if (p.burnout > 0) {
      p.burnout -= 1;
      if (p.burnout === 0) p.morale = Math.max(p.morale, 45);
      continue;
    }
    const inLab = s.month - p.joined;
    let m = p.morale;
    m += (60 - m) * 0.08;
    m += lab + (t.moraleMo || 0) + mentor;
    if (s.focus === 'bench') m -= 0.5; // hovering
    m -= crowd;
    if (lowRunway) m -= 2;
    m += mgr ? 0.8 : s.staff.length >= 5 ? -0.8 : 0;
    if (p.role === 'postdoc' && inLab > 36) m -= 1;
    if (p.role === 'grad' && inLab > 48) m -= 1;
    p.morale = clamp(m, 0, 100);

    if (t.mishap && s.data > 6 && chance(s, t.mishap)) {
      const lost = Math.min(s.data, 2 + Math.floor(rand(s) * 4));
      s.data -= lost;
      mail(s, { from: 'Lab group chat', subj: `Small incident (-${lost} data)`, tone: 'bad', body: fill(pick(s, MISHAPS), p) });
    }

    const quitAt = t.quitAt ?? 14;
    if (quitAt > 0 && p.morale < quitAt && chance(s, 0.4)) {
      const fate = leave(s, p, 'quit');
      bumpMorale(s, -3);
      mail(s, { from: p.name, subj: 'My resignation', tone: 'bad', body: `${p.first} has resigned, effective at the end of this sentence. ${fate}` });
      cues.push('quit');
      continue;
    }
    if (p.morale < 22 && !t.noBurnout && chance(s, 0.25)) {
      p.burnout = 2;
      mail(s, { from: 'Lab group chat', subj: `${p.first} is not okay`, tone: 'bad', body: `${fill(pick(s, BURNOUT_NOTES), p)} They will produce nothing for two months.` });
      continue;
    }
    if (s.month >= p.leaveAt) departs(s, p, cues);
  }
}

function departs(s, p, cues) {
  if (p.role === 'grad') {
    if (!(p.pubs > 0) && !p.extended) {
      p.extended = true;
      p.leaveAt += 6;
      p.morale = clamp(p.morale - 10, 0, 100);
      mail(s, { from: 'Thesis Committee', subj: `${p.name}: not yet`, tone: 'info', body: `The committee feels ${p.first} needs "one more paper, or one paper". The defense is postponed six months. ${p.first} took it well, by which we mean silently.` });
      return;
    }
    const fate = leave(s, p, 'graduated');
    bumpMorale(s, 4);
    bumpSanity(s, 4);
    mail(s, { from: 'Graduate Program Office', subj: `Dr. ${p.last} has defended`, tone: 'good', body: `${p.name} passed their defense. ${fate}` });
    cues.push('accept');
    return;
  }
  if (p.role === 'postdoc') {
    const placed = p.pubs >= 2 && chance(s, clamp(0.4 + s.rep * 0.015, 0.2, 0.8));
    const fate = leave(s, p, placed ? 'placed' : 'industry');
    mail(s, { from: p.name, subj: placed ? 'I got the job!' : 'Moving on', tone: placed ? 'good' : 'info', body: fate });
    cues.push(placed ? 'accept' : 'mail');
    return;
  }
  const fate = leave(s, p, p.role === 'undergrad' ? 'medschool' : 'moved');
  mail(s, { from: p.name, subj: 'Thank you for everything', tone: 'info', body: fate });
  cues.push('mail');
}

function piMonth(s) {
  const delta = { bench: -0.4, write: -0.8, grants: -1.6, mentor: -0.4, rest: CFG.REST_SANITY }[s.focus];
  let d = delta + 0.9;
  d -= 0.2 * s.meetings;
  if (s.staff.length > 6) d -= 0.3 * (s.staff.length - 6);
  const r = runway(s);
  if (r < 6) d -= 1;
  if (r < 3) d -= 1.5;
  if (gearWorks(s, 'coffee')) d += 0.4;
  bumpSanity(s, d);
  if (s.focus === 'rest') s.stats.restMonths += 1;

  if (s.sanity < 20 && !s.flags.warned) {
    s.flags.warned = 1;
    mail(s, {
      from: 'Your own handwriting',
      subj: '(a sticky note on your monitor)',
      tone: 'bad',
      body: 'You cried in the cold room today. It is the only room with a lock. Sanity is below 20: at zero, you leave academia. Set your focus to Rest for a month or two.',
    });
  } else if (s.sanity > 35) {
    s.flags.warned = 0;
  }
}

function housekeeping(s) {
  for (const id of Object.keys(s.broken)) {
    s.broken[id] -= 1;
    if (s.broken[id] <= 0) delete s.broken[id];
  }
  s.mods = s.mods.filter((m) => m.until > s.month);
  if (s.flags.locked > 0) s.flags.locked -= 1;

  // Funding calls come and go.
  s.opps = s.opps.filter((o) => o.deadline >= s.month);
  if (s.opps.length < CFG.MAX_OPPS && chance(s, 0.32)) {
    const kind = weighted(s, ROTATING);
    const busy = s.grants.some((g) => g.kind === kind && ['draft', 'review', 'active'].includes(g.stage));
    if (!busy) addOpp(s, kind, randInt(s, 3, 5));
  }
  if (s.month - s.candidatesAt >= 4) refreshCandidates(s, 4);

  // Each September the Chair thinks of you.
  if (s.month % 12 === 0 && s.month < CFG.MONTHS && s.month <= 36) {
    s.meetings += 1;
    mail(s, {
      from: 'Department Chair',
      subj: 'A new opportunity to serve',
      tone: 'info',
      body: `Happy new academic year! I have appointed you to the ${pick(s, COMMITTEES)}. No need to thank me. (You now sit on ${s.meetings} committees. Each one costs you about ${Math.round(CFG.MEETING_DRAG * 100)}% of your working time.)`,
    });
  }
}

function flavor(s) {
  if (!chance(s, CFG.FLAVOR_CHANCE)) return;
  let fresh = [];
  for (let i = 0; i < FLAVOR.length; i++) if (!s.seen[`~${i}`]) fresh.push(i);
  if (!fresh.length) {
    for (let i = 0; i < FLAVOR.length; i++) delete s.seen[`~${i}`];
    fresh = FLAVOR.map((_, i) => i);
  }
  const i = pick(s, fresh);
  s.seen[`~${i}`] = 1;
  const f = FLAVOR[i];
  mail(s, { from: f.from, subj: f.subj, body: fill(f.body, { pi: s.piName }), tone: 'junk' });
}

/**
 * Advance the game by one month.
 * @returns {string[]} cues for the UI: accept, reject, funded, quit, mail, event, end
 */
export function advanceMonth(s) {
  const cues = [];
  if (s.over || s.pendingEvent) return cues;
  s.month += 1;

  // Money in, money out.
  let income = 0;
  for (const g of s.grants) {
    if (g.stage !== 'active') continue;
    income += g.monthly;
    g.left -= 1;
    if (g.left <= 0) {
      g.stage = 'done';
      mail(s, { from: 'Sponsored Programs', subj: `Award ended: ${GRANTS[g.kind].name}`, tone: 'info', body: `"${g.title}" has reached its end date. A no-cost extension is available. It is exactly what it sounds like.` });
    }
  }
  s.funds += income - burnParts(s).total;

  // Data out of the bench, words onto the page.
  s.data += dataRate(s);
  const w = writeRates(s);
  pour(s.papers.filter((p) => p.stage === 'draft'), w.paper, (p) => submitPaper(s, p));
  const grantDrafts = s.grants
    .filter((g) => g.stage === 'draft')
    .sort((a, b) => (a.deadline || 999) - (b.deadline || 999));
  pour(grantDrafts, s.flags.locked > 0 ? 0 : w.grant, (g) => submitGrant(s, g));

  // Deadlines do not move.
  for (const g of s.grants) {
    if (g.stage === 'draft' && g.deadline && s.month > g.deadline) {
      g.stage = 'rejected';
      g.dead = true;
      g.note = 'Missed the deadline.';
      s.data += (g.spent || 0) / 2;
      mail(s, { from: 'Grants Office', subj: `Deadline missed: ${GRANTS[g.kind].name}`, tone: 'bad', body: 'The portal closed at 5:00:00 PM. Your upload completed at 5:00:03 PM. The portal does not negotiate. Half your preliminary data has been returned to the pile.' });
      cues.push('reject');
    }
  }

  // Decisions that are due.
  for (const p of s.papers) if (p.stage === 'review' && p.due <= s.month) decidePaper(s, p, cues);
  for (const g of s.grants) if (g.stage === 'review' && g.due <= s.month) decideGrant(s, g, cues);

  peopleMonth(s, cues);
  piMonth(s);
  housekeeping(s);
  s.history.push(Math.round(s.funds));

  // Milestones.
  if (s.month === 36) thirdYearReview(s);
  if (s.month === 60) {
    mail(s, { from: 'Promotion & Tenure Committee', subj: 'Your dossier is due in 12 months', tone: 'info', body: 'Please begin assembling your dossier: CV, statements, and the names of six external reviewers who know your work but have never met you, liked you, or been near you. See the Tenure tab for where you stand.' });
  }

  // Ways for it to end.
  if (s.funds < 0) {
    s.deficit += 1;
    if (s.deficit >= CFG.DEFICIT_MONTHS) finish(s, 'broke');
    else if (!forceEvent(s, 'bridge') && s.deficit === 1) {
      mail(s, { from: 'Sponsored Programs', subj: 'Your account is overdrawn', tone: 'bad', body: `Your lab account is negative. If it is still negative in ${CFG.DEFICIT_MONTHS - 1} months the laboratory will be closed. Let people go, or find money.` });
    }
  } else {
    s.deficit = 0;
  }
  if (!s.over && s.sanity <= 0) finish(s, 'burnout');
  if (!s.over && s.month >= CFG.MONTHS) decideTenure(s);

  if (!s.over) {
    if (!s.pendingEvent) rollEvent(s);
    flavor(s);
  }
  if (s.pendingEvent) cues.push('event');
  if (s.over) cues.push('end');
  return cues;
}

export { calendar };
