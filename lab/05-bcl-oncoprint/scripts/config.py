"""
Paths for the build scripts, in one place.

Set these environment variables to build from another machine or folder:

  ONCOPRINT_DEPMAP_DIR   folder with the DepMap release files (NHL_*.csv, Model_24Q4.csv,
                         OmicsFusionFiltered.csv, OmicsProfiles.csv, …)
  ONCOPRINT_CACHE_DIR    folder with the large per-assay downloads (CRISPR, expression,
                         DEMETER2, ProCan, PRISM); defaults to scripts/
  ONCOPRINT_OUTPUT_DIR   where the JSON is written; defaults to public/data/

Without ONCOPRINT_DEPMAP_DIR the first existing folder below is used.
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
        "label": "DepMap Public 24Q4",
        "doi": "10.25452/figshare.plus.27993248.v1",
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
