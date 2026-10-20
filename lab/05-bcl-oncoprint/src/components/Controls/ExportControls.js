import React, { useState, useCallback, useMemo } from 'react';
import { useFilter } from '../../context/FilterContext';
import { useData } from '../../context/DataContext';
import useVisibleLines from '../../hooks/useVisibleLines';
import {
  exportAsPNG,
  exportAsPDF,
  exportAsSVG,
  exportLongCSV,
  exportSummaryCSV,
  generateShareableURL,
  orderGenesForDisplay,
  overlayDescriptor,
  findGridSvg,
} from '../../utils/exportUtils';
import './ExportControls.css';

const today = () => new Date().toISOString().split('T')[0];

function ExportControls() {
  const [busy, setBusy] = useState(null);       // which export is running
  const [status, setStatus] = useState('');     // announced to screen readers
  const filter = useFilter();
  const {
    selectedPanels, selectedGenes, selectedSubtypes, sortBy, sortGene, sortDirection,
    showCNV, showSNV, showCRISPR, showRNAi, showExpression, showProteomics, showDrugSensitivity,
    selectedDrug, hiddenCellLines, filterFreezerOnly, overlay,
  } = filter;
  const data = useData();
  const { getPanel, genes: genesData, manifest } = data;

  // Exactly the lines and genes on screen, in screen order
  const visibleLines = useVisibleLines();
  const orderedGenes = useMemo(
    () => orderGenesForDisplay(selectedGenes, selectedPanels, getPanel),
    [selectedGenes, selectedPanels, getPanel]
  );

  const panelSlug = selectedPanels.join('+');
  const depmapRelease = manifest?.releases?.depmap || 'DepMap Public 26Q3';

  const imageOptions = useCallback(() => {
    const ov = overlayDescriptor(overlay, data, selectedDrug);
    return {
      title: `Kline Oncoprint — ${selectedPanels.map(p => getPanel(p)?.name || p.replace(/_/g, ' ')).join(' + ')}`,
      subtitle: `${visibleLines.length} cell lines × ${orderedGenes.length} genes · ${depmapRelease} · exported ${today()}`,
      genesData,
      overlayInfo: ov,
      attribution: `Data: ${depmapRelease} (CC BY 4.0), modified for display. eperkey.org/tools/klineoncoprint`,
    };
  }, [overlay, data, selectedDrug, selectedPanels, getPanel, visibleLines.length, orderedGenes.length, depmapRelease, genesData]);

  const runImageExport = useCallback(async (kind) => {
    setBusy(kind);
    setStatus(`Preparing ${kind.toUpperCase()}…`);
    try {
      const svg = findGridSvg();
      if (!svg) throw new Error('The oncoprint is not on screen');
      const name = `oncoprint_${panelSlug}_${today()}.${kind}`;
      const opts = imageOptions();
      if (kind === 'svg') exportAsSVG(svg, name, opts);
      else if (kind === 'png') await exportAsPNG(svg, name, opts);
      else await exportAsPDF(svg, name, opts);
      setStatus(`${kind.toUpperCase()} saved.`);
    } catch (error) {
      console.error(`${kind} export failed:`, error);
      setStatus(`${kind.toUpperCase()} export failed: ${error.message}`);
    }
    setBusy(null);
  }, [panelSlug, imageOptions]);

  const handleExportCSV = useCallback(() => {
    exportLongCSV(
      { lines: visibleLines, genes: orderedGenes, data, overlay, selectedDrug },
      `oncoprint_data_${panelSlug}_${today()}.csv`
    );
    setStatus(`CSV saved: ${visibleLines.length} lines × ${orderedGenes.length} genes.`);
  }, [visibleLines, orderedGenes, data, overlay, selectedDrug, panelSlug]);

  const handleExportSummary = useCallback(() => {
    exportSummaryCSV(
      { lines: visibleLines, genes: orderedGenes, data },
      `oncoprint_summary_${panelSlug}_${today()}.csv`
    );
    setStatus(`Summary saved for ${orderedGenes.length} genes.`);
  }, [visibleLines, orderedGenes, data, panelSlug]);

  const handleCopyURL = useCallback(() => {
    const url = generateShareableURL({
      selectedPanels, selectedGenes, selectedSubtypes,
      sortBy, sortGene, sortDirection,
      showCNV, showSNV, showCRISPR, showRNAi, showExpression, showProteomics, showDrugSensitivity,
      selectedDrug, hiddenCellLines, filterFreezerOnly,
    });
    navigator.clipboard.writeText(url).then(() => {
      setStatus('Share link copied.');
      window.history.replaceState({}, '', url);
      setTimeout(() => setStatus(s => (s === 'Share link copied.' ? '' : s)), 2500);
    }).catch(err => {
      console.error('Failed to copy URL:', err);
      window.history.replaceState({}, '', url);
      setStatus('Could not copy automatically — the link is now in the address bar.');
    });
  }, [selectedPanels, selectedGenes, selectedSubtypes, sortBy, sortGene, sortDirection, showCNV, showSNV,
    showCRISPR, showRNAi, showExpression, showProteomics, showDrugSensitivity, selectedDrug, hiddenCellLines, filterFreezerOnly]);

  const copied = status === 'Share link copied.';

  return (
    <div className="control-section export-controls">
      <h3>Export & Share</h3>
      <p className="export-scope">
        Exports what is on screen: {visibleLines.length} lines × {orderedGenes.length} genes.
      </p>

      <div className="export-buttons" role="group" aria-label="Export the current view">
        <button type="button" className="export-btn" onClick={() => runImageExport('png')} disabled={!!busy} title="PNG image of the full grid with legend">
          {busy === 'png' ? '…' : 'PNG'}
        </button>
        <button type="button" className="export-btn" onClick={() => runImageExport('svg')} disabled={!!busy} title="Vector SVG of the full grid with legend (for figures)">
          {busy === 'svg' ? '…' : 'SVG'}
        </button>
        <button type="button" className="export-btn" onClick={() => runImageExport('pdf')} disabled={!!busy} title="PDF of the full grid with legend">
          {busy === 'pdf' ? '…' : 'PDF'}
        </button>
        <button type="button" className="export-btn" onClick={handleExportCSV} title="One row per visible line × gene: mutations, copy number, fusions, active overlay">
          CSV
        </button>
        <button type="button" className="export-btn" onClick={handleExportSummary} title="Per-gene frequencies over the visible lines (denominator = lines profiled)">
          Summary
        </button>
      </div>

      <button
        type="button"
        className={`share-btn ${copied ? 'copied' : ''}`}
        onClick={handleCopyURL}
        title="Copy a link that reopens this exact view"
      >
        {copied ? 'Copied!' : 'Copy Share Link'}
      </button>
      <p className="export-status" role="status" aria-live="polite">{status}</p>
    </div>
  );
}

export default ExportControls;
