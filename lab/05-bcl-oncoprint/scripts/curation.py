"""
Hand-curated annotations for the Kline Oncoprint, in one place.

Everything here is a judgement layered on top of DepMap. Each entry names its
source; references are keys into REFS, whose PMIDs and DOIs were checked against
PubMed on 2026-10-18 (not typed from memory). When you add an entry, add its
source the same way.

Consumers: build_cell_lines.py, generate_all_genes.py, build_fusions.py,
build_lymphgen.py, build_manifest.py.
"""

# ─────────────────────────────────────────────────────────────────────────────
# References (verified via PubMed; DOIs are the online versions)
# ─────────────────────────────────────────────────────────────────────────────
REFS = {
    "wright2020": {"label": "Wright GW et al., Cancer Cell 2020", "pmid": "32289277", "doi": "10.1016/j.ccell.2020.03.015"},
    "ll100": {"label": "Quentmeier H et al., Sci Rep 2019 (LL-100 panel, Table 1)", "pmid": "31160637", "doi": "10.1038/s41598-019-44491-x"},
    "goy2003": {"label": "Goy A et al., Lab Invest 2003", "pmid": "12808126", "doi": "10.1097/01.lab.0000074890.89650.ad"},
    "ngo2011": {"label": "Ngo VN et al., Nature 2011", "pmid": "21179087", "doi": "10.1038/nature09671"},
    "davis2010": {"label": "Davis RE et al., Nature 2010", "pmid": "20054396", "doi": "10.1038/nature08638"},
    "li2019": {"label": "Li W et al., J Hematol Oncol 2019", "pmid": "31288832", "doi": "10.1186/s13045-019-0761-2"},
    "dai2015": {"label": "Dai H et al., PLoS One 2015", "pmid": "26599546", "doi": "10.1371/journal.pone.0139663"},
    "drexler2015": {"label": "Drexler HG et al., Leuk Res 2015", "pmid": "25480038", "doi": "10.1016/j.leukres.2014.11.002"},
    "hirose1983": {"label": "Hirose M et al., Gan 1983", "pmid": "6601597"},
    "kubacz2023": {"label": "Kubacz M et al., Cancers 2023", "pmid": "36612228", "doi": "10.3390/cancers15010235"},
    "lenz2008": {"label": "Lenz G et al., PNAS 2008", "pmid": "18765795", "doi": "10.1073/pnas.0804295105"},
    "sherif2024": {"label": "Sherif M et al., Br J Haematol 2024", "pmid": "39355919", "doi": "10.1111/bjh.19778"},
    "quentmeier2013": {"label": "Quentmeier H et al., Leukemia 2013", "pmid": "23295736", "doi": "10.1038/leu.2012.358"},
    "medeiros2005": {"label": "Medeiros LJ et al., Leuk Res 2005", "pmid": "16203034", "doi": "10.1016/j.leukres.2005.08.026"},
    "pham2015": {"label": "Pham LV et al., J Hematol Oncol 2015", "pmid": "26515759", "doi": "10.1186/s13045-015-0218-1"},
    "shyr2014": {"label": "Shyr C et al., BMC Med Genomics 2014 (FLAGS)", "pmid": "25466818", "doi": "10.1186/s12920-014-0064-y"},
    "tumuluru2026": {"label": "Tumuluru S et al., J Clin Oncol 2026 (LymphGen-Sig)", "pmid": "42715516", "doi": "10.1200/JCO-26-00451"},
}


def ref(*keys):
    return [dict(REFS[k]) for k in keys]


def cellosaurus(cvcl):
    return {"label": f"Cellosaurus {cvcl}", "url": f"https://www.cellosaurus.org/{cvcl}"}


# Cellosaurus record of the line itself; the builder adds the URL from the line's
# Cellosaurus id (DepMap RRID, or NON_DEPMAP_LINES for lab lines).
CELLOSAURUS_RECORD = {"label": "Cellosaurus", "cellosaurusRecord": True}


def dsmz(acc):
    return {"label": f"DSMZ {acc}", "url": f"https://www.dsmz.de/collection/catalogue/details/culture/{acc}"}


def atcc(cat):
    return {"label": f"ATCC {cat}", "url": f"https://www.atcc.org/products/{cat.lower()}"}


# DepMap's own Model annotation (PatientSubtypeFeatures column); the builder adds
# the model's portal URL from its ACH id.
DEPMAP_FEATURES = {"label": "DepMap model annotation (PatientSubtypeFeatures)", "depmapModel": True}


