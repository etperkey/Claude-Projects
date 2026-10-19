#!/usr/bin/env python3
"""
Build proteomics.json from the ProCan-DepMapSanger protein matrix.

Source: ProCan-DepMapSanger (figshare article 19345397, file 34411172,
"protein_matrix" averaged log2 intensities; rows = Sanger models, columns =
"UniProtAcc;ENTRY_HUMAN"). Sanger SIDM ids map to DepMap ACH ids via Model.csv.

v0.5: columns are matched to HGNC symbols by UniProt accession using the HGNC
complete set. v0.4 matched the UniProt entry mnemonic (e.g. P53_HUMAN) against
gene symbols and so silently dropped 58 measured panel genes (TP53, B2M, CREBBP,
the HLA genes …). Values are z-scored across the NHL lines in which the protein
was detected, and only when at least MIN_LINES lines have a value.
"""
import csv
import statistics
import urllib.request

from config import CACHE_DIR, DEPMAP_DIR, RELEASES, n_lines_total, read_json, write_json

csv.field_size_limit(2 ** 30)

PROTEIN_URL = "https://ndownloader.figshare.com/files/34411172"
HGNC_URL = "https://storage.googleapis.com/public-download-files/hgnc/tsv/tsv/hgnc_complete_set.txt"
MIN_LINES = 10


def cached(name, url):
    path = CACHE_DIR / name
    if not path.exists():
        print(f"  downloading {name} …")
        urllib.request.urlretrieve(url, path)
    return path


def accession_to_symbol():
    path = cached("hgnc_complete_set.txt", HGNC_URL)
    acc2sym = {}
    with open(path, encoding="utf-8") as f:
        for row in csv.DictReader(f, delimiter="\t"):
            if row.get("status") != "Approved":
                continue
            for acc in (row.get("uniprot_ids") or "").split("|"):
                if acc:
                    acc2sym.setdefault(acc.strip(), row["symbol"])
    return acc2sym


def sidm_to_ach():
    model = DEPMAP_DIR / "Model_24Q4.csv"
    if not model.exists():
        model = CACHE_DIR / "Model.csv"
    out = {}
    with open(model, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row.get("SangerModelID", "").startswith("SIDM") and row.get("ModelID", "").startswith("ACH-"):
                out[row["SangerModelID"].strip()] = row["ModelID"].strip()
    return out


def main():
    lines = {cl["id"] for cl in read_json("cell_lines.json")}
    genes = read_json("genes.json")
    wanted = set()
    for p in genes["panels"].values():
        wanted.update(p["allGenes"])
    acc2sym = accession_to_symbol()
    sidm = sidm_to_ach()

    matrix = cached("protein_matrix.csv", PROTEIN_URL)
    with open(matrix, encoding="utf-8") as f:
        reader = csv.reader(f, delimiter="\t")
        header = next(reader)
        col_gene = {}
        for i, col in enumerate(header[1:], 1):
            acc = col.split(";")[0].strip().split("-")[0]
            sym = acc2sym.get(acc)
            if sym in wanted and sym not in col_gene.values():
                col_gene[i] = sym
        values = {}  # gene -> {line: raw}
        screened = set()
        for row in reader:
            if not row:
                continue
            ach = sidm.get(row[0].split(";")[0].strip())
            if ach not in lines:
                continue
            screened.add(ach)
            for i, g in col_gene.items():
                try:
                    v = float(row[i])
                except (ValueError, IndexError):
                    continue
                values.setdefault(g, {})[ach] = v

    entries, too_few = [], []
    for g in sorted(values):
        vals = values[g]
        if len(vals) < MIN_LINES:
            too_few.append(g)
            continue
        mean = statistics.mean(vals.values())
        sd = statistics.stdev(vals.values())
        if sd == 0:
            continue
        for ach, v in sorted(vals.items()):
            entries.append({"c": ach, "g": g, "v": round((v - mean) / sd, 3)})

    out = {
        "meta": {
            "source": RELEASES["proteomics"]["label"],
            "doi": RELEASES["proteomics"]["doi"],
            "license": RELEASES["proteomics"]["license"],
            "units": "z-score of log2 protein intensity",
            "description": (f"Protein abundance z-scored across the NHL lines in which the protein was detected "
                            f"(at least {MIN_LINES} lines required). Positive = above the NHL average."),
            "reference": "NHL lines with a value for that protein",
            "minLines": MIN_LINES,
            "genesTooFewLines": too_few,
            "nhlLinesTotal": n_lines_total(),
            "nhlLinesScreened": len(screened),
            "url": "https://depmap.org/portal/",
        },
        "screenedLines": sorted(screened),
        "entries": entries,
    }
    write_json("proteomics.json", out)
    print(f"proteomics.json: {len({e['g'] for e in entries})} genes (accession-mapped {len(col_gene)} panel genes; "
          f"{len(too_few)} with < {MIN_LINES} lines), {len(screened)} lines, {len(entries)} values")


if __name__ == "__main__":
    main()
