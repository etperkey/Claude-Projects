#!/usr/bin/env python3
"""
Build manifest.json: version, data releases, which lines each assay covered
("profiled" sets, so the app never draws "not profiled" as wild-type), source
citations with licences, caveats, and the CC BY "changes were made" statement.
Run last (it reads every other output).
"""
import csv
import datetime
import os

from config import DEPMAP_DIR, RELEASES, read_json, write_json

VERSION = "0.6.1"
CC_BY = "https://creativecommons.org/licenses/by/4.0/"

SOURCES = [
    {"id": "depmap", "label": RELEASES["depmap"]["label"],
     "citation": RELEASES["depmap"]["citation"],
     "doi": RELEASES["depmap"]["doi"], "url": RELEASES["depmap"]["url"], "license": "CC BY 4.0", "licenseUrl": CC_BY,
     "usedFor": "Mutations, copy number, RNA-seq fusions and expression, CRISPR (Chronos), cell-line annotations"},
    {"id": "chronos", "label": "Chronos (CRISPR gene effect)",
     "citation": "Dempster JM et al. Chronos: a cell population dynamics model of CRISPR experiments that improves "
                 "inference of gene fitness effects. Genome Biol 2021;22:343.",
     "doi": "10.1186/s13059-021-02540-7", "pmid": "34930405", "usedFor": "CRISPR gene effect and dependency"},
    {"id": "prism", "label": RELEASES["prism"]["label"],
     "citation": "DepMap, Broad (2024). Repurposing Public 24Q2. Figshare. Dataset. Method: Corsello SM et al., "
                 "Nat Cancer 2020;1:235-248.",
     "doi": RELEASES["prism"]["doi"], "methodDoi": "10.1038/s43018-019-0018-6", "methodPmid": "32613204",
     "license": "CC BY 4.0", "licenseUrl": CC_BY, "usedFor": "Drug sensitivity (log2 fold-change at 2.5 µM)"},
    {"id": "demeter2", "label": RELEASES["rnai"]["label"],
     "citation": "McFarland JM et al. Improved estimation of cancer dependencies from large-scale RNAi screens using "
                 "model-based normalization and data integration. Nat Commun 2018;9:4610.",
     "doi": RELEASES["rnai"]["doi"], "methodDoi": "10.1038/s41467-018-06916-5", "methodPmid": "30389920",
     "license": "CC BY 4.0", "licenseUrl": CC_BY, "usedFor": "RNAi dependency"},
    {"id": "procan", "label": RELEASES["proteomics"]["label"],
     "citation": "Gonçalves E et al. Pan-cancer proteomic map of 949 human cell lines. Cancer Cell 2022;40:835-849.",
     "doi": RELEASES["proteomics"]["doi"], "methodDoi": "10.1016/j.ccell.2022.06.010", "methodPmid": "35839778",
     "license": "CC BY 4.0", "licenseUrl": CC_BY, "usedFor": "Protein abundance"},
    {"id": "lymphgen", "label": "LymphGen 2.0 (NCI web tool)",
     "citation": "Wright GW et al. A probabilistic classification tool for genetic subtypes of diffuse large B cell "
                 "lymphoma with therapeutic implications. Cancer Cell 2020;37:551-568.",
     "doi": "10.1016/j.ccell.2020.03.015", "pmid": "32289277",
     "license": "NCI LymphGen terms of use (non-commercial)", "licenseUrl": "https://llmpp.ccr.cancer.gov/lymphgen/disclaimer.html",
     "usedFor": "Genetic subtype calls"},
    {"id": "lgsig", "label": "LymphGen-Sig (Kline lab)",
     "citation": "Tumuluru S, Cooper A, et al. LymphGen-Sig: integrating genetic and transcriptional states to predict "
                 "therapeutic response in diffuse large B-cell lymphoma. J Clin Oncol 2026. Published 294-gene "
                 "nearest shrunken centroid model, applied to DepMap expected counts after a DESeq2-style variance-"
                 "stabilising transform (the model was trained on VST data).",
     "doi": "10.1200/JCO-26-00451", "pmid": "42715516", "usedFor": "Expression-based subtype calls (secondary)"},
    {"id": "cellosaurus", "label": "Cellosaurus",
     "citation": "Bairoch A. The Cellosaurus, a cell-line knowledge resource. J Biomol Tech 2018;29:25-38.",
     "doi": "10.7171/jbt.18-2902-002", "pmid": "29805321", "license": "CC BY 4.0", "licenseUrl": CC_BY,
     "usedFor": "Cell-line identity, curated translocations and published variants"},
    {"id": "ll100", "label": "LL-100 panel",
     "citation": "Quentmeier H et al. The LL-100 panel: 100 cell lines for blood cancer studies. Sci Rep 2019;9:8218.",
     "doi": "10.1038/s41598-019-44491-x", "pmid": "31160637", "usedFor": "Curated translocations (Table 1)"},
    {"id": "hgnc", "label": "HGNC complete set", "citation": "HUGO Gene Nomenclature Committee (downloaded at build time).",
     "url": "https://www.genenames.org/", "license": "CC0", "usedFor": "UniProt accession → gene symbol (proteomics)"},
]