# ─────────────────────────────────────────────────────────────────────────────
# Cell-of-origin / entity. Keys are stripped, upper-case names (DepMap
# StrippedCellLineName). Lines not listed fall back to the OncoTree subtype.
# ─────────────────────────────────────────────────────────────────────────────
COO_MAP = {
    # GCB
    "DOHH2": "DLBCL_GCB", "OCILY19": "DLBCL_GCB", "PFEIFFER": "DLBCL_GCB", "SUDHL10": "DLBCL_GCB",
    "TOLEDO": "DLBCL_GCB", "KARPAS422": "DLBCL_GCB", "DB": "DLBCL_GCB", "SUDHL4": "DLBCL_GCB",
    "RL": "DLBCL_GCB", "WSUDLCL2": "DLBCL_GCB", "SUDHL6": "DLBCL_GCB", "SUDHL8": "DLBCL_GCB",
    "SUDHL5": "DLBCL_GCB", "HT": "DLBCL_GCB", "OCILY7": "DLBCL_GCB", "OCILY18": "DLBCL_GCB",
    "VAL": "DLBCL_GCB", "WSUNHL": "DLBCL_GCB", "KARPAS231": "DLBCL_GCB", "BJAB": "DLBCL_GCB",
    "RCK8": "DLBCL_GCB", "KML1": "DLBCL_GCB", "HF": "DLBCL_GCB", "RC": "DLBCL_GCB",
    "NUDHL1": "DLBCL_GCB", "ULA": "DLBCL_GCB",
    # EJ-1 (DepMap ACH-003100) is MDA-EJ-1, a DLBCL with t(14;18) and t(8;14) (Goy 2003),
    # not the T24-derived bladder line of the same name. COO taken from its EZB genotype.
    "EJ1": "DLBCL_GCB",
    "OCILY8": "DLBCL_GCB",
    # ABC
    "OCILY3": "DLBCL_ABC", "NUDUL1": "DLBCL_ABC", "OCILY10": "DLBCL_ABC", "RI1": "DLBCL_ABC",
    "U2904": "DLBCL_ABC", "U2932": "DLBCL_ABC", "U2946": "DLBCL_ABC", "SUDHL2": "DLBCL_ABC", "TMD8": "DLBCL_ABC",
    # Burkitt lines DepMap 26Q3 files under Non-Hodgkin Lymphoma
    "RAJI": "Burkitt", "RAMOS": "Burkitt",
    # PMBL: FARAGE and U-2940 cluster with PMBL by DSMZ gene-expression profiling (Drexler 2015; Dai 2015)
    "U2940": "PMBL", "KARPAS1106P": "PMBL", "FARAGE": "PMBL",
    # Other / unclassified DLBCL
    "A4FUK": "Other", "A3KAW": "Other", "ROS50": "Other", "OCILY132": "Other", "CTB1": "Other",
    "WILL1": "Other", "CCLFHEME0001T": "Other", "U2973": "Other", "SUDHL16": "Other",
    "MC116": "Burkitt", "TK": "FL",
}

