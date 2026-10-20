#!/usr/bin/env python3
"""
Build genes.json (panels, colours, gene roles), mutations.json and cnv.json.

Inputs (DEPMAP_DIR): NHL_mutations.csv (all OmicsSomaticMutations rows for the NHL
models), NHL_cnv.csv (OmicsCNGeneLog2 rows for the same models).
Needs cell_lines.json (build_cell_lines.py) for line names.

v0.5 changes, each fixing an audit finding:
- CNV values are log2(relative CN + 1) in DepMap's OmicsCNGeneLog2; they are now
  converted to relative CN (2^x − 1) before thresholding. v0.4 thresholded x
  directly as if it were linear, which called ~4× too few amplifications.
- MYD88 L265P is re-assigned from ACAA1 by coordinate (curation.COORDINATE_RESCUES).
- Published variants for lines DepMap did not sequence are added with
  source "Literature" (curation.LITERATURE_MUTATIONS).
- consequence comes from VariantInfo (always populated) instead of
  MolecularConsequence (3.9% populated).
- hessDriver is a boolean; dbSNP ids carry "rs" and no ".0"; CIViC ids are
  integers; cosmicId holds only COSMIC ids.
- The "Frequently mutated" panel is sorted deterministically and excludes
  germline-dominated and length-driven genes (curation.NOISE_*).
- LymphGen panel rebuilt from Wright 2020 Fig. 2; other panel fixes.
"""
import csv
import json
import math
import re
from collections import defaultdict

from config import DEPMAP_DIR, RELEASES, read_json, write_json
from curation import (BOTH_ROLES, COORDINATE_RESCUES, LITERATURE_MUTATIONS, NOISE_GENE_PATTERNS, NOISE_GENES,
                      ONCOGENES, REFS, TRANSCRIPT_RENUMBERING, TUMOR_SUPPRESSORS)

GENE_ALIASES = {
    "BCL2L11": {"display": "BCL2L11 (BIM)", "aliases": ["BIM", "BCL2L11"]},
    "BBC3": {"display": "BBC3 (PUMA)", "aliases": ["PUMA", "BBC3"]},
    "PMAIP1": {"display": "PMAIP1 (NOXA)", "aliases": ["NOXA", "PMAIP1"]},
    "SPI1": {"display": "SPI1 (PU.1)", "aliases": ["PU.1", "SPI1"]},
    "GPR183": {"display": "GPR183 (EBI2)", "aliases": ["EBI2", "GPR183"]},
    "IRAG2": {"display": "IRAG2 (LRMP)", "aliases": ["LRMP", "IRAG2"]},
    # Histones: current HGNC symbols (mutations/CNV/CRISPR) vs old (RNAi/DEMETER2)
    "H1-4": {"display": "H1-4 (HIST1H1E)", "aliases": ["HIST1H1E", "H1-4"]},
    "H1-2": {"display": "H1-2 (HIST1H1C)", "aliases": ["HIST1H1C", "H1-2"]},
    "H1-3": {"display": "H1-3 (HIST1H1D)", "aliases": ["HIST1H1D", "H1-3"]},
    "H3-3A": {"display": "H3-3A (H3F3A)", "aliases": ["H3F3A", "H3-3A"]},
    "H3-3B": {"display": "H3-3B (H3F3B)", "aliases": ["H3F3B", "H3-3B"]},
    "EZH2": {"display": "EZH2", "aliases": ["EZH2", "EZH2 Y641", "EZH2 Y646"]},
}

