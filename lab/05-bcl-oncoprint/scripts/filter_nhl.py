#!/usr/bin/env python3
"""
Raw DepMap release → NHL_*.csv. Run once per DepMap release, before build_all.py.

Selection rule:
  OncotreePrimaryDisease == "Mature B-Cell Neoplasms" and OncotreeSubtype not in
  {Plasma Cell Myeloma, Hairy Cell Leukemia, B-Cell Prolymphocytic Leukemia},
  plus lines DepMap files under "Non-Hodgkin Lymphoma" that the app has always
  included (EXTRA_MODELS). Other models in that category (CI-1, SCC-3, MHH-PREB-1,
  and in 26Q3 also KARPAS-384, U-698-M, RF-48) have not been reviewed for the app.

Inputs (DEPMAP_DIR): Model.csv, OmicsSomaticMutations.csv, and copy number as either
  - 24Q4: OmicsCNGeneLog2.csv (portal file, log2(relative CN + 1), one row per model), or
  - 26Q3+: OmicsCNGeneWGS.csv (linear relative CN, one row per sequencing). About half
    of the lymphoma lines have no WGS. For them the 24Q4 portal file
    (PortalOmicsCNGeneLog2.csv, figshare 51065765; --cnv-fallback or
    ONCOPRINT_CNV_FALLBACK) is used, converted to linear. DepMap no longer runs WES,
    and its 26Q3 OmicsCNGeneMC_WES.csv has gene-specific bias (KNTC1 median 1.67,
    CEP290 1.56 across all 1,904 profiles, versus ~1.0 in WGS), so that file is only a
    last resort when no 24Q4 file is given.
Outputs (DEPMAP_DIR, or --out DIR): NHL_cell_lines.csv, NHL_mutations.csv (default
sequencing only), NHL_cnv.csv (ModelID + one column per gene) and NHL_cnv_meta.json
(scale and per-line source).
"""
import argparse
import csv
import json
import math
import os
from pathlib import Path

from config import DEPMAP_DIR, depmap_file, model_csv

csv.field_size_limit(2 ** 30)
EXCLUDED_SUBTYPES = {"Plasma Cell Myeloma", "Hairy Cell Leukemia", "B-Cell Prolymphocytic Leukemia"}
EXTRA_MODELS = {
    "ACH-002307", "ACH-002313", "ACH-000583",  # SU-DHL-16, TK, MC116 (filed under Non-Hodgkin Lymphoma since 24Q4)
    "ACH-000654", "ACH-001636",                # Raji, Ramos (moved to Non-Hodgkin Lymphoma in 26Q3)
}


def selected(row):
    disease, subtype = row.get("OncotreePrimaryDisease", ""), row.get("OncotreeSubtype", "")
    if disease == "Mature B-Cell Neoplasms":
        return subtype not in EXCLUDED_SUBTYPES
    return row.get("ModelID") in EXTRA_MODELS


def copy_rows(src, dst, keep, key_col=None, key_index=None):
    """Copy rows for the kept models; drop non-default sequencings when the file says which."""
    n = 0
    with open(src, encoding="utf-8", newline="") as fi, open(dst, "w", encoding="utf-8", newline="") as fo:
        reader = csv.reader(fi)
        writer = csv.writer(fo, lineterminator="\n")
        header = next(reader)
        writer.writerow(header)
        idx = header.index(key_col) if key_col else key_index
        dflt = header.index("IsDefaultEntryForModel") if "IsDefaultEntryForModel" in header else None
        for row in reader:
            if row and row[idx] in keep and (dflt is None or row[dflt] == "Yes"):
                writer.writerow(row)
                n += 1
    return n


def gene_columns(header):
    return [i for i, h in enumerate(header) if " (" in h]


def read_log2_fallback(path, ids, skip):
    """24Q4 PortalOmicsCNGeneLog2 rows (log2(rel + 1)) for models without WGS, as linear rel."""
    out = {}
    with open(path, encoding="utf-8", newline="") as f:
        reader = csv.reader(f)
        header = next(reader)
        index = {h: i for i, h in enumerate(header)}
        for r in reader:
            if r[0] in ids and r[0] not in skip:
                out[r[0]] = r
    return out, index


def to_linear(value):
    try:
        x = float(value)
    except ValueError:
        return ""
    return "" if math.isnan(x) else f"{2 ** x - 1:.6f}"


