"""Build assets/columns.js, the data behind the Project Overview tab of the website.

Run from the repository root:

    python scripts/build_overview_data.py

It reads data/analytic_cohort.csv and data/data_dictionary.csv and writes one small JavaScript
file with, for each of the 305 documented columns:

* its group, description and units (from the data dictionary)
* whether it is categorical or numeric
* numeric columns: mean, minimum, maximum, number of unique values and a 30-bin histogram
* categorical columns: the count of people in each category (with labels from the dictionary)

It also stores the "people removed at each step" numbers used by the funnel chart.

The file is plain JavaScript (window.NHANES = {...}) rather than JSON so that index.html also works
when it is opened by double-clicking it, not only from a web server.
"""
import json
import re
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
BINS = 30
MAX_UNIQUE_CATEGORICAL = 12
CATEGORICAL_UNITS = {"code", "True/False", "category", "0/1"}

# Labels the dictionary describes in prose rather than as "1 = Label" lists
MANUAL_LABELS = {
    "SMOKING": {"never": "Never", "former": "Former", "current": "Current"},
    "MEETS_PA": {0: "Below guideline", 1: "Meets guideline (600+ MET-min/week)"},
    "N_DAYS": {1: "1 recall day", 2: "2 recall days"},
}

# From 02_data_overview.md ("How many people each step removed")
FUNNEL_LABELS = [
    "All NHANES 2017-2018 participants",
    "Adults 20+",
    "Has HbA1c",
    "Reliable dietary recall (at least one day)",
    "Not pregnant",
    "No diagnosed diabetes",
    "No insulin or diabetes pills",
    "Plausible energy on every recall day",
]


def sig(x, digits=6):
    """Round to significant digits and return a plain float."""
    return float(f"{float(x):.{digits}g}")


def parse_code_labels(notes):
    """Turn a dictionary note such as '1 = Male, 2 = Female.' into {1: 'Male', 2: 'Female'}."""
    notes = str(notes)
    marks = list(re.finditer(r"(?:^|,\s)(\d+)\s=\s", notes))
    labels = {}
    for i, m in enumerate(marks):
        start = m.end()
        if i + 1 < len(marks):
            text = notes[start:marks[i + 1].start()]
        else:
            # last label: stop at the first full stop outside brackets
            depth, end = 0, len(notes)
            for j in range(start, len(notes)):
                ch = notes[j]
                depth += ch == "("
                depth -= ch == ")"
                if ch == "." and depth == 0 and (j + 1 == len(notes) or notes[j + 1] == " "):
                    end = j
                    break
            text = notes[start:end]
        labels[int(m.group(1))] = text.strip().rstrip(".").strip()
    return labels


def main():
    data = pd.read_csv(ROOT / "data" / "analytic_cohort.csv")
    dic = pd.read_csv(ROOT / "data" / "data_dictionary.csv")
    assert len(dic) == 305 and dic["column"].is_unique
    n_people = len(data)

    columns, groups = {}, {}
    for _, row in dic.iterrows():
        name = row["column"]
        s = data[name]
        units = None if pd.isna(row["units"]) else str(row["units"])
        n_valid = int(s.notna().sum())
        vals = s.dropna()
        is_cat = units in CATEGORICAL_UNITS or vals.nunique() <= MAX_UNIQUE_CATEGORICAL

        entry = {"group": row["group"], "desc": str(row["description"]).strip(),
                 "units": units, "n": n_valid, "missing": n_people - n_valid}

        if is_cat:
            if name in MANUAL_LABELS:
                labels = MANUAL_LABELS[name]
            elif units == "True/False":
                labels = {False: "False", True: "True"}
            else:
                labels = parse_code_labels(row["notes"])
            counts = vals.value_counts()
            cats = []
            for value in sorted(counts.index, key=lambda v: (str(type(v)), v)):
                key = value
                if isinstance(value, (np.floating, float)) and float(value).is_integer():
                    key = int(value)
                cats.append({"label": labels.get(key, str(key)), "count": int(counts[value])})
            if entry["missing"]:
                cats.append({"label": "Missing", "count": entry["missing"], "missing": True})
            entry.update(kind="cat", categories=cats)
        else:
            vals = vals.astype(float)
            lo, hi = float(vals.min()), float(vals.max())
            counts, _ = np.histogram(vals, bins=BINS, range=(lo, hi) if hi > lo else (lo - 0.5, hi + 0.5))
            entry.update(kind="num", mean=sig(vals.mean()), min=sig(lo), max=sig(hi),
                         unique=int(vals.nunique()), hist={"lo": sig(lo), "hi": sig(hi), "counts": counts.tolist()})
        columns[name] = entry
        groups.setdefault(row["group"], []).append(name)

    # People removed at each step
    cascade = pd.read_csv(ROOT / "data" / "exclusion_cascade.csv")
    start = int(cascade.loc[0, "remaining"] + cascade.loc[0, "removed"])
    funnel = [{"label": FUNNEL_LABELS[0], "removed": None, "remaining": start}]
    for label, (_, r) in zip(FUNNEL_LABELS[1:], cascade.iterrows()):
        funnel.append({"label": label, "removed": int(r["removed"]), "remaining": int(r["remaining"])})
    assert funnel[0]["remaining"] == 9254 and funnel[-1]["remaining"] == n_people == 3286
    assert all(a["remaining"] - b["removed"] == b["remaining"] for a, b in zip(funnel, funnel[1:]))

    out = {
        "people": n_people,
        "groups": [{"name": g, "columns": cols} for g, cols in groups.items()],
        "columns": columns,
        "funnel": funnel,
    }
    assert sum(len(g["columns"]) for g in out["groups"]) == 305

    dest = ROOT / "assets" / "columns.js"
    dest.parent.mkdir(exist_ok=True)
    dest.write_text("// Generated by scripts/build_overview_data.py. Do not edit by hand.\n"
                    "window.NHANES = " + json.dumps(out, separators=(",", ":")) + ";\n")
    kinds = pd.Series([c["kind"] for c in columns.values()]).value_counts().to_dict()
    print(f"wrote {dest.relative_to(ROOT)}  ({dest.stat().st_size / 1e3:.0f} KB): "
          f"{len(columns)} columns, {len(out['groups'])} groups, {kinds}")


if __name__ == "__main__":
    main()
