# Kline Oncoprint data contract (v0.6)

The files in `public/data/` are produced by `scripts/build_all.py`. The app reads them through
`src/context/DataContext.js`. This file is the agreement between the two. When a field changes,
update this file in the same commit.

## manifest.json (new in v0.5; loaded first)

```json
{
  "version": "0.6.1",
  "builtAt": "YYYY-MM-DD",
  "nLines": 99,
  "releases": { "depmap": "DepMap Public 26Q3", "prism": "PRISM Repurposing Public 24Q2 (extended primary screen)",
                "rnai": "DEMETER2 combined RNAi (2019)", "proteomics": "ProCan-DepMapSanger (2022)",
                "lymphgen": "LymphGen 2.0 (NCI)", "lgsig": "LymphGen-Sig (published 294-gene model)" },
  "profiled": {
    "mutations": ["ACH-…"], "cnv": [], "fusions": [], "expression": [], "crispr": [],
    "rnai": [], "drug": [], "proteomics": [], "lymphgen": []
  },
  "sources":  [ { "id", "label", "citation", "doi", "url", "license", "licenseUrl", "usedFor" } ],
  "caveats":  [ { "id", "title", "text" } ],
  "modifications": "Plain-language statement of how the source data were changed (CC BY 'indicate changes')."
}
```

`profiled.<layer>` is the set of lines for which that assay was run, **including lines where nothing
was found**. A line that is absent from `profiled.mutations` must be drawn as *not profiled*
(hatched, and "not profiled" in the detail views), never as wild-type. Frequencies use the
profiled set as the denominator.

- `fusions`: lines with DepMap RNA-seq (fusion calling ran), plus lines that have curated events.
- `mutations` / `cnv`: lines with any DepMap WES/WGS call. OCI-Ly10, BCP-1 and MEC2 are DepMap
  models with no DNA data (24Q4 through 26Q3). KLINE-003 (HBL-1) is not a DepMap model; SU-DHL-2 and
  OCI-LY8 (formerly KLINE-001/002) are DepMap models from 26Q3 on.

## cell_lines.json (array, 99 records)

Same fields as v0.4 (`id, name, strippedName, subtype, disease, oncotreeSubtype, sex, age,
primaryOrMetastasis, sampleSite, cellosaurusId/Url, dsmzId/Url, atccId/Url, notes`), plus optional:

- `inDepMap` (bool): false for the KLINE-003 placeholder line (no DepMap page; never build DepMap links).
- `sameDonorAs` (array of ids): other lines derived from the same individual (not independent).
- `who5` (string): set by build_fusions.py to "HGBL with MYC and BCL2 rearrangements" when both genes are
  rearranged (curated event, or RNA-seq fusion with an IG partner).
- `references` (array of `{label, pmid?, doi?, url?}`): sources for curated notes.

The `Contaminated` subtype no longer exists (EJ-1 is MDA-EJ-1, a DLBCL). Subtypes: DLBCL_GCB,
DLBCL_ABC, Burkitt, MCL, CLL, PEL, FL, MZL, PMBL, Other.

## mutations.json (array)

Same record shape as v0.4, with these type/meaning changes:

