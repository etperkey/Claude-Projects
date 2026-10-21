#!/usr/bin/env python3
"""
Schema and regression checks for public/data. Exits non-zero on any failure.
Each check pins an audit finding so it cannot quietly come back.
"""
import re
import sys

from config import read_json
from curation import lymphgen_eligible

failures = []


def check(cond, msg):
    if not cond:
        failures.append(msg)


def main():
    cl = read_json("cell_lines.json")
    by_id = {c["id"]: c for c in cl}
    by_name = {c["name"]: c for c in cl}
    n = len(cl)
    check(len(by_id) == n, "duplicate cell-line ids")
    check(not any(c["subtype"] == "Contaminated" for c in cl), "'Contaminated' subtype is back")
    for name, cvcl in {"EJ-1": "CVCL_UI82", "NU-DHL-1": "CVCL_1876", "HT": "CVCL_1290", "SC-1": "CVCL_1888"}.items():
        check(by_name[name].get("cellosaurusId") == cvcl, f"{name} Cellosaurus id should be {cvcl}")
    check("Toledo" not in (by_name["HT"].get("notes") or ""), "false HT/Toledo duplicate note is back")
    check(set(by_name["EB1"].get("sameDonorAs", [])) == {by_name["EB-2"]["id"]}, "EB1/EB-2 same-donor flag missing")

    muts = read_json("mutations.json")
    for m in muts:
        check(isinstance(m["hessDriver"], bool), f"hessDriver not boolean ({m['cellLineId']} {m['gene']})")
        check(re.fullmatch(r"(rs\d+)?", m["dbsnpId"] or "") is not None, f"bad dbSNP id {m['dbsnpId']!r}")
        check(re.fullmatch(r"\d*", m["civicId"] or "") is not None, f"bad CIViC id {m['civicId']!r}")
        check(all(t.startswith(("COSV", "COSM")) for t in filter(None, (m["cosmicId"] or "").split(","))),
              f"non-COSMIC id in cosmicId {m['cosmicId']!r}")
        if m.get("source") != "Literature":
            check(bool(m["consequence"]), f"empty consequence ({m['cellLineId']} {m['gene']})")
            check(m["cellLineId"] in by_id, f"mutation for unknown line {m['cellLineId']}")
    myd88 = {(m["cellLineId"], m["proteinChange"]) for m in muts if m["gene"] == "MYD88"}
    for line in ("ACH-000158", "ACH-001533"):
        check((line, "p.L265P") in myd88, f"MYD88 L265P missing for {line}")
    check(not any(m["gene"] == "ACAA1" and m["pos"] == "38141150" for m in muts), "L265P still filed under ACAA1")
    # 26Q3 numbers MYD88 on NM_002468.5 (L265P = p.L252P); every MYD88 call must be renumbered
    check(not any(m["gene"] == "MYD88" and m["proteinChange"] in ("p.L252P", "p.S209R", "p.S206C") for m in muts),
          "MYD88 variant left in NM_002468.5 numbering")
    if "TMD8" in by_name:
        check((by_name["TMD8"]["id"], "p.L265P") in myd88, "MYD88 L265P missing for TMD8")
    for name in ("Raji", "Ramos"):
        check(name in by_name, f"{name} dropped (DepMap 26Q3 moved it to Non-Hodgkin Lymphoma)")
    for name in ("SU-DHL-2", "OCI-LY8"):
        if name in by_name:
            check(by_name[name]["id"].startswith("ACH-"), f"{name} is in DepMap now but kept a KLINE id")

    cnv = read_json("cnv.json")
    th = {"D": lambda r: r < 0.25, "L": lambda r: 0.25 <= r < 0.75, "N": lambda r: 0.75 <= r <= 1.25,
          "G": lambda r: 1.25 < r <= 1.75, "A": lambda r: r > 1.75}
    check(len(cnv["lines"]) == len(cnv["rel"]) == len(cnv["status"]), "cnv.json columns out of step")
    bad = 0
    for rel_row, st in zip(cnv["rel"], cnv["status"]):
        check(len(rel_row) == len(st) == len(cnv["genes"]), "cnv.json row length mismatch")
        for r, s in zip(rel_row, st):
            if s == "-":
                bad += r is not None
            elif r is None or not th[s](r):
                bad += 1
    check(bad == 0, f"{bad} CNV statuses disagree with their relative CN")
    myc = cnv["genes"].index("MYC")
    check(sum(s[myc] == "A" for s in cnv["status"]) >= 5, "MYC amplification count implausibly low (log2 read as linear?)")
    assays = set(cnv["meta"].get("lineAssay", {}).values())
    check(assays <= {"WGS", "24Q4"}, f"CNV from an unexpected source {assays - {'WGS', '24Q4'}} (26Q3 WES is biased)")
    if "KNTC1" in cnv["genes"]:
        k = cnv["genes"].index("KNTC1")
        check(sum(s[k] == "A" for s in cnv["status"]) < 0.1 * len(cnv["lines"]),
              "KNTC1 amplified in >10% of lines: 26Q3 WES gene-level bias is back")

    genes = read_json("genes.json")
    check("Contaminated" not in genes["subtypeColors"], "Contaminated colour still present")
    for key in ("fusionColor", "mutationColors", "geneRoles", "cnvColors"):
        check(key in genes, f"genes.json missing {key}")
    check(genes["fusionColor"] != genes["cnvColors"]["amp"], "fusion colour equals amplification colour")
    lg = genes["panels"]["lymphgen_drivers"]["categories"]
    check("NOTCH1" in lg["N1"] and "BCL2" not in lg["N1"] and "MYC" not in lg["A53"], "LymphGen panel misfiled")
    freq = genes["panels"]["frequently_mutated"]["allGenes"]
    info = genes["geneInfo"]
    check(not any(info.get(g, {}).get("noise") for g in freq), "noise gene in Frequently Mutated panel")
    keys = [(-info[g]["mutatedLines"], g) for g in freq]
    check(keys == sorted(keys), "Frequently Mutated panel not deterministically sorted")

    fusions = read_json("fusions.json")
    for lid, recs in fusions.items():
        check(lid in by_id, f"fusions for unknown line {lid}")
        for r in recs:
            if r["source"] == "curated":
                check(bool(r.get("curatedSource")) and bool(r.get("curatedEvent")), f"curated fusion without source ({lid})")
    names = {by_id[l]["name"] for l in fusions}
    check(not ({"A3/KAW", "A4/Fuk"} & {by_id[l]["name"] for l, rs in fusions.items()
                                        if any(r["source"] == "curated" for r in rs)}), "unsupported A3/A4 events back")
    check("EJ-1" in names and by_name["EJ-1"].get("who5"), "EJ-1 double-hit flag missing")

    lgj = read_json("lymphgen.json")
    for lid, v in lgj.items():
        check(lymphgen_eligible(by_id[lid]), f"LymphGen call for non-DLBCL line {lid}")
        check(v["c"] in ("lit", "lg2", "tlg"), f"unknown LymphGen source {v['c']}")
    check(lgj.get(by_name["OCI-LY-19"]["id"], {}).get("c") != "lit", "OCI-LY-19 literature call (Wright names OCI-Ly1) is back")

    prot = read_json("proteomics.json")
    pg = {e["g"] for e in prot["entries"]}
    check({"TP53", "B2M", "HLA-A"} <= pg, "proteomics lost accession-mapped genes (TP53/B2M/HLA-A)")
    drug = read_json("drug_sensitivity.json")
    check("log2" in drug["meta"]["units"] and "AUC" not in drug["meta"]["units"]
          and "AUC" not in drug["meta"]["source"], "drug units mislabelled")
    for name in ("Toledo", "KARPAS-422"):
        check(by_name[name]["id"] in drug["screenedLines"], f"{name} dropped from drug data")

    for f in ("expression.json", "crispr_gene_effect.json", "crispr_dependency.json", "rnai_dependency.json",
              "proteomics.json", "drug_sensitivity.json"):
        meta = read_json(f)["meta"]
        check(meta.get("nhlLinesTotal") == n, f"{f} nhlLinesTotal {meta.get('nhlLinesTotal')} != {n}")

    man = read_json("manifest.json")
    for layer, ids in man["profiled"].items():
        check(set(ids) <= set(by_id), f"manifest.profiled.{layer} has unknown ids")
    mp = set(man["profiled"]["mutations"])
    for name in ("OCI-Ly10", "BCP-1", "MEC2", "HBL-1"):
        check(by_name[name]["id"] not in mp, f"{name} wrongly marked as profiled for mutations")

    if failures:
        print(f"validate_data: {len(failures)} problem(s)")
        for f in failures[:50]:
            print("  -", f)
        sys.exit(1)
    print(f"validate_data: all checks passed ({n} lines, {len(muts)} mutations, {len(cnv['genes'])} CNV genes)")


if __name__ == "__main__":
    main()