# Notes shown in the cell-line menu. Each may carry references.
CELL_LINE_NOTES = {
    "EJ-1": ("DepMap ACH-003100 is MDA-EJ-1 (ATCC CRL-3380), a DLBCL established at MD Anderson that carries "
             "t(14;18) and t(8;14) (Goy 2003). It is not the T24-derived bladder carcinoma line also called EJ-1; "
             "DepMap's age (82), site (urinary tract) and ICLAC comment belong to that other line. The DepMap data "
             "fit a B-cell lymphoma: EZH2 Y646F, CREBBP and KMT2D truncations, an RNA-seq MYC–IGH fusion, and "
             "PAX5/CD79A expression. COO is not published; GCB is assigned from the EZB genotype.",
             ["goy2003"]),
    "A4/Fuk": ("DepMap classifies as DLBCL NOS. The establishment paper describes a large-cell lymphoma with "
               "late (plasmacytoid) B-cell features and complex karyotype with 14q+ markers (Hirose 1983).",
               ["hirose1983"]),
    "A3/KAW": ("DLBCL NOS, gastric primary. Complex karyotype with 14q+ markers; no IG partner was identified "
               "(Hirose 1983). No published COO classification.", ["hirose1983"]),
    "OCI-LY18": ("COO: GCB by majority consensus; CD10+ with MYC and BCL2 rearrangements. A 2023 review "
                 "(Kubacz 2023) lists it as ABC. Not in the LL-100 panel.", ["kubacz2023"]),
    "U-2904": ("DSMZ classifies as ABC-DLBCL. MYC and BCL2 rearrangements and an FL history may suggest "
               "GCB-type genetics.", []),
    "U-2932": ("ABC by gene expression (LL-100), but the line contains two genetically distinct subclones: "
               "R1 overexpresses BCL6, R2 carries t(8;14) with MYC overexpression; both have BCL2 amplification "
               "(Quentmeier 2013).", ["quentmeier2013", "ll100"]),
    "U-2940": ("PMBL by DSMZ gene-expression clustering (Drexler 2015; Dai 2015).", ["drexler2015", "dai2015"]),
    "Farage": ("ATCC catalogues FARAGE as an EBV+ GCB-type DLBCL, but DSMZ gene-expression clustering places it with "
               "PMBL (Drexler 2015; Dai 2015), and it carries several SOCS1 mutations, as PMBL often does. Shown "
               "here as PMBL; LymphGen does not apply to PMBL.", ["drexler2015", "dai2015"]),
    "NU-DHL-1": ("Carries t(14;18) and t(3;8)(p25;q24) (LL-100). LL-100 lists it as ABC by gene expression; it is kept as "
                 "GCB here because LymphGen 2.0 on DepMap data calls it EZB. COO is contested.", ["ll100"]),
    "U-2946": "ABC by gene expression (LL-100); carries IGH-MYC (LL-100), so its genotype is Burkitt-like.",
    "ULA": ("Triple-hit (MYC + BCL2 + BCL6) by karyotype; CD10+. No gene-expression COO; GCB assigned from "
            "molecular features. A 2023 review (Kubacz 2023) lists it as ABC.", ["kubacz2023"]),
    "BJAB": ("Originally classified as Burkitt lymphoma (1973) but lacks an IG–MYC translocation; carries KMT2A–CLTC "
             "(LL-100). Widely used as a GCB-DLBCL model.", ["ll100"]),
    "KARPAS-231": "Originally B-ALL L3; reclassified as DLBCL by Cellosaurus. Carries POU2AF1–BCL6 (Cellosaurus).",
    "ROS-50": "Originally B-ALL L3 (DSMZ ACC-557). Carries t(8;14;18) with concurrent MYC and BCL2 rearrangements.",
    "CTB-1": "DLBCL with a CD10+ immunophenotype (GCB by Hans algorithm) but no gene-expression COO.",
    "WILL-1": "DLBCL with an unusual CD5+/CD10+ phenotype; COO ambiguous.",
    "RC-K8": "GCB-DLBCL. DSMZ ACC-561. Established from ascites of a 55-year-old man.",
    "KML-1": "GCB-DLBCL. JCRB1347. Established from pleural effusion of a 28-year-old woman.",
    "HF": "GCB-DLBCL. Pham/Ford lab (MD Anderson). ATCC CRL-3383. Established from pleural effusion of a 77-year-old man.",
    "RC": ("MYC/BCL2 double-hit DLBCL: t(2;8)(p12;q24.2) and t(14;18)(q32;q21.3) by karyotype and FISH (Pham 2015). "
           "ATCC CRL-3382.", ["pham2015"]),
    "U-2973": "HGBL with MYC (MYC–IRAG2) and BCL2 (IGH–BCL2) rearrangements (Cellosaurus). DSMZ ACC-642.",
    "KARPAS-1106P": "Primary mediastinal large B-cell lymphoma (PMBL). DSMZ ACC-545 (discontinued); ECACC 06072607.",
    "SU-DHL-16": "DLBCL NOS (centroblastic). DSMZ ACC-577. No published COO classification.",
    "MC116": "Burkitt/undifferentiated lymphoma spectrum. DSMZ ACC-82. DepMap: Mature B-Cell Neoplasms NOS.",
    "TK": "Follicular lymphoma with t(14;18). JCRB0157. Near-triploid karyotype.",
    "OCILY-132": "OCI-Ly13.2 (Cellosaurus CVCL_8797). DLBCL NOS; insufficient data for COO.",
    "Z-138": ("Mantle cell lymphoma, blastoid variant; the patient's neoplasm carried t(11;14)(q13;q32) "
              "(Medeiros 2005).", ["medeiros2005"]),
    "OCI-Ly10": ("DepMap has no DNA or RNA profile for OCI-Ly10 (24Q4 through 26Q3). Its MYD88 L265P comes from "
                 "Cellosaurus (citing Ngo 2011); MYC/IG and BCL2 rearrangements are reported by FISH (Li 2019).",
                 ["ngo2011", "li2019"]),
    "BCP-1": "DepMap has no mutation or copy-number profile for BCP-1 (24Q4 through 26Q3; not profiled ≠ wild-type).",
    "MEC2": "DepMap has no mutation or copy-number profile for MEC2 (24Q4 through 26Q3; not profiled ≠ wild-type).",
    "SU-DHL-2": ("ABC-DLBCL. Added to DepMap after 24Q4. MYC/IG and BCL2 rearrangements by FISH (Li 2019). DepMap's "
                 "MYD88 p.S209R is the S222R reported by Ngo 2011, numbered on MANE Select NM_002468.5.",
                 ["li2019", "ngo2011"]),
    "OCI-LY8": "Ontario Cancer Institute GCB-DLBCL line. Added to DepMap after 24Q4.",
    "TMD8": "ABC-DLBCL. Added to DepMap after 24Q4; DepMap calls MYD88 L265P and CD79B Y196H.",
    "OCI-LY4": ("DepMap: DLBCL NOS. Added to DepMap after 24Q4. No published COO classification; LymphGen "
                "and LymphGen-Sig need none, so both are run.", []),
    "Raji": "Burkitt lymphoma. DepMap 26Q3 files it under Non-Hodgkin Lymphoma; kept here as Burkitt.",
    "Ramos": "Burkitt lymphoma. DepMap 26Q3 files it under Non-Hodgkin Lymphoma; kept here as Burkitt.",
}

# LymphGen 2.0 and LymphGen-Sig take no COO input, so both run on every large B-cell line,
# including those without a COO call. "Other" lines must be DLBCL or HGBL by OncoTree.
LYMPHGEN_SUBTYPES = ("DLBCL_GCB", "DLBCL_ABC")
LYMPHGEN_OTHER_ONCOTREE = ("Diffuse Large B-Cell Lymphoma", "High-Grade B-Cell Lymphoma")
LYMPHGEN_OTHER_NAMES = {"SU-DHL-16"}  # DepMap: Mature B-Cell Neoplasms; DSMZ: DLBCL NOS


