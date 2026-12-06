# 8. Clustering

This file has two parts: how the dietary clusters were made, and how label performance differs across clusters and demographic groups.

> **Note on the setup:** the clusters are built from the 83 dietary features only (not from the controls or the outcome). The controls (sex, age, race, education) are used afterward, as the groups we compare results across.

## Part 1: Making the Clusters

### Why cluster?

- The conditional analysis requires general characterizations of dietary patterns in the population.
- Understanding how our population distributes in terms of dietary features is also insightful on its own.
- Based on our own knowledge of dietary habits, we may find that certain patterns are missing from the data, which is a limitation.

### Method

Using the 83 dietary features (standardized and logged), we perform K-Means clustering (euclidean distance).

- We fix k values from 2 to 8, performing K-Means++ with 10 iterations (each having 10 initializations) and choosing the iteration with the best WCSS.
- We additionally compute the silhouette score for this best iteration, and some other metrics, such as the average of ARI, to see whether there is much variation for this size.
- We then plot the silhouette scores and WCSS (elbow) to determine the k to proceed with.
- As per usual, the decision is not completely dictated by WCSS and silhouette scores but also by usefulness: a very small k is not really providing much information about how diets group, and a very large k may be too granular to generalize.

### Preliminary results

| K | WCSS | Silhouette | Stability | Minimum Stability | Smallest Cluster |
|:---:|:---:|:---:|:---:|:---:|:---:|
| 2 | 239753.862 | 0.102 | 0.988 | 0.975 | 1426 |
| 3 | 230284.816 | 0.068 | 0.948 | 0.868 | 879 |
| 4 | 222996.155 | 0.066 | 0.658 | 0.404 | 114 |
| 5 | 216887.822 | 0.039 | 0.892 | 0.719 | 110 |
| 6 | 211882.489 | 0.040 | 0.968 | 0.943 | 105 |
| 7 | 207961.868 | 0.029 | 0.931 | 0.852 | 102 |
| 8 | 204655.864 | 0.032 | 0.853 | 0.740 | 98 |

![Elbow plot: within-cluster variation against the number of clusters](images/kmeans_elbow.png)

- The elbow suggests k = 2, and silhouette scores similarly rank k = 2 (0.102) the highest, followed by k = 3 (0.068) and k = 4 (0.068); there is a steep drop-off after these.
- k = 4 is highly unstable: all sizes have average stabilities of 0.853 or higher, and k = 4 is about 0.658. This means the actual clusters k = 4 is picking up on are not persisting across iterations.
- As such, k = 2 and k = 3 are the possible candidates.

**k = 2** splits largely between healthy consumption and unhealthy consumption:

| Cluster | High | Low |
|---|---|---|
| **Cluster 0** | Magnesium, potassium, fiber, copper | Added sugars, saturated fats, refined grains |
| **Cluster 1** | Added sugars, saturated fats, refined grains, cheese | Magnesium, potassium, fiber, copper |

**We proceed with k = 3.** We know there are people who eat mostly unprocessed plant foods and those that do not; the size-2 clustering is telling us what we already know.

### The three dietary patterns (k = 3)

![Dietary patterns (k = 3) shown on the first two principal components](images/cluster_pca.png)

![Cluster centroids on a hand-selected set of features](images/cluster_centroids_heatmap.png)

These are just a hand-selected collection of the features that were most illustrative of the clustering.

| Cluster | Defined by | Likely who they are |
|---|---|---|
| **SAD-leaning** (n = 1366) | A relative absence of most of the categories, particularly the plant-related products (first 9) and the animal-related products (last 11). Its highest frequencies are refined grains, solid fats, added sugars, and alcohol | A population that is following the Standard American Diet, which involves a lot of added sugar, processed grains, and moderate alcohol consumption |
| **Plant-forward** (n = 879) | High rates of plant-related nutrients (first 9), as well as yogurt and seafood; low alcohol, processed sugar, and saturated fat consumption | Likely a combination of vegetarian/vegans and health-conscious individuals who only consume dairy (yogurt) and meat (white meat, seafood) that has been deemed healthy |
| **Animal-forward** (n = 951) | High rates of protein, vitamin D, eggs, red meat, and dairy, with low levels of plant foods but also low levels of alcohol, refined grains, and oils | Likely a population of animal-forward consumers, mostly older men and possibly a lot of weightlifters |

