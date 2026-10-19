import CYTOGENETIC_MAP from '../data/cytogeneticMap';
import { isProteinAltering, isLikelyDriver, mutationClass, normalizeIG, isIGLocus } from './cellClassification';

/**
 * Known biologically significant fusion partner genes in lymphoma.
 * These are the non-IG partners that define recurrent translocations.
 */
const RECURRENT_FUSION_PARTNERS = new Set([
  'BCL2',   // t(14;18) — EZB/FL hallmark
  'BCL6',   // t(3;14) / 3q27 rearrangements
  'MYC',    // t(8;14), t(2;8), t(8;22) — Burkitt / double-hit
  'CCND1',  // t(11;14) — MCL
  'CCND2',  // t(2;12) / t(12;14) — cyclin D1-negative MCL
  'CCND3',  // t(6;14)
  'CIITA',  // 16p13 break — MHC-II loss
  'MALT1',  // t(14;18)(q32;q21) — MALT lymphoma
  'IRF4',   // t(6;14) — myeloma/DLBCL
  'PAX5',   // t(9;14)
  'BCL2L1', // rare but significant
  'PRDM1',  // 6q21 structural events
  'TP53',   // structural rearrangements
]);

// Chromosome and band of each immunoglobulin locus, for naming translocations
const IG_BANDS = {
  IGH: { chrom: '14', band: 'q32' },
  IGK: { chrom: '2', band: 'p12' },
  IGL: { chrom: '22', band: 'q11' },
};

const chromOrder = (c) => (c === 'X' ? 23 : c === 'Y' ? 24 : parseInt(c, 10));

/** "8q24.21" → { chrom: '8', band: 'q24' } (first band only for compound entries). */
function parseCytoband(cytoband) {
  const m = /^(\d{1,2}|X|Y)([pq]\d+)/.exec((cytoband || '').trim());
  return m ? { chrom: m[1], band: m[2] } : null;
}

/**
 * Name the translocation joining `gene` to an IG locus, from the gene's own band:
 * MYC+IGH → t(8;14)(q24;q32), MYC+IGK → t(2;8)(p12;q24), MYC+IGL → t(8;22)(q24;q11).
 * Returns null when the gene's band is unknown.
 */
export function igTranslocationEvent(gene, igLocus) {
  const ig = IG_BANDS[normalizeIG(igLocus)];
  const loc = parseCytoband(CYTOGENETIC_MAP[gene]?.cytoband);
  if (!ig || !loc || loc.chrom === ig.chrom) return null;
  const pair = [loc, ig].sort((a, b) => chromOrder(a.chrom) - chromOrder(b.chrom));
  return `t(${pair[0].chrom};${pair[1].chrom})(${pair[0].band};${pair[1].band})`;
}

/**
 * Display information for a curated-fusion source label. `Pu2019` is a legacy label:
 * the paper's first author is Li W (Li et al., J Hematol Oncol 2019).
 */
export function curatedSourceInfo(source, curatedUrl) {
  switch (source) {
    case 'DSMZ':
      return { label: 'DSMZ', url: curatedUrl || 'https://www.dsmz.de/collection/catalogue/human-and-animal-cell-lines/catalogue', tooltip: 'DSMZ cell line catalogue (karyotype / FISH)' };
    case 'Cellosaurus':
      return { label: 'Cellosaurus', url: curatedUrl || 'https://www.cellosaurus.org/', tooltip: 'SIB Cellosaurus cell line knowledge base' };
    case 'ATCC':
      return { label: 'ATCC', url: curatedUrl || 'https://www.atcc.org/', tooltip: 'ATCC cell line characterisation' };
    case 'Pu2019':
    case 'Li2019':
      return {
        label: 'Li 2019',
        url: 'https://doi.org/10.1186/s13045-019-0761-2',
        tooltip: 'Li W et al., J Hematol Oncol 2019 — break-apart FISH (rearrangement shown; the partner locus was not determined)',
      };
    case 'Literature':
    case undefined:
    case null:
    case '':
      return { label: 'Literature', url: curatedUrl || null, tooltip: 'Curated from published karyotype / FISH data' };
    default:
      return { label: source, url: curatedUrl || null, tooltip: `Curated from ${source}` };
  }
}

/**
 * Database / literature annotation for a mutation. A dbSNP id alone is not counted:
 * without a matched normal it more often marks a germline polymorphism than a driver.
 */
export function hasLiterature(mut) {
  const hess = mut.hessDriver === true || mut.hessDriver === 'True';
  return !!(mut.civicId || mut.cosmicId || mut.clinvar || mut.civicDescription || hess);
}

/** Evidence tier used to rank potential drivers (higher = stronger). */
function evidenceScore(muts, role) {
  let score = 0;
  if (muts.some(m => m.hotspot)) score = Math.max(score, 4);
  if (muts.some(m => m.oncogeneHighImpact || m.tumorSuppressorHighImpact)) score = Math.max(score, 3);
  if (muts.some(m => isLikelyDriver(m, role))) score = Math.max(score, 2);
  if (muts.some(m => m.impact === 'HIGH')) score = Math.max(score, 1);
  return score;
}

/**
 * Derive key cytogenetic drivers for a cell line.
 * Returns { drivers: [...], fusions: [...] } — fusions are a separate category.
 *
 * @param {string} cellLineId
 * @param {Function} getMutationsForCellLine
 * @param {Function} _getCnvForCellLine  unused (kept for call compatibility)
 * @param {Function} getFusionsForCellLine
 * @param {Function} [getGeneRole]       gene → 'oncogene' | 'tsg' | 'both' | null
 * @returns {{ drivers: Array, fusions: Array }}
 */
