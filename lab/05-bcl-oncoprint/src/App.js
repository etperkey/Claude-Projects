import React from 'react';
import { useData } from './context/DataContext';
import OncoprintGrid from './components/Oncoprint/OncoprintGrid';
import OncoprintLegend from './components/Oncoprint/OncoprintLegend';
import FilterPanel from './components/Controls/FilterPanel';
import SortControls from './components/Controls/SortControls';
import GeneSelector from './components/Controls/GeneSelector';
import DisplayOptions from './components/Controls/DisplayOptions';
import ExportControls from './components/Controls/ExportControls';
import MutationDetailModal from './components/MutationDetail/MutationDetailModal';
import ContextMenu from './components/ContextMenu/ContextMenu';
import './App.css';

const CC_BY = { license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' };

// Used only if manifest.json is missing (older data builds)
const FALLBACK_SOURCES = [
  { id: 'depmap', label: 'DepMap Public 26Q3', citation: 'DepMap, Broad (2026). DepMap Public 26Q3. Dataset. depmap.org', url: 'https://depmap.org/portal/data_page/?tab=allData', usedFor: 'mutations, copy number, fusions, expression, CRISPR, model annotations', ...CC_BY },
  { id: 'prism', label: 'PRISM Repurposing Public 24Q2', citation: 'DepMap, Broad Institute (2024). Repurposing Public 24Q2.', doi: '10.6084/m9.figshare.25917643.v1', usedFor: 'drug response', ...CC_BY },
  { id: 'demeter2', label: 'DEMETER2 combined RNAi', citation: 'DepMap, Broad Institute (2019). DEMETER2 Data v6.', doi: '10.6084/m9.figshare.9170975.v1', usedFor: 'RNAi dependency', ...CC_BY },
  { id: 'procan', label: 'ProCan-DepMapSanger proteomics', citation: 'Gonçalves E, et al. Pan-cancer proteomic map of 949 human cell lines. Cancer Cell 2022.', doi: '10.1016/j.ccell.2022.06.010', usedFor: 'protein abundance', ...CC_BY },
  { id: 'cellosaurus', label: 'Cellosaurus', citation: 'Bairoch A. The Cellosaurus, a cell-line knowledge resource. J Biomol Tech 2018.', url: 'https://www.cellosaurus.org/', usedFor: 'cell-line identifiers and links', ...CC_BY },
  { id: 'lymphgen', label: 'LymphGen 2.0 (NCI)', citation: 'Wright GW, et al. A probabilistic classification tool for genetic subtypes of diffuse large B cell lymphoma with therapeutic implications. Cancer Cell 2020.', doi: '10.1016/j.ccell.2020.03.015', usedFor: 'genetic subtype calls', license: 'NCI LymphGen terms (non-commercial)', licenseUrl: 'https://llmpp.ccr.cancer.gov/lymphgen/disclaimer.html' },
  { id: 'lgsig', label: 'LymphGen-Sig', citation: 'Tumuluru S, Cooper A, et al. LymphGen-Sig: integrating genetic and transcriptional states to predict therapeutic response in DLBCL. J Clin Oncol 2026.', doi: '10.1200/JCO-26-00451', usedFor: 'expression-based subtype calls (published 294-gene model)' },
];

function SourceList({ sources }) {
  return (
    <ul className="source-list">
      {sources.map(s => (
        <li key={s.id || s.label}>
          <strong>{s.label}</strong>
          {s.usedFor ? <span className="source-use"> — {s.usedFor}</span> : null}
          <br />
          <span>{s.citation}</span>
          {s.doi && <> <a href={`https://doi.org/${s.doi}`} target="_blank" rel="noopener noreferrer">doi:{s.doi}</a></>}
          {!s.doi && s.url && <> <a href={s.url} target="_blank" rel="noopener noreferrer">{s.url.replace(/^https?:\/\//, '')}</a></>}
          {s.license && (
            <>
              {' · '}
              {s.licenseUrl
                ? <a href={s.licenseUrl} target="_blank" rel="noopener noreferrer">{s.license}</a>
                : s.license}
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

function App() {
  const { loading, error, manifest } = useData();

  if (loading) {
    return (
      <div className="app loading-state">
        <div className="loading-spinner" role="status">
          <div className="spinner" aria-hidden="true"></div>
          <p>Loading B-cell lymphoma cell-line data…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="app error-state">
        <div className="error-message" role="alert">
          <h2>The data could not be loaded</h2>
          <p>Please reload the page. If this keeps happening, the data files may be missing from this deployment.</p>
          <p className="error-detail">Details: {error}</p>
        </div>
      </div>
    );
  }

  const version = manifest?.version ? manifest.version.replace(/\.0$/, '') : '0.5';
  const release = manifest?.releases?.depmap || 'DepMap Public 26Q3';
  const sources = manifest?.sources?.length ? manifest.sources : FALLBACK_SOURCES;
  const caveats = manifest?.caveats || [];
  const modifications = manifest?.modifications
    || 'Data were filtered to B-cell lymphoma lines, re-thresholded and re-annotated for display; see the caveats above and the project repository for the build scripts.';

  return (
    <div className="app">
      <div className="beta-banner">In beta. Still testing. Not yet validated.</div>
      <header className="app-header">
        <div className="header-content">
          <h1>B-cell Lymphoma Cell <span className="k-mark">k</span>Line Oncoprint <span className="version-badge">v{version}</span></h1>
          <p className="subtitle">
            Interactive view of <a href="https://depmap.org/portal/" target="_blank" rel="noopener noreferrer">DepMap</a> lymphoma cell-line data
            {' · '}<span className="data-release">{release}{manifest?.builtAt ? ` · built ${manifest.builtAt}` : ''}</span>
            {' · '}<a href="#data-sources">Sources &amp; licences</a>
          </p>
        </div>
        <div className="header-credit">Created by Eric Perkey, MD-PhD</div>
      </header>

      <main className="app-main">
        <aside className="controls-panel" aria-label="Controls">
          <DisplayOptions />
          <ExportControls />
          <FilterPanel />
          <SortControls />
          <GeneSelector />
        </aside>

        <section className="visualization-panel" aria-label="Oncoprint">
          {caveats.length > 0 && (
            <details className="caveats-panel">
              <summary>Known data limitations ({caveats.length}) — read before interpreting</summary>
              <ul>
                {caveats.map(c => (
                  <li key={c.id || c.title}><strong>{c.title}</strong>{c.title ? ': ' : ''}{c.text}</li>
                ))}
              </ul>
            </details>
          )}
          <OncoprintLegend />
          <div className="oncoprint-container">
            <OncoprintGrid />
          </div>
        </section>
      </main>

      <footer className="app-footer" id="data-sources">
        <section className="sources-section" aria-labelledby="sources-heading">
          <h2 id="sources-heading">Data sources, licences &amp; caveats</h2>
          <SourceList sources={sources} />
          <p className="modifications"><strong>Changes made to the source data:</strong> {modifications}</p>
          <p className="build-info">
            App v{version} · {release}{manifest?.builtAt ? ` · data built ${manifest.builtAt}` : ''}.
            {' '}Not for clinical use.
          </p>
        </section>
        <div className="beta-footer">
          <p>In beta. Still testing. Do not trust anything.</p>
          <p className="bloom-quote">"Poetic influence... always proceeds by a misreading of the prior poet, an act of creative correction." — Harold Bloom, <em>The Anxiety of Influence</em></p>
        </div>
      </footer>

      <MutationDetailModal />
      <ContextMenu />
    </div>
  );
}

export default App;
