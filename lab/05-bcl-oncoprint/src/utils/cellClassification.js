// Single source of truth for how one (cell line × gene) cell is classified.
// The grid, the detail modal, the context menu, the legend and the CSV export all
// call these functions, so they cannot drift apart. See DATA_CONTRACT.md.

// Most severe first: a cell with several variants is drawn in the colour of the
// most severe one.
export const MUT_CLASS_ORDER = ['truncating', 'splice', 'inframe', 'missense', 'other'];

export const MUT_CLASS_LABELS = {
  truncating: 'Truncating (nonsense, frameshift, start/stop loss)',
  splice: 'Splice site',
  inframe: 'In-frame indel',
  missense: 'Missense',
  other: 'Other protein-altering',
  synonymous: 'Synonymous (not drawn)',
};

const IG_PREFIXES = ['IGH', 'IGK', 'IGL'];

/** VEP-consequence-based class of one mutation record. */
export function mutationClass(m) {
  const c = (m?.consequence || '').toLowerCase();
  if (c) {
    if (/frameshift|stop_gained|start_lost|stop_lost/.test(c)) return 'truncating';
    if (/splice_(donor|acceptor)/.test(c)) return 'splice';
    if (/inframe|protein_altering/.test(c)) return 'inframe';
    if (/missense/.test(c)) return 'missense';
    if (/synonymous/.test(c)) return 'synonymous';
    return 'other';
  }
  // Records without a consequence (should not occur from v0.5 on)
  if (m?.impact === 'HIGH') return 'truncating';
  if (m?.impact === 'LOW') return 'synonymous';
  return 'missense';
}

/** True for variants that change the protein (everything except synonymous). */
export function isProteinAltering(m) {
  return mutationClass(m) !== 'synonymous';
}

/**
 * "Likely driver" in the cBioPortal sense: a recurrent hotspot, a DepMap
 * oncogene/TSG high-impact flag, or a truncating/splice variant in a known tumour
 * suppressor. Everything else is a VUS (drawn in the lighter shade).
 */
export function isLikelyDriver(m, role) {
  if (!m) return false;
  if (m.hotspot || m.oncogeneHighImpact || m.tumorSuppressorHighImpact) return true;
  const cls = mutationClass(m);
  return (cls === 'truncating' || cls === 'splice') && (role === 'tsg' || role === 'both');
}

/** Colour for a mutation class from genes.json `mutationColors`. */
export function mutationColor(cls, driver, palette = {}) {
  const base = cls === 'other' ? 'missense' : cls;
  const key = driver ? base : `${base}Vus`;
  return palette[key] || palette[base] || '#008000';
}

/** Normalise IG locus names (IGH@, IGH@-ext, IGHV3-23 …) to IGH / IGK / IGL. */
export function normalizeIG(gene) {
  if (!gene) return gene;
  const g = gene.split(' ')[0];
  const hit = IG_PREFIXES.find(p => g.startsWith(p));
  return hit || g;
}

export function isIGLocus(gene) {
  return IG_PREFIXES.includes(normalizeIG(gene));
}

/**
 * Index fusions by "cellLineId|gene". Each entry:
 *   { partner, igLocus, source, event, fusionName, record }
 * For an IG fusion only the non-IG gene is marked. Fusions whose breakpoint lies
 * next to a driver (e.g. CASC11/PVT1 at 8q24) also mark `record.locusGene`.
 */
