#!/usr/bin/env python3
"""
Build cell_lines.json: the DepMap NHL models selected by filter_nhl.py (98 in 26Q3)
plus the lab lines DepMap does not profile (curation.NON_DEPMAP_LINES).

Replaces the cell-line part of the retired update_data.py. Cellosaurus ids come
from DepMap's RRID column (the old hand-typed table had three wrong ids);
repository ids, notes, cell-of-origin and same-donor groups come from curation.py.
"""
import csv

from config import DEPMAP_DIR, model_csv, write_json
from curation import (COO_MAP, CELL_LINE_NOTES, DEPOSITORY_IDS, NON_DEPMAP_LINES, REFS,
                      SAME_DONOR_GROUPS)

# DepMap metadata that describes a different line than the one DepMap profiled.
# MDA-EJ-1 donor details from Cellosaurus CVCL_UI82 (Goy 2003).
METADATA_OVERRIDES = {
    "ACH-003100": {"age": "43", "sex": "Female", "sampleSite": "ascites", "primaryOrMetastasis": "",
                   "oncotreeSubtype": "Diffuse Large B-Cell Lymphoma, NOS"},
}

WHO5_NOTE = "HGBL with MYC and BCL2 rearrangements"  # set by build_fusions.py from curated events


def subtype_for(stripped, oncotree):
    key = stripped.upper().replace("-", "").replace("_", "").replace("/", "")
    if key in COO_MAP:
        return COO_MAP[key]
    for needle, sub in (("Burkitt", "Burkitt"), ("Mantle Cell", "MCL"), ("Primary Effusion", "PEL"),
                        ("Chronic Lymphocytic", "CLL"), ("CLL", "CLL"), ("Follicular", "FL"),
                        ("Marginal Zone", "MZL"), ("Activated B-cell", "DLBCL_ABC")):
        if needle in oncotree:
            return sub
    return "Other"


def add_links(entry, ids):
    if entry.get("cellosaurusId"):
        entry["cellosaurusUrl"] = f"https://www.cellosaurus.org/{entry['cellosaurusId']}"
    if ids.get("dsmz") or entry.get("dsmzId"):
        entry["dsmzId"] = ids.get("dsmz") or entry["dsmzId"]
        entry["dsmzUrl"] = f"https://www.dsmz.de/collection/catalogue/details/culture/{entry['dsmzId']}"
    if ids.get("atcc") or entry.get("atccId"):
        entry["atccId"] = ids.get("atcc") or entry["atccId"]
        entry["atccUrl"] = f"https://www.atcc.org/products/{entry['atccId'].lower()}"


def add_note(entry):
    note = CELL_LINE_NOTES.get(entry["name"])
    if note is None:
        return
    text, keys = (note, []) if isinstance(note, str) else note
    entry["notes"] = text
    if keys:
        entry["references"] = [dict(REFS[k]) for k in keys]


def main():
    lines = []
    with open(DEPMAP_DIR / "NHL_cell_lines.csv", encoding="utf-8") as f:
        nhl = list(csv.DictReader(f))
    rrid = {}
    with open(model_csv(), encoding="utf-8") as f:
        for row in csv.DictReader(f):
            rrid[row["ModelID"]] = row.get("RRID", "").strip()

    for row in nhl:
        name = row["CellLineName"].strip()
        entry = {
            "id": row["ModelID"],
            "name": name,
            "strippedName": row["StrippedCellLineName"],
            "subtype": subtype_for(row["StrippedCellLineName"], row["OncotreeSubtype"]),
            "disease": row["OncotreePrimaryDisease"].strip(),
            "oncotreeSubtype": row["OncotreeSubtype"].strip(),
            "sex": row["Sex"].strip(),
            "age": row["Age"].strip(),
            "primaryOrMetastasis": row["PrimaryOrMetastasis"].strip(),
            "sampleSite": row["SampleCollectionSite"].strip(),
            "inDepMap": True,
        }
        entry.update(METADATA_OVERRIDES.get(row["ModelID"], {}))
        if rrid.get(row["ModelID"]):
            entry["cellosaurusId"] = rrid[row["ModelID"]]
        add_links(entry, DEPOSITORY_IDS.get(name, {}))
        add_note(entry)
        lines.append(entry)

    for extra in NON_DEPMAP_LINES:
        entry = {k: v for k, v in extra.items() if k != "refs"}
        entry["inDepMap"] = False
        add_links(entry, {})
        if extra.get("refs"):
            entry["references"] = [dict(REFS[k]) for k in extra["refs"]]
        lines.append(entry)

    by_name = {cl["name"]: cl for cl in lines}
    for group in SAME_DONOR_GROUPS:
        ids = [by_name[n]["id"] for n in group if n in by_name]
        for n in group:
            if n in by_name:
                by_name[n]["sameDonorAs"] = [i for i in ids if i != by_name[n]["id"]]

    assert len({cl["id"] for cl in lines}) == len(lines), "duplicate ids"
    assert not any(cl["subtype"] == "Contaminated" for cl in lines)
    write_json("cell_lines.json", lines, pretty=True)
    from collections import Counter
    print(f"cell_lines.json: {len(lines)} lines  {dict(Counter(cl['subtype'] for cl in lines))}")


if __name__ == "__main__":
    main()
