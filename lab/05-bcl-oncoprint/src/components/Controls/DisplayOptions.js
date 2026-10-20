import React from 'react';
import { useData } from '../../context/DataContext';
import { useFilter } from '../../context/FilterContext';
import DrugSelector from './DrugSelector';
import { OVERLAY_INFO } from '../Oncoprint/oncoprintTheme';
import './DisplayOptions.css';

const OVERLAYS = [
  { key: 'crispr', label: 'CRISPR dependency' },
  { key: 'rnai', label: 'RNAi dependency' },
  { key: 'expression', label: 'Gene expression' },
  { key: 'proteomics', label: 'Proteomics' },
  { key: 'drug', label: 'Drug response' },
];

function DisplayOptions() {
  const { cellLines, overlayStatus, crisprScreenedLines, rnaiScreenedLines, expressionScreenedLines,
    proteomicsScreenedLines, drugScreenedLines } = useData();
  const { showCNV, toggleCNV, showSNV, toggleSNV, overlay, setOverlay } = useFilter();

  const screened = {
    crispr: crisprScreenedLines, rnai: rnaiScreenedLines, expression: expressionScreenedLines,
    proteomics: proteomicsScreenedLines, drug: drugScreenedLines,
  };
  const total = cellLines.length;

  return (
    <div className="control-section display-options">
      <h3>Display Options</h3>

      <label className="toggle-option">
        <input type="checkbox" checked={showSNV} onChange={toggleSNV} />
        <span className="toggle-label">Mutations</span>
      </label>

      <label className="toggle-option">
        <input type="checkbox" checked={showCNV} onChange={toggleCNV} />
        <span className="toggle-label">Copy number</span>
      </label>

      <fieldset className="overlay-group">
        <legend>Background overlay (one at a time)</legend>
        {OVERLAYS.map(o => {
          const status = overlayStatus[o.key];
          return (
            <label key={o.key} className="toggle-option">
              <input
                type="checkbox"
                checked={overlay === o.key}
                onChange={() => setOverlay(overlay === o.key ? null : o.key)}
              />
              <span className="toggle-label">
                {o.label}{screened[o.key].size > 0 && <span className="toggle-count"> ({screened[o.key].size}/{total})</span>}
                {overlay === o.key && status === 'loading' && <span className="toggle-status" role="status"> loading…</span>}
                {overlay === o.key && status === 'error' && <span className="toggle-status toggle-error" role="alert"> failed to load</span>}
              </span>
            </label>
          );
        })}
      </fieldset>

      {overlay === 'drug' && <DrugSelector />}

      <div className="legend-note">
        <strong>Mutations:</strong> bar colour = type (missense, truncating, in-frame, splice); dark = likely driver, light = variant of unknown significance.
        <br />
        <strong>★</strong> VAF ≥ 0.85{showCNV ? ' or a mutation plus copy loss' : ''}: biallelic loss in a tumour suppressor, homozygous/LOH in an oncogene.
        <br />
        <strong>Fusions:</strong> purple bar. RNA-seq fusion calls (DepMap; IG and non-IG partners) plus literature-curated translocations. An absent RNA fusion does not rule out a translocation.
        <br />
        <strong>Hatched:</strong> not profiled, or no value for that gene. It never means wild-type.
        {showCNV && (
          <>
            <br />
            <strong>Copy number:</strong> relative CN (CN ÷ ploidy; 1.0 = neutral), DepMap WGS, or DepMap 24Q4 for lines without WGS.
          </>
        )}
        {overlay && (
          <>
            <br />
            <strong>{OVERLAY_INFO[overlay].label}:</strong> {OVERLAY_INFO[overlay].note}
            {overlay === 'drug' ? ' Choose a drug above.' : ''}
          </>
        )}
      </div>
    </div>
  );
}

export default DisplayOptions;
