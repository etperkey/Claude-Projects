#!/usr/bin/env python3
"""
Score the DLBCL lines with LymphGen-Sig (LGsig), the Kline lab's expression-based
LymphGen classifier (Tumuluru S, Cooper A, et al., J Clin Oncol 2026,
doi:10.1200/JCO-26-00451, PMID 42715516). Four classes: MCDsig, BN2sig, EZBsig, ST2sig.

Model: the published classifier as the lab shared it (lymphgensig_nc_classifier.pkl +
features.pkl): imblearn Pipeline(RandomOverSampler, StandardScaler, NearestCentroid with
shrink_threshold 0.01) on 294 genes, trained on DESeq2 VST values (NCI + BCCA). The
Lenovo's older file name ncibcc_4class_nc_dge_n450_f1.pkl is the same model; "n450"
is the size of the starting feature set, which shrinkage reduced to 294.
Set ONCOPRINT_LGSIG_DIR to the folder holding the two .pkl files (default:
scripts/models/lgsig/, which is gitignored). The model files are not in this
repository; copy them from the lab's shared classifier folder.

Input: DepMap expected counts (OmicsExpressionExpectedCountHumanProteinCodingGenes.csv,
default RNA profile per model) for the DLBCL and HGBL lines (curation.lymphgen_eligible:
GCB, ABC, or no COO call).
Counts are rounded and variance-stabilised together (pydeseq2 VST, design ~1,
all protein-coding genes), matching the model's training input. Features DepMap
lacks are set to 0, as the lab's prediction notebook does.

Scores: softmax of negative Euclidean distances to the shrunken centroids in the
model's scaled space (chance = 0.25 per class). The call is the nearest centroid.
On DepMap 26Q3, VST input agreed with LymphGen 2.0 for 9 of 15 lines with an
EZB/ST2/MCD/BN2 genetic call; log2(TPM + 1) input, used before v0.6, agreed for 7.

Needs: scikit-learn (the model was pickled with 1.4.2; only fitted attributes are
read), imbalanced-learn and pydeseq2 (see requirements-lgsig.txt).
Output: scripts/lgsig_results.tsv
"""
import csv
import os
import warnings
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from config import SCRIPT_DIR, depmap_file, read_json, read_model_matrix
from curation import coo_label, lymphgen_eligible

MODEL_DIR = Path(os.environ.get("ONCOPRINT_LGSIG_DIR", SCRIPT_DIR / "models" / "lgsig"))
MODEL_FILE = MODEL_DIR / "lymphgensig_nc_classifier.pkl"
FEATURES_FILE = MODEL_DIR / "features.pkl"
COUNTS = "OmicsExpressionExpectedCountHumanProteinCodingGenes.csv"
OUTPUT_TSV = SCRIPT_DIR / "lgsig_results.tsv"


def load_counts(line_ids):
    rows, header, first = read_model_matrix(depmap_file(COUNTS), keep=line_ids)
    genes = [h.split(" (")[0] for h in header[first:]]
    data = {m: [float(x) if x not in ("", "nan", "NA") else 0.0 for x in r[first:]] for m, r in rows.items()}
    df = pd.DataFrame(data, index=genes).T
    return df.loc[:, ~df.columns.duplicated()]


def vst(counts):
    from pydeseq2.dds import DeseqDataSet
    c = counts.round().astype(int)
    c = c.loc[:, c.sum(0) > 0]
    meta = pd.DataFrame({"batch": ["depmap"] * len(c)}, index=c.index)
    dds = DeseqDataSet(counts=c, metadata=meta, design="~1", quiet=True)
    dds.vst(use_design=False)
    return pd.DataFrame(dds.layers["vst_counts"], index=c.index, columns=c.columns)


def main():
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        pipe = joblib.load(MODEL_FILE)
    features = list(joblib.load(FEATURES_FILE))
    steps = dict(pipe.named_steps)
    scaler = next(s for s in steps.values() if hasattr(s, "scale_"))
    nc = next(s for s in steps.values() if hasattr(s, "centroids_"))
    classes = [str(c) for c in nc.classes_]
    print(f"  model {MODEL_FILE.name}: {len(features)} genes, classes {classes}, "
          f"shrink_threshold {nc.get_params().get('shrink_threshold')}")

    cell_lines = read_json("cell_lines.json")
    dlbcl = {cl["id"]: cl for cl in cell_lines if lymphgen_eligible(cl)}
    counts = load_counts(set(dlbcl))
    print(f"  {len(counts)}/{len(dlbcl)} DLBCL lines have RNA-seq counts")
    v = vst(counts)
    missing = [g for g in features if g not in v.columns]
    print(f"  features missing from DepMap (set to 0): {len(missing)} {missing}")
    X = np.column_stack([v[g].values if g in v.columns else np.zeros(len(v)) for g in features])
    Xs = (X - scaler.mean_) / scaler.scale_
    dist = np.sqrt(((Xs[:, None, :] - np.asarray(nc.centroids_)[None, :, :]) ** 2).sum(-1))
    neg = -dist - (-dist).max(1, keepdims=True)
    probs = np.exp(neg) / np.exp(neg).sum(1, keepdims=True)

    with open(OUTPUT_TSV, "w", encoding="utf-8", newline="\n") as f:
        cols = ["depmap_id", "name", "coo", "tl_prediction", "tl_probability"] + [f"tl_prob_{c}" for c in classes]
        f.write("\t".join(cols) + "\n")
        for i, mid in enumerate(v.index):
            p = probs[i]
            call = classes[int(p.argmax())]
            row = [mid, dlbcl[mid]["name"], coo_label(dlbcl[mid]), call, f"{p.max():.3f}"] + [f"{x:.3f}" for x in p]
            f.write("\t".join(row) + "\n")
            print(f"    {dlbcl[mid]['name']:14s} {call}sig  {p.max():.3f}")
    from collections import Counter
    print(f"  {OUTPUT_TSV.name}: {dict(Counter(classes[int(p.argmax())] for p in probs))}")


if __name__ == "__main__":
    main()