def lymphgen_eligible(cl):
    if cl["subtype"] in LYMPHGEN_SUBTYPES:
        return True
    return cl["subtype"] == "Other" and (cl["name"] in LYMPHGEN_OTHER_NAMES or any(
        t in (cl.get("oncotreeSubtype") or "") for t in LYMPHGEN_OTHER_ONCOTREE))


def coo_label(cl):
    return cl["subtype"][-3:] if cl["subtype"] in LYMPHGEN_SUBTYPES else "Unclassified"


# Lines derived from the same patient (not independent models)
SAME_DONOR_GROUPS = [
    ["EB1", "EB-2"],
    ["Ramos", "Ramos-2G6-4C10"],
    ["P3HR-1", "JiyoyeP-2003"],
    ["MEC-1", "MEC2"],
]

# Repository catalogue numbers (Cellosaurus ids now come from DepMap's RRID column)
DEPOSITORY_IDS = {
    "DOHH-2": {"dsmz": "ACC-47"}, "OCI-LY-19": {"dsmz": "ACC-528"}, "Pfeiffer": {"atcc": "CRL-2632"},
    "SU-DHL-10": {"dsmz": "ACC-576"}, "Toledo": {"atcc": "CRL-2631"}, "KARPAS-422": {"dsmz": "ACC-32"},
    "DB": {"dsmz": "ACC-539"}, "SU-DHL-4": {"dsmz": "ACC-495"}, "RL": {"dsmz": "ACC-613", "atcc": "CRL-2261"},
    "WSU-DLCL2": {"dsmz": "ACC-575"}, "SU-DHL-6": {"dsmz": "ACC-572"}, "SU-DHL-8": {"dsmz": "ACC-573"},
    "SU-DHL-5": {"dsmz": "ACC-571", "atcc": "CRL-2958"}, "HT": {"dsmz": "ACC-567", "atcc": "CRL-2260"},
    "OCI-LY7": {"dsmz": "ACC-688"}, "OCI-LY18": {"dsmz": "ACC-699"}, "VAL": {"dsmz": "ACC-586"},
    "WSU-NHL": {"dsmz": "ACC-58"}, "KARPAS-231": {"dsmz": "ACC-562"},
    "OCI-LY3": {"dsmz": "ACC-761"}, "NU-DUL-1": {"dsmz": "ACC-579", "atcc": "CRL-2969"}, "RI-1": {"dsmz": "ACC-585"},
    "U-2904": {"dsmz": "ACC-768"}, "U-2932": {"dsmz": "ACC-633"}, "NU-DHL-1": {"dsmz": "ACC-583"},
    "U-2946": {"dsmz": "ACC-795"}, "ULA": {"dsmz": "ACC-627"}, "U-2940": {"dsmz": "ACC-634"},
    "ROS-50": {"dsmz": "ACC-557"}, "WILL-1": {"dsmz": "ACC-651"}, "EJ-1": {"atcc": "CRL-3380"},
    "Raji": {"dsmz": "ACC-319"}, "Ramos": {"dsmz": "ACC-603"}, "Daudi": {"dsmz": "ACC-78"},
    "NAMALWA": {"dsmz": "ACC-24"}, "BL-70": {"dsmz": "ACC-233"}, "EB-2": {"atcc": "HTB-61"},
    "EB1": {"dsmz": "ACC-80"}, "GA-10": {"atcc": "CRL-2392"}, "BLUE-1": {"dsmz": "ACC-594"},
    "BL-41": {"dsmz": "ACC-160"}, "CA46": {"dsmz": "ACC-73", "atcc": "CRL-1648"}, "ST486": {"atcc": "CRL-1647"},
    "BJAB": {"dsmz": "ACC-757"}, "BL-2": {"dsmz": "ACC-625"}, "DOGKIT": {"dsmz": "ACC-629"},
    "DOGUM": {"dsmz": "ACC-644"}, "GUMBUS": {"dsmz": "ACC-630"}, "P3HR-1": {"atcc": "HTB-62"},
    "DG-75": {"dsmz": "ACC-83", "atcc": "CRL-2625"}, "EB-3": {"atcc": "CCL-85"},
    "JiyoyeP-2003": {"dsmz": "ACC-590", "atcc": "CCL-87"}, "MN-60": {"dsmz": "ACC-138"},
    "Ramos-2G6-4C10": {"atcc": "CRL-1923"},
    "REC-1": {"dsmz": "ACC-584", "atcc": "CRL-3004"}, "GRANTA-519": {"dsmz": "ACC-342"}, "JVM-2": {"dsmz": "ACC-12"},
    "Mino": {"dsmz": "ACC-687"}, "Z-138": {"atcc": "CRL-3001"}, "JeKo-1": {"dsmz": "ACC-553", "atcc": "CRL-3006"},
    "MAVER-1": {"dsmz": "ACC-717", "atcc": "CRL-3008"}, "JMP-1": {"atcc": "CRL-3378"},
    "MEC-1": {"dsmz": "ACC-497"}, "MEC2": {"dsmz": "ACC-500"}, "CI": {"dsmz": "ACC-770"},
    "PGA-1": {"dsmz": "ACC-766"}, "WA-OSEL": {"dsmz": "ACC-767"},
    "BCP-1": {"atcc": "CRL-2294"}, "BC-1": {"dsmz": "ACC-677", "atcc": "CRL-2230"},
    "BC-2": {"dsmz": "ACC-678", "atcc": "CRL-2231"}, "BC-3": {"dsmz": "ACC-679", "atcc": "CRL-3615"},
    "CRO-AP2": {"dsmz": "ACC-48"}, "JSC-1": {"atcc": "CRL-2769"},
    "WSU-FSCCL": {"dsmz": "ACC-612"}, "SC-1": {"dsmz": "ACC-558"},
    "Farage": {"atcc": "CRL-2630"}, "RC-K8": {"dsmz": "ACC-561"}, "HF": {"atcc": "CRL-3383"},
    "RC": {"atcc": "CRL-3382"}, "U-2973": {"dsmz": "ACC-642"}, "KARPAS-1106P": {"dsmz": "ACC-545"},
    "SU-DHL-16": {"dsmz": "ACC-577", "atcc": "CRL-2964"}, "MC116": {"dsmz": "ACC-82", "atcc": "CRL-1649"},
    "SU-DHL-2": {"dsmz": "ACC-902", "atcc": "CRL-2956"},
}

