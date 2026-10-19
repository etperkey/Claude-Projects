import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { buildFusionIndex } from '../utils/cellClassification';

const DataContext = createContext();

const DATA_URL = (file) => `${process.env.PUBLIC_URL}/data/${file}`;

// Overlay files are only fetched the first time their overlay is switched on.
const OVERLAY_FILES = {
  crispr: ['crispr_gene_effect.json', 'crispr_dependency.json'],
  rnai: ['rnai_dependency.json'],
  expression: ['expression.json'],
  proteomics: ['proteomics.json'],
  drug: ['drug_sensitivity.json'],
};

const CNV_CODES = { D: 'hom_del', L: 'het_loss', N: 'neutral', G: 'gain', A: 'amp' };

async function fetchJSON(file, { optional = false } = {}) {
  let res;
  try {
    res = await fetch(DATA_URL(file));
  } catch (e) {
    if (optional) return null;
    throw e;
  }
  // A missing file can come back as the SPA's index.html with status 200, so check the type too
  const type = res.headers.get('content-type') || '';
  if (!res.ok || type.includes('text/html')) {
    if (optional) return null;
    throw new Error(`Could not load ${file} (HTTP ${res.status})`);
  }
  try {
    return await res.json();
  } catch (e) {
    if (optional) return null;
    throw new Error(`${file} is not valid JSON`);
  }
}

/** Expand cnv.json (columnar v0.5, or the v0.4 array) to { "LINE|GENE": {copyRatio, status} }. */
function expandCnv(cnvData) {
  const map = {};
  const byLine = {};
  if (Array.isArray(cnvData)) {
    cnvData.forEach(c => {
      const entry = { copyRatio: c.copyRatio ?? c.log2, status: c.status };
      map[`${c.cellLineId}|${c.gene}`] = entry;
      (byLine[c.cellLineId] = byLine[c.cellLineId] || []).push({ gene: c.gene, ...entry });
    });
    return { map, byLine, meta: null };
  }
  const { lines = [], genes = [], rel = [], status = [] } = cnvData || {};
  lines.forEach((lineId, li) => {
    const st = status[li] || '';
    const ratios = rel[li] || [];
    const list = [];
    genes.forEach((gene, gi) => {
      const code = st[gi];
      if (!code || code === '-') return;
      const entry = { copyRatio: ratios[gi], status: CNV_CODES[code] || 'neutral' };
      map[`${lineId}|${gene}`] = entry;
      list.push({ gene, ...entry });
    });
    byLine[lineId] = list;
  });
  return { map, byLine, meta: cnvData?.meta || null };
}

function keyedMap(entries, valueKey) {
  const out = {};
  (entries || []).forEach(d => {
    if (d[valueKey] !== undefined && d[valueKey] !== null) out[`${d.c}|${d.g}`] = d[valueKey];
  });
  return out;
}

