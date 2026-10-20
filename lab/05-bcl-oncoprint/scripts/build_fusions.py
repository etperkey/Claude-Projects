#!/usr/bin/env python3
"""
Build fusions.json from DepMap RNA-seq fusion calls (OmicsFusionFiltered) plus
curated translocations (curation.CURATED_FUSIONS), and flag double-hit lines in
cell_lines.json.

RNA-seq fusion callers (STAR-Fusion) miss most IG translocations because the
breakpoints lie outside exons, so documented events are added from LL-100,
Cellosaurus, DSMZ/ATCC, DepMap's model annotation and primary papers.

v0.5 changes:
- IG fusions are kept only when the non-IG partner is a plausible target
  (curation.IG_PARTNER_GENES); calls pairing IG with mitochondrial, ribosomal or
  lncRNA genes are dropped as artefacts.
- RNA-seq calls sharing a breakpoint pair are collapsed into one record.
- 8q24 breakpoints in PVT1/CASC11/CASC8 mark a MYC-locus rearrangement (locusGene).
- A curated event is merged into an RNA-seq call only when the same event was
  detected; previously any unrelated fusion of the gene suppressed it.
- Curated events carry their source and references; unsupported ones were removed.
"""
import csv
import re
from collections import defaultdict

from config import depmap_file, read_json, write_json
from curation import (CURATED_FUSIONS, HOUSEKEEPING_PARTNERS, IG_OTHER_MIN_READS, IG_PARTNER_GENES,
                      LOCUS_NEIGHBOURS, NOISE_FUSION_PARTNER, REFS)

KEY_GENES = {
    "BCL2", "BCL6", "MYC", "CCND1", "CIITA", "NSD2", "MALT1", "TP53", "PAX5", "PRDM1", "FOXO1", "REL", "MCL1",
    "BCL2L1", "BCL11A", "NOTCH1", "NOTCH2", "CD274", "PDCD1LG2", "JAK2", "IRF4", "PIM1", "EZH2", "KMT2D", "MYD88",
    "CARD11", "CREBBP", "KMT2A", "SPIB", "BACH2", "POU2AF1",
}
DOUBLE_HIT = "HGBL with MYC and BCL2 rearrangements"


def ig_locus(gene):
    for p in ("IGH", "IGK", "IGL"):
        if gene.startswith(p) and not gene.startswith(("IGHMBP", "IGLL", "IGLON")):
            return p
    return None


def parse_rows(path, line_ids):
    """Yield one dict per fusion call in either release layout.

    24Q4 (STAR-Fusion columns): one row per breakpoint pair, with annots.
    26Q3 (CanonicalFusionName, Gene1/Gene2 "SYMBOL (ENSG)"): one row per gene pair and
    sequencing, breakpoints averaged away; only the model's default sequencing is used.
    IG partners come as individual segments (IGHJ3, IGHG1, ...), so calls with the same
    partner and IG locus are summed into one event, keeping the segment names.
    """
    with open(path, encoding="utf-8") as f:
        reader = csv.DictReader(f)
        new_layout = "Gene1" in reader.fieldnames
        grouped = {}
        for row in reader:
            mid = row["ModelID"]
            if mid not in line_ids:
                continue
            if not new_layout:
                yield mid, {
                    "left": row["LeftGene"].split(" ")[0], "right": row["RightGene"].split(" ")[0],
                    "leftBreakpoint": row["LeftBreakpoint"], "rightBreakpoint": row["RightBreakpoint"],
                    "junction": int(row["JunctionReadCount"]), "spanning": int(row["SpanningFragCount"]),
                    "ffpm": float(row["FFPM"]), "name": row["FusionName"],
                    "intra": "INTRACHROMOSOMAL" in row.get("annots", ""),
                }
                continue
            if row.get("IsDefaultEntryForModel", "Yes") != "Yes":
                continue
            left, right = row["Gene1"].split(" (")[0], row["Gene2"].split(" (")[0]
            rec = {"left": left, "right": right, "leftBreakpoint": "", "rightBreakpoint": "",
                   "junction": int(row["SplitReads1"]) + int(row["SplitReads2"]),
                   "spanning": int(row["DiscordantMates"]), "ffpm": float(row["FFPM"]),
                   "name": f"{left}--{right}", "intra": False}
            l_ig, r_ig = ig_locus(left), ig_locus(right)
            if bool(l_ig) != bool(r_ig):
                partner, locus, segment = (right, l_ig, left) if l_ig else (left, r_ig, right)
                key = (mid, partner, locus)
                g = grouped.setdefault(key, {**rec, "left": partner, "right": locus, "segments": [],
                                             "junction": 0, "spanning": 0, "ffpm": 0.0})
                g["junction"] += rec["junction"]
                g["spanning"] += rec["spanning"]
                g["ffpm"] += rec["ffpm"]
                g["segments"].append(segment)
                continue
            yield mid, rec
        for (mid, _, _), g in grouped.items():
            g["segments"] = sorted(set(g["segments"]))
            yield mid, g


