# 3. Data Introduction

This file covers the three kinds of variables in the model: the **controls**, the **dietary predictors** (from 277 down to 83), and the **outcome**, waist-to-height ratio (WtHR).

## Controls

Many factors beyond diet contribute to the outcome. These include age, socioeconomic class, race, gender, and activity level. Our model includes covariates that attempt to control for these factors.

- Otherwise, the model may wrongly attribute signal to predictors that align with these external factors. This will bias coefficients and mislead us about the informational capacity of certain predictors.
- Is the effectiveness of a predictor because it is tracking demographics, or is it inherently important?
- Conceptually, incorporating covariates models typical user interaction with a label. A label is not read in a vacuum; instead, users perform a sort of calculus that factors in their own demographic risk levels as well as the label.
- So the effectiveness of a label's dietary representation should be evaluated on the information it carries about health beyond (and in supplement of) demographic factors. If it just provides redundant information that tracks demographics, then it isn't very useful.

### Categorical controls

| Control | Levels |
|---|---|
| **Sex** | Male, Female |
| **Race/Ethnicity** | Mex-American, Hispanic, White, Black, Asian, Multi-Racial |
| **Education** | < 9th grade, 9th-11th grade, high school/GED, College, college grad |
| **Food Security** | Full, Marginal, Low, Very Low |
| **Smoking** | Never, Former, Current |

### Continuous controls

| Control | Description | Missing values |
|---|---|---|
| **Age** | | |
| **Income-to-poverty ratio** | Family income divided by the federal poverty guideline for that family's size and state in that survey year. Ranges from 1 to 5 (capped at 5) | 388, likely missing not at random. A missing indicator was created, and missing values are handled with iterative imputation (see *Modeling Preparation*) |
| **Physical activity** | MET is the energy cost of an activity relative to sitting quietly (1 MET); activities are scaled (1 to 8) relative to this. Total activity in a week = sum(MET of activity x minutes) | 68, handled with iterative imputation |
| **Sedentary time** | How much time is spent sitting in a typical day | 17, handled with iterative imputation |

### Summary of the controls

- Continuous variables were discretized to compute Cramer's V (categorical analogue of correlation) and GVIF (analogue of VIF that accounts for dummies).
- **V:** most V scores fell below 0.2, though there is moderate association for income-education, food security-income, and race-education (all between 0.2 and 0.35). For these moderately associated groups, we should be cautious about interpreting coefficients.
- **GVIF:** 1.04 to 1.26, which sits below the typical threshold of 2.24. Controls are more or less independent of each other, so we keep all of them.
- MET minutes demonstrated significant skew (mean 4,125 and median 1440), which was largely corrected by a log1p transformation, leaving a symmetric unimodal cluster.
- However, 23.7% of the population did not record appreciable MET minutes. Adding an indicator variable allows the model to implicitly fit two different models for those with appreciable minutes and those without.
- Distributions of categorical variables are relatively in line with national averages, except for race. Hispanic, Black, and Asian populations are intentionally oversampled.

## Dietary Predictors

In the raw cohort data, there are **277** dietary predictors. For the feature selection model, we must narrow this down so that the output features are:

- **not redundant** (the model does not happen to select closely related predictors multiple times), and
- **practical** (the model does not choose some obscure nutrient that is really tracking a more general signal).

### Conceptual selection decisions

**Zeros data:** any predictors with more than 95% zero data are dropped.

**Densities vs. aggregates:** the 277 predictors include densities (nutrient per calorie) and aggregates (raw nutrient and calorie count). While aggregates faithfully mimic a label, there are many more practical benefits to using density (and calories as a control):

| Benefit | Why |
|---|---|
| **Less collinearity** | More of one nutrient total often means more food and therefore more of most other nutrients; densities remove this link |
| **Intuitive interpretation** | Coefficients are based solely around composition (a diet richer in X, holding calories constant) |
| **Works with the unsupervised section** | The clustering relies on densities (see *Clustering*); otherwise, people would largely group by total calories |
| **Precedent** | Has a strong precedent in epidemiology |

> **KEY:** We choose densities AND include calories as a fixed control for the selected model. Calories plausibly relate to waist-to-height ratio, meaning including them prevents omitted-variable bias AND simultaneously secures the density coefficient interpretations.

### Rule-based selection decisions

Across the dietary predictors, about four different relationships needed to be identified and handled:

| Relationship | Description | Rule |
|---|---|---|
| **Part-Whole** | An aggregate that is a sum of its components (Vitamin A = Carotenoids + Retinol). One predictor must be removed to prevent perfect multicollinearity. Thematically, choose either the aggregate or the parts. *Heuristic:* keep the parts if they can move freely from one another; otherwise, they are roughly tracking the same signal | If the mean absolute pairwise correlation in a block of parts is > 0.6, collapse into the aggregate. 0.6 is an empirical rule observed from the correlation data; aggregate groups form two groups |
| **Implicit Part-Whole** | Components of one biochemical class from a shared source, making them jointly redundant, but no aggregate group exists in the data to capture this redundancy | Use VIF (generalized correlation) to identify items with VIF > 10, and handle on a case-by-case basis by examining the correlation block |
| **Duplicates** | Same quantity recorded twice (correlation almost 1), e.g., ALCO vs. A_Drinks | Drop one |
| **Overlapping Measurements** | Different quantities from shared foods, where neither is a sum of the other, e.g., Lycopene vs. Red vegetables | Keep both. Their signal overlaps, but they each package additional signal, and the model will choose if this combination of packaging is more important than the other combination |

