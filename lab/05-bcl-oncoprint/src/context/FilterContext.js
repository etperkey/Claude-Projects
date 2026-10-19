import React, { createContext, useContext, useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { useData } from './DataContext';
import { decodeStateFromURL } from '../utils/exportUtils';

const FilterContext = createContext();

const OVERLAY_KEYS = ['crispr', 'rnai', 'expression', 'proteomics', 'drug'];
const VALID_SORTS = new Set(['subtype', 'mutationCount', 'gene', 'overlay']);

export function FilterProvider({ children }) {
  const { genes, getDrugList, requestOverlay, overlayStatus, cellLines } = useData();
  const initializedFromURL = useRef(false);

  // Filter state
  const [selectedSubtypes, setSelectedSubtypes] = useState([]);  // Empty = all
  const [selectedPanels, setSelectedPanels] = useState(['gc_trafficking']);
  const [selectedGenes, setSelectedGenes] = useState([]);
  // Genes the user added by search; panel toggles never remove these
  const [manualGenes, setManualGenes] = useState(new Set());

  // Display options
  const [showCNV, setShowCNV] = useState(false);
  const [showSNV, setShowSNV] = useState(true);
  // Background overlays are mutually exclusive, so they live in one value
  const [overlay, setOverlayState] = useState(null);  // null | 'crispr' | 'rnai' | 'expression' | 'proteomics' | 'drug'
  const [selectedDrug, setSelectedDrug] = useState(null);  // { i, n, t, m } from drugList
  const pendingDrugIndex = useRef(null);  // drug index from the URL, resolved once the drug file arrives

  // Sort state
  const [sortBy, setSortBy] = useState('subtype');  // 'subtype' | 'mutationCount' | 'gene' | 'overlay'
  const [sortGene, setSortGene] = useState(null);
  const [sortDirection, setSortDirection] = useState('asc');

  // Modal / menu / highlight state
  const [selectedCell, setSelectedCell] = useState(null);  // { cellLineId, gene }
  const [contextMenu, setContextMenu] = useState(null);    // { type, x, y, data }
  const [highlightedGene, setHighlightedGene] = useState(null);
  const [highlightedCellLine, setHighlightedCellLine] = useState(null);

  const [hiddenCellLines, setHiddenCellLines] = useState(new Set());
  const [filterFreezerOnly, setFilterFreezerOnly] = useState(false);

  // Every gene the app knows about (used to validate URL input)
  const knownGenes = useMemo(() => {
    const s = new Set(Object.keys(genes?.geneInfo || {}));
    Object.values(genes?.panels || {}).forEach(p => (p.allGenes || []).forEach(g => s.add(g)));
    return s;
  }, [genes]);

  // Merge genes from several panels (deduped, preserving order)
  const getGenesFromPanels = useCallback((panelIds) => {
    if (!genes?.panels) return [];
    const seen = new Set();
    const merged = [];
    panelIds.forEach(pid => {
      (genes.panels[pid]?.allGenes || []).forEach(g => {
        if (!seen.has(g)) { seen.add(g); merged.push(g); }
      });
    });
    return merged;
  }, [genes]);

  const setOverlay = useCallback((key) => {
    setOverlayState(key);
    if (key !== 'drug') setSelectedDrug(null);
  }, []);

  // Initialise from URL params once the gene panels are loaded
  useEffect(() => {
    if (!genes?.panels || initializedFromURL.current) return;
    initializedFromURL.current = true;

    const urlState = decodeStateFromURL(window.location.search);

    const validPanels = (urlState.selectedPanels || []).filter(pid => genes.panels[pid]);
    const panels = validPanels.length > 0 ? validPanels : ['gc_trafficking'];
    setSelectedPanels(panels);
    const panelGenes = getGenesFromPanels(panels);
    const urlGenes = (urlState.selectedGenes || []).map(g => g.trim().toUpperCase()).filter(g => knownGenes.has(g));
    const initialGenes = urlGenes.length > 0 ? [...new Set(urlGenes)] : panelGenes;
    setSelectedGenes(initialGenes);
    const panelSet = new Set(panelGenes);
    setManualGenes(new Set(initialGenes.filter(g => !panelSet.has(g))));

    if (urlState.selectedSubtypes) setSelectedSubtypes(urlState.selectedSubtypes);
    if (urlState.sortBy && VALID_SORTS.has(urlState.sortBy)) setSortBy(urlState.sortBy);
    if (urlState.sortGene && initialGenes.includes(urlState.sortGene)) setSortGene(urlState.sortGene);
    if (urlState.sortDirection === 'asc' || urlState.sortDirection === 'desc') setSortDirection(urlState.sortDirection);
    if (urlState.showCNV !== undefined) setShowCNV(urlState.showCNV);
    if (urlState.showSNV !== undefined) setShowSNV(urlState.showSNV);
    if (urlState.filterFreezerOnly !== undefined) setFilterFreezerOnly(urlState.filterFreezerOnly);
    if (urlState.hiddenCellLines?.length) setHiddenCellLines(new Set(urlState.hiddenCellLines));

    // Mutual exclusivity: Drug > Proteomics > Expression > CRISPR > RNAi
    if (urlState.showDrugSensitivity) {
      setOverlayState('drug');
      if (Number.isInteger(urlState.selectedDrug?.i)) pendingDrugIndex.current = urlState.selectedDrug.i;
    } else if (urlState.showProteomics) setOverlayState('proteomics');
    else if (urlState.showExpression) setOverlayState('expression');
    else if (urlState.showCRISPR) setOverlayState('crispr');
    else if (urlState.showRNAi) setOverlayState('rnai');
  }, [genes, getGenesFromPanels, knownGenes]);

  // Fetch an overlay's data the first time it is switched on
  useEffect(() => {
    if (overlay) requestOverlay(overlay);
  }, [overlay, requestOverlay]);

  // Resolve a drug from the URL once the drug list has loaded
  useEffect(() => {
    if (pendingDrugIndex.current === null || overlayStatus.drug !== 'ready') return;
    const drug = getDrugList().find(d => d.i === pendingDrugIndex.current);
    if (drug) setSelectedDrug(drug);
    pendingDrugIndex.current = null;
  }, [overlayStatus, getDrugList]);

  // Never sort by a gene that is no longer on screen
  useEffect(() => {
    if ((sortBy === 'gene' || sortBy === 'overlay') && sortGene && !selectedGenes.includes(sortGene)) {
      setSortBy('subtype');
      setSortGene(null);
      setSortDirection('asc');
    }
  }, [sortBy, sortGene, selectedGenes]);

  // An overlay sort means nothing once its overlay is switched off
  useEffect(() => {
    if (sortBy === 'overlay' && !overlay) {
      setSortBy('subtype');
      setSortGene(null);
      setSortDirection('asc');
    }
  }, [sortBy, overlay]);

  // Drop hidden ids that do not exist (e.g. from an old URL)
  useEffect(() => {
    if (!cellLines.length || hiddenCellLines.size === 0) return;
    const ids = new Set(cellLines.map(cl => cl.id));
    if ([...hiddenCellLines].some(id => !ids.has(id))) {
      setHiddenCellLines(new Set([...hiddenCellLines].filter(id => ids.has(id))));
    }
  }, [cellLines, hiddenCellLines]);

  // ── Subtype filter ──
  const toggleSubtype = useCallback((subtype) => {
    setSelectedSubtypes(prev => prev.includes(subtype) ? prev.filter(s => s !== subtype) : [...prev, subtype]);
  }, []);
  const clearSubtypeFilter = useCallback(() => setSelectedSubtypes([]), []);
  const setSubtypeFilter = useCallback((subtypes) => setSelectedSubtypes(subtypes), []);

  // ── Genes ──
  const addGene = useCallback((gene) => {
    setSelectedGenes(prev => prev.includes(gene) ? prev : [...prev, gene]);
    setManualGenes(prev => new Set([...prev, gene]));
  }, []);

  const removeGene = useCallback((gene) => {
    setSelectedGenes(prev => prev.filter(g => g !== gene));
    setManualGenes(prev => {
      if (!prev.has(gene)) return prev;
      const next = new Set(prev);
      next.delete(gene);
      return next;
    });
  }, []);

  const setGenes = useCallback((list) => setSelectedGenes(list), []);

  const resetGenes = useCallback(() => {
    setSelectedGenes(getGenesFromPanels(selectedPanels));
    setManualGenes(new Set());
  }, [getGenesFromPanels, selectedPanels]);

  // Add or remove a panel; genes added by search are kept either way
  const togglePanel = useCallback((panelId) => {
    if (selectedPanels.includes(panelId)) {
      if (selectedPanels.length <= 1) return;  // cannot remove the last panel
      const next = selectedPanels.filter(p => p !== panelId);
      const keep = new Set(getGenesFromPanels(next));
      setSelectedPanels(next);
      setSelectedGenes(selectedGenes.filter(g => keep.has(g) || manualGenes.has(g)));
    } else {
      const next = [...selectedPanels, panelId];
      const existing = new Set(selectedGenes);
      const toAdd = (genes?.panels?.[panelId]?.allGenes || []).filter(g => !existing.has(g));
      setSelectedPanels(next);
      if (toAdd.length > 0) setSelectedGenes([...selectedGenes, ...toAdd]);
    }
  }, [selectedPanels, selectedGenes, manualGenes, genes, getGenesFromPanels]);

  // Replace all panels with one
  const selectPanel = useCallback((panelId) => {
    setSelectedPanels([panelId]);
    if (genes?.panels?.[panelId]?.allGenes) setSelectedGenes(genes.panels[panelId].allGenes);
    setManualGenes(new Set());
  }, [genes]);

  // ── Sorting ──
  const setSorting = useCallback((by, gene = null, direction = 'asc') => {
    setSortBy(VALID_SORTS.has(by) ? by : 'subtype');
    setSortGene(gene);
    setSortDirection(direction);
  }, []);
  const toggleSortDirection = useCallback(() => setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc'), []);

  // ── Modal ──
  const openCellDetail = useCallback((cellLineId, gene) => setSelectedCell({ cellLineId, gene }), []);
  const closeCellDetail = useCallback(() => setSelectedCell(null), []);

  // ── Display options ──
  const toggleCNV = useCallback(() => setShowCNV(prev => !prev), []);
  const toggleSNV = useCallback(() => setShowSNV(prev => !prev), []);
  const toggleOverlay = useCallback((key) => setOverlay(overlay === key ? null : key), [overlay, setOverlay]);
  const toggleCRISPR = useCallback(() => toggleOverlay('crispr'), [toggleOverlay]);
  const toggleRNAi = useCallback(() => toggleOverlay('rnai'), [toggleOverlay]);
  const toggleExpression = useCallback(() => toggleOverlay('expression'), [toggleOverlay]);
  const toggleProteomics = useCallback(() => toggleOverlay('proteomics'), [toggleOverlay]);
  const toggleDrugSensitivity = useCallback(() => toggleOverlay('drug'), [toggleOverlay]);
  const selectDrug = useCallback((drug) => setSelectedDrug(drug), []);

  // ── Context menu ──
  const openContextMenu = useCallback((type, x, y, data) => setContextMenu({ type, x, y, data }), []);
  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  // ── Highlights ──
  const toggleHighlightGene = useCallback((gene) => setHighlightedGene(prev => prev === gene ? null : gene), []);
  const toggleHighlightCellLine = useCallback((id) => setHighlightedCellLine(prev => prev === id ? null : id), []);
  const highlightCrosshair = useCallback((gene, id) => {
    setHighlightedGene(prev => prev === gene ? null : gene);
    setHighlightedCellLine(prev => prev === id ? null : id);
  }, []);
  const clearHighlights = useCallback(() => {
    setHighlightedGene(null);
    setHighlightedCellLine(null);
  }, []);

  // ── Hidden lines / freezer ──
  const hideCellLine = useCallback((id) => setHiddenCellLines(prev => new Set([...prev, id])), []);
  const showAllCellLines = useCallback(() => setHiddenCellLines(new Set()), []);
  const toggleFreezerOnly = useCallback(() => setFilterFreezerOnly(prev => !prev), []);

  const value = {
    // Filter state
    selectedSubtypes,
    selectedGenes,
    selectedPanels,
    manualGenes,
    // Display options
    showCNV,
    showSNV,
    overlay,
    showCRISPR: overlay === 'crispr',
    showRNAi: overlay === 'rnai',
    showExpression: overlay === 'expression',
    showProteomics: overlay === 'proteomics',
    showDrugSensitivity: overlay === 'drug',
    selectedDrug,
    // Sort state
    sortBy,
    sortGene,
    sortDirection,
    // Modal state
    selectedCell,
    // Filter actions
    toggleSubtype,
    clearSubtypeFilter,
    setSubtypeFilter,
    // Gene actions
    addGene,
    removeGene,
    setGenes,
    resetGenes,
    togglePanel,
    selectPanel,
    // Display options actions
    toggleCNV,
    toggleSNV,
    setOverlay,
    toggleCRISPR,
    toggleRNAi,
    toggleExpression,
    toggleProteomics,
    toggleDrugSensitivity,
    selectDrug,
    // Sort actions
    setSorting,
    toggleSortDirection,
    // Modal actions
    openCellDetail,
    closeCellDetail,
    // Context menu
    contextMenu,
    openContextMenu,
    closeContextMenu,
    // Highlights
    highlightedGene,
    highlightedCellLine,
    toggleHighlightGene,
    toggleHighlightCellLine,
    highlightCrosshair,
    clearHighlights,
    // Hidden cell lines
    hiddenCellLines,
    hideCellLine,
    showAllCellLines,
    // Freezer inventory filter
    filterFreezerOnly,
    toggleFreezerOnly,
  };

  return (
    <FilterContext.Provider value={value}>
      {children}
    </FilterContext.Provider>
  );
}

export { OVERLAY_KEYS };

export function useFilter() {
  const context = useContext(FilterContext);
  if (!context) {
    throw new Error('useFilter must be used within FilterProvider');
  }
  return context;
}
