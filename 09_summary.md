# 9. Summary: Limitations and Future Steps

## Limitations

### Methodology

| Limitation | Details |
|---|---|
| **Unsupervised data leakage in pruning** | Pruning decisions were made on the full cohort, meaning that data that will eventually be used in validation and test technically influenced the feature pool. Ideally, these decisions should have been made within validation folds or using domain knowledge. Definitional decisions (exact sums, duplicate units, energy identity) are not the problem. Data-driven ones (correlation thresholds, VIF, sparsity) were generally extreme enough that we would expect essentially all samples in CV to reflect the same patterns |
| **The label is not tested exactly** | The label is modeled as densities with calories, not per-serving amounts, so the format of the label is not exactly tested. Coefficients of energy-providing features depend on which energy sources are left out of each model |
| **Only one outcome** | Despite acknowledging the inherent complexity of health outcomes, the model only explores one outcome (WtHR). A more thorough analysis would run the same procedure on many health outcomes (waist size and some of the other models, for example) and aggregate results accordingly. Alternatively, one could make a single index. As such, our results are perhaps a bit narrow |
| **Cross-sectional design** | The model assumes that the diet represented was the same diet present when the health outcome initially onset. It's possible that people originally ate one way, which contributed to their current outcome, but no longer eat that way. This was the motivation behind removing heavily medicated people and diabetics (originally for HbA1c), but it may still be happening in theory. More broadly, this is an issue with a cross-sectional study |
| **Unstable feature selection** | Correlated predictors remain in the model, which means the features lasso selects could drastically vary from sample to sample. Some form of stability selection would accommodate this |
| **Self-constructed discursive cost** | The discursive complexity penalty function is entirely self-constructed based on no additional evidence and imposes uniform spacing of the categories. In reality, we would have wanted to survey the American population about the perceived complexity and awareness of each predictor, constructing a ranking based on evidence |
| **Simple is not always better** | The model assumes that simple is always more discursively optimal. While it's true that most of the issues raised in the introduction are tied to complexity (or discretization) of the label, there is an argument that a simple label can also hurt discourse in different ways. The function does not reflect this |
| **Only two components of label optimization** | In reality, labels may involve many more dimensions of optimization, such as the cost of including certain details on a label, and the continuity of a label. The produced label may have elements of drastically different complexity, and may exclude components that we would otherwise naturally include as groups |
| **Unreliable p-values for selected models** | The p-values of the final feature-selected models are unreliable because they were chosen based on their predictive capacity on the data. For pre-selected models (heuristic, label) and predictive gains, p-values remain valid because selection was done without insight of the data, but we chose not to explore them |
| **No external check** | The model is only validated/tested on data from the 2017-2018 cohort |
| **No non-linear effects** | None of the predictors enter non-linearly, even though we would have reason to believe that many nutrients are bad for health at low and high densities. Using regression splines, polynomials, or GAM may help, though it will rapidly increase complexity |

### Data

| Limitation | Details |
|---|---|
| **Self-reported intake** | Intake was self-reported, which means we may have systematic underreporting, especially from those who deal with weight issues |
| **No supplementation** | Data do not include supplementation |
| **Only one/two days of diet** | Only one/two days' worth of dietary information means that our estimates are noisy, and episodic consumption is often missed. Longer dietary recall would have been important |
| **Sample size** | While our cohort had over 3000 people, the nature of the feature space meant that even 3000 was not a sufficient size to run OLS reliably at large predictor sizes. We originally intended to pull multiple cohorts and merge, but ran out of time |

## Future Steps

- The results suggested that there were classes of predictive nutrients that the FDA currently does not use, which were highly predictive of the health outcome.
- Our representation of diet was still somewhat narrow compared to what is feasibly available (we only used what the FDA currently tracks), meaning our feature selection was from a relatively narrower pool than what is available.
  - **FooDB** and **Phenol-Explorer** are two databases that provide additional compounds.
  - This required merging and wrangling that would possibly have required fuzzy matching and some advanced regular expression matching.
- It would be worth exploring these additional components to see if there are other nutrients that are candidates for integration.
