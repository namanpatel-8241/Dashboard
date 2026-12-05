# 6. Analysis

This file covers four pieces of analysis: the preliminary check (for HbA1c and WtHR), the optimal feature count, the frontier trade-off, and the method for the conditional analysis of label performance. After the preliminary check, the rest of the analysis is on the WtHR outcome.

## Preliminary Check: Does the Outcome Have Enough Signal?

Before the full analysis, we check that the outcome has sufficient predictive capacity.

**Criteria: nested cross-validation using LassoCV**

For each held-out fold:

1. Perform a LassoCV on the training data, which allows the model to choose an optimal number of predictors based on validation.
2. Fit a Lasso with the specified number of predictors using all training data; test on the held-out fold.
3. Fit the baseline model on all the training data; test on the held-out fold.
4. For each held-out observation, there are two test errors (baseline and lasso). Take their paired difference.

Repeat for each held-out fold, producing a paired difference for every observation. Then compute a 95% bootstrap interval for the difference. If the bootstrap interval contains zero, the performance is deemed statistically insignificant.

**Justification for the criteria**

- Conceptually, we can think of a LassoCV as allowing the model to choose both the optimal quantity and the predictors.
- If, even under these conditions, the diet features still do not produce a significant difference in predictive performance, then there is not enough health signal contained in the dietary predictors to predict the given outcome.
- As a soft criterion, we expect that the prediction saturation point is larger than 3. If this is not the case, then all signal travels through a very small number of predictors, which is not what we would expect if our predictors were actually capturing dietary trends, but what we would possibly expect if our predictors were capturing broader activity behaviors (example: fitness archetypes, etc.). We want to model diet!

### Preliminary Analysis: HbA1c

**Analysis criteria**

| Check | Result |
|---|---|
| Features chosen by LassoCV per fold | Between 5 and 10, a relatively small number |
| 95% bootstrap CI for the difference | [-0.0055, 0.0136] |
| Verdict | **Not significant: do not proceed** |

**What went wrong?**

- Fixing 13 features, feature selection performed marginally worse than the label (based on the bootstrap CI: -0.0080, [-0.0160, -0.0003]), though it was almost inconclusive.
- This, along with the general performance of the large predictor models, suggests that the signal is mostly captured in a much smaller set of predictors.

![HbA1c: predictive gain by number of selected features](images/hba1c_feature_count_curve.png)

- Performing feature selection for each size shows that predictive capacity is maximized at one feature and rapidly declines afterward.
- The feature selected for each fold was always servings of alcoholic drinks. Alcohol is tracking the most HbA1c signal, and everything else is essentially noise.
- This also partially explains the label's relative success: by containing all macromolecules (and calories), the label can partially recover alcohol.

Because HbA1c did not meet the criteria, the analysis moved to the waist-to-height ratio.

### Preliminary Analysis: WtHR

| Check | Result |
|---|---|
| Features chosen by LassoCV per fold | Between 22 and 31 (about 27.8 on average) |
| 95% bootstrap CI for the difference | [0.0156, 0.0465] |
| Verdict | **Significant: proceed** |

## Finding the Optimal Feature Count

### Method

All of the models to this point have used exactly 13 features to match the FDA label, but there is a question of whether 13 is the appropriate number of features.

- Repeat the Model 5 procedure, but record the first k features to enter the lasso path for all k = 1, 2, ..., 83.
- Refit with ridge (allowing the hyperparameter to change with size based on CV), so large k doesn't overfit and the curve reflects available signal rather than estimation noise and the limitations of our small sample.

**Output:** a curve of predictive performance against the number of features.

| Feature of the curve | How to read it |
|---|---|
| **Saturation point** | The smallest point within a 0.01 threshold of maximum predictive capacity (R²) |
| **Shape: flattens well before 13** | Suggests that the 13-item label is not needed |
| **Shape: still rising well after 13** | A lot of signal left on the table; possibly expand the label |

