/**
 * The third-year review, the tenure case, and how a game ends.
 */
import { CFG, clamp } from './config.js';
import { rand } from './rng.js';
import { mail, bumpSanity, bumpMorale } from './state.js';
import { avgMorale, publishedCount } from './formulas.js';

/** Month 36. Sets `s.thirdYear` and tells the player where they stand. */
export function thirdYearReview(s) {
  const funded = s.stats.grantsWon > 0;
  const good = (s.impact >= 5 && funded) || s.impact >= 10 || s.stats.credit >= 1e6;
  s.thirdYear = good ? 'good' : 'concerns';
  if (good) {
    bumpSanity(s, 6);
    s.rep += 1;
    mail(s, {
      from: 'Promotion & Tenure Committee',
      subj: 'Third-year review: SATISFACTORY',
      tone: 'good',
      body: "The committee finds that you are 'on track'. It reminds you that the track gets steeper, that the committee's membership will be entirely different in three years, and that the new members will not have read this letter.",
    });
    return;
  }
  bumpSanity(s, -8);
  bumpMorale(s, -3);
  const gaps = [];
  if (s.impact < 5) gaps.push('the publication record ("thin")');
  if (!funded) gaps.push('external funding ("absent")');
  if (!gaps.length) gaps.push('"trajectory"');
  mail(s, {
    from: 'Promotion & Tenure Committee',
    subj: 'Third-year review: CONCERNS',
    tone: 'bad',
    body: `The committee has concerns regarding ${gaps.join(' and ')}. It would like to see "more". Asked how much more, the committee said it would know it when it saw it. You have three years.`,
  });
}

/**
 * Score the dossier. `letters` is the external-letter roll, drawn once at the
 * decision so the case shown on the end screen is the case that was judged.
 */
export function buildCase(s, letters) {
  const st = s.stats;
  const lines = [];
  const real = publishedCount(s) - st.pubs.pred;
  const research = Math.min(45, s.impact * 1.5);
  lines.push({
    k: 'Research',
    pts: research,
    max: 45,
    note: `${real} real paper${real === 1 ? '' : 's'}, impact ${s.impact.toFixed(1)}`,
  });
  const funding = Math.min(30, (st.credit / 2.2e6) * 30);
  lines.push({
    k: 'Funding',
    pts: funding,
    max: 30,
    note: st.grantsWon ? `${st.grantsWon} award${st.grantsWon === 1 ? '' : 's'} won` : 'No external funding',
  });
  const mentoring = clamp(
    st.graduated * 4 + st.placed * 5 + (s.staff.length && avgMorale(s) >= 60 ? 2 : 0) - st.quit * 1.5,
    0,
    10,
  );
  lines.push({
    k: 'Mentoring',
    pts: mentoring,
    max: 10,
    note: `${st.graduated} graduated, ${st.placed} placed, ${st.quit} quit`,
  });
  const teaching = Math.min(4, s.flags.teach || 0);
  lines.push({ k: 'Teaching', pts: teaching, max: 4, note: teaching ? 'Evaluations on file' : 'Not discussed' });
  const service = Math.min(4, s.meetings * 0.75 + (s.flags.chair ? 1 : 0));
  lines.push({ k: 'Service', pts: service, max: 4, note: `${s.meetings} committees. Noted.` });
  const review = s.thirdYear === 'good' ? 3 : 0;
  lines.push({ k: 'Third-year review', pts: review, max: 3, note: s.thirdYear === 'good' ? 'Satisfactory' : 'Concerns' });
  const penalty = -(st.pubs.pred * 4 + st.retracted * 8 + (s.flags.maha ? 3 : 0));
  if (penalty) {
    const why = [];
    if (st.pubs.pred) why.push(`${st.pubs.pred} predatory`);
    if (st.retracted) why.push(`${st.retracted} retracted`);
    if (s.flags.maha) why.push('that press release');
    lines.push({ k: 'The committee noticed', pts: penalty, max: 0, note: why.join(', ') });
  }
  lines.push({
    k: 'External letters',
    pts: letters,
    max: 9,
    note: letters >= 4 ? '"A rising star"' : letters >= 0 ? '"Solid"' : '"I do not know this person"',
  });
  let total = 0;
  for (const l of lines) total += l.pts;
  const granted = total >= CFG.TENURE_THRESHOLD;
  const frac = clamp(0.5 + (total - CFG.TENURE_THRESHOLD) / 40, 0.06, 1);
  const yes = Math.round(17 * frac);
  return { lines, total, threshold: CFG.TENURE_THRESHOLD, granted, yes, no: 17 - yes };
}

export function decideTenure(s) {
  const letters = Math.round((rand(s) - 0.5) * 10 + clamp(s.rep / 8, -2, 4));
  const c = buildCase(s, letters);
  finish(s, c.granted ? 'tenure' : 'denied', c);
}

export function score(s, ending) {
  const st = s.stats;
  return Math.max(
    0,
    Math.round(
      s.impact * 20 + st.awarded / 5000 + st.graduated * 30 + st.placed * 40 + s.month * 2 + s.sanity +
        (ending === 'tenure' ? 1000 : 0) - st.pubs.pred * 25 - st.retracted * 60,
    ),
  );
}

/** @param {'tenure'|'denied'|'broke'|'burnout'|'soldout'} ending */
export function finish(s, ending, tenureCase = null) {
  if (s.over) return;
  s.pendingEvent = null;
  s.over = { ending, month: s.month, case: tenureCase, score: score(s, ending) };
}