# Lab lines that DepMap does not profile. Placeholder ids are kept for URL
# compatibility; nothing here is an internal sample.
# SU-DHL-2 (was KLINE-001) and OCI-LY8 (was KLINE-002) were added to DepMap after
# 24Q4 and now come from DepMap (ACH-002498, ACH-003490).
NON_DEPMAP_LINES = [
    {"id": "KLINE-003", "name": "HBL-1", "strippedName": "HBL1", "subtype": "DLBCL_ABC",
     "disease": "Mature B-Cell Neoplasms", "oncotreeSubtype": "Diffuse Large B-Cell Lymphoma, ABC",
     "sex": "Male", "age": "65", "primaryOrMetastasis": "Metastatic", "sampleSite": "pleural_effusion",
     "cellosaurusId": "CVCL_4213",
     "notes": ("Not a DepMap model, so no DepMap data. MYD88 L265P (Ngo 2011) and CD79B Y196F (Davis 2010), both as "
               "recorded by Cellosaurus. No MYC rearrangement by FISH (Li 2019)."),
     "refs": ["ngo2011", "davis2010", "li2019"]},
]

# ─────────────────────────────────────────────────────────────────────────────
# Mutations
# ─────────────────────────────────────────────────────────────────────────────

# Variants DepMap annotates to the wrong gene (24Q4) or names on a transcript
# other than the one the literature uses (26Q3). Rows at the coordinate (hg38)
# are shown under the conventional name. Notes are filled per row:
# noteWrongGene when DepMap's gene differs, noteRenamed otherwise.
COORDINATE_RESCUES = [
    {"chrom": "chr3", "pos": "38141150", "ref": "T", "alt": "C", "gene": "MYD88",
     "proteinChange": "p.L265P", "dnaChange": "MYD88 c.794T>C", "consequence": "missense_variant",
     "impact": "MODERATE", "hotspot": True, "entrezGeneId": "4615", "uniprotId": "Q99836",
     "noteWrongGene": ("{release} annotates chr3:38141150 T>C to {gene} ({consequence}). This is the hg38 "
                       "position of MYD88 c.794T>C (p.L265P), so the call is re-assigned to MYD88 here."),
     "refs": ["ngo2011"]},
]

# Genes whose protein numbering in DepMap (MANE Select transcript) differs from the
# numbering the lymphoma literature uses. Residue numbers on that transcript are
# shifted by `offset` for display; DepMap's name is kept in originalProteinChange.
# MYD88: DepMap 26Q3 annotates on ENST00000650905 / NM_002468.5, which starts 13
# residues later than NM_002468.4 (NP_002459.2), the reference for L265P, S222R,
# S219C and M232T (Ngo 2011). DepMap's p.L252P is c.755T>C on NM_002468.5,
# i.e. c.794T>C p.L265P on NM_002468.4.
TRANSCRIPT_RENUMBERING = [
    {"gene": "MYD88", "transcript": "ENST00000650905", "offset": 13, "legacy": "NM_002468.4 (NP_002459.2)",
     "note": ("{release} names this variant {protein} on MANE Select NM_002468.5 ({transcript}). The lymphoma "
              "literature numbers MYD88 on NM_002468.4, 13 residues longer at the N-terminus, so it is shown "
              "as {legacy_protein} (for example DepMap p.L252P = the p.L265P hotspot)."),
     "refs": ["ngo2011"]},
]

# Published variants for lines DepMap did not sequence. Drawn with a
# "literature" marker; these lines stay "not profiled" for everything else.
LITERATURE_MUTATIONS = [
    {"line": "OCI-Ly10", "gene": "MYD88", "proteinChange": "p.L265P", "consequence": "missense_variant", "zygosity": "heterozygous",
     "hotspot": True, "source": CELLOSAURUS_RECORD, "refs": ["ngo2011"]},
    {"line": "HBL-1", "gene": "MYD88", "proteinChange": "p.L265P", "consequence": "missense_variant", "zygosity": "heterozygous",
     "hotspot": True, "source": CELLOSAURUS_RECORD, "refs": ["ngo2011"]},
    {"line": "HBL-1", "gene": "CD79B", "proteinChange": "p.Y196F", "consequence": "missense_variant", "zygosity": "heterozygous",
     "hotspot": True, "source": CELLOSAURUS_RECORD, "refs": ["davis2010"]},
]