> **DO NOT PRODUCE NEW CATEGORIES!** The whole point of this assessment is to work using the provided labels (or possibly engineered ones if they are already well-known). We do not want to Frankenstein predictors.

**Energy identity:** `4 * PROT + 4 * CARB + 9 * FAT + 7 * ALCO = 1000`

- **Rule:** drop CARB.
- CARB can nearly be recovered by (added sugars + natural sugars + fiber + starch), but starch isn't in the model, so neither is recoverable.
- Some level of collinearity will remain. Interpretation of these coefficients will depend on what features are kept by selection (see *Outcomes*).

### From 277 predictors to 83

| Step | What happened |
|---|---|
| **Sparsity** | Organ meat was 95% missing, so it was removed |
| **Part-Whole: collapsed** | Isoflavones, saturated fatty acids, anthocyanidins, flavanones |
| **Part-Whole: retained** | Monounsaturated FAs, polyunsaturated FAs, Vitamin A, fruit, vegetables, dairy, meat/poultry/seafood, folate, and grains as their individual sub-groups |
| **Implicit: P205, P225, P226** | After handling the above relationships, VIF of P226 (20.2) remained exceptionally high. Isolating related molecules (P205, P225, P226) showed that their average pairwise correlations round down to 0.59 (just below the 0.6 threshold). Still, the decision was made to collapse them into a single aggregate column. Had the implicit aggregate existed, it would have belonged to the removed cluster and would have informed our criteria |
| **Implicit: sugar** | VIF of sugar remained quite high (12.3), even with CARB removed. Part of the reason is that sugar is implicitly an aggregate of added sugar (in the data) and natural sugar (not in the data). Pairwise correlations suggest that added sugar and natural sugar are weakly correlated (-0.28), so sugar was collapsed into added and natural |
| **Duplicates** | V_LEGUMES and PF_LEGUMES are scalar multiples; A_Drinks and ALCO are scalar multiples |
| **Energy identity** | CARB dropped |

### Final feature set

**83 predictors = 46 FNDDS nutrients + 27 FPED food groups + 10 flavonoids**

Some moderate VIF remains (2 exceed), but much of this VIF can be explained by common dietary patterns:

| Features | VIF | Where it comes from |
|---|---|---|
| **Protein** (similar: Cholesterol) | 13.5 | Mostly animal products (R² of 0.86 just from animal products) |
| **Potassium, Magnesium, Fiber** | 5-10 | Mostly plant foods |

While we could possibly remove these columns to lower VIFs, we are at risk of eliminating true dietary signal.

## Outcome: Waist-to-Height Ratio (WtHR)

### Why WtHR?

- WtHR is a conservative predictor in the sense that it is a narrow representation of health (largely tracks just obesity) where diet undeniably plays an outsized role.
- We can get predictive results at the expense of the scope of our health outcomes.

### Why not BMI?

- In the modern day, BMI is relied upon less and less due to changing body standards that defy it.
- Think, for instance, of the fitness movement, which has led to people generally carrying more muscle than they previously had; this distorts BMI measurements, which can frequently label professional athletes as obese.
- Waist is a little more robust to this.

### Why not raw waist size?

- In general, we would expect taller people to have larger waists, so we need to account for this.
- Dividing by height makes the average adult range roughly monotonic.
- Waist-to-height ratio is also unitless if both height and waist circumference are measured in cm.

### What the WtHR data looks like

| Feature | Finding |
|---|---|
| **Distribution** | Unimodal, centered around 0.6, with a slightly larger tail (skew = 0.52, almost symmetric). We use untransformed values as a result |
| **Shape** | Makes sense: in general, there is a larger issue with obesity than scarcity |
| **vs. BMI** | Highly correlated with BMI (0.91), but not exactly (likely because of the populations described earlier) |
| **Missing values** | 90 total. They tend to come from older people (mean age 61.08 vs. 49.36) and slightly higher BMI (31.17 vs. 29.31). This is consistent with the fact that these measurements may be harder for older, high-BMI people. Because it is such a small population, we drop it from the analysis |
| **By race** | Asians tend to have the smallest WtHR (by a significant margin) |
| **By sex** | Women have slightly higher WtHR, but the distribution is a bit more variable |

### Other details

- For continuity and comparison's sake, we use the same cohort and folds as HbA1c, even though they were originally stratified for HbA1c.
- We will ensure before analysis that the distribution of WtHR in the folds seems relatively similar.
