// External database links for genes, variants and cell lines.
// Every interpolated value is URL-encoded, and ids are normalised so that both the
// v0.5 data ("rs123", "427", "COSV…") and the v0.4 data ("123.0", "427.0", mixed
// VepExistingVariation strings) produce working links.

const enc = encodeURIComponent;

export const isDepMapId = (id) => /^ACH-\d+$/.test(id || '');

/** dbSNP ids as "rs…" (handles "11540652.0", "rs11540652", "rs1;rs2"). */
export function normalizeRsIds(...values) {
  const out = new Set();
  values.forEach(v => {
    String(v ?? '').split(/[;,|&\s]+/).forEach(tok => {
      const m = /^(?:rs)?(\d+)(?:\.0+)?$/i.exec(tok.trim());
      if (m) out.add(`rs${m[1]}`);
    });
  });
  return [...out];
}

/** CIViC variant id as an integer string ("427.0" → "427"). */
export function normalizeCivicId(v) {
  const m = /^(\d+)(?:\.0+)?$/.exec(String(v ?? '').trim());
  return m ? m[1] : '';
}

/** COSMIC genomic (COSV) and legacy (COSM) ids from any string. */
export function normalizeCosmicIds(v) {
  return [...new Set(String(v ?? '').match(/COS[VM]\d+/g) || [])];
}

export function pubmedUrl(pmid) {
  return `https://pubmed.ncbi.nlm.nih.gov/${enc(String(pmid))}/`;
}

export function doiUrl(doi) {
  return `https://doi.org/${String(doi).split('/').map(enc).join('/')}`;
}

/** Link for a `{label, pmid?, doi?, url?}` reference record. */
export function referenceUrl(ref) {
  if (!ref) return null;
  if (ref.pmid) return pubmedUrl(ref.pmid);
  if (ref.doi) return doiUrl(ref.doi);
  return ref.url || null;
}

export function depmapCellLineUrl(id, tab) {
  if (!isDepMapId(id)) return null;
  return `https://depmap.org/portal/cell_line/${enc(id)}${tab ? `?tab=${enc(tab)}` : ''}`;
}

export function depmapGeneUrl(gene, tab) {
  return `https://depmap.org/portal/gene/${enc(gene)}${tab ? `?tab=${enc(tab)}` : ''}`;
}

/** Variant-level links for one mutation record. */
export function variantLinks(mut) {
  const links = [];
  const civicId = normalizeCivicId(mut.civicId);
  if (civicId) {
    links.push({
      name: 'CIViC',
      url: `https://civicdb.org/variants/${enc(civicId)}/summary`,
      description: mut.civicDescription || 'Clinical interpretation',
    });
  }
  const rsIds = normalizeRsIds(mut.dbsnpId, mut.cosmicId);
  rsIds.forEach(rs => {
    links.push({ name: rsIds.length > 1 ? `dbSNP ${rs}` : 'dbSNP', url: `https://www.ncbi.nlm.nih.gov/snp/${enc(rs)}`, description: rs });
  });
  normalizeCosmicIds(mut.cosmicId).forEach(id => {
    links.push({ name: `COSMIC ${id}`, url: `https://cancer.sanger.ac.uk/cosmic/search?q=${enc(id)}`, description: `COSMIC ${id}` });
  });
  if (mut.clinvar) {
    links.push({
      name: 'ClinVar',
      url: rsIds.length
        ? `https://www.ncbi.nlm.nih.gov/clinvar/?term=${enc(rsIds[0])}`
        : `https://www.ncbi.nlm.nih.gov/clinvar/?term=${enc(`${mut.gene}[gene] ${mut.proteinChange || ''}`.trim())}`,
      description: mut.clinvar,
    });
  }
  if (mut.chrom && mut.pos && mut.ref && mut.alt) {
    const chrom = String(mut.chrom).replace(/^chr/, '');
    links.push({
      name: 'gnomAD',
      url: `https://gnomad.broadinstitute.org/variant/${enc(`${chrom}-${mut.pos}-${mut.ref}-${mut.alt}`)}?dataset=gnomad_r4`,
      description: mut.gnomadAF && parseFloat(mut.gnomadAF) > 0 ? `AF: ${parseFloat(mut.gnomadAF).toExponential(2)}` : 'Population frequency (GRCh38)',
    });
  }
  if (mut.uniprotId) {
    links.push({ name: 'UniProt', url: `https://www.uniprot.org/uniprotkb/${enc(mut.uniprotId)}`, description: 'Protein function' });
  }
  if (mut.ensemblTranscript) {
    links.push({
      name: 'Ensembl',
      url: `https://www.ensembl.org/Homo_sapiens/Transcript/Summary?t=${enc(mut.ensemblTranscript)}`,
      description: mut.ensemblTranscript,
    });
  }
  return links;
}

/** Gene-level resource links. */
export function geneLinks(gene, entrezId) {
  const g = enc(gene);
  return [
    { name: 'NCBI Gene', url: entrezId ? `https://www.ncbi.nlm.nih.gov/gene/${enc(entrezId)}` : `https://www.ncbi.nlm.nih.gov/gene/?term=${g}`, description: 'Gene summary' },
    { name: 'GeneCards', url: `https://www.genecards.org/cgi-bin/carddisp.pl?gene=${g}`, description: 'Gene overview' },
    { name: 'CIViC Gene', url: `https://civicdb.org/genes/${g}/summary`, description: 'All variants' },
    { name: 'OncoKB', url: `https://www.oncokb.org/gene/${g}`, description: 'Oncogenic annotations' },
    { name: 'cBioPortal', url: `https://www.cbioportal.org/results/mutations?gene_list=${g}&cancer_study_list=dlbc_tcga`, description: 'TCGA DLBCL mutations' },
    { name: 'DepMap', url: depmapGeneUrl(gene), description: 'Gene page on the DepMap portal' },
  ];
}

export function cellosaurusSearchUrl(name) {
  return `https://www.cellosaurus.org/search?input=${enc(name || '')}`;
}
