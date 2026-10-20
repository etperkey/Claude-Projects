import * as d3 from 'd3';

// Colours, scales and wording shared by the grid and the legend, so the two cannot disagree.

export const SUBTYPE_LABELS = {
  DLBCL_GCB: 'Diffuse large B-cell lymphoma, germinal-centre B-cell type',
  DLBCL_ABC: 'Diffuse large B-cell lymphoma, activated B-cell type',
  Burkitt: 'Burkitt lymphoma',
  MCL: 'Mantle cell lymphoma',
  FL: 'Follicular lymphoma',
  CLL: 'Chronic lymphocytic leukaemia',
  PEL: 'Primary effusion lymphoma',
  MZL: 'Marginal zone lymphoma',
  PMBL: 'Primary mediastinal B-cell lymphoma',
  Other: 'Other / unclassified B-cell lymphoma',
};

export const SUBTYPE_SHORT = {
  DLBCL_GCB: 'DLBCL GCB',
  DLBCL_ABC: 'DLBCL ABC',
  Burkitt: 'Burkitt',
  MCL: 'MCL',
  FL: 'FL',
  CLL: 'CLL',
  PEL: 'PEL',
  MZL: 'MZL',
  PMBL: 'PMBL',
  Other: 'Other',
};

// cBioPortal oncoprint palette (used until genes.json carries its own)
export const CBIO = {
  mutation: {
    missense: '#008000', missenseVus: '#53D400',
    inframe: '#993404', inframeVus: '#a68028',
    truncating: '#000000', truncatingVus: '#708090',
    splice: '#e5802b', spliceVus: '#f0b87b',
  },
  fusion: '#8B00C9',
  cnv: { amp: '#ff0000', gain: '#ffb6c1', het_loss: '#8fd8d8', hom_del: '#0000ff', neutral: '#e5e7eb' },
  neutral: '#e5e7eb',
};

// LymphGen classes, if genes.json has no category colour for them (Okabe-Ito)
export const LG_FALLBACK_COLORS = {
  MCD: '#D55E00', BN2: '#E69F00', N1: '#F0E442', EZB: '#0072B2', ST2: '#009E73', A53: '#CC79A7', Other: '#999999',
};

/** Palette from genes.json (v0.5) with cBioPortal fallbacks. v0.4 pastel CNV colours are ignored. */
export function resolvePalette(genes) {
  const v05 = !!genes?.mutationColors;
  const cnv = v05 ? { ...CBIO.cnv, ...(genes.cnvColors || {}) } : CBIO.cnv;
  return {
    mutation: { ...CBIO.mutation, ...(genes?.mutationColors || {}) },
    fusion: genes?.fusionColor || CBIO.fusion,
    cnv,
    neutral: cnv.neutral || CBIO.neutral,
    loading: '#f1f5f9',
    notProfiled: genes?.notProfiledColor || '#ffffff',
  };
}

// Overlay scales. Domains are the same as v0.4 so colours stay comparable.
export const OVERLAY_SCALE_DEFS = {
  crispr: { domain: [-1.5, -0.5, 0, 0.2, 0.5], range: ['#991b1b', '#ef4444', '#f8f8f8', '#93c5fd', '#1d4ed8'] },
  rnai: { domain: [-1.0, -0.3, 0, 0.2, 0.5], range: ['#991b1b', '#ef4444', '#f8f8f8', '#93c5fd', '#1d4ed8'] },
  expression: { domain: [0, 1, 3, 6, 10], range: ['#9ca3af', '#fde68a', '#fbbf24', '#ea580c', '#991b1b'] },
  proteomics: { domain: [-2, -0.5, 0, 0.5, 2], range: ['#1d4ed8', '#93c5fd', '#f8f8f8', '#fca5a5', '#991b1b'] },
  drug: { domain: [-3, -1, 0, 0.5], range: ['#991b1b', '#ef4444', '#f8f8f8', '#1d4ed8'] },
};

export function overlayScales() {
  const out = {};
  Object.entries(OVERLAY_SCALE_DEFS).forEach(([k, def]) => {
    out[k] = d3.scaleLinear().domain(def.domain).range(def.range).clamp(true);
  });
  return out;
}

