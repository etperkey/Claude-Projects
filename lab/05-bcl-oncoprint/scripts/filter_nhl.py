#!/usr/bin/env python3
"""
Raw DepMap release → NHL_*.csv. Run once per DepMap release, before build_all.py.

Selection rule (reproduces the 94 models of the 24Q4 build exactly):
  OncotreePrimaryDisease == "Mature B-Cell Neoplasms" and OncotreeSubtype not in
  {Plasma Cell Myeloma, Hairy Cell Leukemia, B-Cell Prolymphocytic Leukemia},
  plus three lines DepMap files under "Non-Hodgkin Lymphoma" that were added by hand
  (SU-DHL-16, TK, MC116; EXTRA_MODELS). Three other models in that DepMap category
  (CI-1, SCC-3, MHH-PREB-1) were never reviewed for the app and are not included.

Inputs (DEPMAP_DIR): Model.csv or Model_24Q4.csv, OmicsSomaticMutations.csv,
OmicsCNGeneLog2.csv (the portal file; values are log2(relative CN + 1)).
Outputs (DEPMAP_DIR, or --out DIR): NHL_cell_lines.csv, NHL_mutations.csv,
NHL_cnv.csv — every raw row for the selected models, no other filtering.
"""
import argparse
import csv
from pathlib import Path

from config import DEPMAP_DIR

csv.field_size_limit(2 ** 30)
EXCLUDED_SUBTYPES = {"Plasma Cell Myeloma", "Hairy Cell Leukemia", "B-Cell Prolymphocytic Leukemia"}
EXTRA_MODELS = {"ACH-002307", "ACH-002313", "ACH-000583"}  # SU-DHL-16, TK, MC116


def selected(row):
    disease, subtype = row.get("OncotreePrimaryDisease", ""), row.get("OncotreeSubtype", "")
    if disease == "Mature B-Cell Neoplasms":
        return subtype not in EXCLUDED_SUBTYPES
    return row.get("ModelID") in EXTRA_MODELS


def copy_rows(src, dst, keep, key_col=None, key_index=None):
    n = 0
    with open(src, encoding="utf-8", newline="") as fi, open(dst, "w", encoding="utf-8", newline="") as fo:
        reader = csv.reader(fi)
        writer = csv.writer(fo, lineterminator="\n")
        header = next(reader)
        writer.writerow(header)
        idx = header.index(key_col) if key_col else key_index
        for row in reader:
            if row and row[idx] in keep:
                writer.writerow(row)
                n += 1
    return n


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path, default=DEPMAP_DIR)
    args = ap.parse_args()
    model = next(p for p in (DEPMAP_DIR / "Model.csv", DEPMAP_DIR / "Model_24Q4.csv") if p.exists())
    with open(model, encoding="utf-8") as f:
        ids = {r["ModelID"] for r in csv.DictReader(f) if selected(r)}
    args.out.mkdir(parents=True, exist_ok=True)
    n_cl = copy_rows(model, args.out / "NHL_cell_lines.csv", ids, key_col="ModelID")
    n_mut = copy_rows(DEPMAP_DIR / "OmicsSomaticMutations.csv", args.out / "NHL_mutations.csv", ids, key_col="ModelID")
    n_cnv = copy_rows(DEPMAP_DIR / "OmicsCNGeneLog2.csv", args.out / "NHL_cnv.csv", ids, key_index=0)
    print(f"{len(ids)} models selected: {n_cl} model rows, {n_mut} mutation rows, {n_cnv} CNV rows -> {args.out}")


if __name__ == "__main__":
    main()