# ─────────────────────────────────────────────────────────────────────────────
# Gene panels
# ─────────────────────────────────────────────────────────────────────────────
GENE_PANELS = {
    "gc_trafficking": {
        "name": "GC B-cell Trafficking",
        "description": "Germinal-centre confinement (Gα13 pathway), positioning receptors and egress",
        "genes": {
            "retention": ["GNA13", "S1PR2", "P2RY8", "ARHGEF1", "RHOA", "GGT5"],
            "positioning": ["CXCR4", "CXCR5", "GPR183"],
            "egress": ["S1PR1", "KLF2", "GNAI2", "RAC1", "RAC2", "CDC42"],
        },
    },
    "lymphgen_drivers": {
        "name": "LymphGen Drivers",
        "description": "Top defining features of each LymphGen class (Wright et al., Cancer Cell 2020, Fig. 2). "
                       "Copy-number and arm-level features are not shown.",
        "genes": {
            "MCD": ["MYD88", "CD79B", "PIM1", "HLA-B", "BTG1", "CDKN2A", "ETV6", "SPIB", "OSBPL10", "TOX",
                    "KLHL14", "TBL1XR1", "PRDM1", "BTG2"],
            "BN2": ["BCL6", "NOTCH2", "TNFAIP3", "DTX1", "CD70", "BCL10", "UBE2A", "SPEN", "CCND3", "KLF2", "PRKCB"],
            "N1": ["NOTCH1", "IRF2BP2", "ID3", "BCOR", "IKBKB"],
            "EZB": ["BCL2", "EZH2", "TNFRSF14", "KMT2D", "CREBBP", "REL", "IRF8", "EP300", "MEF2B", "ARID1A",
                    "GNA13", "STAT6", "S1PR2"],
            "ST2": ["SGK1", "TET2", "DUSP2", "ZFP36L1", "ITPKB", "NFKBIA", "STAT3", "JUNB", "SOCS1", "P2RY8"],
            "A53": ["TP53", "B2M", "TP53BP1"],
        },
    },
    "chromatin_epigenetic": {
        "name": "Chromatin & Epigenetic",
        "description": "Chromatin remodeling and epigenetic modifiers",
        "genes": {
            "writers": ["EZH2", "KMT2D", "KMT2C", "KMT2A", "SETD2", "NSD2", "DOT1L"],
            "erasers": ["KDM6A", "KDM5C", "TET2"],
            "swi_snf": ["ARID1A", "ARID1B", "SMARCA4", "SMARCB1", "PBRM1"],
            "readers": ["BRD4"],
            "acetyltransferases": ["CREBBP", "EP300", "KAT6A"],
            "deacetylases": ["HDAC1", "HDAC2", "HDAC7"],
            "histones": ["H1-4", "H1-2", "H1-3", "H3-3A", "H3-3B"],
        },
    },
    "immune_evasion": {
        "name": "Immune Evasion",
        "description": "Genes involved in immune recognition and evasion",
        "genes": {
            "mhc_class_i": ["B2M", "HLA-A", "HLA-B", "HLA-C", "TAP1", "TAP2", "NLRC5"],
            "mhc_class_ii": ["CIITA", "HLA-DRA", "HLA-DRB1", "HLA-DRB5", "CD74"],
            "checkpoints": ["CD274", "PDCD1LG2", "CD58", "CD70", "FAS", "FASLG"],
            "cytokines": ["IL10", "IL6", "TGFB1", "IFNG"],
        },
    },
    "bcr_nfkb_signaling": {
        "name": "BCR/TLR/NF-kB Signaling",
        "description": "B-cell receptor, Toll-like receptor (MYD88) and NF-kB pathway components",
        "genes": {
            "bcr_proximal": ["CD79A", "CD79B", "SYK", "BTK", "BLNK", "PLCG2", "PRKCB"],
            "tlr_myd88": ["MYD88", "IRAK1", "IRAK4", "TNIP1"],
            "card_bcl10_malt1": ["CARD11", "BCL10", "MALT1"],
            "nfkb": ["IKBKB", "NFKBIA", "NFKBIE", "NFKBIZ", "TNFAIP3", "REL", "RELA", "RELB", "NFKB1", "NFKB2"],
            "traf": ["TRAF2", "TRAF3", "TRAF6", "BIRC3"],
        },
    },
    "jak_stat": {
        "name": "JAK/STAT Signaling",
        "description": "JAK/STAT pathway and regulators",
        "genes": {
            "jaks": ["JAK1", "JAK2", "JAK3", "TYK2"],
            "stats": ["STAT3", "STAT5A", "STAT5B", "STAT6"],
            "regulators": ["SOCS1", "SOCS3", "PTPN1", "PTPN6", "PTPN11"],
        },
    },
    "cell_cycle_apoptosis": {
        "name": "Cell Cycle & Apoptosis",
        "description": "Cell cycle regulators and apoptosis machinery",
        "genes": {
            "tumor_suppressors": ["TP53", "RB1", "CDKN2A", "CDKN2B", "CDKN1A", "CDKN1B"],
            "cyclins_cdks": ["CCND1", "CCND2", "CCND3", "CCNE1", "CDK4", "CDK6"],
            "apoptosis": ["BCL2", "BCL2L1", "MCL1", "BAX", "BAK1", "BCL2L11", "BBC3", "PMAIP1"],
            "dna_damage": ["ATM", "ATR", "CHEK1", "CHEK2", "MDM2", "MDM4"],
        },
    },
    "pi3k_akt_mtor": {
        "name": "PI3K/AKT/mTOR",
        "description": "PI3K/AKT/mTOR signaling pathway",
        "genes": {
            "pi3k": ["PIK3CA", "PIK3CB", "PIK3CD", "PIK3R1", "PIK3R2"],
            "pten": ["PTEN", "INPP4B"],
            "akt_mtor": ["AKT1", "AKT2", "MTOR", "RICTOR", "RPTOR", "TSC1", "TSC2"],
            "foxo": ["FOXO1", "FOXO3"],
        },
    },
    "transcription_factors": {
        "name": "Transcription Factors",
        "description": "Key B-cell and lymphoma transcription factors",
        "genes": {
            "b_cell_lineage": ["PAX5", "EBF1", "TCF3", "SPI1", "IRF4", "IRF8", "SPIB"],
            "gc_program": ["BCL6", "MEF2B", "MEF2C", "BATF", "BACH2"],
            "plasma_cell": ["PRDM1", "XBP1", "IRF4"],
            "myc_family": ["MYC", "MYCN", "MAX", "MXD1"],
        },
    },
    "notch_pathway": {
        "name": "NOTCH Pathway",
        "description": "NOTCH signaling components",
        "genes": {
            "receptors": ["NOTCH1", "NOTCH2", "NOTCH3", "NOTCH4"],
            "ligands": ["DLL1", "DLL3", "DLL4", "JAG1", "JAG2"],
            "modifiers": ["DTX1", "SPEN", "FBXW7", "MAML1", "RBPJ"],
        },
    },
    "rna_splicing": {
        "name": "RNA Splicing & Processing",
        "description": "Spliceosome components, plus RNA helicase/export genes recurrently mutated in lymphoma",
        "genes": {
            "splicing": ["SF3B1", "U2AF1", "SRSF2", "ZRSR2"],
            "rna_helicase_export": ["DDX3X", "XPO1"],
        },
    },
    "focal_alterations": {
        "name": "Focal CNV Targets",
        "description": "Common focal amplification and deletion targets",
        "genes": {
            "amplifications": ["BCL2", "BCL6", "MYC", "REL", "MDM2", "CDK4", "MCL1", "SPIB", "PDCD1LG2"],
            "deletions": ["CDKN2A", "CDKN2B", "PTEN", "RB1", "TP53", "TNFAIP3", "B2M"],
        },
    },
}

