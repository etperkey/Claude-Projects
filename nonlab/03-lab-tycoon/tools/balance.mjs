// Balance report: play many seeded games with each bot and summarize.
//   node tools/balance.mjs [games-per-bot]
import { play, BOTS } from '../src/sim/bots.js';

const N = Number(process.argv[2] || 300);
const pad = (x, n) => String(x).padEnd(n);
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

console.log(`${N} games per bot\n`);
console.log(pad('bot', 9) + pad('tenure', 8) + pad('denied', 8) + pad('broke', 7) + pad('burnout', 9) + pad('impact', 8) + pad('awarded', 10) + pad('papers', 8) + pad('grants', 8) + pad('sanity', 8) + pad('pts', 6) + pad('end', 10));
for (const name of Object.keys(BOTS)) {
  const ends = { tenure: 0, denied: 0, broke: 0, burnout: 0, soldout: 0 };
  const impact = [], awarded = [], papers = [], grants = [], sanity = [], months = [], pts = [], brokeAt = [];
  for (let i = 0; i < N; i++) {
    const s = play(`bal-${i}`, name);
    ends[s.over.ending] += 1;
    impact.push(s.impact);
    awarded.push(s.stats.awarded);
    const p = s.stats.pubs;
    papers.push(p.glam + p.solid + p.low + p.pred);
    grants.push(s.stats.grantsWon);
    sanity.push(s.sanity);
    months.push(s.over.month);
    if (s.over.case) pts.push(s.over.case.total);
    if (s.over.ending === 'broke') brokeAt.push(s.over.month);
  }
  pts.sort((a, b) => a - b);
  const q = (f) => (pts.length ? Math.round(pts[Math.floor(f * (pts.length - 1))]) : '-');
  const pct = (k) => `${Math.round((100 * ends[k]) / N)}%`;
  console.log(
    pad(name, 9) + pad(pct('tenure'), 8) + pad(pct('denied'), 8) + pad(pct('broke'), 7) + pad(pct('burnout'), 9) +
      pad(avg(impact).toFixed(1), 8) + pad(`$${(avg(awarded) / 1e6).toFixed(2)}M`, 10) + pad(avg(papers).toFixed(1), 8) +
      pad(avg(grants).toFixed(1), 8) + pad(avg(sanity).toFixed(0), 8) + pad(avg(pts).toFixed(0), 6) + pad(avg(months).toFixed(0), 10) + `pts q10/25/50/75/90: ${q(0.1)}/${q(0.25)}/${q(0.5)}/${q(0.75)}/${q(0.9)}  broke@${avg(brokeAt).toFixed(0)}`,
  );
}
