#!/usr/bin/env python3
"""
Rebuild every file in public/data in the right order, then validate.

    python scripts/build_all.py              # everything
    python scripts/build_all.py --skip-big   # skip the builders that need the large
                                             # CRISPR/expression/RNAi caches
    python scripts/build_all.py --lymphgen   # also resubmit to the LymphGen web tool
    python scripts/build_all.py --lgsig      # also rescore with LymphGen-Sig (needs the
                                             # model files and requirements-lgsig.txt)

Run filter_nhl.py first for a new DepMap release (ONCOPRINT_DEPMAP_DIR, and for 26Q3
ONCOPRINT_CNV_FALLBACK = the 24Q4 PortalOmicsCNGeneLog2.csv).

Paths come from scripts/config.py (ONCOPRINT_DEPMAP_DIR, ONCOPRINT_CACHE_DIR,
ONCOPRINT_OUTPUT_DIR). The raw DepMap → NHL_*.csv step is filter_nhl.py; run it
once per DepMap release. update_data.py and src/scripts/generate_json.py are retired:
they wrote an older schema and deleted the lab (KLINE-*) lines.
"""
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent

STEPS = [
    ("build_cell_lines.py", False),
    ("generate_all_genes.py", False),
    ("build_fusions.py", False),          # also flags double-hit lines in cell_lines.json
    ("build_expression.py", True),
    ("build_crispr_gene_effect.py", True),
    ("build_crispr_dependency.py", True),
    ("build_rnai_dependency.py", True),
    ("build_proteomics.py", False),
    ("build_drug_sensitivity.py", False),
    ("build_lymphgen_input.py", False),
    ("submit_lymphgen.py", "lymphgen"),
    ("run_lgsig.py", "lgsig"),
    ("build_lymphgen.py", False),
    ("build_manifest.py", False),
    ("validate_data.py", False),
]


def main():
    args = set(sys.argv[1:])
    for script, gate in STEPS:
        if gate is True and "--skip-big" in args:
            print(f"-- skipping {script} (--skip-big)")
            continue
        if gate == "lymphgen" and "--lymphgen" not in args:
            print(f"-- skipping {script} (pass --lymphgen to resubmit to the NCI tool)")
            continue
        if gate == "lgsig" and not args & {"--lgsig", "--tlymphgen"}:
            print(f"-- skipping {script} (pass --lgsig to rescore with LymphGen-Sig)")
            continue
        print(f"== {script}")
        subprocess.run([sys.executable, str(HERE / script)], check=True, cwd=HERE)
    print("All steps finished.")


if __name__ == "__main__":
    main()