# Gene roles used for display only (gain-of-function vs loss-of-function colouring
# and wording). Curated for lymphoma; genes not listed are "unknown".
ONCOGENES = """MYD88 CD79A CD79B CARD11 EZH2 BCL2 BCL6 MYC STAT3 STAT6 PIM1 PIM2 CCND1 CCND2 CCND3 NOTCH1 NOTCH2
BRAF IRF4 XPO1 PIK3CD PIK3CA PIK3CB MTOR CXCR4 MEF2B FOXO1 JAK1 JAK2 JAK3 BCL10 MALT1 REL SPIB CDK4 CDK6 MDM2 MDM4
MCL1 BCL2L1 BTK PLCG2 SYK PRKCB IKBKB AKT1 AKT2 KRAS NRAS MAP2K1 SF3B1 U2AF1 SRSF2 BCL11A CD274 PDCD1LG2 RRAGC
NFKBIZ IRAK1 IRAK4 NSD2 BRD4 MAX SGK3 CCNE1 MYCN TCL1A POU2AF1 RAC2""".split()
TUMOR_SUPPRESSORS = """TP53 CREBBP EP300 KMT2D KMT2C TNFAIP3 B2M CD58 GNA13 S1PR2 P2RY8 ARHGEF1 GGT5 PRDM1 CDKN2A
CDKN2B CDKN1A CDKN1B PTEN RB1 ATM TNFRSF14 SOCS1 SOCS3 SGK1 NFKBIA NFKBIE TBL1XR1 BTG1 BTG2 ARID1A ARID1B SMARCA4
SMARCB1 PBRM1 SPEN ID3 FAS HLA-A HLA-B HLA-C HLA-DRA HLA-DRB1 HLA-DRB5 CIITA DDX3X TET2 KDM6A KDM5C FBXW7 TRAF2
TRAF3 BIRC3 ETV6 TOX KLHL14 ZFP36L1 TMEM30A BCOR FBXO11 PTPN1 PTPN6 INPP4B TSC1 TSC2 CHEK2 BAX BAK1 BCL2L11 BBC3
PMAIP1 SETD2 CD70 H1-2 H1-3 H1-4 NLRC5 TAP1 TAP2 CD74 DTX1 UBE2A IRF2BP2 TNIP1 PIK3R1 S1PR1 KLF2 DUSP2 NCOR1
ZNF292 MGA ATR CHEK1 SMARCA2 CDH1 NF1 KEAP1""".split()
BOTH_ROLES = "RHOA TCF3 IRF8 KMT2A".split()

# Mutated-gene noise filter for the "Frequently mutated" panel. Without a matched
# normal, these genes are dominated by germline polymorphism (mitochondrial, HLA),
# programmed somatic hypermutation (IG loci) or sheer length (FLAGS-type genes,
# Shyr 2014). They stay searchable; they are only kept out of that panel.
NOISE_GENE_PATTERNS = (
    r"^MT-",                       # mitochondrial genome (haplogroup variants)
    r"^IG[HKL][VDJC]", r"^IGH[GAEMD]\d*P?$",  # immunoglobulin segments (somatic hypermutation)
    r"^HLA-",                      # HLA (polymorphic)
    r"^MUC\d", r"^MUCL\d",         # mucins
    r"^DNAH\d",                    # axonemal dyneins
    r"^OR\d+[A-Z]+\d+",            # olfactory receptors
)
NOISE_GENES = set("""TTN OBSCN NEB SYNE1 SYNE2 CSMD1 CSMD2 CSMD3 LRP1B LRP2 RYR1 RYR2 RYR3 USH2A PCLO FAT3 FAT4 HMCN1
HMCN2 XIRP2 ADGRV1 PKHD1 PKHD1L1 AHNAK AHNAK2 FLG FLG2 DST MACF1 PLEC APOB LAMA1 LAMA5 FCGBP FSIP2 EYS ABCA13 ZNF469
DMD RELN DSPP SDK1 ANKRD30A HYDIN SSPO VPS13B VPS13C BSN CUBN SACS UTRN TENM1 TENM2 TENM3 TENM4 PCDH15 CDH23 COL6A3
MXRA5 SVEP1 FBN2 FBN3 SPTA1 KIAA1109 CCDC168 CACNA1E HUWE1""".split())

# ─────────────────────────────────────────────────────────────────────────────
# Curated translocations. RNA-seq fusion callers miss most IG translocations
# (breakpoints lie outside exons), so documented events are added here.
# partner: IGH / IGK / IGL, "IG" (IG partner, locus not specified), or a band /
# gene for non-IG events. Removed in v0.5 for lack of a source: A3/KAW and
# A4/Fuk MYC-IGH (the establishment paper reports only 14q+ markers), GA-10 and
# EB-2 MYC-IGH (not in Cellosaurus; GA-10 has an RNA-seq CASC11-IGH call that is
# mapped to the MYC locus instead).
# ─────────────────────────────────────────────────────────────────────────────
T14_18 = "t(14;18)(q32;q21)"
T8_14 = "t(8;14)(q24;q32)"
T8_14_18 = "t(8;14;18)(q24;q32;q21)"
T11_14 = "t(11;14)(q13;q32)"