export function buildFusionIndex(fusionsByLine) {
  const index = new Map();
  const add = (lineId, gene, entry) => {
    if (!gene) return;
    const key = `${lineId}|${gene}`;
    const list = index.get(key);
    if (list) {
      if (!list.some(e => e.fusionName === entry.fusionName && e.partner === entry.partner)) list.push(entry);
    } else {
      index.set(key, [entry]);
    }
  };
  Object.entries(fusionsByLine || {}).forEach(([lineId, list]) => {
    (list || []).forEach(fu => {
      const left = (fu.leftGene || '').split(' ')[0];
      const right = (fu.rightGene || '').split(' ')[0];
      const leftIG = isIGLocus(left);
      const rightIG = isIGLocus(right);
      const source = fu.source === 'curated' ? 'curated' : 'RNA-seq';
      const base = { source, event: fu.curatedEvent || null, fusionName: fu.fusionName || `${left}--${right}`, record: fu };
      if (leftIG && !rightIG) {
        add(lineId, right, { ...base, partner: normalizeIG(left), igLocus: normalizeIG(left) });
      } else if (rightIG && !leftIG) {
        add(lineId, left, { ...base, partner: normalizeIG(right), igLocus: normalizeIG(right) });
      } else {
        add(lineId, left, { ...base, partner: right, igLocus: null });
        add(lineId, right, { ...base, partner: left, igLocus: null });
      }
      if (fu.locusGene) {
        const partner = leftIG ? normalizeIG(left) : rightIG ? normalizeIG(right) : `${left}/${right}`;
        add(lineId, fu.locusGene, { ...base, partner, igLocus: leftIG ? normalizeIG(left) : rightIG ? normalizeIG(right) : null, viaNeighbour: true });
      }
    });
  });
  return index;
}

/** Short human-readable description of a fusion-index entry. */
export function describeFusionEntry(e) {
  const via = e.viaNeighbour ? ` (breakpoint in ${e.fusionName})` : '';
  const ev = e.event ? ` ${e.event}` : '';
  return `${e.partner}${ev} — ${e.source === 'curated' ? 'literature' : 'RNA-seq'}${via}`;
}

/**
 * Classify one cell.
 * @param {object} p
 * @param {Array}  p.mutations      mutation records for this line × gene (may include curated ones)
 * @param {object} p.cnv            { copyRatio, status } or null
 * @param {Array}  p.fusions        fusion-index entries for this line × gene
 * @param {boolean} p.mutProfiled   line is in manifest.profiled.mutations
 * @param {boolean} p.cnvProfiled   line is in manifest.profiled.cnv
 * @param {boolean} p.fusionProfiled line is in manifest.profiled.fusions
 * @param {string|null} p.role      'oncogene' | 'tsg' | 'both' | null
 */
export function classifyCell({ mutations = [], cnv = null, fusions = [], mutProfiled = true, cnvProfiled = true, fusionProfiled = true, role = null }) {
  const coding = mutations.filter(isProteinAltering);
  const synonymous = mutations.filter(m => !isProteinAltering(m));
  const classes = coding.map(mutationClass);
  const topClass = MUT_CLASS_ORDER.find(c => classes.includes(c)) || null;
  const driver = coding.some(m => isLikelyDriver(m, role));
  // Colour by the most severe class; within it, driver shade if any variant of that class is a driver
  const topDriver = topClass ? coding.some(m => mutationClass(m) === topClass && isLikelyDriver(m, role)) : false;
  const cnvStatus = cnvProfiled && cnv ? cnv.status : null;
  const cnvLoss = cnvStatus === 'het_loss' || cnvStatus === 'hom_del';
  const highVAF = coding.some(m => typeof m.af === 'number' && m.af >= 0.85);
  const biallelic = coding.length > 0 && (cnvLoss || highVAF);
  const curatedOnly = coding.length > 0 && coding.every(m => m.source === 'Literature');
  return {
    mutProfiled,
    cnvProfiled,
    fusionProfiled,
    notProfiled: !mutProfiled && !cnvProfiled,
    coding,
    synonymous,
    hasMutation: coding.length > 0,
    topClass,
    topDriver,
    driver,
    multiple: coding.length > 1,
    curatedOnly,
    cnvStatus,
    cnvAltered: !!cnvStatus && cnvStatus !== 'neutral',
    cnvLoss,
    highVAF,
    biallelic,
    // Wording matters: a homozygous activating mutation is not "inactivation"
    biallelicLabel: role === 'oncogene'
      ? 'Homozygous or LOH (VAF ≥ 0.85 or copy loss)'
      : 'Likely biallelic inactivation (VAF ≥ 0.85 or copy loss)',
    hasFusion: fusions.length > 0,
    fusions,
  };
}

/** True if the cell carries any alteration that is drawn (mutation, fusion, CNV when shown). */
export function isAltered(cls, { includeCNV = false } = {}) {
  return cls.hasMutation || cls.hasFusion || (includeCNV && cls.cnvAltered);
}
