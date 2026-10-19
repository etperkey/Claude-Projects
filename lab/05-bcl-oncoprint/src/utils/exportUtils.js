import { saveAs } from 'file-saver';
import {
  classifyCell, mutationClass, isLikelyDriver, describeFusionEntry, MUT_CLASS_LABELS,
} from './cellClassification';

// ─────────────────────────────────────────────────────────────────────────────
// Shared helpers
// ─────────────────────────────────────────────────────────────────────────────

/** RFC 4180 CSV escaping. */
export function csvEscape(val) {
  const s = String(val ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const toCSV = (rows) => rows.map(r => r.map(csvEscape).join(',')).join('\n');

function saveText(text, filename, type) {
  saveAs(new Blob([text], { type }), filename);
}

/**
 * Gene order exactly as the grid draws it: grouped by the categories of the
 * selected panels (first panel wins), then genes added from search.
 */
export function orderGenesForDisplay(selectedGenes, selectedPanels, getPanel) {
  const ordered = [];
  const placed = new Set();
  const groups = [];
  selectedPanels.forEach(panelId => {
    const panel = getPanel(panelId);
    if (!panel?.categories) return;
    Object.entries(panel.categories).forEach(([category, panelGenes]) => {
      const matching = selectedGenes.filter(g => panelGenes.includes(g) && !placed.has(g));
      if (matching.length === 0) return;
      const existing = groups.find(gr => gr.category === category);
      if (existing) existing.genes.push(...matching);
      else groups.push({ category, genes: [...matching] });
      matching.forEach(g => placed.add(g));
    });
  });
  groups.forEach(gr => ordered.push(...gr.genes));
  selectedGenes.forEach(g => { if (!placed.has(g)) ordered.push(g); });
  return ordered;
}

/** Name, units and value getter of the active overlay (or null). */
export function overlayDescriptor(overlay, data, selectedDrug) {
  switch (overlay) {
    case 'crispr':
      return { name: 'CRISPR gene effect (Chronos, DepMap 24Q4)', units: 'Chronos score (−1 ≈ common essential)', layer: 'crispr', value: (id, g) => data.getCrisprEffect(id, g) };
    case 'rnai':
      return { name: 'RNAi gene effect (DEMETER2)', units: 'DEMETER2 score', layer: 'rnai', value: (id, g) => data.getRnaiEffect(id, g) };
    case 'expression':
      return { name: 'Expression (DepMap 24Q4 RNA-seq)', units: 'log2(TPM+1)', layer: 'expression', value: (id, g) => data.getExpression(id, g) };
    case 'proteomics':
      return { name: 'Protein (ProCan-DepMapSanger)', units: 'z-score among lymphoma lines', layer: 'proteomics', value: (id, g) => data.getProteomics(id, g) };
    case 'drug':
      if (!selectedDrug) return null;
      return {
        name: `PRISM Repurposing 24Q2: ${selectedDrug.n}`,
        units: 'log2 fold-change in viability at 2.5 µM vs DMSO',
        layer: 'drug',
        value: (id) => data.getDrugSensitivity(id, selectedDrug.i),
      };
    default:
      return null;
  }
}

function lymphgenFields(lg) {
  if (!lg) return ['', '', '', ''];
  let call = lg.s;
  let source;
  if (lg.c === 'lit') source = lg.src || 'published call';
  else if (lg.c === 'lg2') source = `LymphGen 2.0 (confidence ${lg.p?.toFixed(2)})`;
  else if (lg.c === 'tlg') { call = ''; source = 'no genetic call (tLymphGen only)'; }
  else source = `heuristic${lg.d?.length ? `: ${lg.d.join('; ')}` : ''}`;
  return [call, source, lg.tl || '', lg.tlp != null ? lg.tlp.toFixed(3) : ''];
}

const yesNo = (b) => (b ? 'yes' : 'no');

// ─────────────────────────────────────────────────────────────────────────────
// CSV exports
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Long-format rows: one per visible line × visible gene, in display order.
 * Returns an array of arrays (first row = header).
 */
export function buildLongCSVRows({ lines, genes, data, overlay = null, selectedDrug = null }) {
  const ov = overlayDescriptor(overlay, data, selectedDrug);
  const header = [
    'cell_line', 'depmap_id', 'subtype',
    'lymphgen', 'lymphgen_source', 'tlymphgen', 'tlymphgen_score',
    'gene',
    'mutations_profiled', 'protein_changes', 'mutation_classes', 'driver_or_vus', 'vaf', 'mutation_sources',
    'cnv_profiled', 'cnv_status', 'relative_copy_number',
    'fusions_profiled', 'fusions',
    'biallelic_evidence',
    'overlay', 'overlay_units', 'overlay_profiled', 'overlay_value',
  ];
  const rows = [header];
  lines.forEach(cl => {
    const lg = lymphgenFields(data.getLymphgenSubtype(cl.id));
    const mutProfiled = data.isProfiled('mutations', cl.id);
    const cnvProfiled = data.isProfiled('cnv', cl.id);
    const fusionProfiled = data.isProfiled('fusions', cl.id);
    const ovProfiled = ov ? data.isProfiled(ov.layer, cl.id) : false;
    genes.forEach(gene => {
      const role = data.getGeneRole(gene);
      const cnv = data.getCnv(cl.id, gene);
      const fusions = data.getFusionEntries(cl.id, gene);
      const cls = classifyCell({
        mutations: data.getMutations(cl.id, gene), cnv, fusions,
        mutProfiled, cnvProfiled, fusionProfiled, role,
      });
      const muts = cls.coding;
      const ovVal = ov && ovProfiled ? ov.value(cl.id, gene) : null;
      const biallelic = [];
      if (cls.biallelic && cls.cnvLoss) biallelic.push('copy loss');
      if (cls.biallelic && cls.highVAF) biallelic.push('VAF >= 0.85');
      rows.push([
        cl.name, cl.id, cl.subtype,
        ...lg,
        gene,
        yesNo(mutProfiled),
        muts.map(m => m.proteinChange || m.dnaChange || '?').join('; '),
        muts.map(m => mutationClass(m)).join('; '),
        muts.map(m => (isLikelyDriver(m, role) ? 'driver' : 'VUS')).join('; '),
        muts.map(m => (typeof m.af === 'number' ? m.af.toFixed(3) : '')).join('; '),
        muts.map(m => m.source || 'DepMap 24Q4').join('; '),
        yesNo(cnvProfiled),
        cnvProfiled ? (cnv?.status || '') : '',
        cnvProfiled && typeof cnv?.copyRatio === 'number' ? cnv.copyRatio.toFixed(3) : '',
        yesNo(fusionProfiled),
        fusions.map(describeFusionEntry).join('; '),
        biallelic.join('; '),
        ov ? ov.name : '',
        ov ? ov.units : '',
        ov ? yesNo(ovProfiled) : '',
        ovVal !== null && ovVal !== undefined ? Number(ovVal).toFixed(4) : '',
      ]);
    });
  });
  return rows;
}

export function exportLongCSV(args, filename = 'oncoprint_data.csv') {
  saveText(toCSV(buildLongCSVRows(args)), filename, 'text/csv;charset=utf-8');
}

/**
 * Per-gene summary over the visible lines. Each frequency uses the lines actually
 * profiled for that layer as its denominator; literature-only calls in unprofiled
 * lines are reported separately and never inflate a frequency.
 */
export function buildSummaryCSVRows({ lines, genes, data }) {
  const header = [
    'gene', 'visible_lines',
    'mutation_profiled_lines', 'mutated_lines', 'mutation_frequency', 'likely_driver_lines', 'literature_only_calls',
    'fusion_profiled_lines', 'fusion_lines', 'fusion_frequency',
    'cnv_profiled_lines', 'amp', 'gain', 'het_loss', 'hom_del',
    'profiled_any', 'altered_any', 'altered_frequency',
  ];
  const rows = [header];
  const pct = (n, d) => (d > 0 ? `${((100 * n) / d).toFixed(1)}%` : '');
  genes.forEach(gene => {
    const role = data.getGeneRole(gene);
    const c = { mutProf: 0, mut: 0, driver: 0, litOnly: 0, fusProf: 0, fus: 0, cnvProf: 0, amp: 0, gain: 0, het_loss: 0, hom_del: 0, anyProf: 0, altered: 0 };
    lines.forEach(cl => {
      const mutProfiled = data.isProfiled('mutations', cl.id);
      const cnvProfiled = data.isProfiled('cnv', cl.id);
      const fusionProfiled = data.isProfiled('fusions', cl.id);
      const cls = classifyCell({
        mutations: data.getMutations(cl.id, gene),
        cnv: data.getCnv(cl.id, gene),
        fusions: data.getFusionEntries(cl.id, gene),
        mutProfiled, cnvProfiled, fusionProfiled, role,
      });
      if (mutProfiled) {
        c.mutProf++;
        if (cls.hasMutation) c.mut++;
        if (cls.driver) c.driver++;
      } else if (cls.hasMutation) {
        c.litOnly++;
      }
      if (fusionProfiled || cls.hasFusion) {
        c.fusProf++;
        if (cls.hasFusion) c.fus++;
      }
      if (cnvProfiled) {
        c.cnvProf++;
        if (c[cls.cnvStatus] !== undefined) c[cls.cnvStatus]++;
      }
      if (mutProfiled || cnvProfiled) {
        c.anyProf++;
        if ((mutProfiled && cls.hasMutation) || cls.hasFusion || cls.cnvAltered) c.altered++;
      }
    });
    rows.push([
      gene, lines.length,
      c.mutProf, c.mut, pct(c.mut, c.mutProf), c.driver, c.litOnly,
      c.fusProf, c.fus, pct(c.fus, c.fusProf),
      c.cnvProf, c.amp, c.gain, c.het_loss, c.hom_del,
      c.anyProf, c.altered, pct(c.altered, c.anyProf),
    ]);
  });
  return rows;
}

export function exportSummaryCSV(args, filename = 'oncoprint_summary.csv') {
  saveText(toCSV(buildSummaryCSVRows(args)), filename, 'text/csv;charset=utf-8');
}

// ─────────────────────────────────────────────────────────────────────────────
// Image exports (SVG / PNG / PDF) — the grid SVG is serialised directly
// ─────────────────────────────────────────────────────────────────────────────

const SVG_NS = 'http://www.w3.org/2000/svg';
const VISUAL_TAGS = new Set(['rect', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan', 'g', 'use']);
const PAINT_PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'fill-opacity', 'stroke-opacity'];
const FONT_PROPS = ['font-size', 'font-weight', 'font-family', 'font-style'];

const CBIO = {
  missense: '#008000', missenseVus: '#53D400', truncating: '#000000', truncatingVus: '#708090',
  inframe: '#993404', inframeVus: '#a68028', splice: '#e5802b', spliceVus: '#f0b87b',
  fusion: '#8B00C9', amp: '#ff0000', gain: '#ffb6c1', het_loss: '#8fd8d8', hom_del: '#0000ff',
};

/** Find the grid SVG on the page. */
export function findGridSvg() {
  return document.querySelector('[data-oncoprint-export-root] svg')
    || document.querySelector('.oncoprint-svg');
}

/**
 * Clone the grid SVG into a self-contained one: CSS variables and class-driven
 * styles become plain attributes, sticky offsets and interaction layers are dropped,
 * and the full grid (not just the scrolled viewport) is kept.
 */
function standaloneGridClone(svgEl) {
  const clone = svgEl.cloneNode(true);
  const origNodes = [svgEl, ...svgEl.querySelectorAll('*')];
  const cloneNodes = [clone, ...clone.querySelectorAll('*')];

  for (let i = 0; i < origNodes.length; i++) {
    const o = origNodes[i];
    const c = cloneNodes[i];
    const tag = o.tagName.toLowerCase();
    if (!VISUAL_TAGS.has(tag) && i !== 0) continue;
    const hasClass = o.hasAttribute('class');
    const styleAttr = o.getAttribute('style') || '';
    const needsVar = PAINT_PROPS.some(p => (o.getAttribute(p) || '').includes('var(')) || styleAttr.includes('var(');
    const isText = tag === 'text' || tag === 'tspan';
    if (!hasClass && !needsVar && !isText) continue;
    const cs = window.getComputedStyle(o);
    if (cs.display === 'none' || cs.visibility === 'hidden') {
      c.setAttribute('display', 'none');
      continue;
    }
    if (hasClass || needsVar) {
      PAINT_PROPS.forEach(p => {
        const attr = o.getAttribute(p);
        if (attr === null && !hasClass) return;
        const v = cs.getPropertyValue(p);
        if (v && v !== 'none' && !(attr === null && (p === 'opacity' || p.endsWith('-opacity')) && v === '1')) c.setAttribute(p, v);
        else if (v === 'none' && attr !== null) c.setAttribute(p, 'none');
      });
    }
    if (isText) {
      FONT_PROPS.forEach(p => {
        if (!o.getAttribute(p)) c.setAttribute(p, cs.getPropertyValue(p));
      });
    }
    if (styleAttr.includes('var(')) c.removeAttribute('style');
  }

  // Undo the scroll-dependent sticky offsets and drop interaction-only layers
  clone.querySelectorAll('[data-sticky]').forEach(g => g.removeAttribute('transform'));
  clone.querySelectorAll('.op-hover, .op-focus, .op-hit, title').forEach(n => n.remove());
  clone.removeAttribute('tabindex');
  clone.removeAttribute('role');
  clone.removeAttribute('class');
  const w = parseFloat(svgEl.getAttribute('width')) || svgEl.getBoundingClientRect().width;
  const h = parseFloat(svgEl.getAttribute('height')) || svgEl.getBoundingClientRect().height;
  return { clone, width: w, height: h };
}

/** Legend drawn from the data palette (genes.json), so it matches the grid's colours. */
function legendGroup(doc, genesData, overlayInfo, width) {
  const mc = { ...CBIO, ...(genesData?.mutationColors || {}) };
  const cnv = { ...CBIO, ...(genesData?.cnvColors || {}) };
  const fusion = genesData?.fusionColor || CBIO.fusion;
  const items = [
    ['Missense (likely driver)', mc.missense], ['Missense (VUS)', mc.missenseVus],
    ['Truncating (driver)', mc.truncating], ['Truncating (VUS)', mc.truncatingVus],
    ['In-frame', mc.inframe], ['Splice', mc.splice],
    ['Fusion / rearrangement', fusion],
    ['Amplification', cnv.amp], ['Gain', cnv.gain], ['Heterozygous loss', cnv.het_loss], ['Deep deletion', cnv.hom_del],
  ];
  const g = doc.createElementNS(SVG_NS, 'g');
  const colW = 175;
  const perRow = Math.max(1, Math.floor((width - 20) / colW));
  items.forEach(([label, color], i) => {
    const x = 10 + (i % perRow) * colW;
    const y = 10 + Math.floor(i / perRow) * 18;
    const r = doc.createElementNS(SVG_NS, 'rect');
    Object.entries({ x, y, width: 12, height: 12, rx: 2, fill: color, stroke: '#64748b', 'stroke-width': 0.5 }).forEach(([k, v]) => r.setAttribute(k, v));
    const t = doc.createElementNS(SVG_NS, 'text');
    Object.entries({ x: x + 17, y: y + 10, 'font-size': 11, fill: '#1e293b' }).forEach(([k, v]) => t.setAttribute(k, v));
    t.textContent = label;
    g.append(r, t);
  });
  const rowsUsed = Math.ceil(items.length / perRow);
  const notes = [
    'Mutation = central bar; fusion = wider purple bar; copy number = cell background. Hatched cells were not profiled (no data), not wild-type.',
    'Star: no wild-type allele (VAF ≥ 0.85 or copy loss). Dot: more than one mutation. Dashed outline: literature call on a line DepMap did not sequence.',
    overlayInfo ? `Cell background: ${overlayInfo.name} — ${overlayInfo.units}.` : null,
  ].filter(Boolean);
  notes.forEach((n, i) => {
    const t = doc.createElementNS(SVG_NS, 'text');
    Object.entries({ x: 10, y: 10 + rowsUsed * 18 + 12 + i * 15, 'font-size': 11, fill: '#334155' }).forEach(([k, v]) => t.setAttribute(k, v));
    t.textContent = n;
    g.append(t);
  });
  return { g, height: 10 + rowsUsed * 18 + 12 + notes.length * 15 + 6 };
}

/**
 * Build the full export SVG: title block, the complete grid, a legend and an
 * attribution line. Returns { svgText, width, height }.
 */
export function buildExportSvg(svgEl, { title = 'Kline Oncoprint', subtitle = '', genesData = null, overlayInfo = null, attribution = '' } = {}) {
  if (!svgEl) throw new Error('No oncoprint SVG on the page');
  const { clone, width: gw, height: gh } = standaloneGridClone(svgEl);
  const doc = document.implementation.createDocument(SVG_NS, 'svg', null);
  const root = doc.documentElement;
  const pad = 16;
  const width = Math.max(gw, 640) + pad * 2;
  const headerH = subtitle ? 50 : 34;
  const legend = legendGroup(doc, genesData, overlayInfo, width - pad * 2);
  const footerH = attribution ? 30 : 8;
  const height = headerH + gh + legend.height + footerH + pad;
  const fontFamily = window.getComputedStyle(svgEl).fontFamily || 'Inter, system-ui, sans-serif';

  Object.entries({ width, height, viewBox: `0 0 ${width} ${height}`, 'font-family': fontFamily }).forEach(([k, v]) => root.setAttribute(k, v));
  const bg = doc.createElementNS(SVG_NS, 'rect');
  Object.entries({ x: 0, y: 0, width, height, fill: '#ffffff' }).forEach(([k, v]) => bg.setAttribute(k, v));
  root.append(bg);

  const titleEl = doc.createElementNS(SVG_NS, 'text');
  Object.entries({ x: pad, y: 24, 'font-size': 16, 'font-weight': 700, fill: '#0f172a' }).forEach(([k, v]) => titleEl.setAttribute(k, v));
  titleEl.textContent = title;
  root.append(titleEl);
  if (subtitle) {
    const sub = doc.createElementNS(SVG_NS, 'text');
    Object.entries({ x: pad, y: 42, 'font-size': 11, fill: '#334155' }).forEach(([k, v]) => sub.setAttribute(k, v));
    sub.textContent = subtitle;
    root.append(sub);
  }

  const gridHolder = doc.importNode(clone, true);
  Object.entries({ x: pad, y: headerH, width: gw, height: gh, overflow: 'visible' }).forEach(([k, v]) => gridHolder.setAttribute(k, v));
  root.append(gridHolder);

  const legendG = legend.g;
  legendG.setAttribute('transform', `translate(${pad}, ${headerH + gh + 4})`);
  root.append(doc.importNode(legendG, true));

  if (attribution) {
    const at = doc.createElementNS(SVG_NS, 'text');
    Object.entries({ x: pad, y: height - pad, 'font-size': 10, fill: '#475569' }).forEach(([k, v]) => at.setAttribute(k, v));
    at.textContent = attribution;
    root.append(at);
  }

  const svgText = `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(root)}`;
  return { svgText, width, height };
}

export function exportAsSVG(svgEl, filename, opts) {
  const { svgText } = buildExportSvg(svgEl, opts);
  saveText(svgText, filename, 'image/svg+xml;charset=utf-8');
}

/** Rasterise an SVG string to a canvas at `scale`× (keeps under browser canvas limits). */
async function svgToCanvas(svgText, width, height, scale = 2) {
  const maxSide = 16000;
  const s = Math.max(0.5, Math.min(scale, maxSide / width, maxSide / height));
  const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('Could not render the SVG'));
      im.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * s);
    canvas.height = Math.round(height * s);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function exportAsPNG(svgEl, filename = 'oncoprint.png', opts = {}) {
  const { svgText, width, height } = buildExportSvg(svgEl, opts);
  const canvas = await svgToCanvas(svgText, width, height, 2);
  await new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (!blob) { reject(new Error('PNG encoding failed')); return; }
    saveAs(blob, filename);
    resolve();
  }, 'image/png'));
}