### Results: feature-count curve

![Feature-count curve: predictive gain over the FDA label as the number of selected features grows](images/feature_count_curve.png)

The visual plots several objects:

- The blue line is a collection of feature-selected models. Each x value is the number of features selected using lasso, and the y value is the out-of-sample test performance of the model as compared to the FDA label. Formally, out-of-sample performance is the average of squared residual paired differences.
- The shaded blue region is a bootstrap CI for paired differences with the FDA label.

What the curve shows:

- The feature-count curve rapidly rises in predictive capacity when we move from 0 predictors to 7 predictors, peaking at **13 predictors** before plateauing beyond.
- At approximately size 5, the selected features become statistically significant from the FDA baseline.
- The **saturation point** of feature selection is achieved at **7**, which is higher than our soft threshold of 3. This gives us (at least partial) faith that our model is capturing less behavior and more dietary signal.
- Since the optimal is 13 and the saturation point is 7, the FDA label is well within range of the total number of predictors. It could benefit from using fewer.

## Frontier Trade-Off

![Frontier trade-off: gain over the FDA label against total discursive cost for 13-feature models](images/frontier_tradeoff.png)

The visual plots several objects:

- The blue line is a collection of feature-selected models. Each x value is the average discursive cost of the label selected using lasso, and the y value is the out-of-sample test performance of the model as compared to the FDA label. Formally, out-of-sample performance is the average of squared residual paired differences.
- The CI bars are bootstrap CIs for paired differences with the FDA label.
- The heuristic (green) and selected (dark blue) models are also plotted with their corresponding CI with the baseline.

Key points:

- Small additions of complexity are met initially with relatively large increases in prediction capacity; however, gains rapidly diminish.
- The knee occurs at a total discursive cost of about 3.6, which is **lower** than the discursively selected (heuristic) model, whose cost is 6. This is surprising; we initially expected the model to be slightly more predictive than the heuristic at the expense of some complexity.
- Essentially all models with a discursive cost of approximately three or higher outperform the FDA label.

## Conditional Analysis of Label Performance: Method

To this point, the analysis has been unconditional: how well does each label perform, averaged over everyone? A natural follow-up is conditional: how does a label's performance vary across types of people, defined by both demographics and dietary habits? (The results are in *Clustering*.)

**Defining the groups**

- To label individuals by dietary habits, we use k-means to group participants, using the 83 diet features only (NOT the outcome), assigning each person to a cluster that captures their dietary habit.
- We use pre-existing demographics for the other groups.

**Model comparisons.** We fix three model comparisons: **FDA label vs B0**, **the selected set vs FDA label**, and **knee vs FDA label**.

- For each model pair, compute (error_reference² - error_new²) / var(Y) for each person.
- This mimics the headline delta R² used in the unconditional analysis, and var(Y) acts as a scaling to represent gains as a proportion of total variation in the outcome.
- We then regress these model-pair gains on cluster membership and the demographic features. The coefficients and their p-values show for whom going from the reference to the target label added more or less information, holding all else constant.

**Which categories are tested**

- For the sake of concision and to limit chasing associations, we restrain ourselves to just four main categories for each of the three comparisons: **sex, age, race, and dietary habit**.
- For these categories, we first perform a **multivariate Wald test**, which tests the null hypothesis that all of the coefficients in a group are zero. If the null hypothesis is true, there would be no difference in predictive gains across the labels (such as white, black, Asian) for a category (such as race); if it is not true, at least one of the predictive gains differs from the others.
- To limit false positives, we impose a **Bonferroni correction**, dividing the original significance threshold (alpha = 0.05) by 12 (3 comparisons x 4 categories), which ensures that the false positive rate remains 0.05 across all 12 comparisons tested.
- Based on one-way exploration, we may add more categories for exploration, though they will not be tested.
- After the Wald test, we explore the coefficients to see how differences organize across the groups in a respective category.
