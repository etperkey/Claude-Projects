import React, { useRef, useEffect, useMemo, useCallback, useState } from 'react';
import * as d3 from 'd3';
import { useData } from '../../context/DataContext';
import { useFilter } from '../../context/FilterContext';
import useVisibleLines, { activeOverlay } from '../../hooks/useVisibleLines';
import FREEZER_INVENTORY from '../../data/freezerInventory';
import {
  classifyCell, isAltered, mutationClass, mutationColor, isLikelyDriver, describeFusionEntry, MUT_CLASS_LABELS,
} from '../../utils/cellClassification';
import { SUBTYPE_LABELS, OVERLAY_INFO, LG_FALLBACK_COLORS, resolvePalette, overlayScales, describeLymphgen, lymphgenParts } from './oncoprintTheme';
import './OncoprintGrid.css';

// Layout constants
const CELL_W = 14;
const CELL_H = 18;
const GAP = 2;
const STEP_X = CELL_W + GAP;
const STEP_Y = CELL_H + GAP;
const GENE_LABEL_W = 104;
const CAT_BAR_W = 6;
const LEFT = GENE_LABEL_W + CAT_BAR_W + 8;
const SUBTYPE_H = 14;
const LG_H = 12;
const TRACK_GAP = 3;
const PCT_W = 44;          // per-row "% altered" column to the right of the grid
const CHAR_W = 5.6;        // approx width per char at 9px
const LABEL_PAD = 14;
const MUT_H = Math.round(CELL_H / 3);         // cBioPortal: mutation bar = 1/3 cell height
const FUSION_H = Math.round(CELL_H * 2 / 3);  // fusion bar = 2/3 cell height
const TEXT_DARK = '#1e293b';
const TEXT_MID = '#475569';
const ACCENT = '#4f46e5';

function fmt(v, d = 2) {
  return v === null || v === undefined || Number.isNaN(v) ? '—' : Number(v).toFixed(d);
}