def _ev(line, gene, partner, event, source, refs=()):
    return {"line": line, "gene": gene, "partner": partner, "event": event, "source": source, "refs": list(refs)}


CURATED_FUSIONS = [
    # ── Double/triple-hit and t(14;18) DLBCL ──
    _ev("DOHH-2", "BCL2", "IGH", T8_14_18, {"label": "LL-100 Table 1"}, ["ll100"]),
    _ev("DOHH-2", "MYC", "IGH", T8_14_18, {"label": "LL-100 Table 1"}, ["ll100"]),
    _ev("VAL", "BCL2", "IGH", T8_14_18, {"label": "LL-100 Table 1"}, ["ll100"]),
    _ev("VAL", "MYC", "IGH", T8_14_18, {"label": "LL-100 Table 1"}, ["ll100"]),
    _ev("SU-DHL-4", "BCL2", "IGH", T14_18, {"label": "LL-100 Table 1"}, ["ll100"]),
    _ev("SU-DHL-6", "BCL2", "IGH", T14_18, {"label": "LL-100 Table 1"}, ["ll100"]),
    _ev("OCI-LY-19", "BCL2", "IGH", T14_18, {"label": "LL-100 Table 1"}, ["ll100"]),
    _ev("NU-DHL-1", "BCL2", "IGH", T14_18, {"label": "LL-100 Table 1"}, ["ll100"]),
    _ev("NU-DHL-1", "MYC", "3p25", "t(3;8)(p25;q24)", {"label": "LL-100 Table 1"}, ["ll100"]),
    _ev("SU-DHL-10", "BCL2", "IGH", T14_18, dsmz("ACC-576")),
    _ev("SU-DHL-10", "MYC", "IGH", T8_14, dsmz("ACC-576")),
    _ev("OCI-LY18", "BCL2", "IGH", T14_18, dsmz("ACC-699")),
    _ev("OCI-LY18", "MYC", "IGH", T8_14, dsmz("ACC-699")),
    _ev("KARPAS-422", "BCL2", "IGH", T14_18, dsmz("ACC-32")),
    _ev("DB", "BCL2", "IGH", T14_18, dsmz("ACC-539")),
    _ev("WSU-DLCL2", "BCL2", "IGH", T14_18, dsmz("ACC-575")),
    _ev("SC-1", "BCL2", "IGH", T8_14_18, dsmz("ACC-558")),
    _ev("SC-1", "MYC", "IGH", T8_14_18, dsmz("ACC-558")),
    _ev("Pfeiffer", "BCL2", "IGH", T14_18, atcc("CRL-2632")),
    _ev("RC", "BCL2", "IGH", "t(14;18)(q32;q21.3)", {"label": "Pham 2015 (karyotype, FISH)"}, ["pham2015"]),
    _ev("RC", "MYC", "IGK", "t(2;8)(p12;q24.2)", {"label": "Pham 2015 (karyotype, FISH)"}, ["pham2015"]),
    _ev("EJ-1", "BCL2", "IGH", T14_18, {"label": "Goy 2003 (karyotype)"}, ["goy2003"]),
    _ev("EJ-1", "MYC", "IGH", T8_14, {"label": "Goy 2003 (karyotype)"}, ["goy2003"]),
    _ev("U-2973", "BCL2", "IGH", "IGH–BCL2", CELLOSAURUS_RECORD),
    _ev("U-2973", "MYC", "IRAG2", "MYC–IRAG2 (MYC–LRMP)", CELLOSAURUS_RECORD),
    _ev("DOGKIT", "BCL2", "IGH", "IGH–BCL2", DEPMAP_FEATURES),
    _ev("DOGKIT", "MYC", "IGL", "IGL–MYC", DEPMAP_FEATURES),
    _ev("DOGUM", "BCL2", "IGH", "IGH–BCL2", DEPMAP_FEATURES),
    _ev("OCI-Ly10", "MYC", "IG", "MYC/IG rearrangement (FISH)", {"label": "Li 2019 (FISH)"}, ["li2019"]),
    _ev("OCI-Ly10", "BCL2", "rearranged", "BCL2 rearrangement (FISH)", {"label": "Li 2019 (FISH)"}, ["li2019"]),
    _ev("SU-DHL-2", "MYC", "IG", "MYC/IG rearrangement (FISH)", {"label": "Li 2019 (FISH)"}, ["li2019"]),
    _ev("SU-DHL-2", "BCL2", "rearranged", "BCL2 rearrangement (FISH)", {"label": "Li 2019 (FISH)"}, ["li2019"]),
    # ── MYC in Burkitt and other lines ──
    _ev("Raji", "MYC", "IGH", T8_14, CELLOSAURUS_RECORD),
    _ev("Ramos", "MYC", "IGH", T8_14, CELLOSAURUS_RECORD),
    _ev("Ramos-2G6-4C10", "MYC", "IGH", T8_14, CELLOSAURUS_RECORD),
    _ev("Daudi", "MYC", "IGH", T8_14, CELLOSAURUS_RECORD),
    _ev("CA46", "MYC", "IGH", T8_14, CELLOSAURUS_RECORD),
    _ev("ST486", "MYC", "IGH", T8_14, CELLOSAURUS_RECORD),
    _ev("BLUE-1", "MYC", "IGH", T8_14, CELLOSAURUS_RECORD),
    _ev("NAMALWA", "MYC", "IGH", T8_14, dsmz("ACC-24")),
    _ev("BL-70", "MYC", "IGH", T8_14, dsmz("ACC-233")),
    _ev("EB1", "MYC", "IGH", T8_14, dsmz("ACC-80")),
    _ev("GUMBUS", "MYC", "IGH", "IGH–MYC", DEPMAP_FEATURES),
    _ev("DG-75", "MYC", "IGH", "IGH–MYC", DEPMAP_FEATURES),
    _ev("MN-60", "MYC", "IGH", "IGH–MYC", DEPMAP_FEATURES),
    _ev("BL-2", "MYC", "IGL", "t(8;22)(q24;q11)", CELLOSAURUS_RECORD),
    _ev("SU-DHL-8", "MYC", "IGL", "t(8;22)(q24;q11)", dsmz("ACC-573")),
    _ev("OCI-LY7", "MYC", "IGH", T8_14, {"label": "LL-100 Table 1; DSMZ ACC-688"}, ["ll100"]),
    _ev("U-2946", "MYC", "IGH", "IGH–MYC", {"label": "LL-100 Table 1"}, ["ll100"]),
    _ev("U-2932", "MYC", "IGH", "t(8;14)(q24;q32), subclone R2 only", {"label": "LL-100 Table 1"}, ["ll100", "quentmeier2013"]),
    _ev("RI-1", "MYC", "4q22", "t(4;8)(q22;q24)", {"label": "LL-100 Table 1"}, ["ll100"]),
    # ── Other drivers ──
    _ev("OCI-LY3", "SPIB", "IGH", "IGH–SPIB", {"label": "LL-100 Table 1"}, ["ll100"]),
    _ev("KARPAS-231", "BCL6", "POU2AF1", "POU2AF1–BCL6", CELLOSAURUS_RECORD),
    # ── CCND1 t(11;14) in mantle cell lymphoma ──
    _ev("GRANTA-519", "CCND1", "IGH", T11_14, {"label": "LL-100 Table 1"}, ["ll100"]),
    _ev("JeKo-1", "CCND1", "IGH", T11_14, {"label": "LL-100 Table 1"}, ["ll100"]),
    _ev("JVM-2", "CCND1", "IGH", T11_14, {"label": "LL-100 Table 1"}, ["ll100"]),
    _ev("Mino", "CCND1", "IGH", T11_14, {"label": "LL-100 Table 1"}, ["ll100"]),
    _ev("REC-1", "CCND1", "IGH", T11_14, {"label": "LL-100 Table 1"}, ["ll100"]),
    _ev("Z-138", "CCND1", "IGH", T11_14, {"label": "Medeiros 2005"}, ["medeiros2005"]),
]

