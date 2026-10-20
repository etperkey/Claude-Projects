"""
Paths for the build scripts, in one place.

Set these environment variables to build from another machine or folder:

  ONCOPRINT_DEPMAP_DIR   folder with the DepMap release files (Model.csv, OmicsSomaticMutations.csv,
                         OmicsCNGeneWGS.csv, OmicsCNGeneMC_WES.csv, OmicsFusionFiltered.csv,
                         OmicsProfiles.csv, CRISPR and expression matrices) and the NHL_*.csv
                         subsets that filter_nhl.py writes there
  ONCOPRINT_CACHE_DIR    folder with the non-DepMap downloads (DEMETER2, ProCan, PRISM, HGNC);
                         defaults to scripts/
  ONCOPRINT_OUTPUT_DIR   where the JSON is written; defaults to public/data/

Without ONCOPRINT_DEPMAP_DIR the first existing folder below is used.

Since 25Q2 DepMap release files are only on the portal (depmap.org/portal/data_page,
behind a browser check), not figshare, so they are downloaded by hand into
ONCOPRINT_DEPMAP_DIR. Omics files from 26Q3 have one row per sequencing; the
builders keep the row DepMap marks IsDefaultEntryForModel == "Yes".
"""
import os
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = SCRIPT_DIR.parent

_DEPMAP_CANDIDATES = [
    PROJECT_ROOT.parent / "DLBCL_data" / "reference" / "DepMap",
    Path("C:/dev/Claude-Projects-private/lab/DLBCL_data/reference/DepMap"),
]


def _depmap_dir():
    env = os.environ.get("ONCOPRINT_DEPMAP_DIR")
    if env:
        return Path(env)
    for cand in _DEPMAP_CANDIDATES:
        if cand.exists():
            return cand
    raise SystemExit(
        "DepMap data folder not found. Set ONCOPRINT_DEPMAP_DIR to the folder holding NHL_mutations.csv etc.\n"
        f"Looked in: {', '.join(str(c) for c in _DEPMAP_CANDIDATES)}"
    )


DEPMAP_DIR = _depmap_dir()
CACHE_DIR = Path(os.environ.get("ONCOPRINT_CACHE_DIR", SCRIPT_DIR))
OUTPUT_DIR = Path(os.environ.get("ONCOPRINT_OUTPUT_DIR", PROJECT_ROOT / "public" / "data"))
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# Release metadata shown in the app and written into every meta block
RELEASES = {
    "depmap": {
        "label": "DepMap Public 26Q3",
        "doi": "",  # releases after 24Q4 have no figshare DOI; cite as below
        "url": "https://depmap.org/portal/data_page/?tab=allData",
        "citation": "DepMap, Broad (2026). DepMap Public 26Q3. Dataset. depmap.org",
        "released": "2026-09-30",
        "license": "CC BY 4.0",
    },
    "prism": {
        "label": "PRISM Repurposing Public 24Q2 (extended primary screen)",
        "doi": "10.6084/m9.figshare.25917643.v1",
        "license": "CC BY 4.0",
    },
    "rnai": {
        "label": "DEMETER2 combined RNAi (Achilles + DRIVE + Marcotte)",
        "doi": "10.6084/m9.figshare.9170975.v1",
        "license": "CC BY 4.0",
    },
    "proteomics": {
        "label": "ProCan-DepMapSanger proteomics",
        "doi": "10.6084/m9.figshare.19345397.v1",
        "license": "CC BY 4.0",
    },
}


def write_json(name, obj, pretty=False):
    """Write a JSON file to OUTPUT_DIR with LF line endings and UTF-8."""
    import json
    path = OUTPUT_DIR / name
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        if pretty:
            json.dump(obj, f, indent=2, ensure_ascii=False)
        else:
            json.dump(obj, f, separators=(",", ":"), ensure_ascii=False)
    return path


def read_json(name):
    import json
    with open(OUTPUT_DIR / name, encoding="utf-8") as f:
        return json.load(f)


def n_lines_total():
    """Number of lines in the app (the denominator every meta block reports)."""
    return len(read_json("cell_lines.json"))


def depmap_file(*names):
    """First of the given DepMap file names that exists in DEPMAP_DIR (then CACHE_DIR)."""
    for name in names:
        for folder in (DEPMAP_DIR, CACHE_DIR):
            if (folder / name).exists():
                return folder / name
    raise SystemExit(f"None of {names} found in {DEPMAP_DIR} or {CACHE_DIR}")


def model_csv():
    return depmap_file("Model.csv", "Model_24Q4.csv")


def expression_csv():
    """26Q3 name first, then the 24Q4 name."""
    return depmap_file("OmicsExpressionTPMLogp1HumanProteinCodingGenes.csv",
                       "OmicsExpressionProteinCodingGenesTPMLogp1.csv")


def read_model_matrix(path, keep=None):
    """Read a DepMap model-by-gene matrix into ({ModelID: row}, header, first_gene_col).

    Handles both layouts: 24Q4 (first column = ModelID) and 26Q3 (one row per
    sequencing, with SequencingID/ModelID/IsDefaultEntryForModel columns, of which
    only the default row per model is kept). keep restricts to a set of ModelIDs.
    """
    import csv
    csv.field_size_limit(2 ** 30)
    out = {}
    with open(path, encoding="utf-8", newline="") as f:
        reader = csv.reader(f)
        header = next(reader)
        if "ModelID" in header:
            mi = header.index("ModelID")
            di = header.index("IsDefaultEntryForModel") if "IsDefaultEntryForModel" in header else None
            meta = {"", "SequencingID", "ModelConditionID", "ModelID", "IsDefaultEntryForMC",
                    "IsDefaultEntryForModel", "ProfileID", "is_default_entry"}
            first = max(i for i, h in enumerate(header) if h in meta) + 1
            for row in reader:
                if keep is not None and row[mi] not in keep:
                    continue
                if di is not None and row[di] != "Yes":
                    continue
                out[row[mi]] = row
        else:
            first = 1
            for row in reader:
                if keep is None or row[0] in keep:
                    out[row[0]] = row
    return out, header, first