function OncoprintGrid() {
  const svgRef = useRef(null);
  const wrapperRef = useRef(null);
  const tooltipRef = useRef(null);
  const liveRef = useRef(null);
  const modelRef = useRef(null);
  const focusRef = useRef({ row: -1, col: -1 });
  const pointerFocusRef = useRef(false);
  const labelClickTimer = useRef(null);
  const [focusTick, setFocusTick] = useState(0);

  const data = useData();
  const {
    genes, getMutations, getCnv, getFusionEntries, getGeneRole, isProfiled, getCategoryColor, getPanel,
    getCrisprDep, getCrisprEffect, getRnaiEffect, getRnaiDep, getExpression, getProteomics, getDrugSensitivity,
    getLymphgenSubtype, overlayStatus, requestOverlay,
  } = data;
  const filter = useFilter();
  const {
    selectedGenes, selectedPanels, sortBy, sortGene, sortDirection, showCNV, showSNV, selectedDrug,
    openCellDetail, setSorting, openContextMenu, highlightedGene, highlightedCellLine,
  } = filter;
  const overlay = activeOverlay(filter);
  const overlayReady = !overlay || overlayStatus[overlay] === 'ready';
  const drugPending = overlay === 'drug' && !selectedDrug;

  const visibleLines = useVisibleLines();
  const palette = useMemo(() => resolvePalette(genes), [genes]);

  // Group genes by category from selected panels (first panel wins for shared genes)
  const geneGroups = useMemo(() => {
    const groups = [];
    const placed = new Set();
    selectedPanels.forEach(panelId => {
      const panel = getPanel(panelId);
      if (!panel?.categories) return;
      Object.entries(panel.categories).forEach(([category, panelGenes]) => {
        const matching = selectedGenes.filter(g => panelGenes.includes(g) && !placed.has(g));
        if (matching.length === 0) return;
        const existing = groups.find(gr => gr.category === category);
        if (existing) existing.genes.push(...matching);
        else groups.push({ category, genes: [...matching] });
        matching.forEach(g => placed.add(g));
      });
    });
    const uncategorized = selectedGenes.filter(g => !placed.has(g));
    if (uncategorized.length > 0) groups.push({ category: 'other', genes: uncategorized });
    return groups;
  }, [selectedGenes, selectedPanels, getPanel]);

  const orderedGenes = useMemo(
    () => geneGroups.flatMap(group => group.genes.map(gene => ({ gene, category: group.category }))),
    [geneGroups]
  );

  // ── Cell model: classification + colours for every visible cell (one place, reused by draw/tooltip/keyboard) ──
  const model = useMemo(() => {
    const scales = overlayScales();
    const rows = orderedGenes.map(({ gene, category }) => {
      const role = getGeneRole(gene);
      let altered = 0, profiledN = 0, nMut = 0, nFus = 0, nCnv = 0;
      const cells = visibleLines.map(cl => {
        const mutProfiled = isProfiled('mutations', cl.id);
        const cnvProfiled = isProfiled('cnv', cl.id);
        const cls = classifyCell({
          mutations: getMutations(cl.id, gene),
          cnv: getCnv(cl.id, gene),
          fusions: getFusionEntries(cl.id, gene),
          mutProfiled,
          cnvProfiled,
          fusionProfiled: isProfiled('fusions', cl.id),
          role,
        });

        // Background: overlay value > CNV (when shown) > neutral. Unprofiled = white + hatch.
        let bg = palette.neutral;
        let hatch = false;
        let overlayValue = null;
        let overlayExtra = null;
        let overlayState = null;   // 'value' | 'missing' | 'loading'
        if (overlay && !drugPending) {
          if (!overlayReady) {
            overlayState = 'loading';
            bg = palette.loading;
          } else {
            if (overlay === 'crispr') { overlayValue = getCrisprEffect(cl.id, gene); overlayExtra = getCrisprDep(cl.id, gene); }
            else if (overlay === 'rnai') { overlayValue = getRnaiEffect(cl.id, gene); overlayExtra = getRnaiDep(cl.id, gene); }
            else if (overlay === 'expression') overlayValue = getExpression(cl.id, gene);
            else if (overlay === 'proteomics') overlayValue = getProteomics(cl.id, gene);
            else if (overlay === 'drug') overlayValue = getDrugSensitivity(cl.id, selectedDrug.i);
            if (overlayValue === null) {
              overlayState = 'missing';
              bg = '#ffffff';
              hatch = true;
            } else {
              overlayState = 'value';
              bg = scales[overlay](overlayValue);
            }
          }
        } else if (cls.notProfiled) {
          bg = '#ffffff';
          hatch = true;
        } else if (showCNV && cls.cnvStatus && cls.cnvStatus !== 'neutral') {
          bg = palette.cnv[cls.cnvStatus] || palette.neutral;
        }

        if (mutProfiled || cnvProfiled) profiledN += 1;
        if (isAltered(cls, { includeCNV: showCNV })) altered += 1;
        if (cls.hasMutation) nMut += 1;
        if (cls.hasFusion) nFus += 1;
        if (showCNV && cls.cnvAltered) nCnv += 1;

        return { cl, cls, bg, hatch, overlayValue, overlayExtra, overlayState };
      });
      return { gene, category, role, cells, stats: { altered, profiledN, nMut, nFus, nCnv } };
    });
    return { rows, lines: visibleLines };
  }, [orderedGenes, visibleLines, overlay, overlayReady, drugPending, selectedDrug, showCNV, palette, getGeneRole, isProfiled,
    getMutations, getCnv, getFusionEntries, getCrisprEffect, getCrisprDep, getRnaiEffect, getRnaiDep, getExpression,
    getProteomics, getDrugSensitivity]);

  modelRef.current = model;

  // ── Layout ──
  const layout = useMemo(() => {
    const nSamples = visibleLines.length;
    const nGenes = orderedGenes.length;
    const gridW = nSamples * STEP_X;
    const gridH = nGenes * STEP_Y;
    const maxNameLen = Math.max(4, ...visibleLines.map(cl => cl.name.length + (FREEZER_INVENTORY[cl.name] ? 3 : 0)));
    const textW = maxNameLen * CHAR_W;
    const sampleLabelH = Math.ceil(textW * Math.SQRT1_2) + LABEL_PAD;
    const labelOverflowRight = Math.ceil(textW * Math.SQRT1_2) + LABEL_PAD;
    const subtypeY = sampleLabelH;
    const lgY = subtypeY + SUBTYPE_H + TRACK_GAP;
    const top = lgY + LG_H + 8;
    const totalW = LEFT + Math.max(gridW + PCT_W, gridW + labelOverflowRight);
    const totalH = top + gridH + 12;
    return { nSamples, nGenes, gridW, gridH, sampleLabelH, subtypeY, lgY, top, totalW, totalH };
  }, [visibleLines, orderedGenes]);

  // ── Tooltip text for one cell ──
  const describeCell = useCallback((row, col) => {
    const m = modelRef.current;
    const r = m?.rows[row];
    const c = r?.cells[col];
    if (!c) return '';
    const { cl, cls } = c;
    const lines = [`${cl.name} · ${r.gene}${r.role ? ` (${r.role === 'tsg' ? 'tumour suppressor' : r.role})` : ''}`];
    if (cls.notProfiled && cls.coding.length === 0) {
      lines.push(cl.inDepMap === false || cl.id.startsWith('KLINE-')
        ? 'Not profiled: not a DepMap model (no sequencing data here)'
        : 'Not profiled: DepMap 24Q4 has no mutation or copy-number data for this line');
    } else if (!cls.mutProfiled) {
      lines.push('Mutations: not profiled');
    }
    cls.coding.forEach(mu => {
      const k = mutationClass(mu);
      const driver = isLikelyDriver(mu, r.role);
      const vaf = typeof mu.af === 'number' ? ` · VAF ${fmt(mu.af)}` : '';
      const src = mu.source ? ` · ${mu.source}` : '';
      lines.push(`${mu.proteinChange || mu.dnaChange || 'variant'} — ${MUT_CLASS_LABELS[k]?.split(' (')[0] || k}${driver ? ' (likely driver)' : ' (VUS)'}${vaf}${src}`);
    });
    if (cls.synonymous.length) lines.push(`${cls.synonymous.length} synonymous variant(s) not drawn`);
    if (cls.mutProfiled && cls.coding.length === 0 && !cls.notProfiled) lines.push('No protein-altering mutation');
    if (cls.biallelic) lines.push(`★ ${cls.biallelicLabel}`);
    const cnv = getCnv(cl.id, r.gene);
    if (cls.cnvProfiled && cnv) {
      lines.push(`Copy number: ${cnv.status.replace('_', ' ')} (relative CN ${fmt(cnv.copyRatio)})${showCNV ? '' : ' — CNV colours off'}`);
    } else if (!cls.cnvProfiled) {
      lines.push('Copy number: not profiled');
    }
    cls.fusions.forEach(e => lines.push(`Fusion: ${describeFusionEntry(e)}`));
    if (!cls.fusionProfiled && !cls.hasFusion) lines.push('Fusions: no RNA-seq for this line');
    if (overlay) {
      const info = OVERLAY_INFO[overlay];
      if (drugPending) lines.push('Drug overlay: choose a drug to colour the grid');
      else if (c.overlayState === 'loading') lines.push(`${info.label}: loading…`);
      else if (c.overlayState === 'missing') lines.push(`${info.label}: no value for this ${overlay === 'drug' ? 'line' : 'gene in this line'}`);
      else {
        let s = `${overlay === 'drug' ? `${selectedDrug.n}: ` : `${info.label}: `}${fmt(c.overlayValue)} ${info.units}`;
        if (overlay === 'crispr' && c.overlayExtra !== null) s += ` · P(dependency) ${fmt(c.overlayExtra)}`;
        if (overlay === 'rnai' && c.overlayExtra !== null) s += ` · P(dependency) ${fmt(c.overlayExtra)}`;
        lines.push(s);
      }
    }
    return lines.join('\n');
  }, [getCnv, showCNV, overlay, drugPending, selectedDrug]);

  const showTooltip = useCallback((text, clientX, clientY) => {
    const el = tooltipRef.current;
    if (!el) return;
    if (!text) { el.style.display = 'none'; return; }
    el.textContent = text;
    el.style.display = 'block';
    const pad = 14;
    const w = el.offsetWidth, h = el.offsetHeight;
    let x = clientX + pad, y = clientY + pad;
    if (x + w > window.innerWidth - 8) x = clientX - w - pad;
    if (y + h > window.innerHeight - 8) y = clientY - h - pad;
    el.style.left = `${Math.max(4, x)}px`;
    el.style.top = `${Math.max(4, y)}px`;
  }, []);

  const hideTooltip = useCallback(() => {
    if (tooltipRef.current) tooltipRef.current.style.display = 'none';
  }, []);

  // Single click on a label opens its menu; a double click sorts instead
  const onLabelClick = useCallback((event, single) => {
    event.stopPropagation();
    const { clientX, clientY } = event;
    clearTimeout(labelClickTimer.current);
    labelClickTimer.current = setTimeout(() => single(clientX, clientY), 260);
  }, []);
  const cancelLabelClick = useCallback(() => clearTimeout(labelClickTimer.current), []);
  useEffect(() => () => clearTimeout(labelClickTimer.current), []);

  // ── Draw (does NOT depend on highlight / focus / hover state) ──
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || layout.nSamples === 0 || layout.nGenes === 0) return;
    const { rows } = model;
    const { gridW, gridH, sampleLabelH, subtypeY, lgY, top, totalW, totalH } = layout;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg.attr('width', totalW).attr('height', totalH).attr('viewBox', `0 0 ${totalW} ${totalH}`);

    const defs = svg.append('defs');
    const hatch = defs.append('pattern')
      .attr('id', 'op-hatch').attr('patternUnits', 'userSpaceOnUse').attr('width', 5).attr('height', 5);
    hatch.append('rect').attr('width', 5).attr('height', 5).attr('fill', '#ffffff');
    hatch.append('path').attr('d', 'M-1,1 L1,-1 M0,5 L5,0 M4,6 L6,4').attr('stroke', '#94a3b8').attr('stroke-width', 1.1);
    const lgHatch = defs.append('pattern')
      .attr('id', 'op-lg-hatch').attr('patternUnits', 'userSpaceOnUse').attr('width', 4).attr('height', 4);
    lgHatch.append('path').attr('d', 'M0,4 L4,0').attr('stroke', '#ffffff').attr('stroke-width', 1.2).attr('opacity', 0.9);

    // ── Body: cells ──
    const body = svg.append('g').attr('class', 'op-body').attr('transform', `translate(${LEFT}, ${top})`)
      .style('pointer-events', 'none');

    rows.forEach((r, ri) => {
      const y = ri * STEP_Y;
      const rowG = body.append('g').attr('transform', `translate(0, ${y})`);
      r.cells.forEach((c, ci) => {
        const x = ci * STEP_X;
        rowG.append('rect')
          .attr('x', x).attr('y', 0).attr('width', CELL_W).attr('height', CELL_H)
          .attr('fill', c.hatch ? 'url(#op-hatch)' : c.bg)
          .attr('stroke', c.hatch ? '#94a3b8' : 'none').attr('stroke-width', c.hatch ? 0.6 : 0);

        const { cls } = c;
        if (cls.hasFusion) {
          rowG.append('rect')
            .attr('x', x).attr('y', (CELL_H - FUSION_H) / 2).attr('width', CELL_W).attr('height', FUSION_H)
            .attr('fill', palette.fusion);
        }
        if (showSNV && cls.hasMutation) {
          const fill = mutationColor(cls.topClass, cls.topDriver, palette.mutation);
          const bar = rowG.append('rect')
            .attr('x', x).attr('y', (CELL_H - MUT_H) / 2).attr('width', CELL_W).attr('height', MUT_H)
            .attr('fill', fill);
          if (cls.curatedOnly) {
            // Literature-curated call on a line DepMap did not sequence: outlined, dashed
            bar.attr('stroke', '#111827').attr('stroke-width', 1).attr('stroke-dasharray', '2,1');
          }
          const cx = x + CELL_W / 2;
          if (cls.biallelic && (showCNV || cls.highVAF)) {
            const cy = 3.4, s = 0.72;
            const star = `M${cx},${cy - 4 * s} L${cx + 1.2 * s},${cy - 1.2 * s} L${cx + 4 * s},${cy - 1.2 * s} L${cx + 2 * s},${cy + 1 * s} L${cx + 3 * s},${cy + 4 * s} L${cx},${cy + 2 * s} L${cx - 3 * s},${cy + 4 * s} L${cx - 2 * s},${cy + 1 * s} L${cx - 4 * s},${cy - 1.2 * s} L${cx - 1.2 * s},${cy - 1.2 * s} Z`;
            rowG.append('path').attr('d', star).attr('fill', '#ffffff').attr('stroke', '#111827').attr('stroke-width', 0.8);
          }
          if (cls.multiple) {
            rowG.append('circle').attr('cx', cx).attr('cy', CELL_H - 3.2).attr('r', 2.1)
              .attr('fill', '#ffffff').attr('stroke', '#111827').attr('stroke-width', 0.9);
          }
        }
      });

      // Per-row "% altered" (over profiled visible lines)
      const st = r.stats;
      body.append('text')
        .attr('x', gridW + 6).attr('y', y + CELL_H / 2 + 4)
        .attr('font-size', '10px').attr('fill', TEXT_MID)
        .text(st.profiledN ? `${Math.round(100 * st.altered / st.profiledN)}%` : '—');
    });

    // Highlight / hover / focus layers (filled by their own effects)
    svg.append('g').attr('class', 'op-highlight').attr('transform', `translate(${LEFT}, ${top})`).style('pointer-events', 'none');
    const hoverG = svg.append('g').attr('class', 'op-hover').attr('transform', `translate(${LEFT}, ${top})`).style('pointer-events', 'none');
    hoverG.append('rect').attr('class', 'op-hover-rect').attr('width', CELL_W + 2).attr('height', CELL_H + 2)
      .attr('fill', 'none').attr('stroke', '#1d4ed8').attr('stroke-width', 1.5).attr('rx', 2).style('display', 'none');
    const focusG = svg.append('g').attr('class', 'op-focus').attr('transform', `translate(${LEFT}, ${top})`).style('pointer-events', 'none');
    focusG.append('rect').attr('class', 'op-focus-rect').attr('width', CELL_W + 4).attr('height', CELL_H + 4)
      .attr('fill', 'none').attr('stroke', '#111827').attr('stroke-width', 2).attr('stroke-dasharray', '3,2').attr('rx', 2).style('display', 'none');

    // Hit area for the whole cell grid (one set of listeners instead of one per cell)
    const cellAt = (event) => {
      // d3.pointer gives SVG user coordinates, which include the hit rect's x/y offset
      const [sx, sy] = d3.pointer(event, hit.node());
      const px = sx - LEFT, py = sy - top;
      const col = Math.floor(px / STEP_X), row = Math.floor(py / STEP_Y);
      if (col < 0 || row < 0 || row >= rows.length || col >= rows[0].cells.length) return null;
      if (px - col * STEP_X > CELL_W || py - row * STEP_Y > CELL_H) return null;  // in a gap
      return { row, col };
    };
    const hit = svg.append('rect').attr('class', 'op-hit')
      .attr('x', LEFT).attr('y', top).attr('width', gridW).attr('height', gridH)
      .attr('fill', 'transparent').style('cursor', 'pointer');
    hit.on('mousemove', (event) => {
      const at = cellAt(event);
      const hr = svg.select('.op-hover-rect');
      if (!at) { hr.style('display', 'none'); hideTooltip(); return; }
      hr.style('display', null).attr('x', at.col * STEP_X - 1).attr('y', at.row * STEP_Y - 1);
      showTooltip(describeCell(at.row, at.col), event.clientX, event.clientY);
    });
    hit.on('mouseleave', () => { svg.select('.op-hover-rect').style('display', 'none'); hideTooltip(); });
    hit.on('click', (event) => {
      const at = cellAt(event);
      if (!at) return;
      focusRef.current = at;
      setFocusTick(t => t + 1);
      const r = rows[at.row], c = r.cells[at.col];
      openCellDetail(c.cl.id, r.gene);
    });
    hit.on('contextmenu', (event) => {
      event.preventDefault();
      const at = cellAt(event);
      if (!at) return;
      const r = rows[at.row], c = r.cells[at.col];
      hideTooltip();
      openContextMenu('cell', event.clientX, event.clientY, { gene: r.gene, cellLineId: c.cl.id, cellLineName: c.cl.name });
    });

    // ── Left (sticky horizontally): category bar + gene labels ──
    const left = svg.append('g').attr('class', 'op-left').attr('data-sticky', 'x');
    left.append('rect').attr('x', 0).attr('y', top - 4).attr('width', LEFT - 2).attr('height', gridH + 8).attr('fill', '#ffffff');
    let yOff = 0;
    geneGroups.forEach(group => {
      const h = group.genes.length * STEP_Y - GAP;
      left.append('rect')
        .attr('x', GENE_LABEL_W).attr('y', top + yOff).attr('width', CAT_BAR_W).attr('height', h)
        .attr('fill', getCategoryColor(group.category)).attr('rx', 2)
        .append('title').text(group.category.replace(/_/g, ' '));
      yOff += h + GAP;
    });
    rows.forEach((r, ri) => {
      const y = top + ri * STEP_Y;
      const isSort = (sortBy === 'gene' || sortBy === 'overlay') && sortGene === r.gene;
      const g = left.append('g').attr('class', 'op-gene-label').style('cursor', 'pointer');
      g.append('rect').attr('x', 0).attr('y', y).attr('width', GENE_LABEL_W - 2).attr('height', CELL_H).attr('fill', 'transparent');
      const info = genes.geneInfo?.[r.gene];
      g.append('text')
        .attr('x', GENE_LABEL_W - 6).attr('y', y + CELL_H / 2 + 4).attr('text-anchor', 'end')
        .attr('font-size', '11px').attr('font-weight', isSort ? 700 : 500)
        .attr('fill', isSort ? ACCENT : TEXT_DARK)
        .style('pointer-events', 'none')
        .text(r.gene + (isSort ? (sortDirection === 'desc' ? ' ▼' : ' ▲') : ''));
      const st = r.stats;
      const tip = [
        `${r.gene}${info?.displayName && info.displayName !== r.gene ? ` — ${info.displayName}` : ''}`,
        `${st.altered} of ${st.profiledN} profiled lines shown are altered (mutation ${st.nMut}, fusion ${st.nFus}${showCNV ? `, CNV ${st.nCnv}` : ''})`,
        'Click: gene menu · Double-click: sort by this gene',
      ].join('\n');
      g.on('mousemove', (event) => showTooltip(tip, event.clientX, event.clientY))
        .on('mouseleave', hideTooltip)
        .on('click', (event) => onLabelClick(event, (x, yy) => openContextMenu('gene', x, yy, { gene: r.gene })))
        .on('dblclick', (event) => {
          event.preventDefault();
          event.stopPropagation();
          cancelLabelClick();
          if (sortBy === 'gene' && sortGene === r.gene) setSorting('subtype', null, 'asc');
          else setSorting('gene', r.gene, 'desc');
        })
        .on('contextmenu', (event) => {
          event.preventDefault();
          event.stopPropagation();
          cancelLabelClick();
          openContextMenu('gene', event.clientX, event.clientY, { gene: r.gene });
        });
    });

    // ── Header (sticky vertically): sample labels, subtype bar, LymphGen track ──
    const header = svg.append('g').attr('class', 'op-header').attr('data-sticky', 'y');
    header.append('rect').attr('x', LEFT - 2).attr('y', 0).attr('width', totalW - LEFT + 2).attr('height', top - 2).attr('fill', '#ffffff');

    model.lines.forEach((cl, i) => {
      const x = LEFT + i * STEP_X;
      const cx = x + CELL_W / 2;
      const freezer = FREEZER_INVENTORY[cl.name];
      const lg = getLymphgenSubtype(cl.id);
      const g = header.append('g').attr('class', 'op-line-label').style('cursor', 'pointer');
      g.append('rect').attr('x', x - 1).attr('y', 0).attr('width', STEP_X).attr('height', top - 4).attr('fill', 'transparent');

      // Sample label (rotated)
      const baseY = sampleLabelH - 8;
      const text = g.append('text')
        .attr('x', cx).attr('y', baseY).attr('transform', `rotate(-45, ${cx}, ${baseY})`)
        .attr('font-size', '9px').attr('fill', TEXT_MID).style('pointer-events', 'none');
      text.append('tspan').text(cl.name);
      if (freezer) {
        text.append('tspan').attr('font-weight', 800).attr('fill', TEXT_DARK).text(' k');
        freezer.forEach((entry, k) => {
          // Cap-colour dot(s) just above the subtype bar, outlined so pale caps stay visible
          g.append('circle').attr('cx', cx + (freezer.length > 1 ? (k === 0 ? -2.6 : 2.6) : 0)).attr('cy', subtypeY - 3).attr('r', 2.2)
            .attr('fill', entry.color).attr('stroke', '#111827').attr('stroke-width', 0.6);
        });
      }

      // Subtype
      g.append('rect').attr('x', x).attr('y', subtypeY).attr('width', CELL_W).attr('height', SUBTYPE_H)
        .attr('fill', genes.subtypeColors?.[cl.subtype] || genes.subtypeColors?.Other || '#999999').attr('rx', 2);

      // LymphGen track
      if (lg) {
        const parts = lymphgenParts(lg);
        const colorOf = (s) => genes.categoryColors?.[s] || LG_FALLBACK_COLORS[s] || '#999999';
        const h = LG_H / parts.length;
        parts.forEach((p, k) => {
          g.append('rect').attr('x', x).attr('y', lgY + k * h).attr('width', CELL_W).attr('height', h).attr('fill', colorOf(p));
        });
        if (lg.c === 'tlg') {
          g.append('rect').attr('x', x).attr('y', lgY).attr('width', CELL_W).attr('height', LG_H).attr('fill', 'url(#op-lg-hatch)');
          g.append('rect').attr('x', x + 0.5).attr('y', lgY + 0.5).attr('width', CELL_W - 1).attr('height', LG_H - 1)
            .attr('fill', 'none').attr('stroke', '#111827').attr('stroke-width', 1).attr('stroke-dasharray', '2,1');
        } else if (lg.tl && lg.tl !== parts[0]) {
          // Expression-based call disagrees: small dark corner mark
          g.append('path').attr('d', `M${x + CELL_W - 5},${lgY + LG_H} L${x + CELL_W},${lgY + LG_H} L${x + CELL_W},${lgY + LG_H - 5} Z`).attr('fill', '#111827');
        }
      } else {
        g.append('rect').attr('x', x).attr('y', lgY).attr('width', CELL_W).attr('height', LG_H)
          .attr('fill', '#ffffff').attr('stroke', '#e2e8f0').attr('stroke-width', 0.8);
      }

      const tipLines = [
        cl.name,
        `${SUBTYPE_LABELS[cl.subtype] || cl.subtype}${cl.who5 ? ` · ${cl.who5}` : ''}`,
        describeLymphgen(lg),
      ];
      if (freezer) tipLines.push(...freezer.map(e => `Kline Lab −80 °C: ${e.label}`));
      if (cl.sameDonorAs?.length) tipLines.push('Same donor as another line in this panel (not independent)');
      if (!isProfiled('mutations', cl.id) && !isProfiled('cnv', cl.id)) tipLines.push('No DepMap mutation/CNV data');
      tipLines.push('Click: cell-line menu');
      const tip = tipLines.filter(Boolean).join('\n');
      g.on('mousemove', (event) => showTooltip(tip, event.clientX, event.clientY))
        .on('mouseleave', hideTooltip)
        .on('click', (event) => {
          event.stopPropagation();
          hideTooltip();
          openContextMenu('cellLine', event.clientX, event.clientY, { cellLineId: cl.id, cellLineName: cl.name });
        })
        .on('contextmenu', (event) => {
          event.preventDefault();
          event.stopPropagation();
          openContextMenu('cellLine', event.clientX, event.clientY, { cellLineId: cl.id, cellLineName: cl.name });
        });
    });

    // ── Corner (sticky both ways): track labels + subtype sort button ──
    const corner = svg.append('g').attr('class', 'op-corner').attr('data-sticky', 'xy');
    corner.append('rect').attr('x', 0).attr('y', 0).attr('width', LEFT - 2).attr('height', top - 2).attr('fill', '#ffffff');
    const btn = corner.append('g').style('cursor', 'pointer').attr('class', 'op-sort-subtype');
    const subtypeActive = sortBy === 'subtype';
    btn.append('rect').attr('x', 4).attr('y', subtypeY - 24).attr('width', GENE_LABEL_W - 4).attr('height', 18).attr('rx', 4)
      .attr('fill', subtypeActive ? '#e0e7ff' : '#f1f5f9').attr('stroke', subtypeActive ? ACCENT : '#cbd5e1');
    btn.append('text').attr('x', 4 + (GENE_LABEL_W - 4) / 2).attr('y', subtypeY - 11.5).attr('text-anchor', 'middle')
      .attr('font-size', '10px').attr('font-weight', subtypeActive ? 700 : 500).attr('fill', subtypeActive ? '#3730a3' : TEXT_MID)
      .style('pointer-events', 'none').text(subtypeActive ? 'Sorted by subtype' : 'Sort by subtype');
    btn.on('click', (event) => { event.stopPropagation(); setSorting('subtype', null, 'asc'); });
    corner.append('text').attr('x', GENE_LABEL_W - 6).attr('y', subtypeY + SUBTYPE_H - 3).attr('text-anchor', 'end')
      .attr('font-size', '10px').attr('fill', TEXT_MID).text('Subtype');
    corner.append('text').attr('x', GENE_LABEL_W - 6).attr('y', lgY + LG_H - 2).attr('text-anchor', 'end')
      .attr('font-size', '10px').attr('fill', TEXT_MID).text('LymphGen');

    // "% altered" column header (moves with the header)
    header.append('text').attr('x', LEFT + gridW + 6).attr('y', top - 4)
      .attr('font-size', '9px').attr('fill', TEXT_MID).text('% alt.')
      .append('title').text('Share of profiled visible lines with a mutation, fusion or (when shown) CNV alteration');

    // Re-apply sticky offsets for the current scroll position
    const w = wrapperRef.current;
    if (w) applySticky(svgEl, w.scrollLeft, w.scrollTop);
  }, [model, layout, geneGroups, palette, genes, showSNV, showCNV, sortBy, sortGene, sortDirection, getCategoryColor,
    getLymphgenSubtype, isProfiled, describeCell, showTooltip, hideTooltip, onLabelClick, cancelLabelClick,
    openCellDetail, openContextMenu, setSorting]);

  // ── Highlights: their own layer, so toggling them never rebuilds the grid ──
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const layer = d3.select(svgEl).select('.op-highlight');
    if (layer.empty()) return;
    layer.selectAll('*').remove();
    const { rows, lines } = model;
    const { gridW, gridH } = layout;
    if (highlightedGene) {
      const gi = rows.findIndex(r => r.gene === highlightedGene);
      if (gi >= 0) {
        layer.append('rect').attr('x', -2).attr('y', gi * STEP_Y - 1).attr('width', gridW + 2).attr('height', CELL_H + 2)
          .attr('fill', 'rgba(29, 78, 216, 0.10)').attr('stroke', 'rgba(29, 78, 216, 0.55)').attr('stroke-width', 1).attr('rx', 2);
      }
    }
    if (highlightedCellLine) {
      const ci = lines.findIndex(cl => cl.id === highlightedCellLine);
      if (ci >= 0) {
        layer.append('rect').attr('x', ci * STEP_X - 1).attr('y', -2).attr('width', CELL_W + 2).attr('height', gridH + 2)
          .attr('fill', 'rgba(29, 78, 216, 0.10)').attr('stroke', 'rgba(29, 78, 216, 0.55)').attr('stroke-width', 1).attr('rx', 2);
      }
    }
  }, [highlightedGene, highlightedCellLine, model, layout]);

  // ── Keyboard focus box ──
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const rect = d3.select(svgEl).select('.op-focus-rect');
    if (rect.empty()) return;
    const { row, col } = focusRef.current;
    const valid = row >= 0 && col >= 0 && row < layout.nGenes && col < layout.nSamples;
    if (!valid || document.activeElement !== svgEl) { rect.style('display', 'none'); return; }
    rect.style('display', null).attr('x', col * STEP_X - 2).attr('y', row * STEP_Y - 2);
  }, [focusTick, layout, model]);

  const moveFocus = useCallback((row, col) => {
    const { nGenes, nSamples, top } = layout;
    const r = Math.max(0, Math.min(nGenes - 1, row));
    const c = Math.max(0, Math.min(nSamples - 1, col));
    focusRef.current = { row: r, col: c };
    setFocusTick(t => t + 1);
    if (liveRef.current) liveRef.current.textContent = describeCell(r, c).replace(/\n/g, '. ');
    // Keep the focused cell visible below the sticky header and right of the sticky labels
    const w = wrapperRef.current;
    if (w) {
      const x = LEFT + c * STEP_X, y = top + r * STEP_Y;
      if (x - LEFT < w.scrollLeft) w.scrollLeft = x - LEFT;
      else if (x + CELL_W > w.scrollLeft + w.clientWidth - PCT_W) w.scrollLeft = x + CELL_W - w.clientWidth + PCT_W;
      if (y - top < w.scrollTop) w.scrollTop = y - top;
      else if (y + CELL_H > w.scrollTop + w.clientHeight) w.scrollTop = y + CELL_H - w.clientHeight + 4;
    }
  }, [layout, describeCell]);

  const onKeyDown = useCallback((event) => {
    const { row, col } = focusRef.current;
    const r = row < 0 ? 0 : row, c = col < 0 ? 0 : col;
    const page = 10;
    switch (event.key) {
      case 'ArrowRight': moveFocus(r, c + 1); break;
      case 'ArrowLeft': moveFocus(r, c - 1); break;
      case 'ArrowDown': moveFocus(r + 1, c); break;
      case 'ArrowUp': moveFocus(r - 1, c); break;
      case 'PageDown': moveFocus(r + page, c); break;
      case 'PageUp': moveFocus(r - page, c); break;
      case 'Home': moveFocus(r, 0); break;
      case 'End': moveFocus(r, layout.nSamples - 1); break;
      case 'Enter':
      case ' ': {
        const m = modelRef.current;
        const cell = m.rows[r]?.cells[c];
        if (cell) openCellDetail(cell.cl.id, m.rows[r].gene);
        break;
      }
      case 'ContextMenu':
      case 'F10': {
        if (event.key === 'F10' && !event.shiftKey) return;
        const m = modelRef.current;
        const cell = m.rows[r]?.cells[c];
        if (!cell) return;
        const box = svgRef.current.getBoundingClientRect();
        openContextMenu('cell', box.left + LEFT + c * STEP_X + CELL_W, box.top + layout.top + r * STEP_Y + CELL_H,
          { gene: m.rows[r].gene, cellLineId: cell.cl.id, cellLineName: cell.cl.name });
        break;
      }
      default: return;
    }
    event.preventDefault();
  }, [moveFocus, layout, openCellDetail, openContextMenu]);

  // Sticky header / labels: shift their groups by the wrapper's scroll offset
  const onScroll = useCallback(() => {
    const w = wrapperRef.current;
    if (w && svgRef.current) applySticky(svgRef.current, w.scrollLeft, w.scrollTop);
    hideTooltip();
  }, [hideTooltip]);

  if (visibleLines.length === 0) {
    const waiting = overlay && !drugPending && overlayStatus[overlay] !== 'ready' && overlayStatus[overlay] !== 'error';
    return (
      <div className="oncoprint-empty" role="status">
        <p>{waiting ? `Loading ${OVERLAY_INFO[overlay].label} data…` : 'No cell lines match the current filters.'}</p>
      </div>
    );
  }

  if (selectedGenes.length === 0) {
    return (
      <div className="oncoprint-empty">
        <p>No genes selected. Use the Gene Panels section to add genes.</p>
      </div>
    );
  }

  const info = overlay ? OVERLAY_INFO[overlay] : null;
  const status = overlay ? overlayStatus[overlay] : null;

  return (
    <>
      {overlay && drugPending && (
        <div className="oncoprint-banner" role="status">Drug overlay is on: choose a drug under Display Options to colour the grid by response.</div>
      )}
      {overlay && !drugPending && status !== 'ready' && status !== 'error' && (
        <div className="oncoprint-banner" role="status">Loading {info.label} data…</div>
      )}
      {overlay && status === 'error' && (
        <div className="oncoprint-banner oncoprint-banner-error" role="alert">
          Could not load {info.label} data.{' '}
          <button className="btn btn-small btn-secondary" onClick={() => requestOverlay(overlay)}>Retry</button>
        </div>
      )}
      <div className="oncoprint-grid-wrapper" ref={wrapperRef} onScroll={onScroll} data-oncoprint-export-root="">
        <svg
          ref={svgRef}
          className="oncoprint-svg"
          role="grid"
          tabIndex={0}
          aria-label={`Oncoprint of ${visibleLines.length} cell lines by ${orderedGenes.length} genes. Use the arrow keys to move between cells, Enter to open details, Shift+F10 for the cell menu.`}
          aria-rowcount={orderedGenes.length}
          aria-colcount={visibleLines.length}
          onKeyDown={onKeyDown}
          onPointerDown={() => { pointerFocusRef.current = true; }}
          onFocus={() => {
            // A click focuses the grid too; only keyboard focus should jump to (and scroll to) the first cell
            if (pointerFocusRef.current) { pointerFocusRef.current = false; setFocusTick(t => t + 1); return; }
            if (focusRef.current.row < 0) moveFocus(0, 0); else setFocusTick(t => t + 1);
          }}
          onBlur={() => setFocusTick(t => t + 1)}
          onContextMenu={e => e.preventDefault()}
        />
      </div>
      <div className="visually-hidden" aria-live="polite" ref={liveRef} />
      <div className="oncoprint-tooltip" ref={tooltipRef} role="tooltip" />
    </>
  );
}

/** Translate the sticky groups so labels/header stay visible while the grid scrolls. */
export function applySticky(svgEl, scrollLeft, scrollTop) {
  svgEl.querySelectorAll('[data-sticky]').forEach(g => {
    const mode = g.getAttribute('data-sticky');
    const dx = mode.includes('x') ? scrollLeft : 0;
    const dy = mode.includes('y') ? scrollTop : 0;
    if (dx || dy) g.setAttribute('transform', `translate(${dx}, ${dy})`);
    else g.removeAttribute('transform');
  });
}

export default OncoprintGrid;
