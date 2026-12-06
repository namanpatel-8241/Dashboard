"""Precomputes the numbers for the static-plot sections (heatmap, VIF, PCA, clustering).
Mirrors scripts/02_eda.ipynb. Run from repo root:  python scripts/build_eda_extra.py
Writes assets/eda_extra.js (window.NHANES_EXTRA = {...})."""
import json, sys, numpy as np, pandas as pd
from itertools import combinations
from scipy.cluster.hierarchy import linkage, leaves_list
from scipy.spatial.distance import squareform
from statsmodels.stats.outliers_influence import variance_inflation_factor
from sklearn.preprocessing import StandardScaler, FunctionTransformer
from sklearn.pipeline import make_pipeline
from sklearn.decomposition import PCA
from sklearn.cluster import KMeans
sys.path.insert(0, "scripts")
import features

SEED = 6021
df = pd.read_csv("data/analytic_cohort.csv")
p1k = [c for c in df.columns if c.endswith("_P1K")]
df = features.add_derived(df)
POOL = features.POOL
assert len(POOL) == 83
POOL_COLS = [f + "_P1K" for f in POOL]
r = lambda x, n=3: round(float(x), n)

def feature_group(f):
    if f.startswith("FL_"): return "Flavonoid"
    if f == "LEGUMES" or f.startswith(("F_", "V_", "G_", "PF_", "D_")) or f in ("OILS", "SOLID_FATS", "ADD_SUGARS", "A_DRINKS"): return "Food group"
    return "Nutrient"
G = {f: feature_group(f) for f in POOL}
assert [sum(g == k for g in G.values()) for k in ("Nutrient", "Food group", "Flavonoid")] == [46, 27, 10]

# 1. cohesion of groups
sp_full = df[p1k].corr(method="spearman"); sp_full.index = sp_full.columns = [c[:-4] for c in p1k]
groups = {
 "Isoflavones": ["FL_DAIDZN","FL_GNSTEIN","FL_GLYCTEIN"],
 "Anthocyanidins": ["FL_CYAD","FL_PETUNIDIN","FL_DELPH","FL_MALVIDIN","FL_PELARGON","FL_PEONIDIN"],
 "Flavan-3-ols": ["FL_CATECHIN","FL_EPICATEGC","FL_EPICATEC","FL_EPICATECG3","FL_EGCG","FL_THEAFLAV","FL_THEARUBIG","FL_THEAFLAV33DG","FL_THEAFLAV3PG","FL_THEAFLAV3G","FL_GALCATEGC"],
 "Flavanones": ["FL_ERIODICT","FL_HESPT","FL_NARING"],
 "Flavones": ["FL_APIGEN","FL_LUTEOL"],
 "Flavonols": ["FL_ISORHAM","FL_KAEMF","FL_MYRIC","FL_QUERCE"],
 "Saturated FAs": ["S040","S060","S080","S100","S120","S140","S160","S180"],
 "Monounsaturated FAs": ["M161","M181","M201","M221"],
 "Polyunsaturated FAs": ["P182","P183","P184","P204","P205","P225","P226"],
 "Vitamin A": ["RET","BCAR","ACAR","CRYP"],
 "Folate": ["FF","FA"],
 "Fruit": ["F_CITMLB","F_OTHER","F_JUICE"],
 "Vegetables": ["V_DRKGR","V_REDOR_TOTAL","V_STARCHY_TOTAL","V_OTHER"],
 "Grains": ["G_WHOLE","G_REFINED"],
 "Dairy": ["D_MILK","D_YOGURT","D_CHEESE"],
 "Meat/poultry/seafood": ["PF_MEAT","PF_CUREDMEAT","PF_ORGAN","PF_POULT","PF_SEAFD_HI","PF_SEAFD_LOW"],
}
def offdiag(cols):
    m = sp_full.loc[cols, cols].values
    return abs(m[~np.eye(len(cols), dtype=bool)]).mean()
coh = sorted(({"g": g, "v": r(offdiag(c)), "n": len(c)} for g, c in groups.items()), key=lambda d: -d["v"])

# 2. Spearman heatmap of the 83 predictors (group order, clustered inside each group)
sp = df[POOL_COLS].corr(method="spearman"); sp.index = sp.columns = POOL
order = []
for g in ("Nutrient", "Food group", "Flavonoid"):
    names = [f for f in POOL if G[f] == g]
    sub = sp.loc[names, names]
    o = leaves_list(linkage(squareform(1 - sub.abs().values, checks=False), method="average"))
    order += [names[i] for i in o]
M = sp.loc[order, order].values
heat = {"names": order, "groups": [G[f] for f in order], "rho": [[int(round(v * 100)) for v in row] for row in M]}

# 3. VIF
X = np.log1p(df[POOL_COLS]).dropna(); Xc = np.column_stack([np.ones(len(X)), X.values])
vif = pd.Series([variance_inflation_factor(Xc, i + 1) for i in range(len(POOL))], index=POOL).sort_values(ascending=False)
edges = np.logspace(0, np.log10(vif.max() * 1.1), 30); cnt, _ = np.histogram(vif.values, bins=edges)
vif_out = {"all": [{"f": f, "v": r(v, 2)} for f, v in vif.items()], "edges": [r(e, 4) for e in edges], "counts": cnt.tolist()}