def resolve_source(src, line):
    out = {k: v for k, v in src.items() if k not in ("depmapModel", "cellosaurusRecord")}
    if src.get("depmapModel"):
        out["url"] = f"https://depmap.org/portal/cell_line/{line['id']}"
    if src.get("cellosaurusRecord") and line.get("cellosaurusId"):
        out["label"] = f"Cellosaurus {line['cellosaurusId']}"
        out["url"] = f"https://www.cellosaurus.org/{line['cellosaurusId']}"
    return out


def load_rnaseq(line_ids):
    by_line = defaultdict(list)
    dropped = defaultdict(int)
    for mid, row in parse_rows(depmap_file("OmicsFusionFiltered.csv"), line_ids):
        left, right = row["left"], row["right"]
        if left == right:
            dropped["same gene on both sides"] += 1
            continue
        l_ig, r_ig = ig_locus(left), ig_locus(right)
        rec = {
            "leftGene": left, "rightGene": right,
            "junctionReadCount": row["junction"],
            "spanningFragCount": row["spanning"],
            "ffpm": round(row["ffpm"], 4),
            "source": "RNA-seq",
        }
        if row["leftBreakpoint"]:
            rec["leftBreakpoint"], rec["rightBreakpoint"] = row["leftBreakpoint"], row["rightBreakpoint"]
        if row.get("segments"):
            rec["igSegments"] = row["segments"]
        if l_ig or r_ig:
            if l_ig and r_ig:
                dropped["IG-IG"] += 1
                continue
            partner = right if l_ig else left
            locus = l_ig or r_ig
            if row["intra"]:
                dropped["local rearrangement inside an IG locus"] += 1
                continue
            if partner not in IG_PARTNER_GENES:
                support = rec["junctionReadCount"] + rec["spanningFragCount"]
                # An unannotated (lncRNA-named) partner is kept only with very strong support
                if (support < IG_OTHER_MIN_READS or partner in HOUSEKEEPING_PARTNERS
                        or (re.search(NOISE_FUSION_PARTNER, partner) and support < 10 * IG_OTHER_MIN_READS)):
                    dropped["IG with weak or artefact-prone partner"] += 1
                    continue
                rec["significance"] = "partner of unknown significance"
            rec["fusionName"] = f"{partner}--{locus}"
            rec["igLocus"] = locus
            if partner in LOCUS_NEIGHBOURS:
                rec["locusGene"] = LOCUS_NEIGHBOURS[partner]
                rec["locusNote"] = (f"Breakpoint in {partner} at 8q24.21, next to {LOCUS_NEIGHBOURS[partner]}: "
                                    f"read as a {LOCUS_NEIGHBOURS[partner]}-locus rearrangement")
        else:
            if left not in KEY_GENES and right not in KEY_GENES:
                continue
            if re.search(NOISE_FUSION_PARTNER, left) or re.search(NOISE_FUSION_PARTNER, right):
                dropped["non-IG with mito/ribosomal/lncRNA/viral partner"] += 1
                continue
            rec["fusionName"] = row["name"]
        by_line[mid].append(rec)

    # Collapse calls that share a breakpoint pair (same junction reported under two names);
    # 26Q3 calls have no breakpoints and go straight to the gene-pair step.
    out = {}
    for mid, recs in by_line.items():
        best = {}
        for i, r in enumerate(recs):
            key = tuple(sorted((r["leftBreakpoint"], r["rightBreakpoint"]))) if r.get("leftBreakpoint") else i
            prev = best.get(key)
            score = (r["leftGene"] in KEY_GENES or r["rightGene"] in KEY_GENES, r["ffpm"])
            if prev is None or score > prev[0]:
                best[key] = (score, r)
        dedup = {}
        for _, r in best.values():  # then one record per gene pair, either orientation (highest FFPM)
            key = r["fusionName"] if r.get("igLocus") else "|".join(sorted((r["leftGene"], r["rightGene"])))
            if key not in dedup or r["ffpm"] > dedup[key]["ffpm"]:
                dedup[key] = r
        out[mid] = sorted(dedup.values(), key=lambda r: -r["ffpm"])
    return out, dict(dropped)