def write_cnv_26q3(ids, out, fallback):
    """WGS where available, else 24Q4 copy number (or, without it, 26Q3 WES). Linear relative CN."""
    wgs_path = depmap_file("OmicsCNGeneWGS.csv")
    with open(wgs_path, encoding="utf-8", newline="") as f:
        reader = csv.reader(f)
        wgs_header = next(reader)
        mi, di = wgs_header.index("ModelID"), wgs_header.index("IsDefaultEntryForModel")
        wgs = {r[mi]: r for r in reader if r[mi] in ids and r[di] == "Yes"}
    gcols = gene_columns(wgs_header)
    genes = [wgs_header[i] for i in gcols]

    if fallback:
        old, old_index = read_log2_fallback(fallback, ids, set(wgs))
        source = {}
        with open(out / "NHL_cnv.csv", "w", encoding="utf-8", newline="") as fo:
            writer = csv.writer(fo, lineterminator="\n")
            writer.writerow(["ModelID"] + genes)
            for model in sorted(wgs):
                writer.writerow([model] + [wgs[model][i] for i in gcols])
                source[model] = {"assay": "WGS", "sequencingId": wgs[model][wgs_header.index("SequencingID")]}
            for model in sorted(old):
                row = old[model]
                writer.writerow([model] + [to_linear(row[old_index[g]]) if g in old_index else "" for g in genes])
                source[model] = {"assay": "24Q4", "file": fallback.name}
        meta = {"scale": "linear", "files": [wgs_path.name, f"24Q4 {fallback.name}"], "source": source}
        with open(out / "NHL_cnv_meta.json", "w", encoding="utf-8", newline="\n") as f:
            json.dump(meta, f, indent=1)
        return len(source), len(wgs)

    print("  warning: no 24Q4 copy-number file; using 26Q3 WES for lines without WGS (gene-level bias, see docstring)")
    wes_path = depmap_file("OmicsCNGeneMC_WES.csv")

    mc_model = {}
    with open(depmap_file("ModelCondition.csv"), encoding="utf-8") as f:
        for r in csv.DictReader(f):
            mc_model[r["ModelConditionID"]] = r["ModelID"]
    wes_default_mc = {}
    with open(depmap_file("OmicsProfiles.csv"), encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["DataType"].lower() == "wes" and r["IsDefaultEntryForModel"] == "Yes":
                wes_default_mc[r["ModelID"]] = r["ModelConditionID"]
    wes = {}
    with open(wes_path, encoding="utf-8", newline="") as f:
        reader = csv.reader(f)
        wes_header = next(reader)
        wes_index = {h: i for i, h in enumerate(wes_header)}
        for r in reader:
            model = mc_model.get(r[0])
            if model not in ids or model in wgs:
                continue
            preferred = wes_default_mc.get(model)
            if preferred == r[0] or (preferred is None and r[1] == "Yes" and model not in wes):
                wes[model] = r

    source = {}
    with open(out / "NHL_cnv.csv", "w", encoding="utf-8", newline="") as fo:
        writer = csv.writer(fo, lineterminator="\n")
        writer.writerow(["ModelID"] + genes)
        for model in sorted(wgs):
            writer.writerow([model] + [wgs[model][i] for i in gcols])
            source[model] = {"assay": "WGS", "sequencingId": wgs[model][wgs_header.index("SequencingID")]}
        for model in sorted(wes):
            row = wes[model]
            writer.writerow([model] + [row[wes_index[g]] if g in wes_index else "" for g in genes])
            source[model] = {"assay": "WES", "modelConditionId": row[0]}
    meta = {"scale": "linear", "files": [wgs_path.name, wes_path.name], "source": source}
    with open(out / "NHL_cnv_meta.json", "w", encoding="utf-8", newline="\n") as f:
        json.dump(meta, f, indent=1)
    return len(source), sum(1 for s in source.values() if s["assay"] == "WGS")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path, default=DEPMAP_DIR)
    ap.add_argument("--cnv-fallback", type=Path, default=os.environ.get("ONCOPRINT_CNV_FALLBACK"),
                    help="24Q4 PortalOmicsCNGeneLog2.csv, used for lines without 26Q3 WGS")
    args = ap.parse_args()
    model = model_csv()
    with open(model, encoding="utf-8") as f:
        ids = {r["ModelID"] for r in csv.DictReader(f) if selected(r)}
    args.out.mkdir(parents=True, exist_ok=True)
    n_cl = copy_rows(model, args.out / "NHL_cell_lines.csv", ids, key_col="ModelID")
    n_mut = copy_rows(depmap_file("OmicsSomaticMutations.csv"), args.out / "NHL_mutations.csv", ids, key_col="ModelID")
    if (DEPMAP_DIR / "OmicsCNGeneLog2.csv").exists():
        n_cnv = copy_rows(DEPMAP_DIR / "OmicsCNGeneLog2.csv", args.out / "NHL_cnv.csv", ids, key_index=0)
        with open(args.out / "NHL_cnv_meta.json", "w", encoding="utf-8", newline="\n") as f:
            json.dump({"scale": "log2p1", "files": ["OmicsCNGeneLog2.csv"], "source": {}}, f, indent=1)
        cnv_note = f"{n_cnv} CNV rows (log2 scale)"
    else:
        fallback = Path(args.cnv_fallback) if args.cnv_fallback else None
        n_cnv, n_wgs = write_cnv_26q3(ids, args.out, fallback)
        cnv_note = f"{n_cnv} CNV rows ({n_wgs} WGS, {n_cnv - n_wgs} {'24Q4' if fallback else 'WES'})"
    print(f"{len(ids)} models selected: {n_cl} model rows, {n_mut} mutation rows, {cnv_note} -> {args.out}")


if __name__ == "__main__":
    main()