| field | v0.5 meaning |
|---|---|
| `consequence` | VEP consequence from DepMap `VariantInfo` (always populated), e.g. `missense_variant`, `frameshift_variant`, `stop_gained`, `splice_donor_variant`, `inframe_deletion`, `splice_region_variant&synonymous_variant` |
| `hessDriver` | **boolean** (was the string "True"/"False") |
| `dbsnpId` | first dbSNP id, `"rs123"`, or `""` (no float ".0"; 26Q3's co-located COSMIC/HGMD ids are dropped) |
| `civicId` | integer string `"427"` or `""` |
| `cosmicId` | comma-separated COSMIC ids only (`COSV…`/`COSM…`, from VEP existing variation and the dbSNP column), or `""` |
| `source` | optional. Absent = DepMap call as released. `"DepMap (re-annotated)"` = DepMap call whose gene was corrected by coordinate (24Q4) or whose protein position was renumbered to the literature transcript (MYD88, 26Q3; `curation.TRANSCRIPT_RENUMBERING`). `"Literature"` = curated from a publication for a line DepMap did not profile |
| `annotationNote` | optional free text explaining a re-annotation or curation |
| `references` | optional array of `{label, pmid?, doi?, url?}` |
| `originalGene` | for re-annotated records: the gene DepMap filed the call under (e.g. ACAA1) |
| `originalProteinChange` | for re-annotated records: DepMap's own protein change (e.g. `p.L252P` for MYD88 L265P on NM_002468.5) |
| `zygosity` | for literature records, as published (e.g. "heterozygous"); `af` is null |

Mutation classes for display come from `src/utils/cellClassification.js` (`mutationClass()`), never
re-derived ad hoc.

## cnv.json (columnar in v0.5)

```json
{ "meta": { "source", "transform", "lineAssay": {"ACH-…": "WGS" | "24Q4"}, "thresholds": {"hom_del": "<0.25", "het_loss": "<0.75", "gain": ">1.25", "amp": ">1.75"} },
  "lines": ["ACH-…"], "genes": ["GENE", …],
  "rel":    [[1.02, 0.51, null, …], …],   // per line, per gene: relative copy number (CN / ploidy; 1.0 = neutral)
  "status": ["NNLGA-…", …] }              // per line, one char per gene
```

Status codes: `D` hom_del, `L` het_loss, `N` neutral, `G` gain, `A` amp, `-` missing.
From 26Q3, `rel` is DepMap's linear relative copy ratio from WGS (`OmicsCNGeneWGS`). Lines without WGS
(`lineAssay` = `"24Q4"`) keep their 24Q4 value, `rel = 2^x − 1` with x = `PortalOmicsCNGeneLog2` (= log2(relative
CN + 1)); DepMap's 26Q3 WES gene-level file is not used because it shows gene-specific bias. v0.4 shipped
x itself and thresholded it as if it were linear; that undercalled amplification about fourfold.
DataContext expands this to the v0.4 in-memory map `{ "LINE|GENE": { copyRatio, status } }`, so
`copyRatio` in the app now really is relative copy number.

## fusions.json

Unchanged shape: `{ lineId: [ { fusionName, leftGene, rightGene, leftBreakpoint, rightBreakpoint,
junctionReadCount, spanningFragCount, ffpm, source, … } ] }`. `source` is `"RNA-seq"` or
`"curated"`. Curated records carry `curatedEvent` (e.g. `"t(8;22)(q24;q11)"`), `curatedSource`,
`curatedUrl` and `references`. Breakpoints are absent from 26Q3 on (DepMap now reports gene pairs);
IG calls are then summed per partner and locus and list the IG segments in `igSegments`. Other optional
fields: `igLocus` (IGH/IGK/IGL partner), `locusGene`
(+ `locusNote`) when an IG breakpoint in PVT1/CASC11/CASC8 marks a MYC-locus event, and
`significance: "partner of unknown significance"` for strongly supported IG calls whose partner is
not a known target. An RNA-seq record that confirms a curated event also carries the curated
fields. The grid badge must come from `curatedEvent` / the actual IG partner, not from the gene's
default cytogenetic map entry.

## genes.json

Same as v0.4, plus:

- `fusionColor` (cBioPortal purple `#8B00C9`)
- `mutationColors`: `{ missense, missenseVus, truncating, truncatingVus, inframe, inframeVus, splice, spliceVus }` (cBioPortal palette)
- `cnvColors`: `{ amp, gain, het_loss, hom_del, neutral }` (cBioPortal palette, saturated)
- `notProfiledColor`
- `geneRoles`: `{ GENE: "oncogene" | "tsg" | "both" }` for lymphoma genes (curated; genes absent = unknown)
- `subtypeColors`: Okabe-Ito based, no `Contaminated`

## lymphgen.json

Unchanged shape `{ lineId: { s, c, p?, src?, d?, tl?, tlp?, tlall? } }`.
`c`: `"lit"` (published call; `src` names the paper), `"lg2"` (LymphGen 2.0 run on DepMap data; `p`
= confidence), `"tlg"` (only the expression-based LymphGen-Sig call is available).
`tl`/`tlp`: LymphGen-Sig class (shown with a "sig" suffix) and its nearest-centroid score; `tlall` = all
four class scores.
`lg2`: the LymphGen 2.0 confidence per class (also kept on literature calls, with `lg2Call` = the
tool's own call); `ref` = `{label, pmid, doi}` for literature calls. A line LymphGen left
unclassified is `{ s: "Other", c: "lg2" }`.
Lines: every DLBCL or HGBL line (`curation.lymphgen_eligible`), whether or not it has a COO call;
neither tool takes COO as input (since v0.6.1).
LymphGen-Sig is the published 294-gene model (Tumuluru et al., J Clin Oncol 2026,
doi:10.1200/JCO-26-00451), applied by `scripts/run_lgsig.py` to VST-transformed DepMap counts. (v0.5
called the same model "pre-publication, 450 genes"; 450 was its starting feature set.) Its scores are
softmax-normalised centroid distances; chance is 0.25. The UI must label it as expression-based and
show the score.

## Overlay files

`expression.json`, `crispr_gene_effect.json`, `crispr_dependency.json`, `rnai_dependency.json`,
`proteomics.json`, `drug_sensitivity.json`, `drug_targets.json`: unchanged shapes (drugList entries gain `s`, the PRISM compound set). Their `meta`
blocks now carry `release`, `doi`, `units` and a correct `nhlLinesTotal` (99). Drug values are
**log2 fold-change in viability at 2.5 µM** (PRISM Repurposing 24Q2 extended primary screen), not
AUC. These files are fetched lazily, the first time their overlay is switched on.
