import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/sim/index.js';
import { play, BOTS } from '../src/sim/bots.js';
import { EVENTS } from '../src/content/events.js';
import { QUIPS, TRAITS, ROLES, ALUMNI_FATES, CANDIDATE_BLURBS } from '../src/content/people.js';
import { GRANTS, JOURNALS, GEAR, GEAR_ORDER, ROTATING, JOURNAL_ORDER } from '../src/content/catalog.js';
import { FLAVOR, HEADLINES, ENDINGS, EPITAPHS } from '../src/content/text.js';
import { GLYPHS } from '../src/gfx/font.js';

const finite = (x) => typeof x === 'number' && Number.isFinite(x);

function checkInvariants(s, where) {
  for (const k of ['funds', 'data', 'sanity', 'impact', 'rep', 'month', 'meetings']) {
    assert.ok(finite(s[k]), `${k} is not finite ${where}`);
  }
  assert.ok(s.data >= 0, `data negative ${where}`);
  assert.ok(s.sanity >= 0 && s.sanity <= 100, `sanity out of range ${where}`);
  assert.ok(s.impact >= 0, `impact negative ${where}`);
  assert.ok(s.staff.length <= G.capacity(s) + 2, `over capacity ${where}`);
  for (const p of s.staff) {
    assert.ok(p.morale >= 0 && p.morale <= 100, `morale out of range ${where}`);
    assert.ok(finite(p.skill) && p.skill > 0, `skill ${where}`);
  }
  for (const g of s.grants) {
    assert.ok(['draft', 'review', 'active', 'rejected', 'done'].includes(g.stage), `grant stage ${g.stage}`);
    const o = G.grantOdds(s, g);
    assert.ok(o > 0 && o <= 0.85, `grant odds ${o}`);
  }
  for (const p of s.papers) {
    assert.ok(['draft', 'review', 'revise', 'published', 'rejected', 'retracted'].includes(p.stage), `paper stage ${p.stage}`);
  }
  assert.ok(finite(G.dataRate(s)) && G.dataRate(s) >= 0);
  assert.ok(finite(G.burnParts(s).total));
}

test('same seed and same play give the same game', () => {
  const a = play('repeat-1', 'shrewd');
  const b = play('repeat-1', 'shrewd');
  assert.equal(G.save(a), G.save(b));
  const c = play('repeat-2', 'shrewd');
  assert.notEqual(G.save(a), G.save(c));
});

test('a saved game resumes on the same random stream', () => {
  const a = G.createGame({ seed: 'save-1' });
  const b = G.createGame({ seed: 'save-1' });
  const step = (s) => {
    if (s.pendingEvent) G.resolveEvent(s, 0);
    else {
      BOTS.steady(s);
      G.advanceMonth(s);
    }
  };
  for (let i = 0; i < 40; i++) step(a);
  for (let i = 0; i < 40; i++) step(b);
  const b2 = G.load(G.save(b));
  assert.ok(b2);
  for (let i = 0; i < 60; i++) {
    step(a);
    step(b2);
  }
  assert.equal(G.save(a), G.save(b2));
});

test('load rejects junk and old saves', () => {
  assert.equal(G.load('not json'), null);
  assert.equal(G.load('{"v":1,"month":3}'), null);
  assert.equal(G.load('null'), null);
});

test('every game ends, and state stays sane on the way', () => {
  for (const bot of Object.keys(BOTS)) {
    for (let i = 0; i < 25; i++) {
      const s = G.createGame({ seed: `inv-${bot}-${i}` });
      let guard = 0;
      while (!s.over && guard++ < 400) {
        if (s.pendingEvent) {
          const v = G.viewEvent(s);
          assert.ok(v.choices.length >= 2, `${v.id} needs at least two choices`);
          // Rotate through answers so every branch gets exercised.
          const r = G.resolveEvent(s, (i + guard) % v.choices.length);
          assert.ok(r.text.length > 10, `${v.id} gave no result text`);
          assert.ok(!/\{\w+\}/.test(r.text + v.body + v.subj + v.from), `${v.id} left a placeholder unfilled`);
        } else {
          BOTS[bot](s);
          G.advanceMonth(s);
        }
        checkInvariants(s, `(${bot} seed ${i} month ${s.month})`);
      }
      assert.ok(s.over, `${bot} game ${i} never ended`);
      assert.ok(s.over.month <= G.CFG.MONTHS);
      assert.ok(finite(s.over.score));
      for (const m of s.inbox) assert.ok(!/\{\w+\}|undefined|NaN/.test(m.subj + m.body + m.from), `bad mail: ${m.subj} / ${m.body}`);
    }
  }
});