FREQUENT_GENES_THRESHOLD = 5  # mutated (protein-altering) in at least 5 lines

# cBioPortal palette (frontend AlterationColors) so readers of cBioPortal are not misled
MUTATION_COLORS = {
    "missense": "#008000", "missenseVus": "#53D400",
    "inframe": "#993404", "inframeVus": "#a68028",
    "truncating": "#000000", "truncatingVus": "#708090",
    "splice": "#e5802b", "spliceVus": "#f0b87b",
}
CNV_COLORS = {"amp": "#ff0000", "gain": "#ffb6c1", "het_loss": "#8fd8d8", "hom_del": "#0000ff", "neutral": "#e5e7eb"}
FUSION_COLOR = "#8B00C9"
NOT_PROFILED_COLOR = "#ffffff"

# Okabe-Ito (+ Tol wine/indigo, grey) so subtypes stay distinct under colour-vision deficiency
SUBTYPE_COLORS = {
    "DLBCL_GCB": "#0072B2", "DLBCL_ABC": "#D55E00", "Burkitt": "#E69F00", "MCL": "#009E73",
    "CLL": "#F0E442", "PEL": "#CC79A7", "FL": "#56B4E9", "MZL": "#332288", "PMBL": "#882255",
    "Other": "#999999",
}
# LymphGen classes (track, badges and the LymphGen panel): EZB shares the GCB blue and MCD the
# ABC vermillion, so the genetic class reads with its usual cell of origin; A53 is black.
LYMPHGEN_COLORS = {"MCD": "#D55E00", "BN2": "#E69F00", "N1": "#009E73", "EZB": "#0072B2", "ST2": "#56B4E9",
                   "A53": "#000000", "Other": "#999999"}