## Part 2: How Label Performance Differs Across Groups

### Descriptive analysis

![Predictive gain of each label over the controls, by subgroup, with paired 95% intervals](images/conditional_gains_by_subgroup.png)

This visual is mostly for descriptive exploration, to see if it is worth explicitly exploring factors other than age, sex, and race. These are all one-way, meaning the values within do not control for all factors outside of the group. Observations with missing values are still included in the parts of the table where they do have observed values.

Some observations:

- **Diet pattern:** plant-forward tends to see better predictive gains than the other two groups.
  - Conceptually, the baseline model cannot distinguish between the diets, so it predicts the same value for all people with the same demographics, regardless of dietary pattern.
  - The average waist-to-height ratio for animal-forward and SAD populations is identical (0.603), but plant-forward is much lower (0.582). Since they make up a minority (28%, the smallest of the three clusters), the predictions in the baseline model are weighted in the direction of the other populations.
- **Age:** predictive gains seem a bit asymmetric. The two younger age groups tend to see statistically significant predictive gains over the baseline, but the oldest age group never does.
- **Race:** non-Hispanic whites consistently see predictive gains, with these gains being some of the largest across all one-way groups. Non-Hispanic blacks and multiracial participants tend to see the worst predictive gains.
- **Income, education, food security:** all showcase a similar trend, where high income, high education, and high food security tend to see consistently higher predictive gains. The relationship is strongest for education, so we keep education as an exploratory coefficient beyond the pre-selected features (though we do not test it).

### Regression analysis: Wald tests

We only display coefficients and p-values for the candidate moderators and the selected exploratory moderator of education. The remaining features are still in the regression, but omitted for brevity.

| Moderator | Label vs B0 | Selected vs Label | Knee vs Label |
|:---:|:---:|:---:|:---:|
| Diet Pattern | 0.935 | 0.405 | 0.323 |
| Age | 0.155 | 0.298 | 0.771 |
| Sex | 0.017 | 0.732 | 0.660 |
| Race | 0.023 | 0.017 | 0.113 |
| Education (exploratory) | 0.650 | 0.016 | 0.004 |

- With the Bonferroni correction (alpha = 0.05), the new threshold is **0.0042**, and none of the tested moderators (diet pattern, age, sex, or race) are significant.
- However, sex (label vs B0) and race (label vs B0, selected vs label) have relatively small p-values.
- While exploratory (and therefore not tested), the education p-values (selected vs label, knee vs label) are the smallest in the entire table.
- Statistically speaking, these results suggest that predictive gains are largely uniform across groups, though some of these results are suggestive that this may not be the case.

### Coefficient descriptions

The table above tests whether it is plausible that predictive gains vary across groups, but it does not indicate how these gains are possibly distributed. For the suggestive results, we can understand the possible discrepancy better by isolating the coefficients for each group and for each comparison.

| Category | Label vs B0 | Selected vs Label | Knee vs Label |
|---|:---:|:---:|:---:|
| Animal-Forward (vs SAD-forward) | 0.0027 | -0.0049 | -0.009 |
| Plant-Forward (vs SAD-forward) | -0.004 | 0.0176 | 0.0145 |
| Age 40-59 (vs 20-39) | 0.0077 | -0.0098 | -0.0052 |
| Age 60+ (vs 20-39) | -0.0101 | -0.0259 | -0.0105 |
| Woman (vs Man) | 0.0096 | -0.0022 | -0.0025 |
| Other Hispanic (vs Mexican-American) | 0.0067 | -0.0059 | -0.0067 |
| NH White (vs Mexican American) | 0.0138 | 0.0118 | 0.0074 |
| NH Black (vs Mexican American) | 0.0014 | -0.014 | -0.0054 |
| NH Asian (vs Mexican American) | -0.0016 | -0.0036 | -0.0085 |
| Other/multi racial (vs Mexican American) | -0.0057 | -0.0131 | -0.0098 |
| 9-11th grade (vs <9th grade) | -0.0008 | 0.0104 | -0.0035 |
| High school/GED (vs <9th grade) | -0.0057 | 0.0065 | -0.0051 |
| Some College / AA (vs <9th grade) | -0.0008 | 0.0280 | 0.0126 |
| College Graduate+ (vs <9th grade) | 0.0023 | 0.0318 | 0.0240 |

