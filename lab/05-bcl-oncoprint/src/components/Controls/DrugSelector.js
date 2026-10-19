import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useData } from '../../context/DataContext';
import { useFilter } from '../../context/FilterContext';
import './DrugSelector.css';

function DrugSelector() {
  const { getDrugList, overlayStatus } = useData();
  const { selectedDrug, selectDrug } = useFilter();
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  const status = overlayStatus.drug;
  const drugList = getDrugList();

  // Close on outside click or Escape
  useEffect(() => {
    const onDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) setIsOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setIsOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const filteredDrugs = useMemo(() => {
    const term = searchTerm.toLowerCase();
    if (!term) return drugList;
    return drugList.filter(d =>
      d.n.toLowerCase().includes(term) ||
      (d.t && d.t.toLowerCase().includes(term)) ||
      (d.m && d.m.toLowerCase().includes(term))
    );
  }, [drugList, searchTerm]);

  // Group by mechanism of action; unannotated compounds last
  const groupedDrugs = useMemo(() => {
    const groups = {};
    filteredDrugs.forEach(d => {
      const moa = d.m || 'No mechanism annotated';
      (groups[moa] = groups[moa] || []).push(d);
    });
    return Object.entries(groups).sort(([a], [b]) => {
      if (a === 'No mechanism annotated') return 1;
      if (b === 'No mechanism annotated') return -1;
      return a.localeCompare(b);
    });
  }, [filteredDrugs]);

  const handleSelect = (drug) => {
    selectDrug(drug);
    setIsOpen(false);
    setSearchTerm('');
  };

  if (status !== 'ready') {
    return (
      <div className="drug-selector" role="status">
        <div className="drug-selector-trigger drug-loading">
          {status === 'error' ? 'Drug data failed to load' : 'Loading drug list…'}
        </div>
      </div>
    );
  }

  return (
    <div className="drug-selector" ref={containerRef}>
      <button
        type="button"
        className="drug-selector-trigger"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        {selectedDrug
          ? <span className="selected-drug-name">{selectedDrug.n}</span>
          : <span className="drug-placeholder">Select a drug…</span>}
        <span className="drug-arrow" aria-hidden="true">{isOpen ? '▲' : '▼'}</span>
      </button>

      {isOpen && (
        <div className="drug-dropdown">
          <input
            type="search"
            className="drug-search"
            aria-label="Search drugs by name, target or mechanism"
            placeholder="Search drugs, targets, MOA…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            autoFocus
          />
          <div className="drug-list" role="listbox" aria-label="Drugs">
            {groupedDrugs.length === 0 && (
              <div className="drug-no-results">No drugs match "{searchTerm}"</div>
            )}
            {groupedDrugs.map(([moa, drugs]) => (
              <div key={moa} className="drug-group" role="group" aria-label={moa}>
                <div className="drug-group-header">{moa}</div>
                {drugs.map(drug => (
                  <button
                    type="button"
                    key={drug.i}
                    role="option"
                    aria-selected={selectedDrug?.i === drug.i}
                    className={`drug-item ${selectedDrug?.i === drug.i ? 'active' : ''}`}
                    onClick={() => handleSelect(drug)}
                  >
                    <span className="drug-name">{drug.n}</span>
                    {drug.t && <span className="drug-target">{drug.t}</span>}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="drug-count">{filteredDrugs.length} compounds · log2 fold-change at 2.5 µM</div>
        </div>
      )}
    </div>
  );
}

export default DrugSelector;