OKABE_ITO = ["#0072B2", "#E69F00", "#009E73", "#CC79A7", "#56B4E9", "#D55E00", "#F0E442", "#000000"]

# CNV thresholds on relative copy number (CN / ploidy; 1.0 = neutral)
CNV_THRESHOLDS = {"hom_del": 0.25, "het_loss": 0.75, "gain": 1.25, "amp": 1.75}
CNV_CODE = {"hom_del": "D", "het_loss": "L", "neutral": "N", "gain": "G", "amp": "A"}


def cnv_status(rel):
    if rel < CNV_THRESHOLDS["hom_del"]:
        return "hom_del"
    if rel < CNV_THRESHOLDS["het_loss"]:
        return "het_loss"
    if rel > CNV_THRESHOLDS["amp"]:
        return "amp"
    if rel > CNV_THRESHOLDS["gain"]:
        return "gain"
    return "neutral"


def is_noise_gene(gene):
    return gene in NOISE_GENES or any(re.search(p, gene) for p in NOISE_GENE_PATTERNS)


def clean_float_id(value):
    """'11540652.0' -> '11540652'; '' stays ''."""
    v = (value or "").strip()
    if not v:
        return ""
    try:
        return str(int(float(v)))
    except ValueError:
        return v


def dbsnp(value):
    """First dbSNP id. 24Q4 gave a bare number or rs id; 26Q3 joins co-located ids with "&"
    (e.g. "rs767947415&COSV50016468", or COSMIC/HGMD ids only), which are not dbSNP ids."""
    for token in re.split(r"[,&]", value or ""):
        v = clean_float_id(token.strip())
        if re.fullmatch(r"rs\d+", v):
            return v
        if re.fullmatch(r"\d+", v):
            return f"rs{v}"
    return ""


def cosmic_ids(existing_variation):
    # VEP joins co-located ids with "&" inside the comma-separated list
    tokens = re.split(r"[,&]", existing_variation or "")
    ids = [t.strip() for t in tokens if t.strip().startswith(("COSV", "COSM"))]
    return ",".join(dict.fromkeys(ids))


def shift_protein(change, offset):
    """Shift every residue number in an HGVS-p string: p.L252P -> p.L265P, p.S206_K210del -> p.S219_K223del."""
    if not change.startswith("p."):
        return change
    return "p." + re.sub(r"(?<=[A-Z*])(\d+)", lambda m: str(int(m.group(1)) + offset), change[2:])


def is_protein_altering(consequence):
    c = (consequence or "").lower()
    return not (c == "" or ("synonymous" in c and "missense" not in c) or c.startswith("upstream")
                or c.startswith("downstream") or c.startswith("intron") or c == "5_prime_utr_variant"
                or c == "3_prime_utr_variant")


def mutation_record(row, gene):
    return {
        "cellLineId": row["ModelID"],
        "gene": gene,
        "chrom": row.get("Chrom", ""),
        "pos": row.get("Pos", ""),
        "ref": row.get("Ref", ""),
        "alt": row.get("Alt", ""),
        "proteinChange": row.get("ProteinChange", ""),
        "dnaChange": row.get("DNAChange", ""),
        "consequence": row.get("VariantInfo", "") or row.get("MolecularConsequence", ""),
        "impact": row.get("VepImpact", ""),
        "variantType": row.get("VariantType", ""),
        "af": round(float(row.get("AF", 0) or 0), 3),
        "hotspot": row.get("Hotspot", "False") == "True",
        "dbsnpId": dbsnp(row.get("DbsnpRsID", "")),
        "cosmicId": cosmic_ids(row.get("VepExistingVariation", "") + "&" + row.get("DbsnpRsID", "")),
        "civicId": clean_float_id(row.get("CivicID", "")),
        "civicDescription": row.get("CivicDescription", ""),
        "civicScore": row.get("CivicScore", ""),
        "clinvar": row.get("VepClinSig", ""),
        "sift": row.get("Sift", ""),
        "polyphen": row.get("Polyphen", ""),
        "revel": row.get("RevelScore", ""),
        "gnomadAF": row.get("GnomadeAF", ""),
        "oncogeneHighImpact": row.get("OncogeneHighImpact", "False") == "True",
        "tumorSuppressorHighImpact": row.get("TumorSuppressorHighImpact", "False") == "True",
        "hessDriver": row.get("HessDriver", "False") == "True",
        "likelyLoF": row.get("LikelyLoF", "False") == "True",
        "entrezGeneId": clean_float_id(row.get("EntrezGeneID", "")),
        "ensemblTranscript": row.get("EnsemblFeatureID", ""),
        "uniprotId": row.get("UniprotID", ""),
    }