export function getKeyDrivers(cellLineId, getMutationsForCellLine, _getCnvForCellLine, getFusionsForCellLine, getGeneRole = () => null) {
  const allMuts = getMutationsForCellLine(cellLineId) || [];
  const allFusions = getFusionsForCellLine ? getFusionsForCellLine(cellLineId) : [];

  // ── Fusions (separate category) ──
  const fusionEntries = [];
  const seen = new Set();

  allFusions.forEach(fu => {
    const left = fu.leftGene?.split(' ')[0] || '';
    const right = fu.rightGene?.split(' ')[0] || '';
    const fusionName = fu.fusionName || `${left}--${right}`;
    const leftIsIG = isIGLocus(left);
    const rightIsIG = isIGLocus(right);
    const igLocus = leftIsIG ? normalizeIG(left) : rightIsIG ? normalizeIG(right) : null;
    // A breakpoint next to a driver (e.g. CASC11 / PVT1 at 8q24) counts for that driver
    const partner = fu.locusGene || (leftIsIG ? right : rightIsIG ? left : null);
    const isIGTranslocation = !!(partner && igLocus);
    const isKnownPartner = RECURRENT_FUSION_PARTNERS.has(left) || RECURRENT_FUSION_PARTNERS.has(right);

    // Skip non-IG fusions between genes of no known significance (mostly noise)
    if (!isIGTranslocation && !isKnownPartner && !fu.locusGene) return;

    const gene = partner || (RECURRENT_FUSION_PARTNERS.has(left) ? left : right);
    // One entry per gene × partner, whatever the orientation or number of junctions
    const otherSide = igLocus || (gene === left ? right : left);
    const key = `${gene}|${otherSide}`;
    if (seen.has(key)) return;
    seen.add(key);

    const isRecurrent = isIGTranslocation && RECURRENT_FUSION_PARTNERS.has(gene);
    // The event comes from the curated record, else from the actual IG partner —
    // never from the gene's default entry (SU-DHL-8 MYC–IGL is t(8;22), not t(8;14))
    const event = fu.curatedEvent || (isIGTranslocation ? igTranslocationEvent(gene, igLocus) : null);
    const source = fu.source === 'curated' ? 'curated' : 'RNA-seq';
    const srcInfo = source === 'curated' ? curatedSourceInfo(fu.curatedSource, fu.curatedUrl) : null;

    const badges = [];
    if (isRecurrent) badges.push('Recurrent');
    if (event) badges.push(event);
    if (isIGTranslocation) badges.push(`${igLocus} partner`);
    if (!isIGTranslocation && isKnownPartner) badges.push('Structural');
    if (fu.locusGene) badges.push(`via ${leftIsIG ? right : left}`);
    badges.push(source === 'curated' ? srcInfo.label : 'RNA-seq');

    fusionEntries.push({
      gene,
      fusionName,
      leftGene: left,
      rightGene: right,
      igLocus,
      isRecurrent,
      cytoEvent: event,
      ffpm: fu.ffpm || 0,
      source,
      sourceLabel: srcInfo?.label || 'RNA-seq',
      sourceUrl: srcInfo?.url || null,
      sourceTooltip: srcInfo?.tooltip || null,
      curatedUrl: fu.curatedUrl || null,
      curatedSource: fu.curatedSource || null,
      cellosaurusUrl: fu.cellosaurusUrl || null,
      badges,
      category: 'fusion',
    });
  });

  // Recurrent first, then by expression of the fusion
  fusionEntries.sort((a, b) => {
    if (b.isRecurrent !== a.isRecurrent) return b.isRecurrent ? 1 : -1;
    return (b.ffpm || 0) - (a.ffpm || 0);
  });

  // ── SNV-based potential drivers ──
  const mutsByGene = {};
  allMuts.forEach(mut => {
    if (!isProteinAltering(mut)) return;
    (mutsByGene[mut.gene] = mutsByGene[mut.gene] || []).push(mut);
  });

  const drivers = [];
  Object.entries(mutsByGene).forEach(([gene, muts]) => {
    const role = getGeneRole(gene);
    const highImpact = muts.filter(m =>
      m.oncogeneHighImpact || m.tumorSuppressorHighImpact || m.hotspot ||
      m.impact === 'HIGH' || isLikelyDriver(m, role)
    );
    if (highImpact.length === 0) return;

    const badges = [];
    if (highImpact.some(m => m.oncogeneHighImpact) || role === 'oncogene') badges.push('Oncogene');
    if (highImpact.some(m => m.tumorSuppressorHighImpact) || role === 'tsg') badges.push('TSG');
    if (highImpact.some(m => m.hotspot)) badges.push('Hotspot');
    if (highImpact.some(m => mutationClass(m) === 'truncating' || mutationClass(m) === 'splice')) badges.push('Truncating');
    if (highImpact.some(m => m.source === 'Literature')) badges.push('Literature call');
    if (highImpact.some(m => m.source === 'DepMap (re-annotated)')) badges.push('Re-annotated');
    const literature = highImpact.some(hasLiterature);
    if (!literature) badges.push('No literature');

    drivers.push({
      gene,
      mutations: highImpact,
      badges,
      evidence: evidenceScore(highImpact, role),
      literature,
      category: 'driver',
    });
  });

  // Strongest evidence first; within a tier, annotated before un-annotated, then by name
  drivers.sort((a, b) =>
    (b.evidence - a.evidence) ||
    (Number(b.literature) - Number(a.literature)) ||
    a.gene.localeCompare(b.gene)
  );

  return { drivers, fusions: fusionEntries };
}

export { normalizeIG };
