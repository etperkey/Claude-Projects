/**
 * The interface. It owns the clock and the screen; the rules live in src/sim.
 * Rendering is plain template strings re-rendered when something changes, with
 * one click handler for the whole app (`data-act` attributes).
 */
import * as G from '../sim/index.js';
import { ROLES, TRAITS } from '../content/people.js';
import { FIELDS, GEAR, GEAR_ORDER, GRANTS, JOURNALS, JOURNAL_ORDER } from '../content/catalog.js';
import { ENDINGS, EPITAPHS, HEADLINES, TAGLINES, TIPS } from '../content/text.js';
import { EVENTS } from '../content/events.js';
import { createScene, drawFace } from '../gfx/scene.js';
import { isMuted, setMusic, setMuted, sfx } from '../audio/sfx.js';

const SAVE_KEY = 'labTycoon.v2';
const BEST_KEY = 'labTycoon.v2.best';
const PREF_KEY = 'labTycoon.v2.prefs';
const MONTH_MS = [Infinity, 6000, 2600, 1000];

const store = {
  get(k) {
    try {
      return window.localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      window.localStorage.setItem(k, v);
    } catch {
      /* private mode: the game still works, it just forgets */
    }
  },
  del(k) {
    try {
      window.localStorage.removeItem(k);
    } catch {
      /* nothing to do */
    }
  },
};

const esc = (v) =>
  String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pct = (x) => `${Math.round(x * 100)}%`;
const num = (x) => (Math.abs(x) >= 100 ? Math.round(x) : Math.round(x * 10) / 10);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const date = (m) => {
  const c = G.calendar(m);
  return `Year ${c.year} · ${c.name}`;
};
const shortDate = (m) => {
  const c = G.calendar(m);
  return `Y${c.year} ${c.name}`;
};
const chips = (list) =>
  list.length ? `<div class="lt-chips">${list.map((c) => `<span class="lt-tag ${c.tone}">${esc(c.t)}</span>`).join('')}</div>` : '';
const bar = (frac, extra = '') => {
  const f = Math.max(0, Math.min(1, frac));
  const cls = f < 0.3 ? 'low' : f < 0.55 ? 'mid' : '';
  return `<div class="lt-bar ${cls} ${extra}"><i style="width:${Math.round(f * 100)}%"></i></div>`;
};

const FOCUS = {
  bench: ['Bench', '+data, hovering'],
  write: ['Papers', 'write manuscripts'],
  grants: ['Grants', 'write applications'],
  mentor: ['Mentor', '+morale, +output'],
  rest: ['Rest', '+sanity, nothing else'],
};
const SANITY_WORDS = [[75, 'intact'], [55, 'fine, really'], [40, 'frayed'], [25, 'twitching'], [10, 'crying in the cold room'], [0, 'gone']];

