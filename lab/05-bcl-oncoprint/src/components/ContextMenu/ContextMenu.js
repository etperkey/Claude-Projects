import React, { useEffect, useRef, useMemo, useCallback } from 'react';
import ReactDOM from 'react-dom';
import { useFilter } from '../../context/FilterContext';
import { useData } from '../../context/DataContext';
import { getKeyDrivers } from '../../utils/driverUtils';
import { depmapCellLineUrl, cellosaurusSearchUrl, isDepMapId } from '../../utils/externalLinks';
import FREEZER_INVENTORY from '../../data/freezerInventory';
import './ContextMenu.css';

const SUBTYPE_LABELS = {
  DLBCL_GCB: 'Diffuse large B-cell lymphoma, germinal-centre B-cell type',
  DLBCL_ABC: 'Diffuse large B-cell lymphoma, activated B-cell type',
  Burkitt: 'Burkitt lymphoma',
  MCL: 'Mantle cell lymphoma',
  FL: 'Follicular lymphoma',
  CLL: 'Chronic lymphocytic leukaemia',
  PEL: 'Primary effusion lymphoma',
  MZL: 'Marginal zone lymphoma',
  PMBL: 'Primary mediastinal B-cell lymphoma',
  Other: 'Other / unclassified B-cell lymphoma',
};

const enc = encodeURIComponent;

const BADGE_TOOLTIPS = {
  Oncogene: 'Activating mutation in an oncogene (DepMap flag or curated gene role)',
  TSG: 'Mutation in a tumour suppressor gene (DepMap flag or curated gene role)',
  Hotspot: 'Recurrent cancer hotspot',
  Truncating: 'Nonsense, frameshift or splice-site mutation',
  Recurrent: 'Known recurrent translocation in lymphoma',
  Structural: 'Structural rearrangement involving a known driver gene',
  'No literature': 'No CIViC, COSMIC, ClinVar or Hess-driver annotation for this variant',
  'Literature call': 'Variant curated from a publication (DepMap did not profile this line)',
  'Re-annotated': 'DepMap call re-assigned to this gene by genomic coordinate',
  'RNA-seq': 'Detected by STAR-Fusion in DepMap RNA-seq (24Q4)',
};

function badgeClass(badge) {
  const lower = badge.toLowerCase();
  if (lower === 'oncogene') return 'oncogene';
  if (lower === 'tsg') return 'tsg';
  if (lower === 'hotspot') return 'hotspot';
  if (lower === 'truncating') return 'truncating';
  if (lower === 'recurrent') return 'recurrent';
  if (lower.includes('partner')) return 'ig-partner';
  if (lower === 'structural') return 'structural';
  if (lower === 'no literature') return 'no-literature';
  if (lower.startsWith('t(') || lower.startsWith('der(')) return 'translocation';
  if (lower === 'rna-seq') return 'rna-seq';
  if (lower === 'literature call' || lower === 're-annotated') return 'curated';
  return '';
}

function badgeTooltip(badge) {
  if (BADGE_TOOLTIPS[badge]) return BADGE_TOOLTIPS[badge];
  const lower = badge.toLowerCase();
  if (lower.includes('partner')) return `Rearranged with an immunoglobulin locus (${badge})`;
  if (lower.startsWith('t(')) return `Cytogenetic event: ${badge}`;
  if (lower.startsWith('via ')) return `Breakpoint in ${badge.slice(4)}, next to the driver gene`;
  return badge;
}

// Menu building blocks live at module scope so a re-render (e.g. an overlay finishing
// loading) does not remount them and drop keyboard focus.
function MenuItem({ onSelect, run, icon, label, className = '', active = false }) {
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      className={`context-menu-item ${className} ${active ? 'active' : ''}`}
      onClick={() => run(onSelect)}
    >
      <span className="item-icon" aria-hidden="true">{icon}</span>
      <span className="item-label">{label}</span>
    </button>
  );
}

function MenuLink({ href, label, onClose }) {
  if (!href) return null;
  return (
    <a
      role="menuitem"
      tabIndex={-1}
      className="context-menu-item external-link"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClose}
    >
      <span className="item-icon" aria-hidden="true">↗</span>
      <span className="item-label">{label}</span>
    </a>
  );
}

const Divider = () => <div className="context-menu-divider" role="separator" />;
const Header = ({ children, style }) => <div className="context-menu-header" role="presentation" style={style}>{children}</div>;

