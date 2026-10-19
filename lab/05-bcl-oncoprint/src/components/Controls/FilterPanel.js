import React, { useMemo } from 'react';
import { useData } from '../../context/DataContext';
import { useFilter } from '../../context/FilterContext';
import useVisibleLines, { activeOverlay } from '../../hooks/useVisibleLines';
import FREEZER_INVENTORY from '../../data/freezerInventory';
import { SUBTYPE_SHORT, OVERLAY_INFO } from '../Oncoprint/oncoprintTheme';
import './FilterPanel.css';

function FilterPanel() {
  const { cellLines, genes } = useData();
  const filter = useFilter();
  const { selectedSubtypes, toggleSubtype, clearSubtypeFilter, hiddenCellLines, showAllCellLines,
    filterFreezerOnly, toggleFreezerOnly, selectedDrug } = filter;
  const overlay = activeOverlay(filter);
  const visible = useVisibleLines();

  const subtypeCounts = useMemo(() => {
    const counts = {};
    cellLines.forEach(cl => { counts[cl.subtype] = (counts[cl.subtype] || 0) + 1; });
    return counts;
  }, [cellLines]);

  // Subtypes and colours come from genes.json, in its order
  const availableSubtypes = useMemo(
    () => Object.entries(genes.subtypeColors || {})
      .filter(([id]) => subtypeCounts[id] > 0)
      .map(([id, color]) => ({ id, color, label: SUBTYPE_SHORT[id] || id.replace('_', ' ') })),
    [genes, subtypeCounts]
  );

  const freezerCount = useMemo(() => cellLines.filter(cl => FREEZER_INVENTORY[cl.name]).length, [cellLines]);

  // Explain every filter that is shrinking the grid
  const reasons = [];
  if (selectedSubtypes.length) reasons.push(`${selectedSubtypes.length} subtype${selectedSubtypes.length > 1 ? 's' : ''}`);
  if (filterFreezerOnly) reasons.push('freezer only');
  if (hiddenCellLines.size) reasons.push(`${hiddenCellLines.size} hidden`);
  if (overlay && !(overlay === 'drug' && !selectedDrug)) reasons.push(`${OVERLAY_INFO[overlay].label} screened only`);

  return (
    <div className="control-section filter-panel">
      <h3>Filter Cell Lines</h3>

      <fieldset className="filter-options">
        <legend className="visually-hidden">Subtypes</legend>
        {availableSubtypes.map(subtype => (
          <label key={subtype.id} className="filter-option">
            <input
              type="checkbox"
              checked={selectedSubtypes.includes(subtype.id)}
              onChange={() => toggleSubtype(subtype.id)}
            />
            <span className="color-indicator" style={{ backgroundColor: subtype.color }} aria-hidden="true" />
            <span className="label">{subtype.label}</span>
            <span className="count">({subtypeCounts[subtype.id]})</span>
          </label>
        ))}
      </fieldset>

      <label className="filter-option freezer-filter">
        <input type="checkbox" checked={filterFreezerOnly} onChange={toggleFreezerOnly} />
        <span className="freezer-k" aria-hidden="true">k</span>
        <span className="label">Kline Lab −80 °C only</span>
        <span className="count">({freezerCount})</span>
      </label>

      <div className="filter-summary" role="status">
        <span><strong>{visible.length}</strong> / {cellLines.length} cell lines shown{reasons.length ? ` (${reasons.join(', ')})` : ''}</span>
        {selectedSubtypes.length > 0 && (
          <button className="btn btn-small btn-secondary" onClick={clearSubtypeFilter}>Clear subtypes</button>
        )}
      </div>

      {hiddenCellLines.size > 0 && (
        <div className="hidden-cell-lines-indicator">
          <span>{hiddenCellLines.size} cell line{hiddenCellLines.size > 1 ? 's' : ''} hidden</span>
          <button className="btn btn-small btn-secondary" onClick={showAllCellLines}>Show all</button>
        </div>
      )}
    </div>
  );
}

export default FilterPanel;
