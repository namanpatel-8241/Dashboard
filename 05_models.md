# 5. Models

Our project revolves around six conceptual models, and these models may then be implemented using various concrete models (OLS, ridge). The outcome for all of them is **WtHR**.

| # | Model | Formula | Role |
|---|---|---|---|
| 1 | **Lower Bound Baseline (B0)** | WtHR ~ Controls (minus calories) | Floor for the predictive capacity of dietary input |
| 2 | **Upper Bound Baseline (B1)** | WtHR ~ Controls + calories + all 83 dietary features | Ceiling for the predictive capacity of contemporary dietary input |
| 3 | **FDA label** | WtHR ~ Controls + Calories + 13 label nutrients | Faithfully represents food as the FDA does |
| 4 | **"Apple a Day" heuristic** (all discursive) | WtHR ~ Controls + Calories + Groups | Sells out for discursive optimality |
| 5 | **Lasso-selected** (all predictive) | WtHR ~ Controls + Calories + 13 lasso-selected features | Sells out for predictive optimality |
| 6 | **Trade-off frontier, knee model** | WtHR ~ Controls + Calories + 13 features selected by a weighted lasso | Explores the space between models 4 and 5 |

## Model 1: Lower Bound Baseline (B0)

`WtHR ~ Controls (minus calories)`

- Provides a floor for the predictive capacity of dietary input.
- Without this baseline model, it is hard to say how much predictive capacity dietary input is really adding beyond demographic details.
- This doesn't answer our central question, but it positions the importance of diet in the broader landscape of health.

## Model 2: Upper Bound Baseline (B1)

`WtHR ~ Controls + calories + all 83 dietary features`

- Provides a ceiling for the predictive capacity of contemporary dietary input.
- This model (in tandem with B0) provides an intuitive definition for the predictive potential of modern diet representations: **Predictive Potential of Modern Diet Representations = Performance_B1 - Performance_B0**.
- If the gap between these two performances is narrow, then this suggests modern diet representation is not all that helpful for predicting health outcomes. In this case, there are some natural extensions:
  - Does dietary input inherently matter way less than we have been convinced?
  - Or is it that the current collection of publicly available descriptors for food is inadequate? Our project works within these descriptors, so this is a possible extension.

## Model 3: FDA label

`WtHR ~ Controls + Calories + 13 label nutrients`

Total Fat, Saturated Fat, Cholesterol, Sodium, Carbohydrates, Fiber, Sugar, Added Sugars, Protein, Vitamin D, Calcium, Iron, and Potassium.

- These are the 13 label nutrients mandated by the FDA on every single product. Companies are able to add additional descriptors if they so desire (often companies serving healthy-eater demographics will add more as a strategic form of marketing), but these are exceptions.
- The point of this model is to faithfully represent food as the FDA does.
- As mentioned earlier, we are using densities, not aggregates, so we cannot exactly model the label.
- Redundancy in predictors (such as the fact that calories are directly related to the macromolecules through the energy identity) is not introduced by us but inherent to the label. It will complicate coefficient interpretation but not hinder prediction.

## Model 4: "Apple a Day" Heuristic (all discursive)

`WtHR ~ Controls + Calories + Groups`

Servings of Vegetables, Servings of Whole Grains, Servings of Refined Grains, Servings of Added Sugars, Servings of Whole Fruits, Servings of Dark Green Vegetables, Servings of Legumes, Servings of Nuts and Seeds, Servings of Red Meat, Servings of Cured Meat, Servings of Yogurt, Servings of Seafood (high omega-3), Servings of Oils

- There will be some small dependency between predictors, which may partially complicate coefficients but not prediction.
- This model is supposed to read like an extension of the "apple a day keeps a doctor away" saying, but generalized to most food groups.
- You can think of this model as selling out for discursive optimality by taking intuitive labels that are harder to gamify and encourage a more holistic understanding of food.

## Model 5: Lasso-selected (all predictive)

`WtHR ~ Controls + Calories + 13 lasso-selected features`

**The problem.** We want to include pre-selected controls to limit confounding, but how do we run lasso where we guarantee these controls?

