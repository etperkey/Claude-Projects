import React, { useMemo, useEffect, useRef, useId } from 'react';
import { useData } from '../../context/DataContext';
import { useFilter } from '../../context/FilterContext';
import { getCytogeneticInfo, getCnvConcordance } from '../../data/cytogeneticMap';
import { classifyCell, mutationClass, isLikelyDriver, MUT_CLASS_LABELS } from '../../utils/cellClassification';
import { igTranslocationEvent, curatedSourceInfo } from '../../utils/driverUtils';
import {
  variantLinks, geneLinks, referenceUrl, depmapCellLineUrl, depmapGeneUrl, isDepMapId, doiUrl,
} from '../../utils/externalLinks';
import './MutationDetailModal.css';

const OVERLAY_KEYS = ['crispr', 'rnai', 'expression', 'proteomics', 'drug'];

const SUBTYPE_LABELS = {
  DLBCL_GCB: 'DLBCL, germinal-centre B-cell type',
  DLBCL_ABC: 'DLBCL, activated B-cell type',
  Burkitt: 'Burkitt lymphoma',
  MCL: 'Mantle cell lymphoma',
  FL: 'Follicular lymphoma',
  CLL: 'Chronic lymphocytic leukaemia',
  PEL: 'Primary effusion lymphoma',
  MZL: 'Marginal zone lymphoma',
  PMBL: 'Primary mediastinal B-cell lymphoma',
  Other: 'Other / unclassified B-cell lymphoma',
};

const ROLE_LABELS = { oncogene: 'Oncogene', tsg: 'Tumour suppressor', both: 'Oncogene / TSG' };

const LYMPHGEN_DOI = '10.1016/j.ccell.2020.03.015';
const LGSIG_DOI = '10.1200/JCO-26-00451';

const fmtSigned = (v, d = 3) => `${v > 0 ? '+' : ''}${v.toFixed(d)}`;

/** VEP consequence terms → readable text ("missense_variant&splice_region_variant" → "missense, splice region"). */
function formatConsequence(mut) {
  const c = mut.consequence || '';
  if (c) {
    const parts = c.split(/[,&]/).map(part => {
      const name = part.includes('|') ? part.slice(part.indexOf('|') + 1) : part;
      return name.replace(/_variant$/, '').replace(/_/g, ' ').trim();
    });
    const result = [...new Set(parts)].filter(Boolean).join(', ');
    if (result) return result;
  }
  return MUT_CLASS_LABELS[mutationClass(mut)] || 'Unknown';
}

const IMPACT_COLORS = { HIGH: '#b91c1c', MODERATE: '#b45309', LOW: '#1d4ed8', MODIFIER: '#475569' };

const CNV_LABELS = {
  amp: 'Amplification',
  gain: 'Copy gain',
  het_loss: 'Heterozygous loss',
  hom_del: 'Homozygous (deep) deletion',
  neutral: 'Neutral',
};

/**
 * Dependency call following DepMap conventions. Chronos and DEMETER2 are both scaled
 * so that −1 is the median effect of common-essential genes.
 */
function dependencyCall(effect, prob, kind) {
  const what = kind === 'rnai' ? 'Knockdown' : 'Knockout';
  if (effect !== null && effect <= -1) {
    return { label: 'Strong dependency', color: '#991b1b', text: `${what} reduces growth about as much as for a typical common-essential gene (effect ≤ −1).` };
  }
  if ((effect !== null && effect <= -0.5) || (prob !== null && prob > 0.5)) {
    return { label: 'Dependency', color: '#dc2626', text: `${what} reduces growth (effect ≤ −0.5 or probability of dependency > 0.5).` };
  }
  if (effect !== null && effect > 0.3) {
    return { label: 'Growth increase (TSG-like)', color: '#1d4ed8', text: `${what} increases growth (effect > +0.3), as expected for a tumour suppressor.` };
  }
  return { label: 'No clear effect', color: '#64748b', text: `${what} has no clear effect on growth (effect between −0.5 and +0.3).` };
}

function NotProfiled({ children }) {
  return <p className="no-data-note not-profiled">{children}</p>;
}

function ExternalLink({ href, title, children }) {
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="db-link" title={title}>
      {children}
    </a>
  );
}

function References({ refs }) {
  if (!refs || refs.length === 0) return null;
  return (
    <span className="ref-list">
      {refs.map((r, i) => {
        const url = referenceUrl(r);
        const label = r.label || (r.pmid ? `PMID ${r.pmid}` : r.doi ? `doi:${r.doi}` : 'Reference');
        return url
          ? <a key={i} href={url} target="_blank" rel="noopener noreferrer" className="db-link">{label} ↗</a>
          : <span key={i} className="db-link static">{label}</span>;
      })}
    </span>
  );
}

