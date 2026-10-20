import React, { useMemo } from 'react';
import { useData } from '../../context/DataContext';
import { useFilter } from '../../context/FilterContext';
import useVisibleLines, { activeOverlay } from '../../hooks/useVisibleLines';
import FREEZER_INVENTORY from '../../data/freezerInventory';
import {
  SUBTYPE_SHORT, OVERLAY_INFO, LG_FALLBACK_COLORS, resolvePalette, gradientStops, TLYMPHGEN_CITATION,
} from './oncoprintTheme';
import './OncoprintLegend.css';

const W = 14, H = 18;

// One grid cell drawn the same way the grid draws it
function CellSwatch({ bg = '#e5e7eb', hatch = false, fusion = null, mut = null, dashed = false, star = false, circle = false, id }) {
  return (
    <svg className="legend-swatch" width={W + 2} height={H + 2} viewBox={`-1 -1 ${W + 2} ${H + 2}`} aria-hidden="true">
      {hatch && (
        <defs>
          <pattern id={`lg-hatch-${id}`} patternUnits="userSpaceOnUse" width="5" height="5">
            <rect width="5" height="5" fill="#ffffff" />
            <path d="M-1,1 L1,-1 M0,5 L5,0 M4,6 L6,4" stroke="#94a3b8" strokeWidth="1.1" />
          </pattern>
        </defs>
      )}
      <rect x="0" y="0" width={W} height={H} fill={hatch ? `url(#lg-hatch-${id})` : bg} stroke={hatch ? '#94a3b8' : 'none'} strokeWidth="0.6" />
      {fusion && <rect x="0" y={H / 6} width={W} height={(H * 2) / 3} fill={fusion} />}
      {mut && <rect x="0" y={H / 3} width={W} height={H / 3} fill={mut} stroke={dashed ? '#111827' : 'none'} strokeWidth="1" strokeDasharray={dashed ? '2,1' : undefined} />}
      {star && (
        <path d="M7,0.5 L7.86,2.54 L9.88,2.54 L8.44,4.12 L9.16,6.28 L7,4.84 L4.84,6.28 L5.56,4.12 L4.12,2.54 L6.14,2.54 Z"
          fill="#ffffff" stroke="#111827" strokeWidth="0.8" />
      )}
      {circle && <circle cx="7" cy={H - 3.2} r="2.1" fill="#ffffff" stroke="#111827" strokeWidth="0.9" />}
    </svg>
  );
}

function GradientBar({ id, overlay }) {
  const stops = gradientStops(overlay);
  return (
    <svg className="legend-swatch" width="150" height="14" viewBox="0 0 150 14" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
          {stops.map(s => <stop key={s.offset} offset={s.offset} stopColor={s.color} />)}
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="150" height="14" fill={`url(#${id})`} rx="2" stroke="#cbd5e1" strokeWidth="0.5" />
    </svg>
  );
}

const fmtDomain = (overlay) => {
  const d = {
    crispr: ['≤ −1.5', '0', '≥ +0.5'],
    rnai: ['≤ −1.0', '0', '≥ +0.5'],
    expression: ['0', '3', '≥ 10'],
    proteomics: ['≤ −2', '0', '≥ +2'],
    drug: ['≤ −3', '0', '≥ +0.5'],
  };
  return d[overlay];
};

