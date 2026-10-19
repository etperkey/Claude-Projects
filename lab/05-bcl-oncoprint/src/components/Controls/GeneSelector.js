import React, { useState, useMemo } from 'react';
import { useData } from '../../context/DataContext';
import { useFilter } from '../../context/FilterContext';
import './GeneSelector.css';

const formatCategoryName = (name) => name.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

function GeneSelector() {
  const { genes, getPanelList, getPanel, getCategoryColor, getGeneInfo } = useData();
  const { selectedGenes, selectedPanels, addGene, removeGene, resetGenes, togglePanel, setGenes } = useFilter();
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedCategory, setExpandedCategory] = useState(null);

  const panelList = useMemo(() => getPanelList(), [getPanelList]);
  const selectedSet = useMemo(() => new Set(selectedGenes), [selectedGenes]);

  // Categories of the selected panels (first panel wins for shared genes)
  const mergedCategories = useMemo(() => {
    const result = {};
    const assigned = new Set();
    selectedPanels.forEach(panelId => {
      const panel = getPanel(panelId);
      if (!panel?.categories) return;
      Object.entries(panel.categories).forEach(([category, geneList]) => {
        geneList.forEach(g => {
          if (!assigned.has(g)) {
            assigned.add(g);
            (result[category] = result[category] || []).push(g);
          }
        });
      });
    });
    return result;
  }, [selectedPanels, getPanel]);

  // Search every gene the app has data for, by symbol or alias (e.g. BIM, PU.1, HIST1H1E)
  const searchIndex = useMemo(() => {
    const all = new Set(Object.keys(genes.geneInfo || {}));
    Object.values(genes.panels || {}).forEach(p => (p.allGenes || []).forEach(g => all.add(g)));
    return [...all].map(g => {
      const info = genes.geneInfo?.[g];
      const aliases = [...(info?.aliases || []), info?.displayName || ''].filter(Boolean).map(a => a.toLowerCase());
      return { gene: g, lower: g.toLowerCase(), aliases, mutated: info?.mutatedLines || 0 };
    });
  }, [genes]);

  const term = searchTerm.trim().toLowerCase();
  const results = useMemo(() => {
    if (!term) return [];
    const scored = [];
    searchIndex.forEach(e => {
      let score = null;
      if (e.lower === term) score = 0;
      else if (e.aliases.some(a => a === term)) score = 1;
      else if (e.lower.startsWith(term)) score = 2;
      else if (e.aliases.some(a => a.includes(term))) score = 3;
      else if (e.lower.includes(term)) score = 4;
      if (score !== null) scored.push({ ...e, score });
    });
    return scored.sort((a, b) => a.score - b.score || b.mutated - a.mutated || a.gene.localeCompare(b.gene));
  }, [term, searchIndex]);

  const toggleGene = (gene) => (selectedSet.has(gene) ? removeGene(gene) : addGene(gene));

  const toggleCategory = (category) => {
    const categoryGenes = mergedCategories[category] || [];
    if (categoryGenes.every(g => selectedSet.has(g))) categoryGenes.forEach(g => removeGene(g));
    else categoryGenes.forEach(g => addGene(g));
  };

  const geneRow = (gene) => {
    const info = getGeneInfo(gene);
    const alias = info?.aliases?.filter(a => a !== gene).join(', ');
    return (
      <label key={gene} className="gene-option">
        <input type="checkbox" checked={selectedSet.has(gene)} onChange={() => toggleGene(gene)} />
        <span className="gene-name">{gene}{alias ? <span className="gene-alias"> ({alias})</span> : null}</span>
        {info && (
          <span className="gene-freq" title={`Mutated in ${info.mutatedLines} cell lines`}>{info.mutatedLines}</span>
        )}
      </label>
    );
  };

  return (
    <div className="control-section gene-selector">
      <h3>Gene Panels</h3>

      <fieldset className="panel-checkbox-list">
        <legend className="visually-hidden">Gene panels</legend>
        {panelList.map(panel => {
          const isActive = selectedPanels.includes(panel.id);
          const isOnly = isActive && selectedPanels.length === 1;
          return (
            <label
              key={panel.id}
              className={`panel-option${isActive ? ' active' : ''}`}
              title={isOnly ? 'At least one panel must remain selected' : panel.description || ''}
            >
              <input type="checkbox" checked={isActive} disabled={isOnly} onChange={() => togglePanel(panel.id)} />
              <span className="panel-option-name">{panel.name}</span>
              <span className="panel-option-count">({panel.geneCount})</span>
            </label>
          );
        })}
      </fieldset>

      <div className="gene-search">
        <input
          type="search"
          aria-label="Search all genes by symbol or alias"
          placeholder="Search all genes (e.g. EZH2, BIM)…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {term ? (
        <div className="all-genes-search">
          <p className="search-info" role="status">
            {results.length === 0 ? 'No gene matches.' : `${results.length} gene${results.length === 1 ? '' : 's'}${results.length > 50 ? ' (showing 50)' : ''} · number = mutated lines`}
          </p>
          <div className="gene-list">{results.slice(0, 50).map(r => geneRow(r.gene))}</div>
        </div>
      ) : (
        <div className="gene-categories">
          {Object.entries(mergedCategories).map(([category, categoryGenes]) => {
            const open = expandedCategory === category;
            return (
              <div key={category} className="gene-category">
                <button
                  type="button"
                  className="category-header"
                  aria-expanded={open}
                  onClick={() => setExpandedCategory(open ? null : category)}
                >
                  <span className="category-color" style={{ backgroundColor: getCategoryColor(category) }} aria-hidden="true" />
                  <span className="category-name">{formatCategoryName(category)}</span>
                  <span className="category-count">
                    {categoryGenes.filter(g => selectedSet.has(g)).length}/{categoryGenes.length}
                  </span>
                  <span className="expand-icon" aria-hidden="true">{open ? '−' : '+'}</span>
                </button>
                {open && (
                  <div className="category-genes">
                    <button type="button" className="btn btn-small btn-secondary toggle-all" onClick={() => toggleCategory(category)}>
                      {categoryGenes.every(g => selectedSet.has(g)) ? 'Remove all' : 'Add all'}
                    </button>
                    {categoryGenes.map(geneRow)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="gene-actions">
        <span className="selected-count">{selectedGenes.length} genes shown</span>
        <div className="action-buttons">
          <button type="button" className="btn btn-small btn-secondary" onClick={() => setGenes([])} title="Remove all genes">Clear</button>
          <button type="button" className="btn btn-small btn-secondary" onClick={resetGenes} title="Back to the selected panels' genes">Reset</button>
        </div>
      </div>
    </div>
  );
}

export default GeneSelector;
