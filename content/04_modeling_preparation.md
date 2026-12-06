# 4. Modeling Preparation

## Imputation Strategy

- None of the dietary predictors had missing values by construction. They were aggregates, so if the individual did not eat any of the relevant nutrients, it was just a zero.
- However, some of the controls (in particular, income-to-poverty ratio) had missing values, and these were likely MNAR (low and high income systematically underreport).
  - In such a circumstance, there is technically no way to faithfully recover the information, since the remaining complete observations come from a different distribution.
  - However, not including these individuals would also mean underrepresenting the wealthy and the very poor.
- So, we chose to use **iterative imputation**, with the caveat that the imputed values may be overextrapolated.

**How iterative imputation works:**

1. Fill all missing values with their medians.
2. On each iteration, isolate one missing value and predict it with the rest. The predicted value then replaces the median value.
3. Repeat for each predictor with a missing value until either a certain iteration threshold is met or the values begin to converge.

## Performance Evaluation

### Metric

- There are many choices of performance evaluation, but the course largely relied on MSE throughout, so we too rely on MSE.
- One drawback to MSE is that it carries squared units, which are often unintuitive/unintelligible outside of the comparison setting. How, for instance, can someone else interpret the raw MSE? What if someone else did a food study?
- A common solution is to divide by the variance of the outcome variable, which removes the units and gives an easier interpretation as the percent of total variation in the outcome variable. It resembles R² but in a test setting, and it is accordingly called **out-of-fold R²**.
- We employ two main variants, each computed on the out-of-fold observations. We perform CV, so all observations in the dataset are out of fold at some point, which means var(Y) is appropriate.

| Variant | Formula | Reads as | Used for |
|---|---|---|---|
| **Raw out-of-fold R²** | (var(Y) - MSE(B)) / var(Y) = R²_B | The model explains __% of the variation in outcome Y | Summarizing model performance |
| **Delta out-of-fold R²** | (MSE(B₀) - MSE(B)) / var(Y) = R²_B - R²_B0 | Using the features in model B was able to explain ___% more/less of the variation of the outcome explained by the baseline model | Comparing to baseline or across models. Especially useful when models are nested; it gives you an idea of what the new predictors add |

**Technical notes**

| | Raw oof R² | Delta oof R² |
|---|---|---|
| **Computed on** | People the model did not train on | People the model did not train on |
| **Can be negative?** | Yes, if the model predicts held-out people worse than just guessing the average | Yes, if the model predicts held-out people worse than the baseline |
| **Range** | -inf to 1 | -inf to 1 - R²_B0 |
| **Rises automatically with more predictors?** | No | No |
| **Compared with in-sample R²** | Usually much lower (the model wasn't trained to fit the data perfectly) | |

## Estimates of Uncertainty

### Common folds and paired comparisons

- Using cross-validation with a common fold assignment, each person is held out exactly once, in the same fold for every model.
- Every model's MSE is therefore computed on the same people, from predictions made without seeing them. This identical fold structure attempts to hold everything constant except the feature set.
- The goal is to isolate the performance of the model, not its luck in randomly obtaining an easier-to-predict sample than another model. Pairing forces both models to receive the same set of people.

### Paired bootstrap

- Uncertainty estimates are constructed by simulating the same procedure many times to construct a hypothetical distribution, or by proving theoretical attributes of the distribution from which this procedure was sampled.
- In this project, the SAME people are tested on two different models, NOT two independent samples each evaluated on a different model. Thus, our intervals should be paired differences.
- Because the models are evaluated on the same people, the errors in the two samples are correlated (a person who is hard to predict is generally hard for every model), and two independent samples will not capture this.
- Therefore, every bootstrap employed is a paired difference, where we take the average of the paired differences, scaled by 1/var(Y). It can be shown that this is equivalent to the difference in MSEs, scaled by var(Y).

### Additional assumption: var(Y) treated as fixed

- Technically, the metrics computed rely on var(Y), which was computed in the sample, meaning our metric is really a ratio of two random quantities.
- A faithful bootstrap would recompute var(Y) for each resample, which would lead to slightly more uncertainty and slightly different intervals. That would turn each bootstrapped metric from a mean of paired differences into a ratio of two random quantities, which requires more care downstream.
- Most of the statistical tests we use are built on means, not random ratios. So there is a relatively large complexity cost for a small change in results.
- Since our sample is about 3,200 people, we would expect the resample variation to be small.
- **WtHR:** the relative standard deviation (sd/mean) of the bootstrap variation sample is **2.8%**. This is more or less negligible (though possibly a limitation).
