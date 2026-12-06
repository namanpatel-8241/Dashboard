"""Build assets/columns.js, the data behind the Data Engineering and EDA tabs of the website.

Run from the repository root:

    python scripts/build_overview_data.py

It reads data/analytic_cohort.csv and data/data_dictionary.csv and writes one small JavaScript
file with, for each of the 307 documented columns:

* its group, description and units (from the data dictionary)
* whether it is categorical or numeric
* numeric columns: mean, minimum, maximum, number of unique values, percent zeros, a 30-bin histogram
  and (for non-negative columns) a 30-bin histogram of log(1 + x)
* categorical columns: the count of people in each category (with labels from the dictionary)

It also stores the "people removed at each step" numbers used by the funnel chart and the pre-computed
summaries behind the two WtHR plots in the EDA tab (average WtHR by continuous control, box plots by
categorical control, each optionally split by a second categorical control).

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

# Display names that differ from the column name in the file (the file spells it WHTR)
DISPLAY_LABEL = {"WHTR": "WtHR"}

# ---- EDA plots: WtHR by a control, optionally split by a second (categorical) control ----
PLOT_Y = "WHTR"
REFERENCE = 0.5            # commonly used healthy cut-off for WtHR
SMALL_GROUP = 30           # groups below this size get a warning in the dashboard
N_LINE_BINS = 8
SPECIAL_SHARE = 0.05       # a value (e.g. 0, or a top-code) holding more than 5% of people gets its own bin
AGE_GROUPS = [(20, 39, "20–39"), (40, 59, "40–59"), (60, 200, "60+")]
# key, title, level labels in display order
CAT_SPECS = [
    ("RIAGENDR", "Sex", {1: "Male", 2: "Female"}),
    ("RIDRETH3", "Race / ethnicity", {1: "Mexican American", 2: "Other Hispanic", 3: "NH White",
                                      4: "NH Black", 6: "NH Asian", 7: "Other / multiracial"}),
    ("DMDEDUC2", "Education", {1: "Below 9th grade", 2: "9th–11th grade", 3: "High school / GED",
                               4: "Some college", 5: "College graduate+"}),
    ("FSDHH", "Food security", {1: "Full", 2: "Marginal", 3: "Low", 4: "Very low"}),
    ("SMOKING", "Smoking", {"never": "Never", "former": "Former", "current": "Current"}),
    ("AGEG", "Age group", {g[2]: g[2] for g in AGE_GROUPS}),
]
# key, title, unit shown on the axis
LINE_SPECS = [
    ("RIDAGEYR", "Age", "years"),
    ("INDFMPIR", "Income-to-poverty ratio", "ratio"),
    ("MET_MIN_WK", "Physical activity", "MET-min/week"),
    ("SED_MIN", "Sedentary time", "min/day"),
]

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


def gnum(v):
    return float(f"{float(v):.4g}")


def box_stats(vals):
    """Tukey box plot numbers for one group of WtHR values."""
    v = np.sort(np.asarray(vals, dtype=float))
    q1, med, q3 = np.percentile(v, [25, 50, 75])
    iqr = q3 - q1
    inside = v[(v >= q1 - 1.5 * iqr) & (v <= q3 + 1.5 * iqr)]
    out = v[(v < q1 - 1.5 * iqr) | (v > q3 + 1.5 * iqr)]
    return {"n": int(len(v)), "q1": gnum(q1), "med": gnum(med), "q3": gnum(q3),
            "lo": gnum(inside.min()), "hi": gnum(inside.max()), "out": [gnum(o) for o in out]}


def num_label(v):
    """1.12e+03 -> 1,120; small numbers keep three significant digits."""
    return f"{v:,.0f}" if abs(v) >= 100 else f"{v:.3g}"


def line_bins(x):
    """Bins for a continuous control: fixed 5-year bands for age, otherwise ~8 equal-sized groups of people,
    with a value that holds more than 5% of people (0 minutes of activity, a top-coded income) as its own bin."""
    x = x.dropna()
    if x.name == "RIDAGEYR":
        edges = list(range(20, 80, 5))
        bins = [(a, a + 5, False) for a in edges] + [(80, 80, True)]
        labels = [f"{a}–{b - 1}" for a, b, _ in bins[:-1]] + ["80+"]
    else:
        lo_special = x.min() if (x == x.min()).mean() > SPECIAL_SHARE else None
        hi_special = x.max() if (x == x.max()).mean() > SPECIAL_SHARE else None
        inner = x[(x != lo_special) & (x != hi_special)] if (lo_special is not None or hi_special is not None) else x
        n_inner = N_LINE_BINS - (lo_special is not None) - (hi_special is not None)
        cuts = np.unique(np.quantile(inner, np.linspace(0, 1, n_inner + 1)))
        bins, labels = [], []
        if lo_special is not None:
            bins.append((lo_special, lo_special, True)); labels.append(f"{lo_special:g} (none)" if x.name == "MET_MIN_WK" else f"{lo_special:g}")
        for i in range(len(cuts) - 1):
            last = i == len(cuts) - 2
            bins.append((cuts[i], cuts[i + 1], last))
            labels.append(f"{num_label(cuts[i])}–{num_label(cuts[i + 1])}")
        if hi_special is not None:
            bins.append((hi_special, hi_special, True)); labels.append(f"{hi_special:g} (top-coded)")
    # a bin is [lo, hi) except the last of each run, which is closed; special single-value bins are exact
    def member(v):
        idx = np.full(len(v), -1)
        for i, (a, b, closed) in enumerate(bins):
            m = (v >= a) & ((v <= b) if closed else (v < b))
            idx[m & (idx < 0)] = i
        return idx
    return bins, labels, member


def build_plots(data):
    d = data.copy()
    d["AGEG"] = np.select([d["RIDAGEYR"].between(a, b) for a, b, _ in AGE_GROUPS], [g[2] for g in AGE_GROUPS], None)
    d["AGEG"] = d["AGEG"].where(d["RIDAGEYR"].notna())
    y = d[PLOT_Y]
    cats = {}
    for key, title, lab in CAT_SPECS:
        s = d[key]
        d["_" + key] = s.map(lab)
        cats[key] = {"title": title, "levels": list(lab.values())}
    plots = {"y": "WtHR", "ref": REFERENCE, "small": SMALL_GROUP, "people": int(len(d)),
             "n_y": int(y.notna().sum()), "cats": cats, "line": {}, "box": {}}

    def level_masks(split):
        if split == "none":
            return [("All people", pd.Series(True, index=d.index))]
        return [(lv, d["_" + split] == lv) for lv in cats[split]["levels"]]

    # line plots
    for key, title, unit in LINE_SPECS:
        x = d[key]
        bins, labels, member = line_bins(x)
        valid_x = x.notna()
        bin_idx = pd.Series(-1, index=d.index)
        bin_idx[valid_x] = member(x[valid_x].to_numpy())
        centres = [gnum(x[valid_x & (bin_idx == i)].median()) for i in range(len(bins))]
        entry = {"title": title, "unit": unit, "bins": [{"label": l, "x": c} for l, c in zip(labels, centres)], "splits": {}}
        for split in ["none"] + [k for k, _, _ in CAT_SPECS if not (key == "RIDAGEYR" and k == "AGEG")]:
            levels, used = [], 0
            ok_all = y.notna() & valid_x & ((d["_" + split].notna()) if split != "none" else True)
            used = int(ok_all.sum())
            for lv, mask in level_masks(split):
                pts = []
                for i in range(len(bins)):
                    v = y[ok_all & mask & (bin_idx == i)]
                    if len(v):
                        q1, q3 = np.percentile(v, [25, 75])
                        pts.append({"i": i, "n": int(len(v)), "mean": gnum(v.mean()), "q1": gnum(q1), "q3": gnum(q3)})
                if pts:
                    levels.append({"label": lv, "points": pts})
            entry["splits"][split] = {"used": used, "levels": levels}
        plots["line"][key] = entry

    # box plots
    for key, title, lab in CAT_SPECS:
        entry = {"title": title, "splits": {}}
        for split in ["none"] + [k for k, _, _ in CAT_SPECS if k != key]:
            ok_all = y.notna() & d["_" + key].notna() & ((d["_" + split].notna()) if split != "none" else True)
            cats_out = []
            for cl in cats[key]["levels"]:
                groups = []
                for lv, mask in level_masks(split):
                    v = y[ok_all & mask & (d["_" + key] == cl)]
                    if len(v):
                        groups.append(dict(level=lv, **box_stats(v)))
                if groups:
                    cats_out.append({"label": cl, "groups": groups})
            entry["splits"][split] = {"used": int(ok_all.sum()), "cats": cats_out}
        plots["box"][key] = entry
    return plots


def main():
    data = pd.read_csv(ROOT / "data" / "analytic_cohort.csv")
    dic = pd.read_csv(ROOT / "data" / "data_dictionary.csv")
    assert len(dic) == 307 and dic["column"].is_unique and set(dic["column"]) == set(data.columns)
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
        if name in DISPLAY_LABEL:
            entry["label"] = DISPLAY_LABEL[name]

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
                         unique=int(vals.nunique()), zeros=round(float((vals == 0).mean() * 100), 1),
                         hist={"lo": sig(lo), "hi": sig(hi), "counts": counts.tolist()})
            if lo >= 0 and hi > lo:
                # log(1 + x) histogram for the log toggle; bin edges are in log units, the page converts back
                lv = np.log1p(vals)
                lc, _ = np.histogram(lv, bins=BINS, range=(float(lv.min()), float(lv.max())))
                entry["hist_log"] = {"lo": sig(lv.min()), "hi": sig(lv.max()), "counts": lc.tolist()}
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
        "plots": build_plots(data),
    }
    assert sum(len(g["columns"]) for g in out["groups"]) == 307

    dest = ROOT / "assets" / "columns.js"
    dest.parent.mkdir(exist_ok=True)
    dest.write_text("// Generated by scripts/build_overview_data.py. Do not edit by hand.\n"
                    "window.NHANES = " + json.dumps(out, separators=(",", ":")) + ";\n")
    kinds = pd.Series([c["kind"] for c in columns.values()]).value_counts().to_dict()
    print(f"wrote {dest.relative_to(ROOT)}  ({dest.stat().st_size / 1e3:.0f} KB): "
          f"{len(columns)} columns, {len(out['groups'])} groups, {kinds}")


if __name__ == "__main__":
    main()