function OncoprintLegend() {
  const data = useData();
  const { genes, getCategoryColor, getPanel, cellLines, isProfiled, crisprScreenedLines, rnaiScreenedLines,
    expressionScreenedLines, proteomicsScreenedLines, drugScreenedLines, getLymphgenSubtype } = data;
  const filter = useFilter();
  const { showCNV, showSNV, selectedDrug, selectedPanels, selectedGenes } = filter;
  const overlay = activeOverlay(filter);
  const visible = useVisibleLines();
  const palette = useMemo(() => resolvePalette(genes), [genes]);

  // Categories that have visible genes (same first-panel-wins logic as the grid)
  const activeCategories = useMemo(() => {
    const categories = [];
    const seen = new Set();
    const selectedSet = new Set(selectedGenes);
    selectedPanels.forEach(panelId => {
      const panel = getPanel(panelId);
      if (!panel?.categories) return;
      Object.entries(panel.categories).forEach(([category, panelGenes]) => {
        if (!seen.has(category) && panelGenes.some(g => selectedSet.has(g))) {
          seen.add(category);
          categories.push({ category, color: getCategoryColor(category) });
        }
      });
    });
    return categories;
  }, [selectedPanels, selectedGenes, getPanel, getCategoryColor]);

  const counts = useMemo(() => {
    const bySubtype = {};
    let notProfiled = 0, freezer = 0, lgGenetic = 0, lgExpr = 0;
    visible.forEach(cl => {
      bySubtype[cl.subtype] = (bySubtype[cl.subtype] || 0) + 1;
      if (!isProfiled('mutations', cl.id) && !isProfiled('cnv', cl.id)) notProfiled += 1;
      if (FREEZER_INVENTORY[cl.name]) freezer += 1;
      const lg = getLymphgenSubtype(cl.id);
      if (lg?.c === 'tlg') lgExpr += 1;
      else if (lg) lgGenetic += 1;
    });
    return { bySubtype, notProfiled, freezer, lgGenetic, lgExpr };
  }, [visible, isProfiled, getLymphgenSubtype]);

  const screened = {
    crispr: crisprScreenedLines, rnai: rnaiScreenedLines, expression: expressionScreenedLines,
    proteomics: proteomicsScreenedLines, drug: drugScreenedLines,
  };
  const subtypeEntries = Object.entries(genes.subtypeColors || {}).filter(([s]) => s !== 'Contaminated');
  const lgColor = (s) => genes.categoryColors?.[s] || LG_FALLBACK_COLORS[s];
  const m = palette.mutation;

  return (
    <div className="oncoprint-legend" aria-label="Legend">
      {overlay && (
        <div className="legend-section legend-overlay">
          <h4>{OVERLAY_INFO[overlay].label}{overlay === 'drug' && selectedDrug ? `: ${selectedDrug.n}` : ''}</h4>
          {overlay === 'drug' && selectedDrug?.t && (
            <div className="legend-drug-info">Target: {selectedDrug.t}{selectedDrug.m ? ` · ${selectedDrug.m}` : ''}</div>
          )}
          {overlay === 'drug' && !selectedDrug ? (
            <p className="legend-caveat">Choose a drug under Display Options.</p>
          ) : (
            <div className="legend-items legend-gradient">
              <div className="legend-item legend-item-col">
                <GradientBar id={`grad-${overlay}`} overlay={overlay} />
                <div className="legend-gradient-ticks">
                  {fmtDomain(overlay).map(t => <span key={t}>{t}</span>)}
                </div>
                <div className="legend-gradient-ticks">
                  <span>{OVERLAY_INFO[overlay].low}</span><span>{OVERLAY_INFO[overlay].high}</span>
                </div>
              </div>
              <div className="legend-item"><CellSwatch id="ovna" hatch /><span className="legend-label">No value</span></div>
            </div>
          )}
          <p className="legend-caveat">
            {OVERLAY_INFO[overlay].units} · {screened[overlay].size} of {cellLines.length} lines screened
            {overlay === 'drug' && !selectedDrug ? '' : ` (only these are shown)`}
          </p>
        </div>
      )}

      <div className="legend-section">
        <h4>Subtype ({visible.length} of {cellLines.length} lines shown)</h4>
        <div className="legend-items">
          {subtypeEntries.map(([subtype, color]) => (
            <div key={subtype} className="legend-item">
              <span className="legend-color" style={{ backgroundColor: color }} />
              <span className="legend-label">{SUBTYPE_SHORT[subtype] || subtype.replace('_', ' ')}{counts.bySubtype[subtype] ? ` (${counts.bySubtype[subtype]})` : ' (0)'}</span>
            </div>
          ))}
        </div>
      </div>

      {showSNV && (
        <div className="legend-section">
          <h4>Mutation (dark = likely driver, light = VUS)</h4>
          <div className="legend-items">
            <div className="legend-item"><CellSwatch id="mis" mut={m.missense} /><CellSwatch id="misv" mut={m.missenseVus} /><span className="legend-label">Missense</span></div>
            <div className="legend-item"><CellSwatch id="trc" mut={m.truncating} /><CellSwatch id="trcv" mut={m.truncatingVus} /><span className="legend-label">Truncating</span></div>
            <div className="legend-item"><CellSwatch id="inf" mut={m.inframe} /><CellSwatch id="infv" mut={m.inframeVus} /><span className="legend-label">In-frame indel</span></div>
            <div className="legend-item"><CellSwatch id="spl" mut={m.splice} /><CellSwatch id="splv" mut={m.spliceVus} /><span className="legend-label">Splice site</span></div>
            <div className="legend-item"><CellSwatch id="lit" hatch mut={m.missense} dashed /><span className="legend-label">Literature call</span></div>
            <div className="legend-item"><CellSwatch id="bia" mut={m.truncating} star /><span className="legend-label">Biallelic / homozygous</span></div>
            <div className="legend-item"><CellSwatch id="mul" mut={m.missense} circle /><span className="legend-label">&gt;1 variant</span></div>
          </div>
        </div>
      )}

      <div className="legend-section">
        <h4>Fusion &amp; copy number</h4>
        <div className="legend-items">
          <div className="legend-item"><CellSwatch id="fus" fusion={palette.fusion} /><span className="legend-label">Fusion / translocation</span></div>
          {showCNV ? (
            <>
              <div className="legend-item"><CellSwatch id="amp" bg={palette.cnv.amp} /><span className="legend-label">Amplification</span></div>
              <div className="legend-item"><CellSwatch id="gain" bg={palette.cnv.gain} /><span className="legend-label">Gain</span></div>
              <div className="legend-item"><CellSwatch id="hetl" bg={palette.cnv.het_loss} /><span className="legend-label">Shallow loss</span></div>
              <div className="legend-item"><CellSwatch id="homd" bg={palette.cnv.hom_del} /><span className="legend-label">Deep deletion</span></div>
            </>
          ) : (
            <span className="legend-label legend-muted">Copy number off</span>
          )}
          <div className="legend-item"><CellSwatch id="np" hatch /><span className="legend-label">Not profiled / no value ({counts.notProfiled} line{counts.notProfiled === 1 ? '' : 's'} without DNA data)</span></div>
        </div>
      </div>

      <div className="legend-section">
        <h4>LymphGen ({counts.lgGenetic} genetic, {counts.lgExpr} expression-only)</h4>
        <div className="legend-items">
          {['MCD', 'BN2', 'N1', 'EZB', 'ST2', 'A53'].map(s => (
            <div key={s} className="legend-item">
              <span className="legend-color" style={{ backgroundColor: lgColor(s) }} />
              <span className="legend-label">{s}</span>
            </div>
          ))}
          <div className="legend-item">
            <svg className="legend-swatch" width="16" height="14" viewBox="0 0 14 12" aria-hidden="true">
              <rect x="0" y="0" width="14" height="6" fill={lgColor('MCD')} />
              <rect x="0" y="6" width="14" height="6" fill={lgColor('A53')} />
            </svg>
            <span className="legend-label">Composite call (e.g. MCD/A53)</span>
          </div>
          <div className="legend-item">
            <svg className="legend-swatch" width="16" height="14" viewBox="0 0 14 12" aria-hidden="true">
              <defs>
                <pattern id="lg-tlg-hatch" patternUnits="userSpaceOnUse" width="4" height="4">
                  <path d="M0,4 L4,0" stroke="#ffffff" strokeWidth="1.2" opacity="0.9" />
                </pattern>
              </defs>
              <rect x="0" y="0" width="14" height="12" fill={lgColor('EZB')} />
              <rect x="0" y="0" width="14" height="12" fill="url(#lg-tlg-hatch)" />
              <rect x="0.5" y="0.5" width="13" height="11" fill="none" stroke="#111827" strokeDasharray="2,1" />
            </svg>
            <span className="legend-label">LymphGen-Sig only (expression-based)</span>
          </div>
          <div className="legend-item">
            <svg className="legend-swatch" width="16" height="14" viewBox="0 0 14 12" aria-hidden="true">
              <rect x="0" y="0" width="14" height="12" fill={lgColor('ST2')} />
              <path d="M9,12 L14,12 L14,7 Z" fill="#111827" />
            </svg>
            <span className="legend-label">LymphGen-Sig disagrees</span>
          </div>
        </div>
      </div>

      {activeCategories.length > 0 && (
        <div className="legend-section">
          <h4>Gene categories</h4>
          <div className="legend-items">
            {activeCategories.map(({ category, color }) => (
              <div key={category} className="legend-item">
                <span className="legend-color" style={{ backgroundColor: color }} />
                <span className="legend-label">{category.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="legend-section">
        <h4>Kline Lab freezer</h4>
        <div className="legend-items">
          <div className="legend-item">
            <svg className="legend-swatch" width="26" height="14" viewBox="0 0 26 14" aria-hidden="true">
              <circle cx="5" cy="7" r="3.5" fill="#f97316" stroke="#111827" strokeWidth="0.7" />
              <text x="13" y="11" fontSize="11" fontWeight="800" fill="#1e293b">k</text>
            </svg>
            <span className="legend-label">In −80 °C freezer (dot = cap colour; {counts.freezer} shown)</span>
          </div>
        </div>
      </div>

      <details className="legend-notes">
        <summary>How to read the colours</summary>
        <ul>
          <li>
            <strong>Mutations</strong> are drawn as a bar coloured by type. Dark shade = likely driver: a recurrent hotspot, a DepMap
            oncogene/tumour-suppressor high-impact flag, or a truncating/splice variant in a known tumour suppressor. Light shade =
            variant of unknown significance. Synonymous variants are not drawn. Cell lines have no matched normal, so rare germline
            variants can appear as VUS.
          </li>
          <li>
            <strong>★</strong> VAF ≥ 0.85{showCNV ? ', or a mutation plus copy loss' : ''}. In a tumour suppressor this suggests biallelic
            loss; in an oncogene it means homozygous or LOH.
          </li>
          <li>
            <strong>Copy number</strong> is relative copy number (CN ÷ ploidy; 1.0 = neutral) from DepMap (WGS, or 24Q4 for lines without WGS): deep deletion &lt; 0.25,
            shallow loss &lt; 0.75, gain &gt; 1.25, amplification &gt; 1.75.
          </li>
          <li>
            <strong>Fusions</strong> (purple bar) are DepMap RNA-seq calls plus literature-curated translocations. An absent RNA fusion does
            not rule out a translocation.
          </li>
          <li>
            <strong>Hatched cells</strong> were not profiled, or have no value for that gene. They never mean wild-type.
          </li>
          <li>
            <strong>LymphGen:</strong> genetic calls are LymphGen 2.0 (NCI) run on DepMap data, or published calls. LymphGen-Sig is the
            Kline lab's published 294-gene expression classifier ({TLYMPHGEN_CITATION.text},{' '}
            <a href={`https://doi.org/${TLYMPHGEN_CITATION.doi}`} target="_blank" rel="noopener noreferrer">doi:{TLYMPHGEN_CITATION.doi}</a>).
            It assigns only EZBsig, MCDsig, BN2sig or ST2sig; its scores are nearest-centroid scores (chance = 0.25), applied here to
            variance-stabilised DepMap RNA-seq counts, and it was trained on patient tumours, not cell lines.
          </li>
          {overlay && (
            <li>
              <strong>{OVERLAY_INFO[overlay].label}:</strong> {OVERLAY_INFO[overlay].note} Source: {OVERLAY_INFO[overlay].source}.
            </li>
          )}
        </ul>
      </details>
    </div>
  );
}

export default OncoprintLegend;