function MutationDetailModal() {
  const data = useData();
  const {
    cellLines, genes, getMutations, getCnv, getFusionEntries, getGeneCategory, getCategoryColor,
    getCrisprDep, getCrisprEffect, getRnaiEffect, getRnaiDep, getExpression, getProteomics,
    getDrugSensitivity, getDrugsForGene, getTopSensitiveDrugs, getLymphgenSubtype,
    isProfiled, getGeneRole, requestOverlay, overlayStatus, overlayMeta, cnvMeta,
  } = data;
  const { selectedCell, closeCellDetail, selectedPanels, showDrugSensitivity, selectedDrug } = useFilter();

  const titleId = useId();
  const dialogRef = useRef(null);
  const returnFocusRef = useRef(null);

  const cellLine = useMemo(
    () => (selectedCell ? cellLines.find(cl => cl.id === selectedCell.cellLineId) : null),
    [cellLines, selectedCell]
  );

  const gene = selectedCell?.gene;
  const lineId = selectedCell?.cellLineId;
  const role = gene ? getGeneRole(gene) : null;

  const mutations = useMemo(() => (selectedCell ? getMutations(lineId, gene) : []), [selectedCell, getMutations, lineId, gene]);
  const cnvData = useMemo(() => (selectedCell ? getCnv(lineId, gene) : null), [selectedCell, getCnv, lineId, gene]);
  const fusionEntries = useMemo(() => (selectedCell ? getFusionEntries(lineId, gene) : []), [selectedCell, getFusionEntries, lineId, gene]);

  const profiled = useMemo(() => {
    if (!selectedCell) return {};
    const out = {};
    ['mutations', 'cnv', 'fusions', ...OVERLAY_KEYS].forEach(k => { out[k] = isProfiled(k, lineId); });
    return out;
  }, [selectedCell, isProfiled, lineId]);

  const cls = useMemo(() => classifyCell({
    mutations,
    cnv: cnvData,
    fusions: fusionEntries,
    mutProfiled: !!profiled.mutations,
    cnvProfiled: !!profiled.cnv,
    fusionProfiled: !!profiled.fusions,
    role,
  }), [mutations, cnvData, fusionEntries, profiled, role]);

  // First panel that files this gene under a named category
  const geneCategory = useMemo(() => {
    if (!selectedCell) return null;
    for (const panelId of selectedPanels) {
      const cat = getGeneCategory(panelId, gene);
      if (cat && cat !== 'other') return cat;
    }
    return null;
  }, [selectedCell, getGeneCategory, selectedPanels, gene]);

  // The detail view shows every assay, so fetch any overlay files not yet loaded
  useEffect(() => {
    if (selectedCell) OVERLAY_KEYS.forEach(k => requestOverlay(k));
  }, [selectedCell, requestOverlay]);

  // Dialog behaviour: focus moves in on open, Esc closes, Tab stays inside, focus returns on close
  useEffect(() => {
    if (!selectedCell) return undefined;
    returnFocusRef.current = document.activeElement;
    const node = dialogRef.current;
    if (node) node.focus();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeCellDetail();
        return;
      }
      if (e.key === 'Tab' && node) {
        const focusable = node.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])');
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === node)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const back = returnFocusRef.current;
      if (back && typeof back.focus === 'function' && document.contains(back)) back.focus();
    };
  }, [selectedCell, closeCellDetail]);

  if (!selectedCell || !cellLine) return null;

  const inDepMap = cellLine.inDepMap !== false && isDepMapId(cellLine.id);
  const firstMut = mutations[0] || {};
  const cyto = getCytogeneticInfo(gene);
  const loadingOverlay = (k) => overlayStatus[k] === 'loading' || (overlayStatus[k] === undefined && !data.overlayMeta(k));
  const overlayError = (k) => overlayStatus[k] === 'error';
  const subtypeColor = genes.subtypeColors?.[cellLine.subtype] || genes.subtypeColors?.Other || '#64748b';
  const sameDonorNames = (cellLine.sameDonorAs || [])
    .map(id => cellLines.find(cl => cl.id === id)?.name || id);

  const notInDepMapText = `${cellLine.name} is not a DepMap model (placeholder id ${cellLine.id}), so DepMap has no data for it.`;

  // ── Summary line for the cell ──
  const summaryParts = [];
  if (cls.hasMutation) {
    summaryParts.push(`${MUT_CLASS_LABELS[cls.topClass]}${cls.topDriver ? ' — likely driver' : ' — variant of unknown significance'}`);
  }
  if (cls.hasFusion) summaryParts.push('Fusion / rearrangement');
  if (cls.cnvAltered) summaryParts.push(CNV_LABELS[cls.cnvStatus]);
  let summaryText;
  if (summaryParts.length > 0) summaryText = summaryParts.join(' · ');
  else if (!cls.mutProfiled && !cls.cnvProfiled) summaryText = 'Not profiled: DepMap has no mutation or copy-number data for this line.';
  else if (!cls.mutProfiled) summaryText = 'No copy-number change; mutations not profiled.';
  else if (!cls.cnvProfiled) summaryText = 'No protein-altering mutation detected; copy number not profiled.';
  else summaryText = 'No protein-altering mutation, fusion or copy-number change detected.';

  const chip = (label, on, title) => (
    <span className={`profile-chip ${on ? 'on' : 'off'}`} title={title}>
      {label}: {on ? 'profiled' : 'not profiled'}
    </span>
  );

  return (
    <div className="modal-overlay" onClick={closeCellDetail}>
      <div
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        ref={dialogRef}
        onClick={e => e.stopPropagation()}
      >
        <button className="modal-close" onClick={closeCellDetail} aria-label="Close details">×</button>

        <div className="modal-header">
          <div className="header-main">
            <h2 id={titleId}>{gene} <span className="sr-only">in {cellLine.name}</span></h2>
            {geneCategory && (
              <span className="category-badge" style={{ backgroundColor: getCategoryColor(geneCategory) }}>
                {geneCategory.replace(/_/g, ' ')}
              </span>
            )}
            {role && <span className="role-badge" title="Curated gene role used for driver calls">{ROLE_LABELS[role] || role}</span>}
          </div>
          <div className="header-sub">
            <span className="cell-line-name">{cellLine.name}</span>
            <span className="subtype-badge" style={{ backgroundColor: subtypeColor }} title={SUBTYPE_LABELS[cellLine.subtype] || cellLine.subtype}>
              {cellLine.subtype.replace('_', ' ')}
            </span>
            {cellLine.who5 && <span className="who5-badge" title="WHO-HAEM5 entity">{cellLine.who5}</span>}
          </div>
          {cyto && <div className="header-cytoband">{cyto.cytoband}</div>}
        </div>

        {/* What was measured for this line */}
        <div className="section profile-section" aria-label="Profiling status">
          <p className={`cell-summary ${cls.notProfiled ? 'not-profiled' : ''}`}>{summaryText}</p>
          <div className="profile-chips">
            {chip('Mutations', profiled.mutations, 'DepMap whole-exome / whole-genome calls')}
            {chip('Copy number', profiled.cnv, 'DepMap gene-level copy number (WGS, or 24Q4 where there is no WGS)')}
            {chip('Fusions', profiled.fusions, 'DepMap RNA-seq fusion calls (plus curated karyotype / FISH)')}
            {chip('Expression', profiled.expression, 'DepMap RNA-seq')}
            {chip('CRISPR', profiled.crispr, 'DepMap Chronos')}
            {chip('RNAi', profiled.rnai, 'DEMETER2')}
            {chip('Proteomics', profiled.proteomics, 'ProCan-DepMapSanger')}
            {chip('Drugs', profiled.drug, 'PRISM Repurposing 24Q2')}
          </div>
        </div>

        {cellLine.notes && (
          <div className="section note-section">
            <p><strong>Note:</strong> {cellLine.notes}</p>
            {cellLine.references?.length > 0 && <p className="note-refs">Sources: <References refs={cellLine.references} /></p>}
          </div>
        )}

        {sameDonorNames.length > 0 && (
          <div className="section note-section">
            <p>
              <strong>Same donor:</strong> {cellLine.name} comes from the same individual as {sameDonorNames.join(', ')}.
              They are not independent models; count them once in comparisons.
            </p>
          </div>
        )}

        {/* Gene-level database links */}
        <div className="section gene-links-section">
          <h3>Gene Resources</h3>
          <div className="db-links gene-links">
            {geneLinks(gene, firstMut.entrezGeneId).map((link, idx) => (
              <ExternalLink key={idx} href={link.url} title={link.description}>{link.name} ↗</ExternalLink>
            ))}
          </div>
        </div>

        {/* Fusions */}
        <div className="section fusions-section">
          <h3>Fusions / Translocations{fusionEntries.length > 0 ? ` (${fusionEntries.length})` : ''}</h3>
          {fusionEntries.length === 0 && (
            profiled.fusions
              ? <p className="no-data-note">No fusion involving {gene} was detected. RNA-seq misses many IG translocations (breakpoints outside transcripts), so "not detected" is not proof of absence.</p>
              : <NotProfiled>{inDepMap ? 'Not profiled: no DepMap RNA-seq for this line, so fusions were not called.' : notInDepMapText}</NotProfiled>
          )}
          {fusionEntries.map((entry, idx) => {
            const fu = entry.record || {};
            const isCurated = entry.source === 'curated';
            const srcInfo = isCurated ? curatedSourceInfo(fu.curatedSource, fu.curatedUrl) : null;
            const event = fu.curatedEvent || (entry.igLocus ? igTranslocationEvent(gene, entry.igLocus) : null);
            return (
              <div key={idx} className="mutation-card">
                <div className="mutation-main">
                  <span className="protein-change">{entry.fusionName}</span>
                  <div className="badges">
                    <span className="impact-badge fusion">Fusion</span>
                    {isCurated
                      ? <span className="driver-badge tsg" title={srcInfo.tooltip}>{srcInfo.label}</span>
                      : <span className="driver-badge oncogene">RNA-seq</span>}
                  </div>
                </div>
                <div className="mutation-details">
                  <div className="detail-row">
                    <span className="label">Partner:</span>
                    <span className="value" style={{ fontWeight: 600 }}>{entry.partner}</span>
                  </div>
                  {entry.viaNeighbour && (
                    <div className="detail-row">
                      <span className="label">Breakpoint:</span>
                      <span className="value">In {entry.fusionName.split('--').find(g => g !== entry.partner && !g.startsWith('IG')) || 'a neighbouring gene'}, next to {gene}; counted as a {gene}-locus rearrangement.</span>
                    </div>
                  )}
                  {event && (
                    <div className="detail-row">
                      <span className="label">Cytogenetic event:</span>
                      <span className="value mono">{event}</span>
                    </div>
                  )}
                  <div className="detail-row">
                    <span className="label">Detection:</span>
                    <span className="value">{isCurated ? `Curated (${srcInfo.label})` : 'RNA-seq (DepMap fusion calls)'}</span>
                  </div>
                  {fu.ffpm > 0 && (
                    <div className="detail-row">
                      <span className="label">FFPM:</span>
                      <span className="value mono">{fu.ffpm.toFixed(4)}</span>
                    </div>
                  )}
                  {fu.leftBreakpoint && (
                    <div className="detail-row">
                      <span className="label">Breakpoints:</span>
                      <span className="value mono">{fu.leftBreakpoint} — {fu.rightBreakpoint}</span>
                    </div>
                  )}
                  {fu.junctionReadCount !== undefined && (
                    <div className="detail-row">
                      <span className="label">Evidence:</span>
                      <span className="value">{fu.junctionReadCount} junction reads, {fu.spanningFragCount} spanning fragments</span>
                    </div>
                  )}
                  {fu.annotationNote && (
                    <div className="detail-row">
                      <span className="label">Note:</span>
                      <span className="value">{fu.annotationNote}</span>
                    </div>
                  )}
                </div>
                <div className="mutation-links">
                  <span className="links-label">Source:</span>
                  <div className="db-links">
                    {isCurated
                      ? <ExternalLink href={srcInfo.url} title={srcInfo.tooltip}>{srcInfo.label} ↗</ExternalLink>
                      : <ExternalLink href={depmapCellLineUrl(cellLine.id)} title="DepMap cell line page">DepMap ↗</ExternalLink>}
                    {fu.references && <References refs={fu.references} />}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Mutations */}
        <div className="section mutations-section">
          <h3>Mutations{cls.coding.length > 0 ? ` (${cls.coding.length})` : ''}</h3>
          {!cls.mutProfiled && (
            <NotProfiled>
              {inDepMap
                ? 'Not profiled: DepMap has no mutation calls for this line.'
                : notInDepMapText}
              {cls.coding.length > 0 && ' The variants below come from the literature, not from DepMap.'}
            </NotProfiled>
          )}
          {cls.mutProfiled && cls.coding.length === 0 && (
            <p className="no-data-note">No protein-altering mutation detected in {gene} (DepMap WES/WGS).</p>
          )}
          {cls.coding.length > 0 && (
            <div className="mutations-list">
              {cls.coding.map((mut, idx) => {
                const mclass = mutationClass(mut);
                const driver = isLikelyDriver(mut, role);
                return (
                  <div key={idx} className="mutation-card">
                    <div className="mutation-main">
                      <span className="protein-change">{mut.proteinChange || mut.dnaChange || 'N/A'}</span>
                      <div className="badges">
                        <span className={`class-badge ${mclass}`} title={MUT_CLASS_LABELS[mclass]}>
                          {mclass}{driver ? '' : ' (VUS)'}
                        </span>
                        {mut.impact && (
                          <span className="impact-badge" style={{ backgroundColor: IMPACT_COLORS[mut.impact] || '#475569' }} title="VEP impact">
                            {mut.impact}
                          </span>
                        )}
                        {mut.hotspot && <span className="hotspot-badge" title="Recurrent cancer hotspot">Hotspot</span>}
                        {mut.oncogeneHighImpact && <span className="driver-badge oncogene" title="DepMap oncogene high-impact flag">Oncogene</span>}
                        {mut.tumorSuppressorHighImpact && <span className="driver-badge tsg" title="DepMap tumour-suppressor high-impact flag">TSG</span>}
                        {mut.likelyLoF && mclass !== 'missense' && <span className="lof-badge">LoF</span>}
                        {mut.source && <span className="source-badge" title={mut.annotationNote || mut.source}>{mut.source}</span>}
                      </div>
                    </div>

                    <div className="mutation-details">
                      {mut.annotationNote && (
                        <div className="detail-row annotation-row">
                          <span className="label">Annotation:</span>
                          <span className="value">{mut.annotationNote}</span>
                        </div>
                      )}
                      {mut.references?.length > 0 && (
                        <div className="detail-row">
                          <span className="label">References:</span>
                          <span className="value"><References refs={mut.references} /></span>
                        </div>
                      )}
                      <div className="detail-row">
                        <span className="label">Consequence:</span>
                        <span className="value">{formatConsequence(mut)}</span>
                      </div>
                      {mut.variantType && (
                        <div className="detail-row">
                          <span className="label">Variant type:</span>
                          <span className="value">{mut.variantType}</span>
                        </div>
                      )}
                      {typeof mut.af === 'number' && mut.af > 0 && (
                        <div className="detail-row">
                          <span className="label">VAF:</span>
                          <span className={`value ${mut.af >= 0.85 ? 'high-vaf' : ''}`}>
                            {(mut.af * 100).toFixed(1)}%
                            {mut.af >= 0.85 && ' (≥ 85%: no wild-type allele detected)'}
                          </span>
                        </div>
                      )}
                      {mut.sift && (
                        <div className="detail-row">
                          <span className="label">SIFT:</span>
                          <span className={`value prediction ${mut.sift.includes('deleterious') ? 'damaging' : ''}`}>{mut.sift}</span>
                        </div>
                      )}
                      {mut.polyphen && (
                        <div className="detail-row">
                          <span className="label">PolyPhen:</span>
                          <span className={`value prediction ${mut.polyphen.includes('damaging') ? 'damaging' : ''}`}>{mut.polyphen}</span>
                        </div>
                      )}
                      {mut.revel && parseFloat(mut.revel) > 0 && (
                        <div className="detail-row">
                          <span className="label">REVEL:</span>
                          <span className={`value prediction ${parseFloat(mut.revel) > 0.5 ? 'damaging' : ''}`}>{parseFloat(mut.revel).toFixed(3)}</span>
                        </div>
                      )}
                      {mut.clinvar && (
                        <div className="detail-row">
                          <span className="label">ClinVar:</span>
                          <span className="value clinvar">{mut.clinvar}</span>
                        </div>
                      )}
                      {mut.civicDescription && (
                        <div className="detail-row civic-row">
                          <span className="label">CIViC:</span>
                          <span className="value civic-description">{mut.civicDescription}</span>
                        </div>
                      )}
                    </div>

                    {(() => {
                      const links = variantLinks(mut);
                      return links.length > 0 && (
                        <div className="mutation-links">
                          <span className="links-label">Links:</span>
                          <div className="db-links">
                            {links.map((link, li) => (
                              <ExternalLink key={li} href={link.url} title={link.description}>{link.name}</ExternalLink>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          )}
          {cls.synonymous.length > 0 && (
            <p className="no-data-note">
              Also {cls.synonymous.length} synonymous variant{cls.synonymous.length > 1 ? 's' : ''} ({cls.synonymous.map(m => m.proteinChange || m.dnaChange).join(', ')}), not drawn on the grid.
            </p>
          )}
        </div>

        {/* Biallelic / homozygous evidence */}
        {cls.biallelic && (() => {
          const reasons = [];
          if (cls.cnvLoss) reasons.push(`copy-number ${cls.cnvStatus === 'hom_del' ? 'deep deletion' : 'loss'}`);
          if (cls.highVAF) reasons.push(`VAF ${(Math.max(...cls.coding.map(m => m.af || 0)) * 100).toFixed(0)}%`);
          const isOnc = role === 'oncogene';
          return (
            <div className="biallelic-indicator">
              <span className="biallelic-badge">{cls.biallelicLabel.split(' (')[0]}</span>
              <p>
                Evidence: {reasons.join(' and ')}. In a clonal cell line a heterozygous mutation sits near 50% VAF,
                so ≥ 85% (or a mutation with copy loss) means no wild-type allele remains.
                {isOnc ? ' For an activating mutation this means homozygosity or loss of heterozygosity, not inactivation.' : ''}
              </p>
            </div>
          );
        })()}

        {/* Copy number */}
        <div className="section cnv-section">
          <h3>Copy Number</h3>
          {!cls.cnvProfiled && (
            <NotProfiled>{inDepMap ? 'Not profiled: DepMap has no copy-number data for this line.' : notInDepMapText}</NotProfiled>
          )}
          {cls.cnvProfiled && !cnvData && <p className="no-data-note">No copy-number value for {gene} in this line.</p>}
          {cls.cnvProfiled && cnvData && typeof cnvData.copyRatio === 'number' && (() => {
            const color = genes.cnvColors?.[cnvData.status] || '#64748b';
            const concordance = cyto?.event ? getCnvConcordance(cnvData.status, cyto) : null;
            const thresholds = cnvMeta?.thresholds;
            return (
              <>
                <div className="cnv-data-grid">
                  <div className="cnv-data-item">
                    <span className="cnv-data-label">Status</span>
                    <span className="cnv-data-value">
                      <span className="cnv-indicator" style={{ backgroundColor: color }} />
                      {CNV_LABELS[cnvData.status] || cnvData.status}
                    </span>
                  </div>
                  <div className="cnv-data-item">
                    <span className="cnv-data-label">Relative copy number</span>
                    <span className="cnv-data-value mono" title="Copy number relative to the line's ploidy; 1.0 = neutral">
                      {cnvData.copyRatio.toFixed(2)}
                    </span>
                  </div>
                  <div className="cnv-data-item">
                    <span className="cnv-data-label">≈ Copies if diploid</span>
                    <span className="cnv-data-value mono" title="Approximation: 2 × relative copy number. DepMap reports copy number relative to ploidy, so this is only exact for a diploid line.">
                      ~{(cnvData.copyRatio * 2).toFixed(1)} (approx.)
                    </span>
                  </div>
                  {cyto && (
                    <div className="cnv-data-item">
                      <span className="cnv-data-label">Locus</span>
                      <span className="cnv-data-value mono">{cyto.cytoband}</span>
                    </div>
                  )}
                </div>
                {thresholds && (
                  <p className="no-data-note small">
                    Calls on relative copy number: deep deletion {thresholds.hom_del}, loss {thresholds.het_loss}, gain {thresholds.gain}, amplification {thresholds.amp}.
                  </p>
                )}
                {cyto && cyto.event && (
                  <div className={`cyto-context-mini ${concordance === 'discrepant' ? 'discrepant' : ''} ${concordance === 'concordant' ? 'concordant' : ''}`}>
                    <div className="cyto-event-header">
                      <span className="cyto-event-name">{cyto.event}</span>
                      {concordance === 'concordant' && <span className="concordance-badge concordant">Consistent with recurrent event</span>}
                      {concordance === 'discrepant' && (
                        <span className="concordance-badge discrepant">
                          Opposite direction — expected {cyto.direction}, observed {cnvData.status === 'amp' || cnvData.status === 'gain' ? 'gain' : 'loss'}
                        </span>
                      )}
                      {!concordance && cnvData.status === 'neutral' && (
                        <span className="concordance-badge neutral">Neutral copy number at a recurrently altered locus</span>
                      )}
                    </div>
                    <span className="cyto-note-inline">{cyto.note}</span>
                  </div>
                )}
              </>
            );
          })()}
        </div>

        {/* CRISPR */}
        <div className="section crispr-section">
          <h3>CRISPR Knockout (Chronos)</h3>
          {(() => {
            if (overlayError('crispr')) return <p className="no-data-note">CRISPR data could not be loaded.</p>;
            if (!profiled.crispr && overlayStatus.crispr === 'ready') return <NotProfiled>Not screened in the DepMap CRISPR knockout dataset.</NotProfiled>;
            if (loadingOverlay('crispr')) return <p className="no-data-note">Loading…</p>;
            if (!profiled.crispr) return <NotProfiled>Not screened in the DepMap CRISPR knockout dataset.</NotProfiled>;
            const prob = getCrisprDep(lineId, gene);
            const effect = getCrisprEffect(lineId, gene);
            if (prob === null && effect === null) return <p className="no-data-note">This line was screened, but {gene} is not in the CRISPR dataset.</p>;
            const call = dependencyCall(effect, prob, 'crispr');
            const gainOrAmp = cnvData && (cnvData.status === 'amp' || cnvData.status === 'gain') ? cnvData.status : null;
            return (
              <>
                <div className="cnv-data-grid">
                  {effect !== null && (
                    <div className="cnv-data-item">
                      <span className="cnv-data-label">Gene effect</span>
                      <span className="cnv-data-value mono" style={{ color: call.color }}>{fmtSigned(effect, 3)}</span>
                    </div>
                  )}
                  {prob !== null && (
                    <div className="cnv-data-item">
                      <span className="cnv-data-label">P(dependency)</span>
                      <span className="cnv-data-value mono">{prob.toFixed(3)}</span>
                    </div>
                  )}
                  <div className="cnv-data-item">
                    <span className="cnv-data-label">Call</span>
                    <span className="cnv-data-value">
                      <span className="cnv-indicator" style={{ backgroundColor: call.color }} />
                      {call.label}
                    </span>
                  </div>
                  <div className="cnv-data-item wide">
                    <span className="cnv-data-label">Interpretation</span>
                    <span className="cnv-data-value small">{call.text}</span>
                  </div>
                  {gainOrAmp && effect !== null && effect <= -0.5 && (
                    <div className="cnv-data-item wide">
                      <span className="cnv-data-label caveat">Copy-number caveat</span>
                      <span className="cnv-data-value small caveat">
                        {gene} has a copy-number {gainOrAmp === 'amp' ? 'amplification' : 'gain'} here. Cutting at extra copies is toxic in itself;
                        Chronos corrects for this, but some excess apparent dependency can remain{gainOrAmp === 'amp' ? ', especially at amplified loci' : ''}.
                      </span>
                    </div>
                  )}
                </div>
                <p className="no-data-note small">DepMap Chronos. −1 ≈ median common-essential gene; 0 = no effect.</p>
                <div className="mutation-links">
                  <span className="links-label">DepMap:</span>
                  <div className="db-links">
                    <ExternalLink href={depmapGeneUrl(gene, 'dependency')} title="Gene dependency across all lines">Gene dependency ↗</ExternalLink>
                    <ExternalLink href={depmapCellLineUrl(lineId)} title="Cell line page">Cell line ↗</ExternalLink>
                  </div>
                </div>
              </>
            );
          })()}
        </div>

        {/* RNAi */}
        <div className="section crispr-section">
          <h3>RNAi Knockdown (DEMETER2)</h3>
          {(() => {
            if (overlayError('rnai')) return <p className="no-data-note">RNAi data could not be loaded.</p>;
            if (!profiled.rnai && overlayStatus.rnai === 'ready') return <NotProfiled>Not screened in the DEMETER2 RNAi dataset.</NotProfiled>;
            if (loadingOverlay('rnai')) return <p className="no-data-note">Loading…</p>;
            if (!profiled.rnai) return <NotProfiled>Not screened in the DEMETER2 RNAi dataset.</NotProfiled>;
            const effect = getRnaiEffect(lineId, gene);
            const prob = getRnaiDep(lineId, gene);
            if (effect === null && prob === null) return <p className="no-data-note">This line was screened, but {gene} is not in the RNAi dataset.</p>;
            const call = dependencyCall(effect, prob, 'rnai');
            return (
              <>
                <div className="cnv-data-grid">
                  {effect !== null && (
                    <div className="cnv-data-item">
                      <span className="cnv-data-label">Gene effect</span>
                      <span className="cnv-data-value mono" style={{ color: call.color }}>{fmtSigned(effect, 3)}</span>
                    </div>
                  )}
                  {prob !== null && (
                    <div className="cnv-data-item">
                      <span className="cnv-data-label">P(dependency)</span>
                      <span className="cnv-data-value mono">{prob.toFixed(3)}</span>
                    </div>
                  )}
                  <div className="cnv-data-item">
                    <span className="cnv-data-label">Call</span>
                    <span className="cnv-data-value">
                      <span className="cnv-indicator" style={{ backgroundColor: call.color }} />
                      {call.label}
                    </span>
                  </div>
                  <div className="cnv-data-item wide">
                    <span className="cnv-data-label">Interpretation</span>
                    <span className="cnv-data-value small">{call.text}</span>
                  </div>
                </div>
                <p className="no-data-note small">DEMETER2 combined RNAi (Achilles + DRIVE + Marcotte). RNAi has seed-sequence off-target effects; weigh it below CRISPR.</p>
              </>
            );
          })()}
        </div>

        {/* Expression */}
        <div className="section crispr-section">
          <h3>Gene Expression</h3>
          {(() => {
            if (overlayError('expression')) return <p className="no-data-note">Expression data could not be loaded.</p>;
            if (!profiled.expression && overlayStatus.expression === 'ready') return <NotProfiled>Not profiled: no DepMap RNA-seq for this line.</NotProfiled>;
            if (loadingOverlay('expression')) return <p className="no-data-note">Loading…</p>;
            if (!profiled.expression) return <NotProfiled>Not profiled: no DepMap RNA-seq for this line.</NotProfiled>;
            const v = getExpression(lineId, gene);
            if (v === null) return <p className="no-data-note">{gene} is not in the expression dataset (protein-coding genes only).</p>;
            const tpm = Math.pow(2, v) - 1;
            let label, color;
            if (v < 0.5) { label = 'Not expressed'; color = '#9ca3af'; }
            else if (v < 2) { label = 'Low'; color = '#d97706'; }
            else if (v < 5) { label = 'Moderate'; color = '#ea580c'; }
            else { label = 'High'; color = '#991b1b'; }
            return (
              <>
                <div className="cnv-data-grid">
                  <div className="cnv-data-item">
                    <span className="cnv-data-label">log2(TPM+1)</span>
                    <span className="cnv-data-value mono">{v.toFixed(2)}</span>
                  </div>
                  <div className="cnv-data-item">
                    <span className="cnv-data-label">TPM</span>
                    <span className="cnv-data-value mono">{tpm < 0.01 ? tpm.toExponential(1) : tpm.toFixed(1)}</span>
                  </div>
                  <div className="cnv-data-item">
                    <span className="cnv-data-label">Level</span>
                    <span className="cnv-data-value"><span className="cnv-indicator" style={{ backgroundColor: color }} />{label}</span>
                  </div>
                </div>
                <div className="mutation-links">
                  <span className="links-label">DepMap:</span>
                  <div className="db-links">
                    <ExternalLink href={depmapGeneUrl(gene, 'characterization')} title="Expression across all lines">Gene expression ↗</ExternalLink>
                  </div>
                </div>
              </>
            );
          })()}
        </div>

        {/* Proteomics */}
        <div className="section crispr-section">
          <h3>Protein (ProCan-DepMapSanger)</h3>
          {(() => {
            if (overlayError('proteomics')) return <p className="no-data-note">Proteomics data could not be loaded.</p>;
            if (!profiled.proteomics && overlayStatus.proteomics === 'ready') return <NotProfiled>Not profiled in the ProCan-DepMapSanger proteomics dataset.</NotProfiled>;
            if (loadingOverlay('proteomics')) return <p className="no-data-note">Loading…</p>;
            if (!profiled.proteomics) return <NotProfiled>Not profiled in the ProCan-DepMapSanger proteomics dataset.</NotProfiled>;
            const v = getProteomics(lineId, gene);
            const meta = overlayMeta('proteomics');
            if (v === null) return <p className="no-data-note">{gene} protein was not detected in this line, or too few lines detected it for a z-score.</p>;
            let label, color;
            if (v < -1.5) { label = 'Very low'; color = '#1d4ed8'; }
            else if (v < -0.5) { label = 'Below average'; color = '#60a5fa'; }
            else if (v < 0.5) { label = 'Average'; color = '#64748b'; }
            else if (v < 1.5) { label = 'Above average'; color = '#f87171'; }
            else { label = 'Very high'; color = '#991b1b'; }
            return (
              <>
                <div className="cnv-data-grid">
                  <div className="cnv-data-item">
                    <span className="cnv-data-label">z-score</span>
                    <span className="cnv-data-value mono" style={{ color }}>{fmtSigned(v, 2)}</span>
                  </div>
                  <div className="cnv-data-item">
                    <span className="cnv-data-label">Level</span>
                    <span className="cnv-data-value"><span className="cnv-indicator" style={{ backgroundColor: color }} />{label}</span>
                  </div>
                </div>
                <p className="no-data-note small">{meta?.reference || meta?.description || 'z-score of protein abundance relative to the other lymphoma lines in which the protein was detected.'}</p>
              </>
            );
          })()}
        </div>

        {/* Selected drug (when the drug overlay is on) */}
        {showDrugSensitivity && selectedDrug && (
          <div className="section crispr-section">
            <h3>Drug: {selectedDrug.n}</h3>
            {(() => {
              if (loadingOverlay('drug')) return <p className="no-data-note">Loading…</p>;
              if (!profiled.drug) return <NotProfiled>Not screened in PRISM Repurposing.</NotProfiled>;
              const v = getDrugSensitivity(lineId, selectedDrug.i);
              if (v === null) return <p className="no-data-note">No PRISM value for this drug in this line.</p>;
              const pct = Math.pow(2, v) * 100;
              let label, color;
              if (v <= -2) { label = 'Highly sensitive'; color = '#991b1b'; }
              else if (v <= -1) { label = 'Sensitive'; color = '#dc2626'; }
              else if (v <= -0.3) { label = 'Mildly sensitive'; color = '#ea580c'; }
              else if (v < 0.3) { label = 'No clear effect'; color = '#64748b'; }
              else { label = 'Above control'; color = '#1d4ed8'; }
              return (
                <div className="cnv-data-grid">
                  <div className="cnv-data-item">
                    <span className="cnv-data-label">log2 fold-change</span>
                    <span className="cnv-data-value mono" style={{ color }}>{fmtSigned(v, 2)}</span>
                  </div>
                  <div className="cnv-data-item">
                    <span className="cnv-data-label">≈ Viability vs DMSO</span>
                    <span className="cnv-data-value mono">{pct < 1 ? '<1' : pct.toFixed(0)}%</span>
                  </div>
                  <div className="cnv-data-item">
                    <span className="cnv-data-label">Call</span>
                    <span className="cnv-data-value"><span className="cnv-indicator" style={{ backgroundColor: color }} />{label}</span>
                  </div>
                  {selectedDrug.t && (
                    <div className="cnv-data-item">
                      <span className="cnv-data-label">Target</span>
                      <span className="cnv-data-value">{selectedDrug.t}</span>
                    </div>
                  )}
                  {selectedDrug.m && (
                    <div className="cnv-data-item">
                      <span className="cnv-data-label">Mechanism</span>
                      <span className="cnv-data-value">{selectedDrug.m}</span>
                    </div>
                  )}
                  <div className="cnv-data-item wide">
                    <span className="cnv-data-label">Assay</span>
                    <span className="cnv-data-value small">PRISM Repurposing 24Q2 extended primary screen: single dose (2.5 µM), log2 fold-change in viability vs DMSO. Lower = more sensitive.</span>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Top sensitive drugs */}
        {profiled.drug && (() => {
          const top = getTopSensitiveDrugs(lineId, 10);
          if (top.length === 0) return loadingOverlay('drug')
            ? <div className="section crispr-section"><h3>Most effective drugs</h3><p className="no-data-note">Loading…</p></div>
            : null;
          return (
            <div className="section crispr-section">
              <h3>Most effective drugs in this line</h3>
              <div className="drug-table-wrapper">
                <table className="drug-table">
                  <caption className="sr-only">Ten lowest PRISM log2 fold-change values for {cellLine.name}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Drug</th>
                      <th scope="col">Target</th>
                      <th scope="col" title="log2 fold-change in viability at 2.5 µM vs DMSO">log2FC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {top.map((entry, idx) => (
                      <tr key={idx}>
                        <td className="drug-name-cell">{entry.drug.n}</td>
                        <td className="drug-target-cell">{entry.drug.t || '—'}</td>
                        <td className="drug-value-cell mono" style={{ color: entry.value <= -1 ? '#dc2626' : '#475569' }}>{entry.value.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="no-data-note small">PRISM Repurposing 24Q2 (2.5 µM, log2 fold-change in viability). −1 ≈ half the cells of the DMSO control.</p>
              <div className="mutation-links">
                <span className="links-label">DepMap:</span>
                <div className="db-links">
                  <ExternalLink href={depmapCellLineUrl(lineId, 'drug')} title="Drug sensitivity for this line">Drug profile ↗</ExternalLink>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Drugs targeting this gene */}
        {(() => {
          const targeting = getDrugsForGene(gene);
          if (targeting.length === 0) return null;
          return (
            <div className="section crispr-section">
              <h3>Drugs targeting {gene}</h3>
              <div className="drug-table-wrapper">
                <table className="drug-table">
                  <thead>
                    <tr>
                      <th scope="col">Drug</th>
                      <th scope="col">Mechanism</th>
                      <th scope="col" title="log2 fold-change in viability at 2.5 µM vs DMSO">log2FC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {targeting.map((drug, idx) => {
                      const val = profiled.drug ? getDrugSensitivity(lineId, drug.i) : null;
                      return (
                        <tr key={idx}>
                          <td className="drug-name-cell">{drug.n}</td>
                          <td className="drug-target-cell">{drug.m || '—'}</td>
                          <td className="drug-value-cell mono" style={{ color: val !== null && val <= -1 ? '#dc2626' : '#475569' }}>
                            {val !== null ? val.toFixed(2) : (profiled.drug ? (loadingOverlay('drug') ? '…' : 'n/a') : 'not screened')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

        {/* Cell line information */}
        <div className="section cell-line-info">
          <h3>Cell Line Information</h3>
          <div className="info-grid">
            <div className="info-item">
              <span className="label">{inDepMap ? 'DepMap ID:' : 'ID:'}</span>
              <span className="value">
                {inDepMap
                  ? <a href={depmapCellLineUrl(cellLine.id)} target="_blank" rel="noopener noreferrer">{cellLine.id} ↗</a>
                  : <>{cellLine.id} <span className="muted">(not in DepMap)</span></>}
              </span>
            </div>
            <div className="info-item">
              <span className="label">Subtype:</span>
              <span className="value">{SUBTYPE_LABELS[cellLine.subtype] || cellLine.subtype}</span>
            </div>
            {cellLine.oncotreeSubtype && (
              <div className="info-item">
                <span className="label">OncoTree (DepMap):</span>
                <span className="value">{cellLine.oncotreeSubtype}</span>
              </div>
            )}
            {(() => {
              const lg = getLymphgenSubtype(cellLine.id);
              if (!lg) return null;
              const scores = lg.tlall ? Object.entries(lg.tlall).sort((a, b) => b[1] - a[1]) : null;
              const nearTie = scores && scores.length > 1 && scores[0][1] - scores[1][1] < 0.05;
              return (
                <div className="info-item lymphgen-block">
                  <span className="label">LymphGen:</span>
                  <span className="value">
                    {lg.c === 'lit' && (
                      <><strong className="lg-call">{lg.s}</strong> — published call ({lg.src})</>
                    )}
                    {lg.c === 'lg2' && (
                      <>
                        <strong className="lg-call">{lg.s}</strong> — LymphGen 2.0 (NCI) on DepMap mutations and copy number, confidence {lg.p?.toFixed(2)}
                        {' '}(<a href={doiUrl(LYMPHGEN_DOI)} target="_blank" rel="noopener noreferrer">Wright 2020 ↗</a>)
                      </>
                    )}
                    {lg.c === 'tlg' && <>No genetic LymphGen call; expression-based call only (below).</>}
                    {lg.c !== 'lit' && lg.c !== 'lg2' && lg.c !== 'tlg' && (
                      <><strong className="lg-call">{lg.s}</strong> — heuristic{lg.d?.length ? `: ${lg.d.join(', ')}` : ''}</>
                    )}
                    {lg.d?.length > 0 && lg.c === 'lg2' && <span className="muted"> · features: {lg.d.join(', ')}</span>}
                    {lg.tl && (
                      <span className="tlg-line">
                        LymphGen-Sig: <strong className="tlg-call">{lg.tl}sig</strong> (score {lg.tlp?.toFixed(2)}; chance = 0.25{nearTie ? '; near-tie with the next class' : ''})
                        {scores && <span className="muted"> · {scores.map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')}</span>}
                        <br />
                        <span className="muted small">
                          Expression-based LymphGen-Sig, the published 294-gene model, applied to variance-stabilised DepMap RNA-seq counts
                          {' '}(<a href={doiUrl(LGSIG_DOI)} target="_blank" rel="noopener noreferrer">Tumuluru S et al., J Clin Oncol 2026 ↗</a>).
                          Scores are normalised nearest-centroid distances, not calibrated probabilities.
                        </span>
                      </span>
                    )}
                  </span>
                </div>
              );
            })()}
            {cellLine.sex && (
              <div className="info-item"><span className="label">Sex:</span><span className="value">{cellLine.sex}</span></div>
            )}
            {cellLine.age && (
              <div className="info-item"><span className="label">Age:</span><span className="value">{cellLine.age}</span></div>
            )}
            {cellLine.sampleSite && (
              <div className="info-item"><span className="label">Sample site:</span><span className="value">{cellLine.sampleSite.replace(/_/g, ' ')}</span></div>
            )}
            {(cellLine.cellosaurusUrl || cellLine.dsmzUrl || cellLine.atccUrl) && (
              <div className="info-item">
                <span className="label">Repositories:</span>
                <span className="value db-links">
                  <ExternalLink href={cellLine.cellosaurusUrl} title="Cellosaurus">Cellosaurus {cellLine.cellosaurusId} ↗</ExternalLink>
                  <ExternalLink href={cellLine.dsmzUrl} title="DSMZ">DSMZ {cellLine.dsmzId} ↗</ExternalLink>
                  <ExternalLink href={cellLine.atccUrl} title="ATCC">ATCC {cellLine.atccId} ↗</ExternalLink>
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default MutationDetailModal;