test('doing nothing never earns tenure; overspending goes broke; predatory publishing is denied', () => {
  for (let i = 0; i < 60; i++) {
    assert.notEqual(play(`idle-${i}`, 'idle').over.ending, 'tenure');
    assert.equal(play(`spend-${i}`, 'spender').over.ending, 'broke');
    assert.notEqual(play(`cynic-${i}`, 'cynic').over.ending, 'tenure');
  }
});

test('the game is winnable but not a formality', () => {
  let wins = 0;
  const N = 120;
  for (let i = 0; i < N; i++) if (play(`win-${i}`, 'shrewd').over.ending === 'tenure') wins += 1;
  assert.ok(wins / N > 0.3, `shrewd bot wins only ${wins}/${N}`);
  assert.ok(wins / N < 0.9, `shrewd bot wins ${wins}/${N}: too easy`);
});

test('tenure case adds up and the vote matches the verdict', () => {
  for (let i = 0; i < 40; i++) {
    const s = play(`case-${i}`, 'steady');
    const c = s.over.case;
    if (!c) continue;
    const sum = c.lines.reduce((t, l) => t + l.pts, 0);
    assert.ok(Math.abs(sum - c.total) < 1e-9);
    assert.equal(c.granted, c.total >= c.threshold);
    assert.equal(c.granted, c.yes > c.no);
    assert.equal(c.yes + c.no, 17);
  }
});

test('actions refuse what they should', () => {
  const s = G.createGame({ seed: 'acts' });
  assert.equal(G.startPaper(s, 'glam').ok, false); // no data
  assert.equal(G.startGrant(s, 'r01').ok, false);
  assert.equal(G.startGrant(s, 'bill').ok, false); // not on offer
  assert.equal(G.buyGear(s, 'scope').ok, true);
  assert.equal(G.buyGear(s, 'scope').ok, false); // already owned
  assert.equal(G.cancelGear(s, 'scope').ok, false); // instruments are forever
  assert.equal(G.buyGear(s, 'copilot').ok, true);
  assert.equal(G.cancelGear(s, 'copilot').ok, true);
  assert.equal(G.setFocus(s, 'golf').ok, false);
  s.data = 500;
  assert.equal(G.startPaper(s, 'solid').ok, true);
  assert.equal(G.startPaper(s, 'low').ok, true);
  assert.equal(G.startPaper(s, 'low').ok, false); // two drafts max
  assert.equal(G.startGrant(s, 'r01').ok, true);
  assert.equal(G.startGrant(s, 'r01').ok, false); // one per mechanism
  const before = s.data;
  const draft = s.papers[0];
  assert.equal(G.shelvePaper(s, draft.id).ok, true);
  assert.equal(s.data, before + JOURNALS.solid.data / 2);
  // Capacity
  while (s.staff.length < G.capacity(s)) {
    if (!s.candidates.length) G.advertise(s);
    const c = s.candidates.find((x) => x.role !== 'manager') || s.candidates[0];
    if (!G.hire(s, c.id).ok) s.candidates.shift();
  }
  G.advertise(s);
  assert.equal(G.hire(s, s.candidates[0].id).ok, false);
  const n = s.staff.length;
  assert.equal(G.fire(s, s.staff[0].id).ok, true);
  assert.equal(s.staff.length, n - 1);
  assert.equal(s.alumni.length, 1);
});