export function mount(host) {
  const root = document.createElement('div');
  root.className = 'lt';
  host.appendChild(root);

  const prefs = Object.assign({ muted: false, music: false, name: '', field: 'immuno' }, JSON.parse(store.get(PREF_KEY) || '{}'));
  setMuted(prefs.muted);
  const savePrefs = () => store.set(PREF_KEY, JSON.stringify(prefs));

  /** @type {any} */
  let game = null;
  let scene = null;
  let canvas = null;
  const ui = {
    screen: 'title', tab: 'inbox', speed: 1, openMail: null, confirmFire: null, eventResult: null,
    menu: false, help: false, acc: 0, dirty: true, pointerDown: false, toast: null, toastUntil: 0,
  };
  const demo = makeDemo();

  // ───────────────────────────── title

  function makeDemo() {
    const s = G.createGame({ seed: 'title-screen', piName: 'You' });
    for (const c of [...s.candidates]) G.hire(s, c.id);
    G.advertise(s);
    for (const c of [...s.candidates].slice(0, 2)) G.hire(s, c.id);
    for (const id of ['coffee', 'pcr', 'minus80', 'seq', 'robot', 'copilot']) s.gear[id] = true;
    s.stats.rejections = 13;
    s.lastRejection = 0;
    s.history = [900, 860, 800, 760, 700, 720, 650, 600, 640, 560, 500, 430].map((x) => x * 1000);
    return s;
  }

  function renderTitle() {
    const saved = G.load(store.get(SAVE_KEY) || '');
    const best = Number(store.get(BEST_KEY) || 0);
    root.innerHTML = `
      <div class="lt-title">
        <div>
          <h1 class="lt-logo">LAB TYCOON</h1>
          <div class="lt-logo-sub lt-pix">Academic Survival Simulator</div>
        </div>
        <p class="lt-tagline" id="lt-tagline">${esc(TAGLINES[0])}</p>
        <div class="lt-title-body">
        <div class="lt-stage"><canvas id="lt-canvas" aria-label="A pixel-art laboratory"></canvas></div>
        <div class="lt-setup">
          <div class="lt-name"><label for="lt-pi">You are Dr.</label>
            <input id="lt-pi" maxlength="18" autocomplete="off" spellcheck="false" placeholder="your surname" value="${esc(prefs.name)}"></div>
          <div>
            <label>Your field</label>
            <div class="lt-fields">${Object.keys(FIELDS)
              .map((k) => `<button class="lt-btn ${prefs.field === k ? 'on' : ''}" data-act="field" data-id="${k}">${esc(FIELDS[k].label)}</button>`)
              .join('')}</div>
          </div>
          <div class="lt-row">
            <button class="lt-btn primary big" data-act="new">Start the tenure clock</button>
            ${saved && !saved.over ? `<button class="lt-btn big" data-act="continue">Continue (${esc(date(saved.month))})</button>` : ''}
          </div>
          <div class="lt-row">
            <button class="lt-btn" data-act="help">How to play</button>
            <button class="lt-btn" data-act="mute">Sound: ${prefs.muted ? 'off' : 'on'}</button>
            <button class="lt-btn" data-act="music">Music: ${prefs.music ? 'on' : 'off'}</button>
          </div>
          ${best ? `<div class="dim">Best score: <b class="warn">${best}</b></div>` : ''}
        </div>
        </div>
        <p class="lt-foot">v2.0 · A satire. Six years, one tenure committee, ${EVENTS.length} emails that need an answer. Written by an AI that has never held a pipette. Any resemblance to your actual career is statistically inevitable.</p>
      </div>
      <div id="lt-modal"></div>`;
    attachCanvas();
    renderModal();
  }

  // ───────────────────────────── game shell

  function renderGameShell() {
    root.innerHTML = `
      <div class="lt-game">
        <header class="lt-hud" id="lt-hud"></header>
        <div class="lt-main">
          <section class="lt-left" id="lt-left">
            <div class="lt-stage"><canvas id="lt-canvas" aria-label="Your laboratory"></canvas></div>
            <div class="lt-focus" id="lt-focus"></div>
            <div class="lt-strip" id="lt-strip"></div>
          </section>
          <section class="lt-right">
            <nav class="lt-tabs" id="lt-tabs"></nav>
            <div class="lt-panel" id="lt-panel"></div>
          </section>
        </div>
        <footer class="lt-ticker"><span class="lt-ticker-tag">NEWS</span>
          <div class="lt-ticker-view"><div class="lt-ticker-track" id="lt-track"></div></div></footer>
      </div>
      <div id="lt-modal"></div>`;
    const track = root.querySelector('#lt-track');
    const lines = shuffle(HEADLINES);
    track.innerHTML = lines.map((h) => `<span>${esc(h)}  +++</span>`).join('');
    track.style.setProperty('--dur', `${Math.round(lines.join('').length * 0.11)}s`);
    attachCanvas();
  }

  function attachCanvas() {
    canvas = root.querySelector('#lt-canvas');
    scene = createScene(canvas);
    fit();
  }

  /**
   * On a big screen the whole interface is enlarged, so it fills the window
   * instead of sitting in a corner of it. Steps of one half keep the pixel
   * fonts on their grid.
   */
  function uiScale(viewW) {
    const z = Math.min(viewW / 1360, window.innerHeight / 720);
    return z >= 2 ? 2 : z >= 1.5 ? 1.5 : 1;
  }

  function fit() {
    // Measure before touching any style: a half-applied scale overflows the
    // window for a moment, and the scrollbar that causes would shrink the width.
    const viewW = document.documentElement.clientWidth;
    const z = uiScale(viewW);
    const viewH = Math.floor(window.innerHeight / z);
    if (z > 1) {
      // The stylesheet's viewport heights have to shrink by the same factor.
      root.style.setProperty('--lt-vh', `${viewH / 100}px`);
      root.style.width = `${Math.floor(viewW / z)}px`;
      root.style.transformOrigin = '0 0';
      root.style.transform = `scale(${z})`;
    } else {
      root.style.transform = '';
      root.style.width = '';
      root.style.removeProperty('--lt-vh');
    }
    if (!canvas) return;
    const title = ui.screen === 'title';
    const wide = window.innerWidth > 920;
    let width;
    let maxH;
    if (title) {
      // Beside the setup panel when there is room, above it when there is not.
      const twoCol = root.clientWidth >= 1180;
      width = twoCol ? 660 : root.clientWidth - 40;
      maxH = Math.max(180, viewH - 400);
    } else {
      const box = root.querySelector('#lt-left');
      width = (box ? box.clientWidth : 640) - 8;
      // Leave room for the HUD, the focus row and the ticker; on phones the page scrolls instead.
      maxH = wide ? Math.max(180, viewH - 250) : 1e9;
    }
    width = Math.max(320, width);
    scene.fit(Math.min(width, 1280), maxH, z);
  }

  // ───────────────────────────── HUD

  function renderHud() {
    const s = game;
    const left = G.CFG.MONTHS - s.month;
    const run = G.runway(s);
    const runTxt = run === Infinity ? 'covered by grants' : `${run < 10 ? run.toFixed(1) : Math.round(run)} mo of runway`;
    const runCls = run < 4 ? 'bad' : run < 9 ? 'warn' : '';
    const word = SANITY_WORDS.find(([min]) => s.sanity >= min)[1];
    const pubs = G.publishedCount(s);
    const rate = G.dataRate(s);
    const paused = ui.speed === 0;
    root.querySelector('#lt-hud').innerHTML = `
      <div class="lt-stat lt-brand"><label>${esc(FIELDS[s.field].label)}</label><b>Dr. ${esc(s.piName)}</b><span>Lab B-014 (basement)</span></div>
      <div class="lt-stat lt-clock"><label>Tenure clock</label>
        <b>${esc(date(s.month))}</b>
        <div class="lt-clockbar" title="Your six years. The line marks the third-year review."><i style="width:${(s.month / G.CFG.MONTHS) * 100}%"></i><em style="left:50%"></em></div>
        <span>${left > 0 ? `${plural(left, 'month')} until the committee votes` : 'The committee is voting'}</span></div>
      <div class="lt-stat"><label>Funds</label><b class="${s.funds < 0 ? 'bad' : ''}">${G.money(s.funds)}</b><span class="${runCls}">${runTxt}</span></div>
      <div class="lt-stat"><label>Data</label><b>${num(s.data)}</b><span>+${num(rate)}/mo</span></div>
      <div class="lt-stat"><label>Impact</label><b>${num(s.impact)}</b><span>${plural(pubs, 'paper')}</span></div>
      <div class="lt-stat"><label>Sanity</label>${bar(s.sanity / 100)}<span>${word}</span></div>
      <div class="lt-speed">
        <div>
          <button class="lt-btn ${paused ? 'on' : ''}" data-act="speed" data-id="0" title="Pause (Space)">||</button>
          <button class="lt-btn ${ui.speed === 1 ? 'on' : ''}" data-act="speed" data-id="1" title="Normal (1)">&gt;</button>
          <button class="lt-btn ${ui.speed === 2 ? 'on' : ''}" data-act="speed" data-id="2" title="Fast (2)">&gt;&gt;</button>
          <button class="lt-btn ${ui.speed === 3 ? 'on' : ''}" data-act="speed" data-id="3" title="Faster (3)">&gt;&gt;&gt;</button>
          <button class="lt-btn" data-act="menu" title="Menu (Esc)">Menu</button>
        </div>
        <div class="lt-monthbar"><i id="lt-mbar"></i></div>
      </div>`;
    root.classList.toggle('paused', paused);
  }

  function renderFocus() {
    const s = game;
    root.querySelector('#lt-focus').innerHTML = G.FOCI.map(
      (f) => `<button class="lt-btn ${s.focus === f ? 'on' : ''}" data-act="focus" data-id="${f}" title="Where your own time goes this month">${FOCUS[f][0]}<span>${FOCUS[f][1]}</span></button>`,
    ).join('');
    const b = G.burnParts(s);
    const inc = G.monthlyIncome(s);
    const net = inc - b.total;
    const eff = G.piEff(s);
    root.querySelector('#lt-strip').innerHTML = `
      <span title="Salaries ${G.money(b.salaries)}, supplies ${G.money(b.supplies)}, service contracts ${G.money(b.service)}, other ${G.money(b.other)}">Spending <b>${G.money(b.total)}/mo</b></span>
      <span>Grants pay <b>${G.money(inc)}/mo</b></span>
      <span>Net <b class="${net < 0 ? 'bad' : 'good'}">${net >= 0 ? '+' : ''}${G.money(net)}/mo</b></span>
      <span title="Each committee takes about 7% of your time">${plural(s.meetings, 'committee')}: you are at <b class="${eff < 0.7 ? 'warn' : ''}">${pct(eff)}</b></span>
      ${s.flags.locked > 0 ? `<span class="bad">Accounts locked (${s.flags.locked} mo)</span>` : ''}`;
  }

  // ───────────────────────────── tabs

  function tabBadges() {
    const s = game;
    return {
      inbox: s.inbox.filter((m) => m.unread).length,
      papers: s.papers.filter((p) => p.stage === 'revise' || p.stage === 'rejected').length,
      grants: s.grants.filter((g) => g.stage === 'rejected' && G.canResubmit(s, g).ok).length + s.opps.length,
      lab: 0,
      gear: Object.keys(s.broken).length,
      tenure: 0,
    };
  }

  function renderTabs() {
    const badges = tabBadges();
    const names = { inbox: 'Inbox', lab: 'Lab', papers: 'Papers', grants: 'Grants', gear: 'Gear', tenure: 'Tenure' };
    root.querySelector('#lt-tabs').innerHTML = Object.keys(names)
      .map(
        (t) =>
          `<button class="lt-tab ${ui.tab === t ? 'on' : ''}" data-act="tab" data-id="${t}">${names[t]}${badges[t] ? `<span class="lt-badge">${badges[t]}</span>` : ''}</button>`,
      )
      .join('');
  }

  function panelInbox() {
    const s = game;
    const unread = s.inbox.filter((m) => m.unread).length;
    const rows = [...s.inbox]
      .reverse()
      .map((m) => {
        const open = ui.openMail === m.id;
        return `<li class="tone-${m.tone} ${m.unread ? 'unread' : ''} ${open ? 'open' : ''}" data-act="mail" data-id="${m.id}" tabindex="0">
          <div class="lt-mail-h"><span class="lt-mail-from">${esc(m.from)}</span><time>${shortDate(m.m)}</time>
          <span class="lt-mail-subj">${esc(m.subj)}</span></div>
          ${open ? `<div class="lt-mail-body">${esc(m.body)}</div>` : ''}</li>`;
      })
      .join('');
    return `<div class="lt-ph"><h3>Inbox <small>(${(4812 + unread).toLocaleString('en-US')} unread)</small></h3>
      <button class="lt-btn" data-act="readall" ${unread ? '' : 'disabled'}>Mark all read</button></div>
      <ul class="lt-mail">${rows}</ul>`;
  }

  function personCard(p, kind) {
    const s = game;
    const R = ROLES[p.role];
    const t = p.trait ? TRAITS[p.trait] : null;
    const trait = t ? `<span class="lt-tag violet" title="${esc(t.desc)}">${esc(t.name)}</span>` : '';
    const skill = p.skill >= 1.25 ? 'excellent' : p.skill >= 1.05 ? 'strong' : p.skill >= 0.9 ? 'solid' : 'green';
    const face = `<canvas class="lt-face" width="48" height="48" data-face='${esc(JSON.stringify(p.look))}'></canvas>`;
    const pay = `${G.money(G.salaryOf(p) + R.supplies)}/mo`;
    if (kind === 'candidate') {
      const check = G.canHire(s, p);
      return `<div class="lt-card lt-person">${face}
        <div class="lt-who"><b>${esc(p.name)}</b> <span class="lt-tag">${esc(R.label)}</span> ${trait}
          <p>${esc(p.blurb)}${t ? ` <span class="dim">(${esc(t.desc)})</span>` : ''}</p>
          <div class="lt-facts"><span>Skill <b>${skill}</b></span><span>Costs <b>${pay}</b></span>${R.hireCost ? `<span>Recruiting <b>${G.money(R.hireCost)}</b></span>` : ''}</div></div>
        <div class="lt-actions"><button class="lt-btn primary" data-act="hire" data-id="${p.id}" ${check.ok ? '' : `disabled title="${esc(check.why)}"`}>Hire</button></div></div>`;
    }
    const out = G.personOutput(s, p) * G.gearMult(s) * G.CFG.DATA_SCALE;
    const state = p.burnout > 0 ? `<span class="lt-tag bad">Burned out (${p.burnout} mo)</span>` : p.morale < 30 ? '<span class="lt-tag bad">Miserable</span>' : '';
    const confirm = ui.confirmFire === p.id;
    return `<div class="lt-card lt-person">${face}
      <div class="lt-who"><b>${esc(p.name)}</b> <span class="lt-tag">${esc(R.label)}</span> ${trait} ${state}
        <div class="lt-morale"><span>Morale</span>${bar(p.morale / 100)}<span>${Math.round(p.morale)}</span></div>
        <div class="lt-facts"><span>Skill <b>${skill}</b></span><span>Makes <b>${num(out)} data/mo</b></span><span>Costs <b>${pay}</b></span><span>Here <b>${plural(s.month - p.joined, 'month')}</b></span></div></div>
      <div class="lt-actions">${
        confirm
          ? `<button class="lt-btn danger" data-act="fire" data-id="${p.id}">Really? (1 mo severance)</button>`
          : `<button class="lt-btn danger" data-act="askfire" data-id="${p.id}">Let go</button>`
      }</div></div>`;
  }

  function panelLab() {
    const s = game;
    const cap = G.capacity(s);
    const next = 4 - (s.month - s.candidatesAt);
    return `<div class="lt-ph"><h3>Your people <small>(${s.staff.length} of ${cap} benches)</small></h3></div>
      ${s.staff.length ? s.staff.map((p) => personCard(p, 'staff')).join('') : '<p class="lt-note">The lab is empty. It is very quiet. The freezer hums. Hire someone below.</p>'}
      <div class="lt-ph"><h4>Applicants</h4><button class="lt-btn" data-act="advertise" title="Post a new ad and get four fresh applicants now">New applicants (${G.money(G.CFG.ADVERTISE_COST)})</button></div>
      <p class="lt-note">New applications arrive in ${plural(Math.max(1, next), 'month')}.</p>
      ${s.candidates.map((p) => personCard(p, 'candidate')).join('') || '<p class="lt-note">Nobody has applied. Word gets around.</p>'}
      ${
        s.alumni.length
          ? `<h4>Where are they now</h4><ul class="lt-alumni">${[...s.alumni]
              .reverse()
              .map((a) => `<li><b>${esc(a.name)}</b> (${esc(ROLES[a.role].label)}): ${esc(a.fate)}</li>`)
              .join('')}</ul>`
          : ''
      }`;
  }

  function panelPapers() {
    const s = game;
    const tiers = JOURNAL_ORDER.map((k) => {
      const t = JOURNALS[k];
      const check = G.canStartPaper(s, k);
      return `<div class="lt-card"><div class="lt-card-h"><b>${esc(t.label)}</b><span class="lt-tag ${k === 'glam' ? 'warn' : k === 'pred' ? 'bad' : ''}">impact ${t.impact}</span></div>
        <p>${esc(t.blurb)}</p>
        <div class="lt-facts"><span>Needs <b>${t.data} data</b></span><span>Writing <b>${t.effort}</b></span><span>Review <b>${t.reviewMonths} mo</b></span>
          <span>Gets in <b>${pct(G.paperOddsOverall(s, k))}</b></span><span>Fee <b>${G.money(t.apc)}</b></span></div>
        <div class="lt-actions"><button class="lt-btn primary" data-act="paper" data-id="${k}" ${check.ok ? '' : `disabled title="${esc(check.why)}"`}>Write this paper</button>
          ${check.ok ? '' : `<small>${esc(check.why)}</small>`}</div></div>`;
    }).join('');
    const live = s.papers.filter((p) => p.stage !== 'published' && p.stage !== 'retracted');
    const pipeline = live
      .map((p) => {
        const t = JOURNALS[p.tier];
        let body = '';
        if (p.stage === 'draft') {
          body = `<div class="lt-prog"><i style="width:${Math.min(100, (p.effort / p.need) * 100)}%"></i></div>
            <div class="lt-actions"><span class="lt-tag violet">${p.revised ? 'Revising' : 'Writing'}</span><button class="lt-btn" data-act="shelve" data-id="${p.id}">Shelve</button></div>`;
        } else if (p.stage === 'review') {
          body = `<div class="lt-actions"><span class="lt-tag">Under review</span><span class="dim">decision in about ${plural(Math.max(1, p.due - s.month), 'month')} (odds ${pct(G.paperOdds(s, p))} this round)</span></div>`;
        } else if (p.stage === 'revise') {
          const lower = JOURNAL_ORDER[JOURNAL_ORDER.indexOf(p.tier) + 1];
          body = `<div class="lt-actions"><span class="lt-tag warn">Major revision</span>
            <button class="lt-btn primary" data-act="revise" data-id="${p.id}" ${s.data >= t.reviseData ? '' : 'disabled'}>Do the experiments (${t.reviseData} data)</button>
            ${lower ? `<button class="lt-btn" data-act="cascade" data-id="${p.id}">Send to a ${esc(JOURNALS[lower].label.toLowerCase())}</button>` : ''}
            <button class="lt-btn" data-act="shelve" data-id="${p.id}">Shelve</button></div>`;
        } else {
          const lower = JOURNAL_ORDER[JOURNAL_ORDER.indexOf(p.tier) + 1];
          body = `<p>${esc(p.note || '')}</p><div class="lt-actions"><span class="lt-tag bad">Rejected</span>
            ${lower ? `<button class="lt-btn primary" data-act="cascade" data-id="${p.id}">Reformat for a ${esc(JOURNALS[lower].label.toLowerCase())}</button>` : ''}
            <button class="lt-btn" data-act="shelve" data-id="${p.id}">Into the drawer</button></div>`;
        }
        return `<div class="lt-card"><div class="lt-card-h"><span class="lt-title-q">${esc(p.title)}</span></div>
          <p>${esc(p.journal)} (${esc(t.label.toLowerCase())})${p.round > 1 ? `, attempt ${p.round}` : ''}</p>${body}</div>`;
      })
      .join('');
    const done = s.papers.filter((p) => p.stage === 'published' || p.stage === 'retracted');
    const cv = done
      .map(
        (p) =>
          `<li class="${p.stage === 'retracted' ? 'bad' : ''}"><b>${esc(p.title)}</b>. ${esc(p.journal)}, ${shortDate(p.at || 0)}. ${
            p.stage === 'retracted' ? 'RETRACTED' : `Impact +${p.impact}`
          }</li>`,
      )
      .join('');
    const w = G.writeRates(s);
    return `<div class="lt-ph"><h3>Papers</h3><span class="dim">You have <b class="warn">${num(s.data)}</b> data. Writing speed ${num(w.paper)}/mo.</span></div>
      ${pipeline ? `<h4>In progress</h4>${pipeline}` : ''}
      <h4>Start a manuscript</h4>${tiers}
      ${cv ? `<h4>Published</h4><ul class="lt-alumni">${cv}</ul>` : ''}`;
  }

  function panelGrants() {
    const s = game;
    const w = G.writeRates(s);
    const calls = Object.keys(GRANTS)
      .map((k) => {
        const opp = G.grantOpen(s, k);
        if (!opp) return '';
        const g = GRANTS[k];
        const check = G.canStartGrant(s, k);
        const odds = G.grantOdds(s, { kind: k, a1: false, boost: g.federal ? s.flags.nextFedBoost || 0 : 0 });
        const closes = opp.deadline ? `<span class="lt-tag warn">closes in ${plural(Math.max(0, opp.deadline - s.month), 'month')}</span>` : '';
        return `<div class="lt-card"><div class="lt-card-h"><b>${esc(g.name)}</b><span>${closes} <span class="lt-tag">${esc(g.tag)}</span></span></div>
          <p>${esc(g.blurb)}</p>
          <div class="lt-facts"><span>Pays <b>${G.money(g.total)}</b> over <b>${g.months} mo</b></span><span>Needs <b>${g.data} data</b></span>
            <span>Writing <b>${g.effort}</b></span><span>Review <b>${g.reviewMonths} mo</b></span><span>Odds <b>${pct(odds)}</b></span></div>
          <div class="lt-actions"><button class="lt-btn primary" data-act="grant" data-id="${k}" ${check.ok ? '' : `disabled title="${esc(check.why)}"`}>Apply</button>
            ${check.ok ? '' : `<small>${esc(check.why)}</small>`}</div></div>`;
      })
      .join('');
    const order = { draft: 0, review: 1, rejected: 2, active: 3, done: 4 };
    const mine = [...s.grants]
      .sort((a, b) => order[a.stage] - order[b.stage])
      .map((g) => {
        const def = GRANTS[g.kind];
        let body = '';
        if (g.stage === 'draft') {
          body = `<div class="lt-prog"><i style="width:${Math.min(100, (g.effort / g.need) * 100)}%"></i></div>
            <div class="lt-actions"><span class="lt-tag violet">${g.a1 ? 'Writing the A1' : 'Writing'}</span>
            ${g.deadline ? `<span class="lt-tag warn">due in ${plural(Math.max(0, g.deadline - s.month), 'month')}</span>` : ''}
            <button class="lt-btn" data-act="dropgrant" data-id="${g.id}">Abandon</button></div>`;
        } else if (g.stage === 'review') {
          body = `<div class="lt-actions"><span class="lt-tag">In review</span><span class="dim">decision in ${plural(Math.max(1, g.due - s.month), 'month')} (odds ${pct(G.grantOdds(s, g))})</span></div>`;
        } else if (g.stage === 'rejected') {
          const again = G.canResubmit(s, g);
          const possible = !g.a1 && !g.dead && def.federal && !def.fixedOdds;
          body = `<div class="lt-actions"><span class="lt-tag bad">${esc(g.note || 'Not funded')}</span>
            ${possible ? `<button class="lt-btn primary" data-act="resubmit" data-id="${g.id}" ${again.ok ? '' : `disabled title="${esc(again.why)}"`}>Resubmit as A1 (${G.a1Cost(g.kind)} data, +7% odds)</button>` : ''}
            <button class="lt-btn" data-act="dropgrant" data-id="${g.id}">File it away</button></div>`;
        } else if (g.stage === 'active') {
          body = `<div class="lt-actions"><span class="lt-tag good">Funded</span><span class="dim">${G.money(g.monthly)}/mo for ${plural(g.left, 'more month')}</span></div>`;
        } else {
          body = '<div class="lt-actions"><span class="lt-tag">Ended</span></div>';
        }
        return `<div class="lt-card ${g.stage === 'done' ? 'off' : ''}"><div class="lt-card-h"><b>${esc(def.name)}</b><span class="dim">${G.money(def.total)}</span></div>
          <p class="lt-title-q">${esc(g.title)}</p>${body}</div>`;
      })
      .join('');
    return `<div class="lt-ph"><h3>Grants</h3><span class="dim">You have <b class="warn">${num(s.data)}</b> data. Writing speed ${num(w.grant)}/mo.</span></div>
      ${mine ? `<h4>Your applications and awards</h4>${mine}` : ''}
      <h4>Open calls</h4>${calls}
      <p class="lt-note">Odds rise with your publication record. New calls appear and close without warning, like everything else here.</p>`;
  }

  function panelGear() {
    const s = game;
    return `<div class="lt-ph"><h3>Equipment</h3><span class="dim">Lab output x${G.gearMult(s).toFixed(2)}</span></div>
      ${GEAR_ORDER.map((id) => {
        const g = GEAR[id];
        const own = !!s.gear[id];
        const down = s.broken[id] > 0;
        const check = G.canBuy(s, id);
        const what = [];
        if (g.data) what.push(`+${Math.round(g.data * 100)}% data`);
        if (g.morale) what.push(`+${g.morale} morale/mo`);
        if (g.write) what.push(`+${g.write} writing/mo`);
        if (g.glam) what.push('+4% glam odds');
        return `<div class="lt-card"><div class="lt-card-h"><b>${esc(g.name)}</b>
            <span>${down ? `<span class="lt-tag bad">Broken (${s.broken[id]} mo)</span>` : own ? '<span class="lt-tag good">Installed</span>' : ''}</span></div>
          <p>${esc(g.blurb)}</p>
          <div class="lt-facts"><span>Does <b>${what.join(', ')}</b></span><span>Price <b>${g.cost ? G.money(g.cost) : 'subscription'}</b></span>${g.service ? `<span>Upkeep <b>${G.money(g.service)}/mo</b></span>` : ''}</div>
          <div class="lt-actions">${
            own
              ? g.cost === 0
                ? `<button class="lt-btn" data-act="cancelgear" data-id="${id}">Cancel subscription</button>`
                : ''
              : `<button class="lt-btn primary" data-act="buy" data-id="${id}" ${check.ok ? '' : `disabled title="${esc(check.why)}"`}>${g.cost ? 'Buy' : 'Subscribe'}</button>${check.ok ? '' : `<small>${esc(check.why)}</small>`}`
          }</div></div>`;
      }).join('')}`;
  }

  function caseTable(c) {
    return `<table class="lt-case">${c.lines
      .map(
        (l) =>
          `<tr><td>${esc(l.k)}<small>${esc(l.note)}</small></td><td>${l.max > 0 ? bar(Math.max(0, l.pts) / l.max) : ''}</td><td class="${l.pts < 0 ? 'bad' : ''}">${num(l.pts)}${l.max > 0 ? ` / ${l.max}` : ''}</td></tr>`,
      )
      .join('')}
      <tr class="total"><td>Total</td><td></td><td class="${c.granted ? 'good' : 'bad'}">${num(c.total)} (needs ${c.threshold})</td></tr></table>`;
  }

  function panelTenure() {
    const s = game;
    const c = G.buildCase(s, 0);
    const left = G.CFG.MONTHS - s.month;
    const review =
      s.thirdYear === 'good'
        ? '<span class="lt-tag good">Third-year review: satisfactory</span>'
        : s.thirdYear === 'concerns'
          ? '<span class="lt-tag bad">Third-year review: concerns</span>'
          : `<span class="lt-tag">Third-year review in ${plural(Math.max(0, 36 - s.month), 'month')}</span>`;
    return `<div class="lt-ph"><h3>Tenure dossier</h3>${review}</div>
      <p class="lt-note">If the committee met today (${plural(left, 'month')} from the real vote), before the external letters come in:</p>
      ${caseTable(c)}
      <p class="lt-note" style="margin-top:10px">${c.granted ? 'You would probably get it. Do not relax. Nobody here has ever relaxed.' : `You are ${num(c.threshold - c.total)} points short.`}</p>
      <h4>What they count</h4>
      <ul class="lt-alumni">
        <li><b>Research (45)</b>: impact from papers. Glam counts most. Predatory papers count against you.</li>
        <li><b>Funding (30)</b>: grant dollars won. Industry and "wellness" money counts for less.</li>
        <li><b>Mentoring (10)</b>: students who graduate, postdocs who land jobs, people who did not quit.</li>
        <li><b>Teaching and service (8)</b>: noted.</li>
        <li><b>External letters</b>: luck, and reputation.</li>
      </ul>
      <p class="lt-note" style="margin-top:10px">${esc(TIPS[(s.month + s.piName.length) % TIPS.length])}</p>`;
  }

  const PANELS = { inbox: panelInbox, lab: panelLab, papers: panelPapers, grants: panelGrants, gear: panelGear, tenure: panelTenure };

  function renderPanel() {
    const el = root.querySelector('#lt-panel');
    const top = el.scrollTop;
    el.innerHTML = PANELS[ui.tab]();
    el.scrollTop = top;
    for (const c of el.querySelectorAll('canvas[data-face]')) drawFace(c, JSON.parse(c.dataset.face));
  }

  // ───────────────────────────── modals

  function eventModal() {
    if (ui.eventResult) {
      const { view, result } = ui.eventResult;
      return `<div class="lt-modal-wrap"><div class="lt-modal" role="dialog" aria-modal="true"><div class="lt-modal-bar"><span>RE: ${esc(view.subj)}</span></div>
        <div class="lt-modal-in"><p class="lt-you">You: ${esc(result.label)}</p>
        <div class="lt-result">${esc(result.text)}${chips(result.chips)}</div>
        <div class="lt-actions"><button class="lt-btn primary" data-act="eventok" id="lt-ok">Continue</button></div></div></div></div>`;
    }
    const view = G.viewEvent(game);
    if (!view) return '';
    return `<div class="lt-modal-wrap"><div class="lt-modal" role="dialog" aria-modal="true"><div class="lt-modal-bar"><span>NEW MESSAGE</span><span>${esc(date(game.month))}</span></div>
      <div class="lt-modal-in">
        <div class="lt-email-head">From: <b>${esc(view.from)}</b><h3>${esc(view.subj)}</h3></div>
        <div class="lt-email-body">${esc(view.body)}</div>
        ${view.choices
          .map(
            (c, i) =>
              `<button class="lt-choice" data-act="choose" data-id="${i}"><b>${esc(c.label)}</b>${chips(
                c.risky ? [...c.chips, { t: 'A gamble', tone: 'warn' }] : c.chips.length ? c.chips : [{ t: 'No obvious cost', tone: '' }],
              )}</button>`,
          )
          .join('')}
      </div></div></div>`;
  }

  function endModal() {
    const s = game;
    const o = s.over;
    const E = ENDINGS[o.ending];
    const st = s.stats;
    const cls = o.ending === 'tenure' ? 'win' : o.ending === 'soldout' || o.ending === 'burnout' ? 'odd' : 'lose';
    const fillVote = (t) => (o.case ? t.replace('{yes}', o.case.yes).replace('{no}', o.case.no) : t);
    const epitaph = EPITAPHS[o.ending][(s.piName.length + st.rejections) % EPITAPHS[o.ending].length];
    const best = Number(store.get(BEST_KEY) || 0);
    const p = st.pubs;
    return `<div class="lt-modal-wrap"><div class="lt-modal wide lt-end ${cls}" role="dialog" aria-modal="true">
      <div class="lt-modal-bar"><span>${esc(date(o.month))}</span><span>Dr. ${esc(s.piName)}</span></div>
      <div class="lt-modal-in">
        <h2>${esc(E.title)}</h2><p class="lt-kicker">${esc(E.kicker)}</p>
        <div class="lt-story">${E.body.map((t) => `<p>${esc(fillVote(t))}</p>`).join('')}</div>
        ${o.case ? `<h4 class="warn">The committee's arithmetic</h4>${caseTable(o.case)}` : ''}
        <h4 class="warn" style="margin-top:12px">Curriculum vitae: Dr. ${esc(s.piName)}, ${esc(epitaph)}</h4>
        <div class="lt-cv">
          <div><label>Papers</label>${p.glam} glam, ${p.solid} solid, ${p.low} society${p.pred ? `, ${p.pred} predatory` : ''}</div>
          <div><label>Impact</label>${num(s.impact)}${st.retracted ? ` (${plural(st.retracted, 'retraction')})` : ''}</div>
          <div><label>Grants won</label>${st.grantsWon} (${G.money(st.awarded)})</div>
          <div><label>Rejections</label>${st.rejections}</div>
          <div><label>Trainees</label>${st.graduated} graduated, ${st.placed} placed, ${st.quit} quit</div>
          <div><label>Committees</label>${s.meetings}</div>
          <div><label>Months rested</label>${st.restMonths} of ${o.month}</div>
          <div><label>Sanity remaining</label>${Math.round(s.sanity)}%</div>
        </div>
        ${
          s.alumni.length
            ? `<h4 class="warn">Where they are now</h4><ul class="lt-alumni">${s.alumni
                .slice(-5)
                .map((a) => `<li><b>${esc(a.name)}</b>: ${esc(a.fate)}</li>`)
                .join('')}</ul>`
            : ''
        }
        <p class="lt-score">Score <b>${o.score}</b>${o.score >= best && o.score > 0 ? ' <span class="good">(your best)</span>' : best ? ` <small>(best: ${best})</small>` : ''}</p>
        <div class="lt-row"><button class="lt-btn primary big" data-act="again">Try again</button></div>
      </div></div></div>`;
  }

  function helpModal() {
    return `<div class="lt-modal-wrap" data-act="closehelp"><div class="lt-modal" role="dialog" aria-modal="true"><div class="lt-modal-bar"><span>HOW TO PLAY</span></div>
      <div class="lt-modal-in"><div class="lt-email-body">You are a new assistant professor. You have a startup package, a basement lab and six years.

HIRE people (Lab tab). People at benches make DATA.
Spend data on PAPERS and on GRANT applications.
Grants keep the lab open. Papers and grants get you tenure.

YOUR TIME is the Focus row under the lab: bench, papers, grants, mentoring or rest. One at a time. Committees eat it.

EMAILS that need an answer pause the clock. Every answer costs something. Gambles are marked.

You lose if the money runs out for three months, if your sanity hits zero, or if the committee votes no at year six.

Keys: Space pauses. 1, 2, 3 set the speed.</div>
      <div class="lt-actions"><button class="lt-btn primary" data-act="closehelp">Got it</button></div></div></div></div>`;
  }

  function menuModal() {
    return `<div class="lt-modal-wrap"><div class="lt-modal" role="dialog" aria-modal="true"><div class="lt-modal-bar"><span>MENU</span><span>saved automatically every month</span></div>
      <div class="lt-modal-in"><div class="lt-row" style="flex-direction:column">
        <button class="lt-btn primary big" data-act="closemenu">Back to the lab</button>
        <button class="lt-btn" data-act="help">How to play</button>
        <button class="lt-btn" data-act="mute">Sound: ${prefs.muted ? 'off' : 'on'}</button>
        <button class="lt-btn" data-act="music">Music: ${prefs.music ? 'on' : 'off'}</button>
        <button class="lt-btn" data-act="quit">Save and go to the title screen</button>
        <button class="lt-btn danger" data-act="resign">Resign (abandon this career)</button>
      </div></div></div></div>`;
  }

  function modalOpen() {
    return ui.help || ui.menu || !!ui.eventResult || (game && (game.pendingEvent || game.over));
  }

  function renderModal() {
    const el = root.querySelector('#lt-modal');
    if (!el) return;
    let html = '';
    if (ui.help) html = helpModal();
    else if (ui.screen === 'game' && game) {
      if (ui.eventResult || game.pendingEvent) html = eventModal();
      else if (game.over) html = endModal();
      else if (ui.menu) html = menuModal();
    }
    if (el.dataset.html === html) return;
    el.dataset.html = html;
    el.innerHTML = html;
    const ok = el.querySelector('#lt-ok');
    if (ok) ok.focus();
  }

  function renderGame() {
    renderHud();
    renderFocus();
    renderTabs();
    renderPanel();
    renderModal();
    ui.dirty = false;
  }

  function toast(text) {
    ui.toast = text;
    ui.toastUntil = performance.now() + 2600;
    let el = root.querySelector('.lt-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'lt-toast';
      el.setAttribute('role', 'status');
      root.appendChild(el);
    }
    el.textContent = text;
  }

  // ───────────────────────────── flow

  function persist() {
    if (!game) return;
    if (game.over) {
      store.del(SAVE_KEY);
      const best = Number(store.get(BEST_KEY) || 0);
      if (game.over.score > best) store.set(BEST_KEY, String(game.over.score));
    } else {
      store.set(SAVE_KEY, G.save(game));
    }
  }

  function startGame(s) {
    game = s;
    ui.screen = 'game';
    ui.tab = 'inbox';
    ui.speed = 1;
    ui.acc = 0;
    ui.openMail = null;
    ui.eventResult = null;
    ui.menu = false;
    renderGameShell();
    renderGame();
    persist();
  }

  function toTitle() {
    ui.screen = 'title';
    ui.menu = false;
    ui.eventResult = null;
    renderTitle();
  }

  function step() {
    if (!game || game.over || game.pendingEvent) return;
    const before = game.inbox.length;
    const cues = G.advanceMonth(game);
    let sound = null;
    for (const c of cues) {
      if (scene) scene.cue(c);
      if (c === 'funded') sound = 'funded';
      else if (c === 'accept' && sound !== 'funded') sound = 'accept';
      else if (c === 'reject' && !sound) sound = 'reject';
      else if (c === 'quit' && !sound) sound = 'quit';
    }
    if (game.over) sound = game.over.ending === 'tenure' ? 'win' : 'lose';
    else if (game.pendingEvent) sound = sound || 'event';
    else if (!sound && game.inbox.length > before) sound = 'mail';
    if (sound) sfx[sound]();
    persist();
    ui.dirty = true;
  }

  function act(result, okSound = 'click') {
    if (result.ok) sfx[okSound]();
    else {
      sfx.nope();
      toast(result.why);
    }
    persist();
    ui.dirty = true;
  }

  const ACTIONS = {
    field(id) {
      prefs.field = id;
      prefs.name = (root.querySelector('#lt-pi') || {}).value || prefs.name;
      savePrefs();
      renderTitle();
    },
    new() {
      const name = ((root.querySelector('#lt-pi') || {}).value || '').trim();
      prefs.name = name;
      savePrefs();
      sfx.accept();
      startGame(G.createGame({ piName: name || 'Doe', field: prefs.field }));
    },
    continue() {
      const s = G.load(store.get(SAVE_KEY) || '');
      if (s) {
        sfx.click();
        startGame(s);
      }
    },
    help() {
      ui.help = true;
      renderModal();
    },
    closehelp(id, ev) {
      if (ev.target.closest('.lt-modal') && !ev.target.closest('[data-act="closehelp"].lt-btn')) return;
      ui.help = false;
      renderModal();
    },
    mute() {
      prefs.muted = !prefs.muted;
      setMuted(prefs.muted);
      savePrefs();
      sfx.click();
      refreshChrome();
    },
    music() {
      prefs.music = !prefs.music;
      setMusic(prefs.music);
      savePrefs();
      refreshChrome();
    },
    speed(id) {
      ui.speed = Number(id);
      sfx.click();
      renderHud();
    },
    menu() {
      ui.menu = true;
      renderModal();
    },
    closemenu() {
      ui.menu = false;
      renderModal();
    },
    quit() {
      persist();
      toTitle();
    },
    resign() {
      store.del(SAVE_KEY);
      game = null;
      toTitle();
    },
    again() {
      game = null;
      toTitle();
    },
    tab(id) {
      ui.tab = id;
      ui.confirmFire = null;
      sfx.click();
      renderTabs();
      renderPanel();
      root.querySelector('#lt-panel').scrollTop = 0;
    },
    focus(id) {
      act(G.setFocus(game, id));
    },
    mail(id, ev) {
      if (ev.target.closest('.lt-mail-body')) return;
      const n = Number(id);
      ui.openMail = ui.openMail === n ? null : n;
      G.markRead(game, n);
      ui.dirty = true;
    },
    readall() {
      G.markRead(game);
      ui.dirty = true;
    },
    hire(id) {
      act(G.hire(game, Number(id)), 'hire');
    },
    askfire(id) {
      ui.confirmFire = Number(id);
      ui.dirty = true;
    },
    fire(id) {
      ui.confirmFire = null;
      act(G.fire(game, Number(id)), 'quit');
    },
    advertise() {
      act(G.advertise(game), 'buy');
    },
    buy(id) {
      act(G.buyGear(game, id), 'buy');
    },
    cancelgear(id) {
      act(G.cancelGear(game, id));
    },
    paper(id) {
      act(G.startPaper(game, id), 'hire');
    },
    revise(id) {
      act(G.revisePaper(game, Number(id)));
    },
    cascade(id) {
      act(G.cascadePaper(game, Number(id)));
    },
    shelve(id) {
      act(G.shelvePaper(game, Number(id)));
    },
    grant(id) {
      act(G.startGrant(game, id), 'hire');
    },
    resubmit(id) {
      act(G.resubmitGrant(game, Number(id)), 'hire');
    },
    dropgrant(id) {
      act(G.dropGrant(game, Number(id)));
    },
    choose(id) {
      const view = G.viewEvent(game);
      const result = G.resolveEvent(game, Number(id));
      if (!result) return;
      ui.eventResult = { view, result };
      sfx.click();
      persist();
      renderGame();
    },
    eventok() {
      ui.eventResult = null;
      if (game.over) sfx[game.over.ending === 'tenure' ? 'win' : 'lose']();
      renderGame();
    },
  };

  /** Re-render whichever screen is showing after a sound or music toggle. */
  function refreshChrome() {
    if (ui.screen === 'title') {
      prefs.name = (root.querySelector('#lt-pi') || {}).value || prefs.name;
      renderTitle();
    } else {
      const el = root.querySelector('#lt-modal');
      if (el) el.dataset.html = '';
      renderModal();
    }
  }

  root.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el || !root.contains(el) || el.disabled) return;
    const fn = ACTIONS[el.dataset.act];
    if (fn) fn(el.dataset.id, ev);
  });
  root.addEventListener('pointerdown', () => {
    ui.pointerDown = true;
  });
  window.addEventListener('pointerup', () => {
    ui.pointerDown = false;
  });
  window.addEventListener('pointercancel', () => {
    ui.pointerDown = false;
  });
  window.addEventListener('resize', fit);
  window.addEventListener('keydown', (ev) => {
    if (ev.target && /^(INPUT|TEXTAREA)$/.test(ev.target.tagName)) return;
    if (ui.screen !== 'game' || !game) return;
    if (ev.key === 'Escape') {
      if (ui.help) ui.help = false;
      else if (!game.pendingEvent && !ui.eventResult && !game.over) ui.menu = !ui.menu;
      renderModal();
      return;
    }
    if (modalOpen()) return;
    if (ev.key === ' ') {
      ev.preventDefault();
      ui.speed = ui.speed ? 0 : ui.lastSpeed || 1;
      renderHud();
    } else if (ev.key === '1' || ev.key === '2' || ev.key === '3') {
      ui.speed = Number(ev.key);
      renderHud();
    } else if (ev.key === 'Enter' && ev.target.matches && ev.target.matches('.lt-mail li')) {
      ev.target.click();
    }
    if (ui.speed) ui.lastSpeed = ui.speed;
  });

  // ───────────────────────────── the clock

  let prev = 0;
  let tagAt = 0;
  let tagI = 0;
  function frame(now) {
    const dt = prev ? Math.min(250, now - prev) : 16;
    prev = now;
    if (ui.screen === 'game' && game) {
      if (!modalOpen() && ui.speed > 0 && !document.hidden) {
        ui.acc += dt;
        if (ui.acc >= MONTH_MS[ui.speed]) {
          ui.acc = 0;
          step();
        }
      }
      const mbar = root.querySelector('#lt-mbar');
      if (mbar) mbar.style.width = `${ui.speed ? Math.min(100, (ui.acc / MONTH_MS[ui.speed]) * 100) : 0}%`;
      if (ui.dirty && !ui.pointerDown) renderGame();
      if (scene) scene.render(game, now);
    } else if (scene) {
      scene.render(demo, now);
      if (now - tagAt > 4200) {
        tagAt = now;
        const el = root.querySelector('#lt-tagline');
        if (el) el.textContent = TAGLINES[tagI++ % TAGLINES.length];
      }
    }
    if (ui.toast && now > ui.toastUntil) {
      ui.toast = null;
      const el = root.querySelector('.lt-toast');
      if (el) el.remove();
    }
    window.requestAnimationFrame(frame);
  }

  if (prefs.music) {
    // Browsers only allow sound after a click, so the loop starts on the first one.
    window.addEventListener('pointerdown', () => setMusic(prefs.music), { once: true });
  }
  renderTitle();
  window.requestAnimationFrame(frame);

  /** A handle for tests and the curious. */
  const api = {
    get game() {
      return game;
    },
    ui,
    sim: G,
    step,
    render: renderGame,
    start: (opts) => startGame(G.createGame(opts)),
    isMuted,
  };
  window.__labTycoon = api;
  return api;
}
