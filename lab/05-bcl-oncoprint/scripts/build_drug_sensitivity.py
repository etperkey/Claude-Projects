#!/usr/bin/env python3
"""
Build drug_sensitivity.json and drug_targets.json from PRISM Repurposing 24Q2.

Source: PRISM Repurposing Public 24Q2 (figshare article 25917643)
  file 46630984 = Repurposing_Public_24Q2_Extended_Primary_Data_Matrix.csv:
      log2 fold-change in viability vs DMSO, single dose (2.5 µM), rows = compounds,
      columns = DepMap models. Cached here under its legacy name
      "secondary-screen-dose-response-curve-parameters.csv" (it is NOT a
      dose-response/AUC file, despite that name).
  file 46630981 = compound list (screen, dose, repurposing_target, MOA, IDs,
      Drug.Name), cached as "secondary-screen-replicate-collapsed-treatment-info.csv".

v0.5:
- Values are labelled as what they are: log2 fold-change at 2.5 µM, not AUC.
- Every named compound with NHL data is kept. v0.4 kept only compounds whose
  MOA/target matched a keyword list, which emptied the REP.300 set (239 of 241
  compounds have no annotation) and then dropped Toledo and KARPAS-422 for having
  fewer than 30 compounds.
- No line is dropped for being sparsely screened; per-line compound counts are reported.
- drug_targets.json uses curated primary targets where the Repurposing Hub list is
  a promiscuity profile or is blank (TARGET_OVERRIDES).
"""
import csv
import statistics
import urllib.request
from collections import Counter

from config import CACHE_DIR, RELEASES, n_lines_total, read_json, write_json

csv.field_size_limit(2 ** 30)

DATA_FILE = {"id": "46630984", "name": "Repurposing_Public_24Q2_Extended_Primary_Data_Matrix.csv",
             "legacy": "secondary-screen-dose-response-curve-parameters.csv"}
META_FILE = {"id": "46630981", "name": "Repurposing_Public_24Q2_Extended_Primary_Compound_List.csv",
             "legacy": "secondary-screen-replicate-collapsed-treatment-info.csv"}

# Primary targets for display (gene symbols). An empty list hides the compound
# from gene → drug lookups.
TARGET_OVERRIDES = {
    "BMS-536924": ["IGF1R", "INSR"],
    "BX-795": ["PDPK1"],
    "fisetin": [],
    "zanubrutinib": ["BTK"],
    "CPI-1205": ["EZH2"],
    "parsaclisib": ["PIK3CD"],
}


OVERRIDES_LC = {k.lower(): v for k, v in TARGET_OVERRIDES.items()}


def cache(spec):
    for name in (spec["name"], spec["legacy"]):
        if (CACHE_DIR / name).exists():
            return CACHE_DIR / name
    path = CACHE_DIR / spec["name"]
    print(f"  downloading figshare file {spec['id']} → {path.name}")
    urllib.request.urlretrieve(f"https://ndownloader.figshare.com/files/{spec['id']}", path)
    return path


def main():
    lines = {cl["id"]: cl["name"] for cl in read_json("cell_lines.json")}
    genes = read_json("genes.json")
    panel_genes = set()
    for p in genes["panels"].values():
        panel_genes.update(p["allGenes"])

    meta = {}
    with open(cache(META_FILE), encoding="utf-8") as f:
        for row in csv.DictReader(f):
            name = (row.get("Drug.Name") or "").strip()
            if not name:
                continue
            for bid in (row.get("IDs") or "").split(";"):
                bid = bid.strip()
                if bid:
                    meta[bid] = {"name": name, "target": (row.get("repurposing_target") or "").strip(),
                                 "moa": (row.get("MOA") or "").strip(), "screen": row.get("screen", ""),
                                 "dose": row.get("dose", "")}

    values = {}  # broad id -> {line: value}
    with open(cache(DATA_FILE), encoding="utf-8") as f:
        reader = csv.reader(f)
        header = next(reader)
        cols = {i: c.strip() for i, c in enumerate(header) if i and c.strip() in lines}
        for row in reader:
            if not row or not row[0].strip():
                continue
            bid = row[0].strip()
            for i, ach in cols.items():
                try:
                    v = float(row[i])
                except (ValueError, IndexError):
                    continue
                values.setdefault(bid, {})[ach] = round(v, 4)

    named = sorted((b for b in values if b in meta), key=lambda b: (meta[b]["name"].lower(), b))
    unnamed = [b for b in values if b not in meta]
    # One entry per compound name (a compound can have several Broad ids); keep the id with most NHL values
    by_name = {}
    for b in named:
        n = meta[b]["name"]
        if n not in by_name or len(values[b]) > len(values[by_name[n]]):
            by_name[n] = b
    chosen = sorted(by_name.values(), key=lambda b: meta[b]["name"].lower())

    drug_list, data = [], {}
    for i, b in enumerate(chosen):
        m = meta[b]
        drug_list.append({"i": i, "n": m["name"], "t": m["target"], "m": m["moa"], "s": m["screen"]})
        for ach, v in values[b].items():
            data.setdefault(ach, {})[str(i)] = v

    gene_targets = {}
    for d in drug_list:
        targets = OVERRIDES_LC.get(d["n"].lower())
        if targets is None:
            targets = [t.strip() for t in d["t"].replace(";", ",").split(",") if t.strip()]
        for g in targets:
            if g in panel_genes:
                gene_targets.setdefault(g, []).append({"n": d["n"], "m": d["m"], "i": d["i"]})

    all_vals = [v for d in data.values() for v in d.values()]
    per_line = {ach: len(d) for ach, d in sorted(data.items())}
    screens = Counter(d["s"] for d in drug_list)
    out = {
        "meta": {
            "source": RELEASES["prism"]["label"],
            "doi": RELEASES["prism"]["doi"],
            "license": RELEASES["prism"]["license"],
            "figshareFile": DATA_FILE["id"],
            "units": "log2 fold-change in viability vs DMSO at 2.5 µM",
            "description": ("Single-dose viability (log2 fold-change at 2.5 µM, PRISM extended primary screen). "
                            "More negative = more sensitive. Not an AUC."),
            "caveat": ("NHL lines were screened only in the REP.1M and REP.300 compound sets; REP.PRIMARY compounds "
                       "(e.g. venetoclax, ibrutinib, lenalidomide, tazemetostat) have no NHL values in this release."),
            "screens": dict(screens),
            "compoundsPerLine": per_line,
            "unnamedCompoundsSkipped": len(unnamed),
            "nhlLinesTotal": n_lines_total(),
            "nhlLinesScreened": len(data),
            "url": "https://depmap.org/portal/",
        },
        "screenedLines": sorted(data),
        "drugList": drug_list,
        "data": data,
    }
    write_json("drug_sensitivity.json", out)
    write_json("drug_targets.json", {"geneTargets": dict(sorted(gene_targets.items()))}, pretty=True)
    print(f"drug_sensitivity.json: {len(drug_list)} compounds, {len(data)} lines "
          f"(min {min(per_line.values())} / median {int(statistics.median(per_line.values()))} compounds per line), "
          f"value range {min(all_vals):.2f}..{max(all_vals):.2f}; drug_targets: {len(gene_targets)} genes")


if __name__ == "__main__":
    main()