**Label vs B0:** sex and race were both suggestive though not significant.

- For sex, the positive woman coefficient suggests that women see slightly larger predictive gains on average going from baseline to label.
- For race, the predictive gains largely cluster into three groups:
  - Largest relative gain: NH White
  - Intermediate relative gain: Other Hispanic
  - Small relative gain: Mexican American, NH Black, NH Asian, other/multiracial

**Selected vs Label:** race and education were both suggestive though not significant.

- For race, the predictive gains largely cluster into three groups:
  - Large relative gain: NH White
  - Intermediate relative gain: Other Hispanic, Mexican American, NH Asian
  - Small relative gain: NH Black, multiracial
- For education, the predictive gains mostly increase with more education, but there is a distinct separation between the highly educated (college or beyond) and the rest of the groups, who see relatively smaller predictive gains.

**Knee vs Label:** education was suggestive though not significant. The predictive gains concentrate in the highly educated (college or beyond), and the rest of the groups see relatively smaller predictive gains.

### Plausible explanations

**Layout.** Relative to the larger group, one sub-group may be harder to predict if either:

- the signal between diet and WtHR looks relatively different, or
- the signal between diet and WtHR is weaker for some unrelated reason.

One informal way to distinguish is by fitting the same models on the smaller sub-group and seeing how predictive gains relate to the pooled model.

- If predictive gains increase, then it is plausible that the signal between diet and WtHR looks relatively different. Note that, since we are restricting the size of our observations in the model, it is likely that it will perform slightly worse due to noise. So, if a model consistently performs better despite this, then there is likely significantly different signal being picked up.
- If predictive gains do not increase, then it is more plausible that the signal between diet and WtHR is just weaker.

| Group | What we saw | Plausible explanation |
|---|---|---|
| **Sex** | Across sexes, predictive gains in the sub-models were negligible. The signal between diet and WtHR is likely similar, though likely weaker in men | Social conditioning: women tend to be more aware of their body image, and this leads to higher rates of diet change in response to unfavorable body changes. This is a stronger form of reverse causation, but our model rewards it as predictive capacity. It may also be biological, but this is not so clear |
| **Education** | Across educations, predictive gains in the sub-models were negligible. The signal between diet and WtHR is likely similar, though likely weaker in lower education | Reporting accuracy. Consistent with clinical studies, higher-education populations tend to report more accurately in self-reported studies, in part because they are aware of the importance of such accuracy (time at higher institutions often exposes people to the inner workings of experimental design). This is especially important for the knee and feature models, which both rely on a more intricate set of features, including flavonoids. For these more complicated molecules, slight perturbations in diet reporting can lead to significant changes in total reported intake (much larger than the changes caused to broader groups or macromolecule categories seen in FDA and heuristic). In this way, relatively inaccurate reports in lower-education groups may muddle the signal through these selected predictors |
| **Race** | For most races, predictive gains in the sub-models were negligible. The signal between diet and WtHR is likely similar, though likely weaker in these non-white races. **NH Asians showed significant gains in all categories**, so the signal between diet and WtHR is likely different | Race often maps to culture, and different cultures obtain dietary nutrients from different food sources. In the overall cohort, soy is predominantly found in nutrient shakes, protein powders, and bars, whereas in the Asian cohort soy is predominantly found in tofu or edamame. The dietary predictors mean something entirely different in this context because they mostly track a different set of foods, so different and clearer patterns may be revealed. This echoes an issue explained earlier: some of the dietary predictors, such as red meat, combine far too many different foods that would likely have very different outcomes (unprocessed whole meat and, for instance, a fast-food hamburger). Conditioning on culture (which race often does) possibly accounts for some of this |