# Fusion partners near a driver whose breakpoint marks a rearrangement of that
# driver (8q24 variant breakpoints lie in PVT1 / CASC11 / CASC8, downstream or
# upstream of MYC).
LOCUS_NEIGHBOURS = {"PVT1": "MYC", "CASC11": "MYC", "CASC8": "MYC", "PCAT1": "MYC", "CCAT1": "MYC", "MYC-AS1": "MYC"}

# Genes that make an IG fusion call meaningful. IG calls with other partners
# (mitochondrial, ribosomal, lncRNA, housekeeping) are dropped as artefacts.
IG_PARTNER_GENES = set("""BCL2 BCL6 MYC CCND1 CCND2 CCND3 MAF MAFB NSD2 FGFR3 IRF4 SPIB BCL11A CIITA PAX5 MALT1
BCL10 FOXP1 CD274 PDCD1LG2 TCL1A MYB BCL3 CEBPA CEBPB CEBPD CEBPE ID4 EPOR CRLF2 IL3 LHX4 BCL9 MYCN DDX6""".split()) | set(LOCUS_NEIGHBOURS)

# IG fusions with any other partner are kept only with strong support (>= this many
# junction + spanning reads) and flagged "partner of unknown significance".
IG_OTHER_MIN_READS = 100
# Highly expressed housekeeping genes that form IG chimeras as RNA-seq artefacts
HOUSEKEEPING_PARTNERS = set("EEF1A1 GAPDH PTMA PTMAP5 NCL ACTB ACTG1 EIF1 ANP32B HNRNPUL1 UQCRH CD74 HLA-A LY6E TMSB4X B2M".split())

# Partner-name patterns that mark a non-IG RNA-seq fusion as noise. NC_00xxxx are
# viral genomes (26Q3 reports EBV-host chimeras such as BACH2--NC_007605.1@HHV4_...).
NOISE_FUSION_PARTNER = r"^(MT-|RP[LS]\d|AC\d{6}\.|AL\d{6}\.|AP\d{6}\.|LINC\d|MIR\d|NC_\d{6}|5S_rRNA)"
