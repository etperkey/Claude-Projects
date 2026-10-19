#!/usr/bin/env python3
"""
Build lymphgen.json: genetic subtype calls for the DLBCL lines.

Order of evidence:
  1. Literature (c="lit"): published calls for named lines (Wright 2020; Sherif 2024).
  2. LymphGen 2.0 (c="lg2"): the NCI web tool run on DepMap data
     (build_lymphgen_input.py → submit_lymphgen.py). A line the tool left
     unclassified is recorded as s="Other", so the app can say "LymphGen ran:
     unclassified" rather than "no data".
  3. tLymphGen (tl/tlp/tlall): the expression-based classifier from the Kline lab,
     the pre-publication 450-gene version of LymphGen-Sig (Tumuluru et al.,
     J Clin Oncol 2026, doi:10.1200/JCO-26-00451). It is attached to every line it
     scored but never overrides a genetic result; it becomes the shown call
     (c="tlg") only for a DLBCL line with no genetic data at all, and only when its
     top score beats the runner-up by at least TLG_MIN_MARGIN.

v0.4 also had a heuristic pass that added "MCD" because DepMap had no MYD88 calls;
MYD88 L265P is now rescued, so the heuristic is gone.
"""
import csv

from config import SCRIPT_DIR, read_json, write_json
from curation import REFS

RESULT_FILE = SCRIPT_DIR / "lymphgen_input" / "results" / "BCL_Oncoprint" / "BCL_Oncoprint_Result.txt"
TLG_FILE = SCRIPT_DIR / "tlymphgen_results.tsv"
LG2_MIN_CONFIDENCE = 0.5
TLG_MIN_MARGIN = 0.05

# (line name, subtype, reference key). Wright 2020 names HBL1, TMD8, OCI-Ly10 (MCD),
# Riva/RI-1 (BN2), OCI-Ly1, SU-DHL-4, WSU-DLCL2 (EZB). OCI-LY-19 was listed here
# "as OCI-Ly1" in v0.4; they are different patients, so that call was removed.
LITERATURE = [
    ("HBL-1", "MCD", "wright2020"),
    ("OCI-Ly10", "MCD", "wright2020"),
    ("RI-1", "BN2", "wright2020"),
    ("SU-DHL-4", "EZB", "wright2020"),
    ("WSU-DLCL2", "EZB", "wright2020"),
    ("SU-DHL-6", "EZB", "sherif2024"),
]
SHORT = {"wright2020": "Wright 2020", "sherif2024": "Sherif 2024"}


def read_lg2():
    rows = {}
    if not RESULT_FILE.exists():
        print("  (no LymphGen result file; run submit_lymphgen.py)")
        return rows
    with open(RESULT_FILE, encoding="utf-8") as f:
        for row in csv.DictReader(f, delimiter="\t"):
            rows[row["Sample.Name"]] = row
    return rows


def read_tlg():
    out = {}
    if not TLG_FILE.exists():
        return out
    with open(TLG_FILE, encoding="utf-8") as f:
        for row in csv.DictReader(f, delimiter="\t"):
            probs = {k: float(row[f"tl_prob_{k}"]) for k in ("BN2", "EZB", "MCD", "ST2")}
            out[row["depmap_id"]] = {"tl": row["tl_prediction"], "tlp": float(row["tl_probability"]), "tlall": probs}
    return out


def main():
    cell_lines = read_json("cell_lines.json")
    by_name = {cl["name"]: cl for cl in cell_lines}
    dlbcl = [cl for cl in cell_lines if cl["subtype"] in ("DLBCL_GCB", "DLBCL_ABC")]
    lg2 = read_lg2()
    tlg = read_tlg()
    result = {}

    for name, sub, key in LITERATURE:
        cl = by_name.get(name)
        if cl:
            result[cl["id"]] = {"s": sub, "c": "lit", "src": SHORT[key], "ref": dict(REFS[key])}

    for cl in dlbcl:
        row = lg2.get(cl["name"])
        if not row:
            continue
        pred = row["Subtype.Prediction"]
        conf = {k.split(".")[1]: float(v) for k, v in row.items() if k.startswith("Confidence.")}
        entry = {"s": "Other", "c": "lg2", "lg2": {k: round(v, 2) for k, v in conf.items()}}
        if pred != "Other":
            p = conf.get(pred.split("/")[0], 0.0)
            if p >= LG2_MIN_CONFIDENCE:
                entry.update({"s": pred, "p": p})
        if cl["id"] in result:
            result[cl["id"]]["lg2"] = entry["lg2"]  # keep the tool's view next to the literature call
            result[cl["id"]]["lg2Call"] = entry["s"]
        else:
            result[cl["id"]] = entry

    for cl in dlbcl:
        t = tlg.get(cl["id"])
        if not t:
            continue
        if cl["id"] in result:
            result[cl["id"]].update(t)
            continue
        ranked = sorted(t["tlall"].values(), reverse=True)
        call = t["tl"] if ranked[0] - ranked[1] >= TLG_MIN_MARGIN else "Other"
        result[cl["id"]] = {"s": call, "c": "tlg", **t}

    ordered = {cl["id"]: result[cl["id"]] for cl in cell_lines if cl["id"] in result}
    write_json("lymphgen.json", ordered)
    from collections import Counter
    print(f"lymphgen.json: {len(ordered)} lines; sources {dict(Counter(v['c'] for v in ordered.values()))}; "
          f"calls {dict(Counter(v['s'] for v in ordered.values()))}")


if __name__ == "__main__":
    main()