CAVEATS = [
    {"id": "myd88", "title": "MYD88 numbering",
     "text": "DepMap 26Q3 names MYD88 variants on MANE Select NM_002468.5, which is 13 residues shorter at the "
             "N-terminus than NM_002468.4, the reference the lymphoma literature uses. The hotspot L265P therefore "
             "appears in DepMap as p.L252P, S222R as p.S209R and S219C as p.S206C. They are shown here in the "
             "literature numbering, with DepMap's name kept in the variant details. (DepMap 24Q4 instead annotated "
             "L265P to the neighbouring gene ACAA1.) OCI-Ly10 and HBL-1 were not sequenced by DepMap; their MYD88 "
             "variants come from Cellosaurus (citing Ngo et al., Nature 2011)."},
    {"id": "notprofiled", "title": "Not profiled ≠ wild-type",
     "text": "OCI-Ly10, BCP-1 and MEC2 have no DepMap mutation or copy-number data, and HBL-1 (KLINE-003) is not a "
             "DepMap model. They are hatched, and frequencies use profiled lines as the denominator."},
    {"id": "nonormal", "title": "No matched normal",
     "text": "DepMap calls come from tumour cell lines without matched normal DNA, so some variants (especially in "
             "HLA, mitochondrial and very long genes) are germline polymorphisms rather than somatic mutations."},
    {"id": "translocations", "title": "Translocations",
     "text": "RNA-seq misses most IG translocations because the breakpoints lie outside exons. Documented events are "
             "added from LL-100, Cellosaurus, DSMZ/ATCC and primary papers, each with its source. "
             "No fusion shown does not mean no translocation."},
    {"id": "cnv", "title": "Copy number",
     "text": "Copy number is relative to each line's ploidy (1.0 = neutral). Amplification = relative CN > 1.75, "
             "gain > 1.25, loss < 0.75, deep deletion < 0.25. DepMap now profiles copy number by WGS only. Lines "
             "without WGS keep their DepMap 24Q4 copy number (mostly WES), because the 26Q3 gene-level WES file is "
             "no longer maintained and shows gene-specific bias. The source of each line is listed in cnv.json "
             "(meta.lineAssay)."},
    {"id": "lymphgen", "title": "LymphGen calls",
     "text": "LymphGen 2.0 and LymphGen-Sig take no cell-of-origin input, so both are run on every DLBCL and HGBL line, "
             "including the ten without a published GCB/ABC call (subtype Other). LymphGen 2.0 calls are genetic and "
             "depend on DepMap's variant calls: NU-DUL-1 was ST2 on 24Q4 data, but 26Q3 no longer reports its "
             "DUSP2 V81I, so the tool now leaves it unclassified (ST2 0.26)."},
    {"id": "drug", "title": "Drug sensitivity",
     "text": "PRISM values are single-dose (2.5 µM) log2 fold-change in viability, not AUC. NHL lines were screened only "
             "in the REP.1M and REP.300 sets; many lymphoma drugs (venetoclax, ibrutinib, lenalidomide) were not "
             "tested on them in this release."},
]

MODIFICATIONS = (
    "Data were filtered to the B-cell non-Hodgkin lymphoma models (98 in 26Q3) and the panel genes, using DepMap's "
    "default sequencing for each model. Copy number (relative CN, WGS or else WES) was classified with fixed "
    "thresholds. MYD88 variants were renumbered to the literature reference (NM_002468.4), published variants and "
    "translocations were added with sources, RNA-seq fusion calls were filtered and IG-segment calls summed per "
    "partner, proteomics was z-scored within NHL lines, and cell-line metadata were corrected where DepMap describes "
    "a different line (EJ-1 = MDA-EJ-1)."
)


def profiled_dna_lines():
    """Lines with any DepMap mutation call (literature-only records excluded)."""
    return sorted({m["cellLineId"] for m in read_json("mutations.json") if m.get("source") != "Literature"})


def rna_lines(line_ids):
    path = DEPMAP_DIR / "OmicsProfiles.csv"
    if not path.exists():
        return None
    with open(path, encoding="utf-8") as f:
        return sorted({r["ModelID"] for r in csv.DictReader(f)
                       if (r.get("DataType") or r.get("Datatype")) == "rna" and r["ModelID"] in line_ids})


def screened(name):
    try:
        return sorted(read_json(name).get("screenedLines", []))
    except FileNotFoundError:
        return []


def main():
    cell_lines = read_json("cell_lines.json")
    ids = {cl["id"] for cl in cell_lines}
    expr = screened("expression.json")
    rna = rna_lines(ids)
    # Fusion calling ran on every line with released RNA-seq
    fusion_lines = sorted(set(expr) | set(rna or []))
    manifest = {
        "version": VERSION,
        "builtAt": os.environ.get("ONCOPRINT_BUILD_DATE", datetime.date.today().isoformat()),
        "nLines": len(cell_lines),
        "releases": {
            "depmap": RELEASES["depmap"]["label"],
            "prism": RELEASES["prism"]["label"],
            "rnai": RELEASES["rnai"]["label"],
            "proteomics": RELEASES["proteomics"]["label"],
            "lymphgen": f"LymphGen 2.0 (NCI), run on {RELEASES['depmap']['label']} data",
            "lgsig": "LymphGen-Sig (published 294-gene model)",
        },
        "profiled": {
            "mutations": profiled_dna_lines(),
            "cnv": sorted(read_json("cnv.json")["lines"]),
            "fusions": fusion_lines,
            "expression": expr,
            "crispr": screened("crispr_gene_effect.json"),
            "rnai": screened("rnai_dependency.json"),
            "drug": screened("drug_sensitivity.json"),
            "proteomics": screened("proteomics.json"),
            "lymphgen": sorted(read_json("lymphgen.json")),
        },
        "sources": SOURCES,
        "caveats": CAVEATS,
        "modifications": MODIFICATIONS,
    }
    write_json("manifest.json", manifest, pretty=True)
    print("manifest.json: " + ", ".join(f"{k} {len(v)}" for k, v in manifest["profiled"].items()))


if __name__ == "__main__":
    main()
