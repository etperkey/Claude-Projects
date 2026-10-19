import { useMemo } from 'react';
import { useData } from '../context/DataContext';
import { useFilter } from '../context/FilterContext';
import FREEZER_INVENTORY from '../data/freezerInventory';
import { classifyCell, isAltered } from '../utils/cellClassification';

// Which overlay is active, if any (they are mutually exclusive).
export function activeOverlay(f) {
  if (f.showDrugSensitivity) return 'drug';
  if (f.showProteomics) return 'proteomics';
  if (f.showExpression) return 'expression';
  if (f.showCRISPR) return 'crispr';
  if (f.showRNAi) return 'rnai';
  return null;
}

/**
 * Overlay value used for sorting, oriented so that a SMALLER number = "more extreme
 * in the interesting direction" (most dependent, most sensitive, highest expression).
 * Missing values return null and always sort last.
 */
function overlaySortKey(data, overlay, cellLineId, gene, selectedDrug) {
  switch (overlay) {
    case 'crispr': return data.getCrisprEffect(cellLineId, gene);           // more negative = more dependent
    case 'rnai': return data.getRnaiEffect(cellLineId, gene);
    case 'drug': return selectedDrug ? data.getDrugSensitivity(cellLineId, selectedDrug.i) : null;  // more negative = more sensitive
    case 'expression': {
      const v = data.getExpression(cellLineId, gene);
      return v === null ? null : -v;                                       // highest first
    }
    case 'proteomics': {
      const v = data.getProteomics(cellLineId, gene);
      return v === null ? null : -v;
    }
    default: return null;
  }
}

/**
 * The cell lines currently shown, in display order. The grid, the legend counts and
 * every export use this one hook, so what is exported is what is on screen.
 */
export default function useVisibleLines() {
  const data = useData();
  const filter = useFilter();
  const { cellLines, isProfiled, getMutations, getCnv, getFusionEntries, getGeneRole, getMutationCount,
    hasCrisprData, hasRnaiData, hasExpressionData, hasProteomicsData, hasDrugData } = data;
  const { selectedSubtypes, hiddenCellLines, filterFreezerOnly, sortBy, sortGene, sortDirection,
    showCNV, selectedDrug } = filter;
  const overlay = activeOverlay(filter);

  return useMemo(() => {
    let lines = [...cellLines];

    if (selectedSubtypes.length > 0) lines = lines.filter(cl => selectedSubtypes.includes(cl.subtype));
    if (hiddenCellLines.size > 0) lines = lines.filter(cl => !hiddenCellLines.has(cl.id));
    if (filterFreezerOnly) lines = lines.filter(cl => FREEZER_INVENTORY[cl.name]);

    // With an overlay on, show only the lines that assay covered.
    // The drug overlay only filters once a drug has been chosen.
    if (overlay === 'crispr') lines = lines.filter(cl => hasCrisprData(cl.id));
    else if (overlay === 'rnai') lines = lines.filter(cl => hasRnaiData(cl.id));
    else if (overlay === 'expression') lines = lines.filter(cl => hasExpressionData(cl.id));
    else if (overlay === 'proteomics') lines = lines.filter(cl => hasProteomicsData(cl.id));
    else if (overlay === 'drug' && selectedDrug) lines = lines.filter(cl => hasDrugData(cl.id));

    const bySubtype = (a, b) => a.subtype.localeCompare(b.subtype) || a.name.localeCompare(b.name);
    const dir = sortDirection === 'asc' ? -1 : 1;  // 'desc' (the default for gene sorts) = altered / most extreme first

    if (sortBy === 'subtype') {
      lines.sort((a, b) => (sortDirection === 'desc' ? -1 : 1) * bySubtype(a, b));
    } else if (sortBy === 'mutationCount') {
      lines.sort((a, b) => {
        // Lines without mutation data go last whatever the direction
        const pa = isProfiled('mutations', a.id), pb = isProfiled('mutations', b.id);
        if (pa !== pb) return pa ? -1 : 1;
        const diff = getMutationCount(b.id) - getMutationCount(a.id);
        return diff !== 0 ? dir * diff : bySubtype(a, b);
      });
    } else if (sortBy === 'gene' && sortGene) {
      const role = getGeneRole(sortGene);
      const keyOf = (cl) => {
        const cls = classifyCell({
          mutations: getMutations(cl.id, sortGene),
          cnv: getCnv(cl.id, sortGene),
          fusions: getFusionEntries(cl.id, sortGene),
          mutProfiled: isProfiled('mutations', cl.id),
          cnvProfiled: isProfiled('cnv', cl.id),
          role,
        });
        return {
          profiled: cls.mutProfiled || cls.cnvProfiled || cls.hasMutation || cls.hasFusion,
          altered: isAltered(cls, { includeCNV: showCNV }) ? 1 : 0,
          nMut: cls.coding.length,
          overlay: overlay ? overlaySortKey(data, overlay, cl.id, sortGene, selectedDrug) : null,
        };
      };
      const keys = new Map(lines.map(cl => [cl.id, keyOf(cl)]));
      lines.sort((a, b) => {
        const ka = keys.get(a.id), kb = keys.get(b.id);
        if (ka.profiled !== kb.profiled) return ka.profiled ? -1 : 1;  // unprofiled always last
        if (ka.altered !== kb.altered) return dir * (kb.altered - ka.altered);
        if (ka.nMut !== kb.nMut) return dir * (kb.nMut - ka.nMut);
        if (overlay) {
          if ((ka.overlay === null) !== (kb.overlay === null)) return ka.overlay === null ? 1 : -1;  // missing last
          if (ka.overlay !== null && Math.abs(ka.overlay - kb.overlay) > 1e-9) return dir * (ka.overlay - kb.overlay);
        }
        return bySubtype(a, b);
      });
    } else if (sortBy === 'overlay' && overlay) {
      // Sort purely by the overlay value of the sort gene (or the drug, which is per line)
      lines.sort((a, b) => {
        const va = overlaySortKey(data, overlay, a.id, sortGene, selectedDrug);
        const vb = overlaySortKey(data, overlay, b.id, sortGene, selectedDrug);
        if ((va === null) !== (vb === null)) return va === null ? 1 : -1;
        if (va !== null && Math.abs(va - vb) > 1e-9) return dir * (va - vb);
        return bySubtype(a, b);
      });
    }

    return lines;
  }, [cellLines, selectedSubtypes, hiddenCellLines, filterFreezerOnly, overlay, selectedDrug, sortBy, sortGene,
    sortDirection, showCNV, isProfiled, getMutations, getCnv, getFusionEntries, getGeneRole, getMutationCount,
    hasCrisprData, hasRnaiData, hasExpressionData, hasProteomicsData, hasDrugData, data]);
}