export function DataProvider({ children }) {
  const [core, setCore] = useState(null);       // eagerly loaded data
  const [overlays, setOverlays] = useState({});  // { crispr: {...}, rnai: {...}, ... }
  const [overlayStatus, setOverlayStatus] = useState({});  // { key: 'loading' | 'ready' | 'error' }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const inflight = useRef({});

  useEffect(() => {
    let cancelled = false;
    async function loadCore() {
      try {
        const [manifest, cellLines, mutationsData, cnvData, genesData, fusionsData, lymphgenData, drugTargetsData] = await Promise.all([
          fetchJSON('manifest.json', { optional: true }),
          fetchJSON('cell_lines.json'),
          fetchJSON('mutations.json'),
          fetchJSON('cnv.json'),
          fetchJSON('genes.json'),
          fetchJSON('fusions.json', { optional: true }),
          fetchJSON('lymphgen.json', { optional: true }),
          fetchJSON('drug_targets.json', { optional: true }),
        ]);

        // Mutations: { "LINE|GENE": [records] } plus a per-line index
        const mutationMap = {};
        const mutationsByLine = {};
        mutationsData.forEach(mut => {
          const key = `${mut.cellLineId}|${mut.gene}`;
          (mutationMap[key] = mutationMap[key] || []).push(mut);
          (mutationsByLine[mut.cellLineId] = mutationsByLine[mut.cellLineId] || []).push(mut);
        });
        const mutationCounts = {};
        Object.entries(mutationsByLine).forEach(([id, list]) => { mutationCounts[id] = list.length; });

        const cnv = expandCnv(cnvData);
        const fusions = fusionsData || {};

        // Profiled sets: from the manifest, else derived from the data (v0.4 fallback)
        const profiled = {};
        const mp = manifest?.profiled || {};
        Object.keys(mp).forEach(k => { profiled[k] = new Set(mp[k]); });
        if (!profiled.mutations) {
          profiled.mutations = new Set(mutationsData.filter(m => m.source !== 'Literature').map(m => m.cellLineId));
        }
        if (!profiled.cnv) profiled.cnv = new Set(Object.keys(cnv.byLine));
        if (!profiled.fusions) {
          profiled.fusions = new Set(cellLines.filter(cl => cl.inDepMap !== false && !cl.id.startsWith('KLINE-')).map(cl => cl.id));
        }
        if (!profiled.lymphgen) profiled.lymphgen = new Set(Object.keys(lymphgenData || {}));

        if (cancelled) return;
        setCore({
          manifest: manifest || null,
          cellLines,
          genes: genesData,
          mutationMap,
          mutationsByLine,
          mutationCounts,
          cnvMap: cnv.map,
          cnvByLine: cnv.byLine,
          cnvMeta: cnv.meta,
          fusions,
          fusionIndex: buildFusionIndex(fusions),
          lymphgen: lymphgenData || {},
          drugTargets: drugTargetsData?.geneTargets || {},
          profiled,
        });
        setLoading(false);
      } catch (err) {
        console.error('Error loading data:', err);
        if (!cancelled) {
          setError(err.message);
          setLoading(false);
        }
      }
    }
    loadCore();
    return () => { cancelled = true; };
  }, []);

  // Fetch an overlay's files the first time it is needed. Safe to call repeatedly.
  const requestOverlay = useCallback((key) => {
    if (!OVERLAY_FILES[key]) return Promise.resolve();
    if (inflight.current[key]) return inflight.current[key];
    setOverlayStatus(s => ({ ...s, [key]: 'loading' }));
    const p = Promise.all(OVERLAY_FILES[key].map(f => fetchJSON(f))).then(files => {
      let parsed;
      if (key === 'crispr') {
        const [effect, dep] = files;
        parsed = {
          meta: effect.meta,
          screened: new Set(effect.screenedLines || dep.screenedLines || []),
          effect: keyedMap(effect.effects, 'e'),
          dep: keyedMap(dep.dependencies, 'p'),
        };
      } else if (key === 'rnai') {
        const [r] = files;
        parsed = { meta: r.meta, screened: new Set(r.screenedLines || []), effect: keyedMap(r.entries, 'e'), dep: keyedMap(r.entries, 'p') };
      } else if (key === 'expression' || key === 'proteomics') {
        const [r] = files;
        parsed = { meta: r.meta, screened: new Set(r.screenedLines || []), values: keyedMap(r.entries, 'v') };
      } else {
        const [r] = files;
        parsed = { meta: r.meta, screened: new Set(r.screenedLines || []), raw: r };
      }
      setOverlays(o => ({ ...o, [key]: parsed }));
      setOverlayStatus(s => ({ ...s, [key]: 'ready' }));
    }).catch(err => {
      console.error(`Error loading ${key} overlay:`, err);
      inflight.current[key] = null;  // allow a retry
      setOverlayStatus(s => ({ ...s, [key]: 'error' }));
    });
    inflight.current[key] = p;
    return p;
  }, []);

  const value = useMemo(() => {
    const c = core || {
      cellLines: [], genes: { categories: {}, allGenes: [] }, mutationMap: {}, mutationsByLine: {}, mutationCounts: {},
      cnvMap: {}, cnvByLine: {}, fusions: {}, fusionIndex: new Map(), lymphgen: {}, drugTargets: {}, profiled: {}, manifest: null,
    };
    const o = overlays;
    const EMPTY = [];
    const EMPTY_SET = new Set();

    // Before an overlay file arrives, the manifest already says which lines were screened
    const screenedSet = (key) => o[key]?.screened || c.profiled[key] || EMPTY_SET;
    const OVERLAY_LAYERS = new Set(['crispr', 'rnai', 'expression', 'proteomics', 'drug']);

    const isProfiled = (layer, cellLineId) => {
      const s = OVERLAY_LAYERS.has(layer) ? screenedSet(layer) : c.profiled[layer];
      return !!s && s.has(cellLineId);
    };

    const getMutations = (cellLineId, gene) => c.mutationMap[`${cellLineId}|${gene}`] || EMPTY;
    const getCnv = (cellLineId, gene) => c.cnvMap[`${cellLineId}|${gene}`] || null;

    const getGeneCategory = (panelId, gene) => {
      const panel = c.genes.panels?.[panelId];
      if (!panel?.categories) return 'other';
      for (const [category, geneList] of Object.entries(panel.categories)) {
        if (geneList.includes(gene)) return category;
      }
      return 'other';
    };

    const drugRaw = o.drug?.raw || null;

    return {
      // Core data
      manifest: c.manifest,
      cellLines: c.cellLines,
      genes: c.genes,
      loading,
      error,
      profiled: c.profiled,
      isProfiled,
      cnvMeta: c.cnvMeta,

      // Mutations / CNV / fusions
      getMutations,
      getCnv,
      hasMutation: (id, gene) => getMutations(id, gene).length > 0,
      getMutationCount: (id) => c.mutationCounts[id] || 0,
      getMutationsForCellLine: (id) => c.mutationsByLine[id] || EMPTY,
      getCnvForCellLine: (id) => c.cnvByLine[id] || EMPTY,
      getFusionsForCellLine: (id) => c.fusions[id] || EMPTY,
      fusionIndex: c.fusionIndex,
      getFusionEntries: (id, gene) => c.fusionIndex.get(`${id}|${gene}`) || EMPTY,

      // Genes and panels
      getGeneRole: (gene) => c.genes.geneRoles?.[gene] || null,
      getGenesByCategory: (panelId, category) => c.genes.panels?.[panelId]?.categories?.[category] || EMPTY,
      getGeneCategory,
      getPanel: (panelId) => c.genes.panels?.[panelId] || null,
      getPanelList: () => Object.entries(c.genes.panels || {}).map(([id, panel]) => ({
        id, name: panel.name, description: panel.description, geneCount: panel.allGenes?.length || 0,
      })),
      getCategoryColor: (category) => c.genes.categoryColors?.[category] || '#6b7280',
      getGeneInfo: (gene) => c.genes.geneInfo?.[gene] || null,

      // Overlays (fetched lazily; call requestOverlay(key) when one is switched on)
      requestOverlay,
      overlayStatus,
      overlayMeta: (key) => o[key]?.meta || null,

      getCrisprDep: (id, gene) => o.crispr?.dep[`${id}|${gene}`] ?? null,
      getCrisprEffect: (id, gene) => o.crispr?.effect[`${id}|${gene}`] ?? null,
      hasCrisprData: (id) => screenedSet('crispr').has(id),
      crisprScreenedLines: screenedSet('crispr'),

      getRnaiEffect: (id, gene) => o.rnai?.effect[`${id}|${gene}`] ?? null,
      getRnaiDep: (id, gene) => o.rnai?.dep[`${id}|${gene}`] ?? null,
      hasRnaiData: (id) => screenedSet('rnai').has(id),
      rnaiScreenedLines: screenedSet('rnai'),

      getExpression: (id, gene) => o.expression?.values[`${id}|${gene}`] ?? null,
      hasExpressionData: (id) => screenedSet('expression').has(id),
      expressionScreenedLines: screenedSet('expression'),

      getProteomics: (id, gene) => o.proteomics?.values[`${id}|${gene}`] ?? null,
      hasProteomicsData: (id) => screenedSet('proteomics').has(id),
      proteomicsScreenedLines: screenedSet('proteomics'),

      drugSensitivity: drugRaw,
      getDrugSensitivity: (id, drugIdx) => {
        const v = drugRaw?.data?.[id]?.[String(drugIdx)];
        return v !== undefined ? v : null;
      },
      getDrugList: () => drugRaw?.drugList || EMPTY,
      getDrugsForGene: (gene) => c.drugTargets[gene] || EMPTY,
      getTopSensitiveDrugs: (id, n = 10) => {
        const cellData = drugRaw?.data?.[id];
        if (!cellData) return EMPTY;
        const drugList = drugRaw.drugList || [];
        return Object.entries(cellData)
          .map(([idx, val]) => ({ drug: drugList[parseInt(idx, 10)], value: val }))
          .filter(e => e.drug)
          .sort((a, b) => a.value - b.value)  // more negative log2 fold-change = more sensitive
          .slice(0, n);
      },
      hasDrugData: (id) => screenedSet('drug').has(id),
      drugScreenedLines: screenedSet('drug'),

      getLymphgenSubtype: (id) => c.lymphgen[id] || null,
    };
  }, [core, overlays, overlayStatus, loading, error, requestOverlay]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within DataProvider');
  }
  return context;
}