export async function exportAsPDF(svgEl, filename = 'oncoprint.pdf', opts = {}) {
  const { svgText, width, height } = buildExportSvg(svgEl, opts);
  // jsPDF is only needed here, so it is loaded on demand (kept out of the main bundle)
  const [{ jsPDF }, canvas] = await Promise.all([import('jspdf'), svgToCanvas(svgText, width, height, 2)]);
  const pdf = new jsPDF({ orientation: width > height ? 'landscape' : 'portrait', unit: 'px', format: [width, height], hotfixes: ['px_scaling'], compress: true });
  pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, width, height, undefined, 'FAST');
  pdf.setProperties({ title: opts.title || 'Kline Oncoprint', subject: opts.subtitle || '', creator: 'Kline Oncoprint' });
  pdf.save(filename);
}

/** Classification labels, re-exported for UI text. */
export { MUT_CLASS_LABELS };

// ─────────────────────────────────────────────────────────────────────────────
// Share URL
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Encode state to URL params
 */
export function encodeStateToURL(state) {
  const params = new URLSearchParams();

  if (state.selectedPanels && state.selectedPanels.length > 0) {
    params.set('panels', state.selectedPanels.join(','));
  }

  if (state.selectedGenes && state.selectedGenes.length > 0) {
    params.set('genes', state.selectedGenes.join(','));
  }

  if (state.selectedSubtypes && state.selectedSubtypes.length > 0) {
    params.set('subtypes', state.selectedSubtypes.join(','));
  }

  if (state.sortBy) {
    params.set('sortBy', state.sortBy);
  }

  if (state.sortGene) {
    params.set('sortGene', state.sortGene);
  }

  if (state.sortDirection) {
    params.set('sortDir', state.sortDirection);
  }

  if (state.showCNV !== undefined) {
    params.set('cnv', state.showCNV ? '1' : '0');
  }

  if (state.showCRISPR !== undefined) {
    params.set('crispr', state.showCRISPR ? '1' : '0');
  }

  if (state.showRNAi !== undefined) {
    params.set('rnai', state.showRNAi ? '1' : '0');
  }

  if (state.showExpression !== undefined) {
    params.set('expr', state.showExpression ? '1' : '0');
  }

  if (state.showProteomics !== undefined) {
    params.set('prot', state.showProteomics ? '1' : '0');
  }

  if (state.showDrugSensitivity !== undefined) {
    params.set('drug', state.showDrugSensitivity ? '1' : '0');
  }

  if (state.selectedDrug) {
    params.set('drugId', String(state.selectedDrug.i));
  }

  if (state.showSNV === false) {
    params.set('snv', '0');
  }

  if (state.filterFreezerOnly) {
    params.set('freezer', '1');
  }

  if (state.hiddenCellLines && state.hiddenCellLines.size > 0) {
    params.set('hide', [...state.hiddenCellLines].join(','));
  }

  return params.toString();
}