def load_mutations(cell_lines):
    """Return {gene: [records]} with coordinate rescues and literature calls applied."""
    by_gene = defaultdict(list)
    rescued = []
    rescue_index = {(r["chrom"], r["pos"], r["ref"], r["alt"]): r for r in COORDINATE_RESCUES}
    renumber_index = {r["gene"]: r for r in TRANSCRIPT_RENUMBERING}
    with open(DEPMAP_DIR / "NHL_mutations.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            gene = row.get("HugoSymbol", "")
            if not gene or not row.get("ModelID"):
                continue
            key = (row.get("Chrom"), row.get("Pos"), row.get("Ref"), row.get("Alt"))
            fix = rescue_index.get(key)
            renum = renumber_index.get(gene)
            if renum and row.get("EnsemblFeatureID", "").split(".")[0] == renum["transcript"]:
                rec = mutation_record(row, gene)
                legacy = shift_protein(row.get("ProteinChange", ""), renum["offset"])
                rec.update({
                    "proteinChange": legacy, "originalProteinChange": row.get("ProteinChange", ""),
                    "source": "DepMap (re-annotated)",
                    "annotationNote": renum["note"].format(
                        release=RELEASES["depmap"]["label"], protein=row.get("ProteinChange", ""),
                        transcript=row.get("EnsemblFeatureID", ""), legacy_protein=legacy),
                    "references": [dict(REFS[k]) for k in renum["refs"]],
                })
                if gene == "MYD88" and legacy == "p.L265P":
                    rec["hotspot"] = True
                by_gene[gene].append(rec)
                rescued.append(rec)
                continue
            if fix and gene != fix["gene"]:
                rec = mutation_record(row, fix["gene"])
                note = fix["noteWrongGene"].format(release=RELEASES["depmap"]["label"], gene=gene,
                                                   consequence=row.get("VariantInfo", ""))
                rec.update({
                    "proteinChange": fix["proteinChange"], "dnaChange": fix["dnaChange"],
                    "consequence": fix["consequence"], "impact": fix["impact"], "hotspot": fix["hotspot"],
                    "entrezGeneId": fix["entrezGeneId"], "uniprotId": fix["uniprotId"],
                    "source": "DepMap (re-annotated)", "annotationNote": note,
                    "originalGene": gene, "originalProteinChange": row.get("ProteinChange", ""),
                    "references": [dict(REFS[k]) for k in fix["refs"]],
                })
                by_gene[fix["gene"]].append(rec)
                rescued.append(rec)
                continue
            by_gene[gene].append(mutation_record(row, gene))

    name_to_id = {cl["name"]: cl["id"] for cl in cell_lines}
    literature = []
    for lit in LITERATURE_MUTATIONS:
        line_id = name_to_id[lit["line"]]
        src = dict(lit["source"])
        if src.pop("cellosaurusRecord", False):
            cvcl = next(cl.get("cellosaurusId") for cl in cell_lines if cl["id"] == line_id)
            src = {"label": f"Cellosaurus {cvcl}", "url": f"https://www.cellosaurus.org/{cvcl}"}
        rec = {
            "cellLineId": line_id, "gene": lit["gene"], "chrom": "", "pos": "", "ref": "", "alt": "",
            "proteinChange": lit["proteinChange"], "dnaChange": "", "consequence": lit["consequence"],
            "impact": "MODERATE", "variantType": "SNV", "af": None, "hotspot": lit["hotspot"],
            "dbsnpId": "", "cosmicId": "", "civicId": "", "civicDescription": "", "civicScore": "", "clinvar": "",
            "sift": "", "polyphen": "", "revel": "", "gnomadAF": "", "oncogeneHighImpact": False,
            "tumorSuppressorHighImpact": False, "hessDriver": False, "likelyLoF": False, "entrezGeneId": "",
            "ensemblTranscript": "", "uniprotId": "",
            "source": "Literature", "zygosity": lit["zygosity"],
            "annotationNote": f"Not sequenced by DepMap. Variant as recorded by {src['label']}.",
            "references": [src] + [dict(REFS[k]) for k in lit["refs"]],
        }
        by_gene[lit["gene"]].append(rec)
        literature.append(rec)
    return by_gene, rescued, literature


def cnv_meta():
    """Scale and per-line assay written by filter_nhl.py (24Q4 builds had no meta file)."""
    path = DEPMAP_DIR / "NHL_cnv_meta.json"
    if not path.exists():
        return {"scale": "log2p1", "files": ["OmicsCNGeneLog2.csv"], "source": {}}
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def load_cnv(genes_set):
    """Columnar CNV for the requested genes: relative CN and status codes."""
    meta_in = cnv_meta()
    log_scale = meta_in["scale"] == "log2p1"
    with open(DEPMAP_DIR / "NHL_cnv.csv", encoding="utf-8") as f:
        reader = csv.reader(f)
        header = next(reader)
        cols = {}
        for i, col in enumerate(header[1:], 1):
            gene = col.split(" (")[0]
            if gene in genes_set and gene not in cols:
                cols[gene] = i
        genes = sorted(cols)
        lines, rel, status = [], [], []
        counts = defaultdict(int)
        for row in reader:
            lines.append(row[0])
            r_row, s_row = [], []
            for g in genes:
                try:
                    x = float(row[cols[g]])
                except (ValueError, IndexError):
                    r_row.append(None)
                    s_row.append("-")
                    continue
                if math.isnan(x):
                    r_row.append(None)
                    s_row.append("-")
                    continue
                # OmicsCNGeneLog2 (24Q4) = log2(relative CN + 1); 26Q3 files are linear.
                # Classify the shipped (rounded) value.
                r = round(2 ** x - 1, 3) if log_scale else round(x, 3)
                st = cnv_status(r)
                counts[st] += 1
                r_row.append(r)
                s_row.append(CNV_CODE[st])
            rel.append(r_row)
            status.append("".join(s_row))
    order = sorted(range(len(lines)), key=lambda i: lines[i])
    if log_scale:
        transform = "rel = 2^x − 1, where x = log2(relative CN + 1) as released; rel = CN / ploidy (1.0 = neutral)"
    else:
        transform = ("rel = relative copy ratio (linear; 1.0 = neutral). WGS where this release has it; other "
                     "lines as listed in lineAssay (24Q4 = carried over from DepMap 24Q4, converted from log2).")
    return {
        "meta": {
            "source": RELEASES["depmap"]["label"] + " " + " + ".join(meta_in["files"]),
            "doi": RELEASES["depmap"]["doi"],
            "url": RELEASES["depmap"].get("url", ""),
            "transform": transform,
            "lineAssay": {k: v["assay"] for k, v in sorted(meta_in["source"].items())},
            "thresholds": {"hom_del": "rel < 0.25", "het_loss": "rel < 0.75", "gain": "rel > 1.25", "amp": "rel > 1.75"},
            "statusCodes": {"D": "hom_del", "L": "het_loss", "N": "neutral", "G": "gain", "A": "amp", "-": "missing"},
            "counts": dict(counts),
        },
        "lines": [lines[i] for i in order],
        "genes": genes,
        "rel": [rel[i] for i in order],
        "status": [status[i] for i in order],
    }, set(cols)


def get_cnv_genes():
    with open(DEPMAP_DIR / "NHL_cnv.csv", encoding="utf-8") as f:
        header = f.readline().rstrip("\r\n").split(",")
    return {col.split(" (")[0] for col in header[1:] if col}


def category_colors(panels):
    colors = {}
    for panel in panels.values():
        for i, cat in enumerate(panel["genes"]):
            colors.setdefault(cat, OKABE_ITO[i % len(OKABE_ITO)])
    colors.update({"top_20": "#1e293b", "top_50": "#475569", "next_50": "#94a3b8", "other": "#6b7280"})
    colors.update(LYMPHGEN_COLORS)
    return colors


def main():
    cell_lines = read_json("cell_lines.json")
    by_gene, rescued, literature = load_mutations(cell_lines)

    # Line counts per gene use protein-altering DepMap calls only
    gene_lines = defaultdict(set)
    for gene, recs in by_gene.items():
        for r in recs:
            if r.get("source") != "Literature" and is_protein_altering(r["consequence"]):
                gene_lines[gene].add(r["cellLineId"])

    panel_genes = {g for p in GENE_PANELS.values() for cat in p["genes"].values() for g in cat}
    frequent = {g for g, s in gene_lines.items() if len(s) >= FREQUENT_GENES_THRESHOLD}
    all_genes = panel_genes | frequent
    cnv_genes = get_cnv_genes()

    panels = {}
    for pid, p in GENE_PANELS.items():
        panels[pid] = {
            "name": p["name"],
            "description": p["description"],
            "categories": p["genes"],
            "allGenes": sorted({g for cat in p["genes"].values() for g in cat}),
        }
    # Deterministic: most lines first, ties by gene symbol
    freq_sorted = sorted((g for g in frequent if not is_noise_gene(g)), key=lambda g: (-len(gene_lines[g]), g))
    panels["frequently_mutated"] = {
        "name": "Frequently Mutated",
        "description": (f"Genes with protein-altering calls in {FREQUENT_GENES_THRESHOLD}+ lines. Excludes mitochondrial, "
                        "immunoglobulin, HLA and olfactory-receptor genes, mucins, dyneins and very long genes "
                        "(e.g. TTN), which accumulate germline or passenger variants without a matched normal "
                        "(see Shyr 2014). Those genes remain searchable."),
        "categories": {"top_20": freq_sorted[:20], "top_50": freq_sorted[20:50], "next_50": freq_sorted[50:100]},
        "allGenes": freq_sorted[:100],
    }

    gene_info = {}
    for gene in sorted(all_genes):
        recs = [r for r in by_gene.get(gene, []) if r.get("source") != "Literature"]
        info = {"mutatedLines": len(gene_lines.get(gene, ())), "totalMutations": len(recs), "hasCNV": gene in cnv_genes}
        if gene in GENE_ALIASES:
            info["displayName"] = GENE_ALIASES[gene]["display"]
            info["aliases"] = GENE_ALIASES[gene]["aliases"]
        if is_noise_gene(gene):
            info["noise"] = True
        gene_info[gene] = info

    roles = {g: "oncogene" for g in ONCOGENES}
    roles.update({g: "tsg" for g in TUMOR_SUPPRESSORS})
    roles.update({g: "both" for g in BOTH_ROLES})

    genes_output = {
        "panels": panels,
        "defaultPanel": "gc_trafficking",
        "geneInfo": gene_info,
        "geneRoles": dict(sorted(roles.items())),
        "subtypeColors": SUBTYPE_COLORS,
        "categoryColors": category_colors(GENE_PANELS),
        "cnvColors": CNV_COLORS,
        "mutationColors": MUTATION_COLORS,
        "fusionColor": FUSION_COLOR,
        "notProfiledColor": NOT_PROFILED_COLOR,
        "mutationColor": MUTATION_COLORS["missense"],
        "references": {"lymphgenPanel": REFS["wright2020"], "noiseFilter": REFS["shyr2014"]},
    }

    mutations = []
    for gene in sorted(all_genes):
        mutations.extend(by_gene.get(gene, []))
    mutations.sort(key=lambda r: (r["cellLineId"], r["gene"], r["pos"] or "", r["proteinChange"]))

    cnv, _ = load_cnv(all_genes)

    write_json("genes.json", genes_output, pretty=True)
    write_json("mutations.json", mutations)
    write_json("cnv.json", cnv)

    print(f"genes.json: {len(panels)} panels, {len(gene_info)} genes; frequent panel top 5 = {freq_sorted[:5]}")
    print(f"mutations.json: {len(mutations)} records ({len(rescued)} re-annotated by coordinate, {len(literature)} literature)")
    print(f"cnv.json: {len(cnv['lines'])} lines x {len(cnv['genes'])} genes; status counts {cnv['meta']['counts']}")


if __name__ == "__main__":
    main()