test('a rejected paper can cascade all the way down, and a revision resubmits', () => {
  const s = G.createGame({ seed: 'cascade' });
  s.data = 200;
  G.startPaper(s, 'glam');
  const p = s.papers[0];
  p.stage = 'rejected';
  assert.equal(G.cascadePaper(s, p.id).ok, true);
  assert.equal(p.tier, 'solid');
  p.stage = 'revise';
  assert.equal(G.revisePaper(s, p.id).ok, true);
  assert.equal(p.revised, true);
  assert.ok(G.paperOdds(s, p) > 0.8);
  p.stage = 'rejected';
  G.cascadePaper(s, p.id);
  p.stage = 'rejected';
  G.cascadePaper(s, p.id);
  assert.equal(p.tier, 'pred');
  p.stage = 'rejected';
  assert.equal(G.cascadePaper(s, p.id).ok, false);
});

test('content is well formed', () => {
  const ids = new Set();
  for (const ev of EVENTS) {
    assert.ok(!ids.has(ev.id), `duplicate event id ${ev.id}`);
    ids.add(ev.id);
    assert.ok(ev.from && ev.subj && ev.body, `${ev.id} is missing text`);
    assert.ok(ev.choices.length >= 2, `${ev.id} needs a real choice`);
    for (const c of ev.choices) {
      assert.ok(c.label, `${ev.id} choice without label`);
      assert.ok(c.text || c.roll, `${ev.id}/${c.label} has no outcome`);
      const all = [c.fx, ...(c.roll || []).map((o) => o.fx)];
      for (const fx of all) {
        for (const op of [].concat((fx && fx.op) || [])) {
          assert.ok(G.KNOWN_OPS.includes(op.split(':')[0]), `${ev.id} uses unknown op ${op}`);
        }
        assert.doesNotThrow(() => G.describeFx(fx, {}));
      }
      if (c.roll) {
        const total = c.roll.reduce((t, o) => t + o.p, 0);
        assert.ok(Math.abs(total - 1) < 1e-9, `${ev.id}/${c.label} odds sum to ${total}`);
        for (const o of c.roll) assert.ok(o.text, `${ev.id} roll without text`);
      }
    }
    // A choice with no effect at all is only allowed next to ones that have some.
    const described = ev.choices.map((c) => JSON.stringify([c.fx || {}, (c.roll || []).map((o) => o.fx)]));
    assert.ok(new Set(described).size === ev.choices.length, `${ev.id} has two identical choices`);
  }
  assert.ok(EVENTS.length >= 35);
  assert.ok(FLAVOR.length >= 40 && HEADLINES.length >= 60);
  for (const f of FLAVOR) assert.ok(f.from && f.subj && f.body);
  for (const role of Object.keys(ROLES)) assert.ok(CANDIDATE_BLURBS[role].length >= 3);
  for (const how of ['graduated', 'industry', 'placed', 'quit', 'medschool', 'moved', 'fired', 'poached']) {
    assert.ok(ALUMNI_FATES[how].length >= 2, how);
  }
  for (const id of GEAR_ORDER) assert.ok(GEAR[id]);
  assert.equal(GEAR_ORDER.length, Object.keys(GEAR).length);
  for (const k of Object.keys(ROTATING)) assert.ok(GRANTS[k]);
  for (const k of JOURNAL_ORDER) assert.ok(JOURNALS[k]);
  for (const k of Object.keys(ENDINGS)) assert.ok(EPITAPHS[k].length);
  for (const t of Object.values(TRAITS)) assert.ok(t.name && t.desc);
});

test('speech bubbles fit and use only letters the pixel font has', () => {
  const all = [...QUIPS.work, ...QUIPS.sad, ...QUIPS.happy, ...Object.values(QUIPS.pi).flat()];
  for (const q of all) {
    assert.ok(q.length <= 14, `"${q}" is too long for a bubble`);
    for (const ch of q) assert.ok(ch === ' ' || GLYPHS[ch], `"${q}" uses ${ch}, which the font lacks`);
  }
});