/**
 * Decode URL params to state
 * Supports both new `panels=` and old `panel=` (backward compat)
 */
export function decodeStateFromURL(searchString) {
  const params = new URLSearchParams(searchString);
  const state = {};

  if (params.has('panels')) {
    state.selectedPanels = params.get('panels').split(',').filter(p => p);
  } else if (params.has('panel')) {
    // Backward compat: single panel= treated as one-element array
    state.selectedPanels = [params.get('panel')].filter(p => p);
  }

  if (params.has('genes')) {
    state.selectedGenes = params.get('genes').split(',').filter(g => g);
  }

  if (params.has('subtypes')) {
    state.selectedSubtypes = params.get('subtypes').split(',').filter(s => s);
  }

  if (params.has('sortBy')) {
    state.sortBy = params.get('sortBy');
  }

  if (params.has('sortGene')) {
    state.sortGene = params.get('sortGene');
  }

  if (params.has('sortDir')) {
    state.sortDirection = params.get('sortDir');
  }

  if (params.has('cnv')) {
    state.showCNV = params.get('cnv') === '1';
  }

  if (params.has('crispr')) {
    state.showCRISPR = params.get('crispr') === '1';
  }

  if (params.has('rnai')) {
    state.showRNAi = params.get('rnai') === '1';
  }

  if (params.has('expr')) {
    state.showExpression = params.get('expr') === '1';
  }

  if (params.has('prot')) {
    state.showProteomics = params.get('prot') === '1';
  }

  if (params.has('drug')) {
    state.showDrugSensitivity = params.get('drug') === '1';
  }

  if (params.has('drugId')) {
    state.selectedDrug = { i: parseInt(params.get('drugId'), 10) };
  }

  if (params.has('snv')) {
    state.showSNV = params.get('snv') !== '0';
  }

  if (params.has('freezer')) {
    state.filterFreezerOnly = params.get('freezer') === '1';
  }

  if (params.has('hide')) {
    state.hiddenCellLines = params.get('hide').split(',').filter(id => /^[A-Z]+-\d+$/.test(id));
  }

  return state;
}

export function generateShareableURL(state) {
  const baseURL = window.location.origin + window.location.pathname;
  const params = encodeStateToURL(state);
  return params ? `${baseURL}?${params}` : baseURL;
}