def detects(rec, gene, partner):
    """Does an RNA-seq record show the curated event gene+partner?"""
    genes = {rec["leftGene"], rec["rightGene"], rec.get("locusGene")}
    if gene not in genes:
        return False
    if partner in ("IGH", "IGK", "IGL"):
        return rec.get("igLocus") == partner
    if partner == "IG":
        return bool(rec.get("igLocus"))
    return True


def main():
    cell_lines = read_json("cell_lines.json")
    by_name = {cl["name"]: cl for cl in cell_lines}
    line_ids = {cl["id"] for cl in cell_lines}

    output, dropped = load_rnaseq(line_ids)
    n_rna = sum(len(v) for v in output.values())

    added, confirmed = 0, 0
    for ev in CURATED_FUSIONS:
        line = by_name.get(ev["line"])
        if line is None:
            print(f"  note: curated event for {ev['line']} skipped (line not in this dataset)")
            continue
        src = resolve_source(ev["source"], line)
        refs = [dict(REFS[k]) for k in ev["refs"]]
        info = {"curatedEvent": ev["event"], "curatedSource": src["label"], "references": ([src] if src.get("url") else []) + refs}
        if src.get("url"):
            info["curatedUrl"] = src["url"]
        recs = output.setdefault(line["id"], [])
        hit = next((r for r in recs if r["source"] == "RNA-seq" and detects(r, ev["gene"], ev["partner"])), None)
        if hit:
            hit.update(info)
            confirmed += 1
            continue
        partner_is_ig = ev["partner"] in ("IGH", "IGK", "IGL")
        rec = {
            "fusionName": f"{ev['gene']}--{ev['partner']}",
            "leftGene": ev["gene"],
            "rightGene": ev["partner"],
            "ffpm": 0,
            "source": "curated",
            **info,
        }
        if partner_is_ig:
            rec["igLocus"] = ev["partner"]
        if line.get("cellosaurusUrl"):
            rec["cellosaurusUrl"] = line["cellosaurusUrl"]
        recs.append(rec)
        added += 1
    output = {k: v for k, v in sorted(output.items()) if v}

    # Double-hit flag: MYC and BCL2 both rearranged (curated, or RNA-seq with an IG partner)
    def rearranged(recs, gene):
        return any((gene in (r["leftGene"], r["rightGene"], r.get("locusGene")))
                   and (r["source"] == "curated" or r.get("igLocus")) for r in recs)
    n_dh = 0
    for cl in cell_lines:
        recs = output.get(cl["id"], [])
        if rearranged(recs, "MYC") and rearranged(recs, "BCL2"):
            cl["who5"] = DOUBLE_HIT
            n_dh += 1
        else:
            cl.pop("who5", None)
    write_json("cell_lines.json", cell_lines, pretty=True)
    write_json("fusions.json", output)

    n_cur = sum(1 for v in output.values() for r in v if r["source"] == "curated")
    print(f"fusions.json: {len(output)} lines, {n_rna} RNA-seq calls kept ({dropped} dropped), "
          f"{n_cur} curated added, {confirmed} curated events confirmed by RNA-seq; {n_dh} double-hit lines")


if __name__ == "__main__":
    main()