function ContextMenu() {
  const {
    contextMenu, closeContextMenu,
    toggleHighlightGene, toggleHighlightCellLine, highlightCrosshair,
    highlightedGene, highlightedCellLine,
    hideCellLine,
    setSorting, sortBy, sortGene, removeGene,
    openCellDetail,
  } = useFilter();

  const { cellLines, getMutationsForCellLine, getCnvForCellLine, getFusionsForCellLine, getLymphgenSubtype, getGeneRole } = useData();

  const menuRef = useRef(null);
  const returnFocusRef = useRef(null);

  // Remember what had focus so it can be restored when the menu closes
  useEffect(() => {
    if (!contextMenu) return undefined;
    returnFocusRef.current = document.activeElement;
    return () => {
      const back = returnFocusRef.current;
      if (back && typeof back.focus === 'function' && document.contains(back)) back.focus();
    };
  }, [contextMenu]);

  // Keep the menu inside the viewport, then focus its first item
  useEffect(() => {
    if (!contextMenu || !menuRef.current) return;
    const menu = menuRef.current;
    const rect = menu.getBoundingClientRect();
    let x = contextMenu.x;
    let y = contextMenu.y;
    if (x + rect.width > window.innerWidth - 8) x = window.innerWidth - rect.width - 8;
    if (y + rect.height > window.innerHeight - 8) y = window.innerHeight - rect.height - 8;
    menu.style.left = `${Math.max(8, x)}px`;
    menu.style.top = `${Math.max(8, y)}px`;
    const first = menu.querySelector('[role="menuitem"]');
    if (first) first.focus();
  }, [contextMenu]);

  // Keyboard: Esc / Tab close; arrows, Home and End move between items
  useEffect(() => {
    if (!contextMenu) return undefined;
    const handleKey = (e) => {
      const menu = menuRef.current;
      if (e.key === 'Escape' || e.key === 'Tab') {
        if (e.key === 'Escape') e.preventDefault();
        closeContextMenu();
        return;
      }
      if (!menu || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      const items = [...menu.querySelectorAll('[role="menuitem"]')];
      if (items.length === 0) return;
      e.preventDefault();
      const idx = items.indexOf(document.activeElement);
      let next;
      if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = items.length - 1;
      else if (e.key === 'ArrowDown') next = idx < 0 ? 0 : (idx + 1) % items.length;
      else next = idx <= 0 ? items.length - 1 : idx - 1;
      items[next].focus();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [contextMenu, closeContextMenu]);

  const cellLineRecord = useMemo(() => {
    const id = contextMenu?.data?.cellLineId;
    return id ? cellLines.find(cl => cl.id === id) || null : null;
  }, [contextMenu, cellLines]);

  // Drivers and fusions are shown only in the cell-line menu, so only compute them there
  const { drivers, fusions } = useMemo(() => {
    if (contextMenu?.type !== 'cellLine' || !contextMenu.data?.cellLineId) return { drivers: [], fusions: [] };
    return getKeyDrivers(contextMenu.data.cellLineId, getMutationsForCellLine, getCnvForCellLine, getFusionsForCellLine, getGeneRole);
  }, [contextMenu, getMutationsForCellLine, getCnvForCellLine, getFusionsForCellLine, getGeneRole]);

  const handleAction = useCallback((action) => {
    closeContextMenu();
    action();
  }, [closeContextMenu]);

  if (!contextMenu) return null;

  const { type, data } = contextMenu;

  const renderBadge = (badge, key, url, tooltip) => {
    const className = `driver-mini-badge ${badgeClass(badge)}`;
    const title = tooltip || badgeTooltip(badge);
    if (url) {
      return (
        <a key={key} className={className} title={title} href={url} target="_blank" rel="noopener noreferrer"
          role="menuitem" tabIndex={-1} onClick={(e) => e.stopPropagation()}>
          {badge}
        </a>
      );
    }
    return <span key={key} className={className} title={title}>{badge}</span>;
  };

  const lymphgenText = (lg) => {
    if (lg.c === 'lit') return { call: lg.s, source: lg.src };
    if (lg.c === 'lg2') return { call: lg.s, source: `LymphGen 2.0, confidence ${lg.p?.toFixed(2)}` };
    if (lg.c === 'tlg') return { call: null, source: 'no genetic call' };
    return { call: lg.s, source: `heuristic${lg.d?.length ? `: ${lg.d.join(', ')}` : ''}` };
  };

  const geneExternalLinks = (gene) => (
    <>
      <Divider />
      <Header>External links</Header>
      <MenuLink onClose={closeContextMenu} href={`https://www.ncbi.nlm.nih.gov/gene/?term=${enc(gene)}`} label="NCBI Gene" />
      <MenuLink onClose={closeContextMenu} href={`https://www.genecards.org/cgi-bin/carddisp.pl?gene=${enc(gene)}`} label="GeneCards" />
      <MenuLink onClose={closeContextMenu} href={`https://www.oncokb.org/gene/${enc(gene)}`} label="OncoKB" />
      <MenuLink onClose={closeContextMenu} href={`https://civicdb.org/genes/${enc(gene)}/summary`} label="CIViC" />
      <MenuLink onClose={closeContextMenu} href={`https://www.cbioportal.org/results/mutations?gene_list=${enc(gene)}&cancer_study_list=dlbc_tcga`} label="cBioPortal (TCGA DLBCL)" />
      <MenuLink onClose={closeContextMenu} href={`https://depmap.org/portal/gene/${enc(gene)}`} label="DepMap gene page" />
    </>
  );

  const renderGeneMenu = () => {
    const gene = data?.gene;
    if (!gene) return null;
    const isHighlighted = highlightedGene === gene;
    const isSorted = sortBy === 'gene' && sortGene === gene;
    return (
      <>
        <Header style={{ fontSize: '13px', fontWeight: 700 }}>{gene}</Header>
        {isSorted
          ? <MenuItem run={handleAction} onSelect={() => setSorting('subtype', null, 'asc')} icon="↕" label="Clear sort (back to subtype)" />
          : <MenuItem run={handleAction} onSelect={() => setSorting('gene', gene, 'desc')} icon="↕" label={`Sort by ${gene} (altered first)`} />}
        <MenuItem run={handleAction} onSelect={() => toggleHighlightGene(gene)} icon={isHighlighted ? '✓' : '―'}
          label={isHighlighted ? 'Remove highlight' : 'Highlight row'} active={isHighlighted} />
        <MenuItem run={handleAction} onSelect={() => removeGene(gene)} icon="×" label="Remove gene" className="danger" />
        {geneExternalLinks(gene)}
      </>
    );
  };

  const renderCellLineMenu = () => {
    const { cellLineId, cellLineName } = data || {};
    if (!cellLineId) return null;
    const isHighlighted = highlightedCellLine === cellLineId;
    const subtype = cellLineRecord?.subtype || '';
    const lg = getLymphgenSubtype(cellLineId);
    const freezer = FREEZER_INVENTORY[cellLineName];
    const sameDonor = (cellLineRecord?.sameDonorAs || []).map(id => cellLines.find(cl => cl.id === id)?.name || id);
    const inDepMap = cellLineRecord?.inDepMap !== false && isDepMapId(cellLineId);

    return (
      <>
        <Header style={{ fontSize: '13px', fontWeight: 700 }}>{cellLineName || cellLineId}</Header>
        <Header style={{ fontSize: '11px', marginTop: '-4px' }}>
          {subtype}{SUBTYPE_LABELS[subtype] ? ` — ${SUBTYPE_LABELS[subtype]}` : ''}
          {cellLineRecord?.who5 ? ` · ${cellLineRecord.who5}` : ''}
        </Header>
        {freezer && (
          <div className="context-menu-freezer" role="presentation">
            <span className="freezer-label">In Kline Lab −80 °C</span>
            {freezer.map((entry, idx) => (
              <span key={idx} className="freezer-entry">
                <span className="freezer-cap-dot" style={{ backgroundColor: entry.color }} aria-hidden="true" />
                {entry.label}
              </span>
            ))}
          </div>
        )}
        {lg && (() => {
          const { call, source } = lymphgenText(lg);
          return (
            <div className="context-menu-lymphgen" role="presentation">
              <span className="lymphgen-label">LymphGen</span>
              {call && <span className="lymphgen-subtype">{call}</span>}
              <span className="lymphgen-source">({source})</span>
              {lg.tl && (
                <span className="lymphgen-source tlg" title="tLymphGen: expression-based, pre-publication version of LymphGen-Sig (Tumuluru et al., J Clin Oncol 2026). Chance score = 0.25.">
                  tLymphGen: {lg.tl} (score {lg.tlp?.toFixed(2)}; chance 0.25)
                </span>
              )}
            </div>
          );
        })()}
        <Divider />
        <MenuItem run={handleAction} onSelect={() => toggleHighlightCellLine(cellLineId)} icon={isHighlighted ? '✓' : '|'}
          label={isHighlighted ? 'Remove highlight' : 'Highlight column'} active={isHighlighted} />
        <MenuItem run={handleAction} onSelect={() => hideCellLine(cellLineId)} icon="⊘" label="Hide cell line" className="danger" />
        {fusions.length > 0 && (
          <>
            <Divider />
            <Header>Fusions / translocations</Header>
            {fusions.slice(0, 6).map((fu, i) => (
              <div key={`fu-${i}`} className="driver-item" role="presentation">
                <span className="driver-gene">{fu.gene}</span>
                <div className="driver-badges">
                  {fu.badges.map((badge, bi) => {
                    const isSource = badge === fu.sourceLabel;
                    if (isSource && fu.source === 'curated') return renderBadge(badge, bi, fu.sourceUrl, fu.sourceTooltip);
                    if (isSource) return renderBadge(badge, bi, depmapCellLineUrl(cellLineId));
                    return renderBadge(badge, bi);
                  })}
                </div>
              </div>
            ))}
          </>
        )}
        {drivers.length > 0 && (
          <>
            <Divider />
            <Header>Potential drivers</Header>
            {drivers.slice(0, 8).map((d, i) => (
              <div key={`dr-${i}`} className="driver-item" role="presentation">
                <span className="driver-gene">{d.gene}</span>
                <div className="driver-badges">
                  {d.badges.map((badge, bi) => renderBadge(badge, bi))}
                </div>
              </div>
            ))}
          </>
        )}
        {cellLineRecord?.notes && (
          <>
            <Divider />
            <div className="context-menu-note" role="presentation">{cellLineRecord.notes}</div>
          </>
        )}
        {sameDonor.length > 0 && (
          <div className="context-menu-note" role="presentation">
            Same donor as {sameDonor.join(', ')}: not an independent model.
          </div>
        )}
        <Divider />
        <Header>External links</Header>
        {inDepMap
          ? <MenuLink onClose={closeContextMenu} href={depmapCellLineUrl(cellLineId)} label="DepMap" />
          : <div className="context-menu-note" role="presentation">Not a DepMap model (placeholder id {cellLineId}).</div>}
        {cellLineRecord?.cellosaurusUrl
          ? <MenuLink onClose={closeContextMenu} href={cellLineRecord.cellosaurusUrl} label={`Cellosaurus (${cellLineRecord.cellosaurusId})`} />
          : <MenuLink onClose={closeContextMenu} href={cellosaurusSearchUrl(cellLineName || cellLineId)} label="Cellosaurus (search)" />}
        {cellLineRecord?.dsmzUrl && <MenuLink onClose={closeContextMenu} href={cellLineRecord.dsmzUrl} label={`DSMZ (${cellLineRecord.dsmzId})`} />}
        {cellLineRecord?.atccUrl && <MenuLink onClose={closeContextMenu} href={cellLineRecord.atccUrl} label={`ATCC (${cellLineRecord.atccId})`} />}
      </>
    );
  };

  const renderCellMenu = () => {
    const { gene, cellLineId, cellLineName } = data || {};
    if (!gene || !cellLineId) return null;
    const isCrosshair = highlightedGene === gene && highlightedCellLine === cellLineId;
    const isSorted = sortBy === 'gene' && sortGene === gene;
    return (
      <>
        <Header style={{ fontSize: '13px', fontWeight: 700 }}>{gene} · {cellLineName || cellLineId}</Header>
        <MenuItem run={handleAction} onSelect={() => openCellDetail(cellLineId, gene)} icon="⊞" label="View details" />
        {isSorted
          ? <MenuItem run={handleAction} onSelect={() => setSorting('subtype', null, 'asc')} icon="↕" label="Clear sort (back to subtype)" />
          : <MenuItem run={handleAction} onSelect={() => setSorting('gene', gene, 'desc')} icon="↕" label={`Sort lines by ${gene}`} />}
        <MenuItem run={handleAction} onSelect={() => highlightCrosshair(gene, cellLineId)} icon="+"
          label={isCrosshair ? 'Remove crosshair' : 'Highlight row + column'} active={isCrosshair} />
        <Divider />
        <Header>External links</Header>
        <MenuLink onClose={closeContextMenu} href={`https://www.oncokb.org/gene/${enc(gene)}`} label={`OncoKB — ${gene}`} />
        <MenuLink onClose={closeContextMenu} href={depmapCellLineUrl(cellLineId)} label={`DepMap — ${cellLineName || cellLineId}`} />
      </>
    );
  };

  const label = type === 'gene' ? `Actions for ${data?.gene}`
    : type === 'cellLine' ? `Actions for ${data?.cellLineName || data?.cellLineId}`
      : `Actions for ${data?.gene} in ${data?.cellLineName || data?.cellLineId}`;

  const menuContent = (
    <div
      className="context-menu-overlay"
      onClick={closeContextMenu}
      onContextMenu={(e) => { e.preventDefault(); closeContextMenu(); }}
    >
      <div
        ref={menuRef}
        className="context-menu"
        role="menu"
        aria-label={label}
        style={{ left: contextMenu.x, top: contextMenu.y }}
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
      >
        <button type="button" className="context-menu-close" onClick={closeContextMenu} aria-label="Close menu" tabIndex={-1}>×</button>
        {type === 'gene' && renderGeneMenu()}
        {type === 'cellLine' && renderCellLineMenu()}
        {type === 'cell' && renderCellMenu()}
      </div>
    </div>
  );

  return ReactDOM.createPortal(menuContent, document.body);
}

export default ContextMenu;