- If we run lasso with controls included, then our dietary predictors compete with our controls, which is not the intended behavior. We want all of our controls in the model.
- If we instead omit controls and just perform lasso on the dietary predictors, then important dietary predictors may be predictive because they capture the signal of the controls, which is also not the intended behavior.
- Instead, we want to pick dietary predictors AFTER the controls have been accounted for.

**Procedure.** To achieve this behavior using lasso, we perform a standard residualization process:

| Step | What we do | Why |
|---|---|---|
| **1. Residualization** | Regress WtHR, and separately each of the 83 dietary features, on the controls and calories; keep the residuals | All that is left of the outcome and variables is information not explained by the controls. If features are predictive of these residuals, it is not because they contain redundant information in the controls. Controls are effectively in the model without competing for the 13-feature selection space |
| **2. Selection** | Run the lasso on the outcome and predictor residuals, lowering the penalty until exactly 13 features remain | Per the Frisch-Waugh-Lovell theorem, this is equivalent to running a lasso on diet and controls, with controls being unpenalized. This is in some sense highly conservative: any signal that is carried by both controls and a dietary feature will be awarded to the controls. So for a feature to be selected, it must carry novel information that cannot be recovered by controls |
| **3. Refit** | Fit WtHR ~ Controls + Calories + the 13 selected features with ridge, on the original (not residualized) variables | Lasso ONLY chooses features |

You can think of this model as selling out for predictive optimality by taking the best 13 features, regardless of their cohesion, their complexity, or their related discursive ramifications.

## Model 6: Trade-off Frontier, knee model

`WtHR ~ Controls + Calories + 13 features selected by a weighted lasso`

Models 4 and 5 sell out for one kind of optimality, but Model 6 explores the space between them.

### Discursive Complexity Schema

Before any outcome model is run, the 83 predictors are assigned a discursive cost using a fixed rubric (fixed in advance and applied mechanically):

| Cost | Meaning | Examples |
|---|---|---|
| **0** | A food people can recognize and buy | Whole fruit, nuts, yogurt |
| **1** | A food category that needs a short explanation, OR a compound that is a household name | Refined grains, whole grains, oils; caffeine, omega-3s |
| **2** | A nutrient already familiar from the current label | Fiber, sodium, saturated fat, added sugars |
| **3** | A nutrient not on the label | Magnesium, choline |
| **4** | Compounds | Fatty acids, flavonoids |

### Procedure

Same three steps as Model 5 (residualize, select, refit), except step 2 uses a weighted penalty:

`Penalty = λ Σ wᵢ |βᵢ| = λ Σ (1 + γ·cᵢ) |βᵢ| = λ Σ (|βᵢ| + γ·cᵢ·|βᵢ|)`

- Conceptually, it is the standard lasso penalty term but weighted by a factor that increases the effective penalty for more discursively complicated predictors.
- **γ = 0:** pure prediction (Model 5).
- **γ large:** complex features become expensive, and the model becomes increasingly recognizable and holistic (like Model 4).
- Repeat the three-step procedure over a range of γ values.

### Output

For each γ:

- **Informative performance:** out-of-fold MSE.
- **Discursive cost:** total cost of the 13 selected features.

Retain only non-dominated points and plot them (discursive cost on the x-axis, informative performance on the y-axis). Place the FDA label, heuristic, and feature-selected models on the same plot.

### Reading the frontier

| What to look at | What it tells us |
|---|---|
| **FDA and heuristic** | If the label sits inside the frontier, there exists a different 13-item label that is both more informative and more discursive |
| **Shape** | How fast predictive performance falls as labels get simpler. Steepness (approximate derivatives) suggests the rate of exchange between predictability and simplicity |
| **Knee** | Where the curve shifts from flat to steep. Intuitively, a natural candidate for a label because additional prediction comes at a steep cost of complexity |
| **Swaps** | Which feature leaves and which enters between consecutive frontier points. Shows predictive substitutes and possible recommendations for replacements |

### Caveat

Since the knee is picked based on the trade-off of out-of-sample performance and discursive complexity, taking the out-of-sample performance of the selected model will be systematically optimistic. To get a more accurate assessment of model performance, we run a separate **nested CV**: gamma is chosen based on the inner portion of the CV, the model is trained on all of the training data, and it is evaluated on the outer held-out fold.
