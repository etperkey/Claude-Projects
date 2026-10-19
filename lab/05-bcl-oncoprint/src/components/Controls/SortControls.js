import React from 'react';
import { useFilter } from '../../context/FilterContext';
import { OVERLAY_INFO } from '../Oncoprint/oncoprintTheme';
import './SortControls.css';

// Wording for each direction, so "ascending" never has to be decoded
function directionLabel(sortBy, dir, overlay) {
  if (sortBy === 'subtype') return dir === 'asc' ? 'A → Z' : 'Z → A';
  if (sortBy === 'mutationCount') return dir === 'desc' ? 'Most mutations first' : 'Fewest mutations first';
  const extreme = overlay ? OVERLAY_INFO[overlay].extreme : null;
  if (sortBy === 'overlay') return dir === 'desc' ? `Most ${extreme} first` : `Least ${extreme} first`;
  // gene
  if (overlay) return dir === 'desc' ? `Altered first, then most ${extreme}` : `Unaltered first, then least ${extreme}`;
  return dir === 'desc' ? 'Altered first' : 'Unaltered first';
}

function SortControls() {
  const { sortBy, sortGene, sortDirection, setSorting, toggleSortDirection, selectedGenes, overlay } = useFilter();
  const needsGene = sortBy === 'gene' || (sortBy === 'overlay' && overlay !== 'drug');

  const handleSortByChange = (e) => {
    const value = e.target.value;
    if (value === 'gene' || value === 'overlay') {
      const gene = selectedGenes.includes(sortGene) ? sortGene : (selectedGenes[0] || null);
      setSorting(value, gene, 'desc');
    } else {
      setSorting(value, null, value === 'subtype' ? 'asc' : 'desc');
    }
  };

  return (
    <div className="control-section sort-controls">
      <h3>Sort Cell Lines</h3>

      <div className="sort-row">
        <label htmlFor="sort-by">Sort by</label>
        <select id="sort-by" value={sortBy === 'overlay' && !overlay ? 'subtype' : sortBy} onChange={handleSortByChange}>
          <option value="subtype">Subtype</option>
          <option value="mutationCount">Mutation count</option>
          <option value="gene">Gene alteration</option>
          {overlay && <option value="overlay">{OVERLAY_INFO[overlay].label} value</option>}
        </select>
      </div>

      {needsGene && (
        <div className="sort-row">
          <label htmlFor="sort-gene">Gene</label>
          <select id="sort-gene" value={sortGene || ''} onChange={(e) => setSorting(sortBy, e.target.value, sortDirection)}>
            {selectedGenes.map(gene => (
              <option key={gene} value={gene}>{gene}</option>
            ))}
          </select>
        </div>
      )}

      <div className="sort-row">
        <span className="sort-label" id="sort-dir-label">Order</span>
        <button
          className="btn btn-secondary btn-small direction-btn"
          onClick={toggleSortDirection}
          aria-describedby="sort-dir-label"
          title="Reverse the order"
        >
          {directionLabel(sortBy, sortDirection, overlay)}
        </button>
      </div>
      {sortBy === 'gene' && (
        <p className="sort-hint">Altered = mutation, fusion{' '}or copy-number change (when shown). Lines without data go last.</p>
      )}
    </div>
  );
}

export default SortControls;