/** CSS gradient stops for a legend bar, positioned by the scale domain. */
export function gradientStops(key) {
  const { domain, range } = OVERLAY_SCALE_DEFS[key];
  const lo = domain[0], hi = domain[domain.length - 1];
  return domain.map((d, i) => ({ offset: `${(100 * (d - lo)) / (hi - lo)}%`, color: range[i] }));
}

export const OVERLAY_INFO = {
  crispr: {
    label: 'CRISPR gene effect',
    units: '(Chronos)',
    source: 'DepMap Public 26Q3 CRISPR (Chronos)',
    low: 'dependent', high: 'KO helps growth', extreme: 'dependent',
    note: 'Red = dependency (more negative Chronos score; −1 ≈ median of common-essential genes). Blue = knockout increases growth.',
  },
  rnai: {
    label: 'RNAi gene effect',
    units: '(DEMETER2)',
    source: 'DEMETER2 combined RNAi (Achilles + DRIVE + Marcotte)',
    low: 'dependent', high: 'KD helps growth', extreme: 'dependent',
    note: 'Red = dependency (more negative DEMETER2 score). Blue = knockdown increases growth.',
  },
  expression: {
    label: 'Expression',
    units: 'log2(TPM+1)',
    source: 'DepMap Public 26Q3 RNA-seq',
    low: 'not expressed', high: 'high', extreme: 'highly expressed',
    note: 'Grey = not expressed; yellow → red = increasing expression, log2(TPM+1).',
  },
  proteomics: {
    label: 'Protein abundance',
    units: '(z-score)',
    source: 'ProCan-DepMapSanger',
    low: 'low', high: 'high', extreme: 'abundant',
    note: 'Blue = below, white = average, red = above the mean of the lymphoma lines in which the protein was detected (z-score).',
  },
  drug: {
    label: 'Drug response',
    units: 'log2 fold-change in viability',
    source: 'PRISM Repurposing Public 24Q2 (extended primary screen)',
    low: 'sensitive', high: 'resistant', extreme: 'sensitive',
    note: 'Log2 fold-change in viability at 2.5 µM versus DMSO (PRISM Repurposing 24Q2 extended primary screen). Red = sensitive, blue = resistant. This is a single dose, not an AUC.',
  },
};

export const TLYMPHGEN_CITATION = {
  text: 'Tumuluru S, Cooper A, … Kline J, Godfrey JK. LymphGen-Sig. J Clin Oncol 2026',
  doi: '10.1200/JCO-26-00451',
};

/** Split a LymphGen call like "MCD/A53" into its classes. */
export function lymphgenParts(lg) {
  if (!lg?.s) return [];
  return lg.s.split('/').map(s => s.trim()).filter(Boolean);
}

/** One-paragraph description of a line's LymphGen record for tooltips. */
export function describeLymphgen(lg) {
  if (!lg) return 'LymphGen: not classified';
  const parts = [];
  if (lg.c === 'tlg') {
    parts.push(`LymphGen: no genetic call. LymphGen-Sig (expression-based; Tumuluru et al. J Clin Oncol 2026): ${lg.s === 'Other' ? `near-tie (nearest ${lg.tl}sig)` : `${lg.s}sig`}, score ${lg.tlp?.toFixed(2) ?? '—'} — chance 0.25`);
  } else {
    let src;
    if (lg.c === 'lit') src = lg.src || 'published call';
    else if (lg.c === 'lg2') src = `LymphGen 2.0 (NCI) run on DepMap data${typeof lg.p === 'number' ? `, confidence ${lg.p.toFixed(2)}` : ''}`;
    else src = 'heuristic';
    parts.push(`LymphGen: ${lg.s} (${src})`);
    if (lg.d?.length) parts.push(`Drivers: ${lg.d.join(', ')}`);
    if (lg.tl) {
      parts.push(`LymphGen-Sig (expression-based; Tumuluru et al. J Clin Oncol 2026): ${lg.tl}sig, score ${lg.tlp?.toFixed(2) ?? '—'} — chance 0.25${lg.tl !== lymphgenParts(lg)[0] ? ' (disagrees)' : ''}`);
    }
  }
  if (lg.tlall && typeof lg.tlall === 'object') {
    parts.push(`LymphGen-Sig scores: ${Object.entries(lg.tlall).map(([k, v]) => `${k} ${Number(v).toFixed(2)}`).join(', ')}`);
  }
  return parts.join('\n');
}
