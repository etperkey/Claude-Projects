# Kline Oncoprint data pipeline

Rebuilds everything in `public/data/` from DepMap and the other public sources. The file
formats are described in `../DATA_CONTRACT.md`.

## Where the inputs live

`config.py` holds every path. Set these environment variables when building from another
machine or folder:

| Variable | Default | Holds |
|---|---|---|
| `ONCOPRINT_DEPMAP_DIR` | `../DLBCL_data/reference/DepMap`, else `C:/dev/Claude-Projects-private/lab/DLBCL_data/reference/DepMap` | `NHL_*.csv`, `Model_24Q4.csv`, `OmicsFusionFiltered.csv`, `OmicsProfiles.csv` |
| `ONCOPRINT_CACHE_DIR` | `scripts/` | large downloads: CRISPR, expression, DEMETER2, ProCan `protein_matrix.csv`, PRISM, HGNC |
| `ONCOPRINT_OUTPUT_DIR` | `public/data/` | the JSON the app loads |
| `ONCOPRINT_TLYMPHGEN_DIR` | private `DLBCL_data/processed/tlymph/models` | tLymphGen model (only for `run_tlymphgen.py`) |

The builders download any missing cache file from figshare on first run.

## Running it

```
python scripts/filter_nhl.py          # once per DepMap release: raw files -> NHL_*.csv
python scripts/build_all.py           # everything, then validate_data.py
python scripts/build_all.py --skip-big            # skip CRISPR/expression/RNAi (large caches)
python scripts/build_all.py --lymphgen --tlymphgen  # also resubmit to NCI LymphGen and rescore tLymphGen
```

`build_all.py` runs, in order: `build_cell_lines` → `generate_all_genes` (genes, mutations,
CNV) → `build_fusions` (also flags double-hit lines) → expression / CRISPR / RNAi →
`build_proteomics` → `build_drug_sensitivity` → `build_lymphgen_input` → [`submit_lymphgen`]
→ [`run_tlymphgen`] → `build_lymphgen` → `build_manifest` → `validate_data`.

`validate_data.py` fails the build if any audited problem comes back (MYD88 L265P missing,
CNV read as linear, wrong Cellosaurus ids, string booleans, "AUC" drug labels, and so on).

## Hand curation

All judgement calls live in `curation.py`, each with a source: cell-of-origin, notes,
same-donor groups, repository ids, the lab lines DepMap does not profile, coordinate
re-annotations (MYD88 L265P), published variants, curated translocations, gene roles and the
noise-gene filter. PMIDs and DOIs in `REFS` were checked against PubMed; add new ones the
same way, never from memory.

## Retired

`update_data.py` and `src/scripts/generate_json.py` were removed in v0.5. They wrote an
older schema, and running `update_data.py` last deleted the KLINE-* lines.
