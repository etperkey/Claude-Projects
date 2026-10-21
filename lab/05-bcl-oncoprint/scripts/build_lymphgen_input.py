#!/usr/bin/env python3
"""
Write the five input files for the LymphGen 2.0 web tool (NCI, Wright et al.
Cancer Cell 2020): https://llmpp.ccr.cancer.gov/lymphgen/

Reads mutations.json, cnv.json, fusions.json and cell_lines.json from the output
folder and writes scripts/lymphgen_input/. Submit with submit_lymphgen.py.

v0.5 inputs differ from v0.4 in ways that change LymphGen calls:
- MYD88 L265P is present (re-annotated from ACAA1 in 24Q4, renamed from DepMap 26Q3's
  p.L252P on NM_002468.5), sent as type "L265P".
- Copy-number statuses come from correctly converted relative CN.
- Mutation types come from the VEP consequence (VariantInfo): truncating and
  splice-site = TRUNC, missense/in-frame = MUTATION, synonymous = Synon.
- Only DLBCL/HGBL lines (curation.lymphgen_eligible, with or without a COO call) that
  DepMap sequenced are submitted. Lines with literature-only
  data (OCI-Ly10, HBL-1) are classified from the literature instead.
- BCL2/BCL6 translocation flags use curated events as well as RNA-seq calls.

The Location column is omitted: the tool filters some hotspots by hg19 position
and DepMap positions are hg38, so supplying hg38 positions silently drops e.g.
EZH2 Y646 calls.
"""
import re

from config import SCRIPT_DIR, read_json
from curation import lymphgen_eligible

OUT = SCRIPT_DIR / "lymphgen_input"
CNV_TYPE = {"A": "AMP", "G": "GAIN", "L": "HETLOSS", "D": "HOMDEL"}

# Entrez ids for LymphGen genes that may have no mutation record here
ENTREZ_FALLBACK = {
    "MYD88": "4615", "ETS1": "2113", "H1-4": "3008", "TMEM30A": "55754", "CD70": "970", "OSBPL10": "114884",
    "TBL1XR1": "79718", "TOX": "9760", "FOXO1": "2308", "NFKBIE": "4794", "NFKBIA": "4792", "MYC": "4609",
    "CCND3": "896", "TCF3": "6929", "ID3": "3399", "RHOA": "387", "CD79A": "973", "TNFAIP3": "7128",
    "BIRC3": "330", "BCL10": "8915", "MALT1": "10892", "IKBKB": "3551", "TRAF3": "7187",
}


def mutation_type(m):
    c = (m.get("consequence") or "").lower()
    if m["gene"] == "MYD88" and "L265P" in (m.get("proteinChange") or ""):
        return "L265P"
    if re.search(r"frameshift|stop_gained|start_lost|splice_(donor|acceptor)", c):
        return "TRUNC"
    if "synonymous" in c and "missense" not in c:
        return "Synon"
    return "MUTATION"


def rearranged(fusions, gene, ig_only):
    for r in fusions:
        genes = {r.get("leftGene"), r.get("rightGene"), r.get("locusGene")}
        if gene not in genes:
            continue
        if not ig_only or r.get("igLocus") or r.get("source") == "curated":
            return True
    return False


def main():
    cell_lines = read_json("cell_lines.json")
    mutations = read_json("mutations.json")
    cnv = read_json("cnv.json")
    fusions = read_json("fusions.json")

    sequenced = {m["cellLineId"] for m in mutations if m.get("source") != "Literature"}
    dlbcl = [cl for cl in cell_lines if lymphgen_eligible(cl) and cl["id"] in sequenced]
    ids = {cl["id"] for cl in dlbcl}

    entrez = dict(ENTREZ_FALLBACK)
    for m in mutations:
        if m.get("entrezGeneId"):
            entrez.setdefault(m["gene"], str(m["entrezGeneId"]))

    OUT.mkdir(exist_ok=True)
    nl = "\n"
    with open(OUT / "sample_annotation.txt", "w", encoding="utf-8", newline=nl) as f:
        f.write("Sample.ID\tCopy.Number\tBCL2.transloc\tBCL6.transloc\n")
        for cl in dlbcl:
            fu = fusions.get(cl["id"], [])
            has_cn = 1 if cl["id"] in cnv["lines"] else 0
            f.write(f"{cl['name']}\t{has_cn}\t{int(rearranged(fu, 'BCL2', True))}\t{int(rearranged(fu, 'BCL6', False))}\n")

    n_mut = 0
    with open(OUT / "mutation_flat.txt", "w", encoding="utf-8", newline=nl) as f:
        f.write("Sample\tENTREZ.ID\tType\n")
        for m in mutations:
            if m["cellLineId"] not in ids or m.get("source") == "Literature":
                continue
            eid = entrez.get(m["gene"])
            if eid:
                name = next(cl["name"] for cl in dlbcl if cl["id"] == m["cellLineId"])
                f.write(f"{name}\t{eid}\t{mutation_type(m)}\n")
                n_mut += 1

    gene_ids = sorted({entrez[g] for g in set(entrez) | {m['gene'] for m in mutations} if g in entrez}, key=int)
    with open(OUT / "mutation_genelist.txt", "w", encoding="utf-8", newline=nl) as f:
        f.write("ENTREZ.ID\n" + "".join(f"{e}\n" for e in gene_ids))

    n_cnv = 0
    line_index = {lid: i for i, lid in enumerate(cnv["lines"])}
    with open(OUT / "cnv_flat.txt", "w", encoding="utf-8", newline=nl) as f:
        f.write("Sample.ID\tENTREZ.ID\tType\n")
        for cl in dlbcl:
            i = line_index.get(cl["id"])
            if i is None:
                continue
            for gene, code in zip(cnv["genes"], cnv["status"][i]):
                t = CNV_TYPE.get(code)
                if t and gene in entrez:
                    f.write(f"{cl['name']}\t{entrez[gene]}\t{t}\n")
                    n_cnv += 1

    cnv_ids = sorted({entrez[g] for g in cnv["genes"] if g in entrez}, key=int)
    with open(OUT / "cnv_genelist.txt", "w", encoding="utf-8", newline=nl) as f:
        f.write("ENTREZ.ID\n" + "".join(f"{e}\n" for e in cnv_ids))

    print(f"LymphGen input: {len(dlbcl)} DLBCL lines, {n_mut} mutation rows ({len(gene_ids)} genes), "
          f"{n_cnv} copy-number rows ({len(cnv_ids)} genes) -> {OUT}")


if __name__ == "__main__":
    main()