# 4. PCA on the log1p standardised pool (all 3,286 people)
Zp = StandardScaler().fit_transform(np.log1p(df[POOL_COLS]))
pca = PCA(random_state=SEED).fit(Zp); var = pca.explained_variance_ratio_ * 100
load = pd.DataFrame(pca.components_[:2].T, index=POOL, columns=["PC1", "PC2"])
if load.loc["FIBE", "PC1"] < 0: sign1 = -1
else: sign1 = 1
def top(pc, sign=1):
    s = (load[pc] * sign).sort_values()
    return {"pos": [[f, r(v, 2)] for f, v in s[::-1][:6].items()], "neg": [[f, r(v, 2)] for f, v in s[:6].items()]}
pcs = {"var": [r(v, 3) for v in var], "PC1": top("PC1", sign1), "PC2": top("PC2")}

# 5. Diet quality
q = pd.Series(Zp @ pca.components_[0], index=df.index)
if pca.components_[0][POOL.index("FIBE")] < 0: q = -q
q = (q - q.mean()) / q.std()
sex = df["RIAGENDR"].map({1: "Male", 2: "Female"})
bands = pd.cut(df["RIDAGEYR"], np.arange(20, 85, 5), right=False)
EDU = {1: "< 9th grade", 2: "9–11th grade", 3: "High school / GED", 4: "Some college / AA", 5: "College graduate+"}
edu = df["DMDEDUC2"].map(EDU); edu = pd.Categorical(edu, categories=list(EDU.values()))
edu = pd.Series(edu, index=df.index)
dq = {"age": {}, "edu": {}, "edu_levels": list(EDU.values())}
for s in ("Male", "Female"):
    m = sex == s
    a = q[m].groupby(bands[m], observed=True).mean()
    dq["age"][s] = [[b.left + 2.5, r(v)] for b, v in a.items()]
    e = q[m].groupby(edu[m], observed=False).mean().reindex(list(EDU.values()))
    dq["edu"][s] = [r(v) for v in e.values]

# 6. Clustering (people with WtHR, same seed/order as the modelling notebook)
dw = df[df["WHTR"].notna()].reset_index(drop=True)
Xd = make_pipeline(FunctionTransformer(np.log1p), StandardScaler()).fit_transform(dw[POOL_COLS])
total = Xd.shape[0] * Xd.shape[1]
elbow = [{"k": 1, "v": 100.0}]
for k in range(2, 9):
    best = min((KMeans(k, init="k-means++", n_init=10, random_state=SEED + s).fit(Xd) for s in range(10)), key=lambda f: f.inertia_)
    elbow.append({"k": k, "v": r(best.inertia_ / total * 100, 2)})
km = KMeans(3, init="k-means++", n_init=100, random_state=SEED).fit(Xd)
cent = pd.DataFrame(km.cluster_centers_, columns=POOL); lab = km.labels_
sizes = np.bincount(lab).tolist()
# label clusters by what they are (cluster ids are arbitrary): plant = highest FIBE, animal = highest VB12, SAD = rest
plant = int(cent["FIBE"].idxmax()); animal = int(cent["VB12"].idxmax()); sad = ({0, 1, 2} - {plant, animal}).pop()
remap = {sad: 0, plant: 1, animal: 2}
lab = np.array([remap[l] for l in lab]); cent = cent.loc[[sad, plant, animal]].reset_index(drop=True)
sizes = np.bincount(lab).tolist()
pc2 = PCA(n_components=2, random_state=SEED).fit(Xd); P = pc2.transform(Xd); C = pc2.transform(cent.to_numpy()); ev = pc2.explained_variance_ratio_ * 100
HEAT = {
 "Plant foods": ["V_DRKGR","F_OTHER","F_CITMLB","PF_NUTSDS","G_WHOLE","LEGUMES","PF_SOY"],
 "Plant nutrients": ["FIBE","POTA"],
 "Neither": ["OILS","V_STARCHY_POTATO","G_REFINED","ADD_SUGARS","A_DRINKS","SOLID_FATS"],
 "Animal nutrients": ["SFAT","PROT","VD","VB12"],
 "Animal foods": ["D_YOGURT","PF_SEAFD_HI","PF_POULT","D_CHEESE","PF_CUREDMEAT","PF_MEAT","PF_EGGS","D_MILK"],
}
cl = {"n": len(Xd), "sizes": sizes, "ev": [r(e, 1) for e in ev],
      "pts": [[r(a, 2), r(b, 2), int(c)] for (a, b), c in zip(P, lab)],
      "cent": [[r(a, 2), r(b, 2)] for a, b in C],
      "heat": [{"block": b, "rows": [[f] + [r(cent.loc[c, f], 2) for c in range(3)] for f in fs]} for b, fs in HEAT.items()]}
out = {"cohesion": coh, "heat": heat, "vif": vif_out, "pca": pcs, "dq": dq, "elbow": elbow, "clusters": cl}
open("assets/eda_extra.js", "w").write("window.NHANES_EXTRA = " + json.dumps(out, separators=(",", ":"), ensure_ascii=False) + ";\n")
print("ok", sizes, [e["v"] for e in elbow], vif.head(3).round(1).to_dict(), pcs["var"][:2], ev, coh[:5])
