# 7. Outcomes

This file covers what the models actually selected, how to interpret the 13 features in each new label (the **Selected set** and the **Knee set**), and how all six models compare.

## Selected Set (13 features)

The Selected set is the Model 5 label: the best 13 features for predicting WtHR. The 13 features fall into seven groups:

| Group | Direction | Sources / what it tracks |
|---|---|---|
| **Potassium, Dark Leafy Greens** | Both negative | Potassium: certain fruits, vegetables, dairy, and potatoes. Dark leafy greens: spinach, lettuce greens, kale, and broccoli |
| **Yogurt, Saturated Fat, Cheese** | Yogurt negative; saturated fat positive but almost 0; cheese positive | Yogurt: Greek yogurt, unsweetened plain yogurt, and mainly unprocessed forms. Cheese: mostly processed forms (pizza, American cheese, etc.). Saturated fat: similar sources to cheese, along with processed and unprocessed meats |
| **Nuts, Eicosenic Acid (M201)** | Nuts negative; eicosenic acid positive | Nuts: almonds, walnuts, and peanut butter. Eicosenic acid: nuts and mostly fast food products, including those fried in industrial oils |
| **Flavonoids (Anthocyanins, Apigenin, Isoflavones)** | All negative | Anthocyanins: berries, grapes, and red wine. Apigenin: green tea, parsley, celery, lettuce. Isoflavones: soy products, nutritional shakes, protein products |
| **Water content** | Positive | Total water from drinks and food |
| **Alcohol** | Negative | Alcoholic drinks |
| **Synthetic Vitamin E (ATOA)** | Negative | Mostly nutritional/meal-replacement bars, shakes, protein powders, and plant-based milks |

### Interpretation

**Potassium and Dark Leafy Greens (both negative)**

- Since dairy and dark leafy greens are already captured by other predictors, potassium is likely tracking the remaining sources of potassium (carrots, potatoes, sweet potatoes, coffee, bananas, oranges, etc.).
- It is not surprising that diets with more whole plant foods are strongly associated with smaller WtHR.
- It is not surprising that diets with dark leafy greens are strongly associated with smaller WtHR.

**Yogurt (negative), Saturated Fat (positive but almost 0), Cheese (positive)**

- Biochemically, cheese and yogurt are very similar, so coefficient differences likely reflect consumer behaviors toward the products.
- While yogurt has processed forms, it has largely been haloed and appropriated by health-conscious consumers. Cheese, on the other hand, is mostly found in processed forms, and is mainly consumed by not-health-conscious consumers.
- Cheese is not really tracking "cheese" as much as it is tracking processed "cheese" products. *Is cheese bad for you, or is it the processing context that is bad?*
- **Why is saturated fat still in the model?** If ridge de facto eliminated saturated fat, one may wonder how it was even feature-selected to begin with. The key is that 13-feature selection requires using lasso, which requires a penalty that may have shrunk yogurt and cheese to a degree where their overlap with saturated fat was greatly diminished.

**Nuts (negative) and Eicosenic Acid (positive)**

- Since nuts are in the model, eicosenic acid is really tracking the fast food products. This explains why nuts have a negative coefficient and M201 has a positive coefficient.

**Flavonoids (negative): Anthocyanins, Apigenin, Isoflavones**

- Flavonoids are not currently on the FDA label, and while they make up only about 12% of the feature set, they made up 23% of the selected label.
  - *Rebuttal:* these are largely tracking unprocessed whole foods; it could just be chance that they are chosen over their whole-part analogues.
  - *Counter:* Anthocyanins + Apigenin were selected in all five folds; flavonoids were selected in four of the five. This suggests that they may be carrying a signal that none of the correlated predictors quite capture.
- Flavonoids have extensive clinical research that shows they work as potent antioxidants, improving heart, brain, and metabolic health. While biologically complex, they have a simple interpretation as mostly pigments. Similar to caffeine (gives you energy), this provides a discursive opportunity to easily incorporate them.

**Water content (positive)**

- At first, it may seem counterintuitive that water content is strongly positive: more water consumption is associated with larger WtHR, holding all other features constant.
- But recall this is a cross-sectional study, meaning health outcomes are measured at the same time that diet is recorded. It is more likely that those with larger WtHR began dieting, and one of the main pieces of diet advice is to drink more water.
- Also, it is well documented that obese individuals tend to underreport or lie about what they eat in dietary recall studies, so there may also be some lying.

**Alcohol (negative)**

- At first, it may seem counterintuitive that alcohol is strongly negative: more alcohol consumption is associated with smaller WtHR, holding all other features constant.
- **Sociability.** Alcohol is ritualistic in the sense that the majority of people consume it with others, and, especially at older ages, alcohol is no longer associated with a party lifestyle. Since most of this cohort is above college age, alcohol is likely somewhat tracking someone's sociability. Socialization has both direct and indirect benefits on health: it often implies more activity, and, as social creatures, a sense of belonging is crucial to our well-being and can have downstream impacts on health.
- **A swap.** Alcohol, carbohydrates, protein, and fat are all encoded as densities (as with everything else), but they are the only sources of energy. Increasing one density implies that another must decrease, since they compose parts of a whole. So when alcohol goes up in the model, a combination of carbohydrates, protein, and fat must be going down, and you should interpret this coefficient in terms of a swap. Since the model accounts for fat and protein mostly, this is likely coming from carbohydrates.
- Using partial correlations, it can be shown that among otherwise similar people (with respect to demographic and selected dietary features), those who drink more alcohol than expected tend to eat fewer carbohydrates than expected, and it mainly comes from refined grains and added sugars. So, when we hold all else constant and increase alcohol, we are also implicitly decreasing processed carbohydrate intake. The coefficient is best interpreted as a **processed carbohydrate-alcohol swap**. In this context, alcohol may be the lesser of two evils.

**Synthetic Vitamin E (negative)**

- Mostly found in nutritional/meal-replacement bars, shakes, protein powders, and plant-based milks.
- This predictor is essentially tracking three distinct demographics of people, all of which have small waist-to-height ratios and probably not because of this vitamin:

| Population | Why they have small WtHR |
|---|---|
| **Nutrition/fitness populations** (consume a lot of protein powders/products) | Generally small ratios through methodical dieting and training |
| **Vegetarians/Vegans** (main consumers of plant-based milks) | Vegetarians often consume fewer calories and are more health-conscious |
| **Underweight populations** (main consumers of nutritional shakes) | Can apply to those suffering from eating disorders and also the elderly, who are often frail and muscle-atrophying |

## Knee Set (13 features)

The Knee set is the Model 6 label at the knee of the frontier.

| Direction | Features |
|---|---|
| **Negative** | Alcoholic drinks, dark leafy greens, nuts, yogurt, citrus/melon/berries fruit, soy products, other vegetables (mostly cabbages, celeries, and other greens that are not considered dark), red/orange vegetables, other fruits |
| **Positive** | Red meat, poultry, cheese, and water content |

**Comments**

- After the prior explanations of alcoholic drinks and water content, the remaining coefficients and their directions are not surprising.
- There is significant overlap with the Selected set, and the predictors that do not overlap can be argued as attempting to recover the same signal but with simpler predictors:
  - Soy → Isoflavones/ATOA
  - Apigenin → Other vegetables
  - Anthocyanins → Red/orange vegetables, citrus/melon/berries
- Predictors like red meat and poultry are interesting because the labeling system does not distinguish between processed forms and whole forms. I would be inclined to think eating chicken tenders or fried chicken should be handled differently than grilled chicken, and mixing them has some discursive implications. Think, for instance, of the strange contradiction between yogurt and cheese.

## Model Summaries

![Out-of-fold R² by model, split into the part explained by controls and the part added by diet features](images/model_r2_summary.png)

The visual shows the raw out-of-fold R² values for the relevant models.

> **NOTE:** The knee out-of-fold performance was computed via a nested CV, NOT taken from the original selection process. Taking it from the selection process would result in an overly optimistic assessment of model performance (winner's curse).

![Paired differences in out-of-fold R² for each model, relative to the baseline and to the FDA label](images/model_comparisons.png)

The visual shows the relative (to the baseline or the FDA label) predictive performances of the relevant models. The point estimate is the average paired difference in prediction performance on each observation: Average(Model A performance on observation i - Reference model performance on observation i). A standard 95% bootstrap CI on these differences is shown for each model.

| Model | Features | Out-of-fold R² | ΔR² vs B0 (95% CI) | ΔR² vs FDA label (95% CI) |
|---|---|---|---|---|
| **B0** (control baseline) | 0 | 0.099 | reference | -0.0078 (-0.0151, -0.0006) |
| **FDA label** | 13 | 0.107 | 0.0078 (0.0006, 0.0151) | reference |
| **Heuristic** (all discursive) | 13 | 0.107 | 0.0085 (-0.0002, 0.0163) | 0.0008 (-0.0084, 0.0089) |
| **Feature Selected** (all predictive) | 13 | 0.134 | 0.0347 (0.0203, 0.0474) | 0.0270 (0.0139, 0.0384) |
| **Knee** (frontier compromise, nested CV) | 13 | 0.126 | 0.0272 (0.0144, 0.0381) | 0.0194 (0.0085, 0.0289) |
| **B1** (ceiling baseline) | 83 | 0.130 | 0.0309 (0.0162, 0.0450) | 0.0231 (0.0108, 0.0354) |

> **NOTE:** Comparing intervals directly is highly misleading in this context. Comparing the overlap of confidence intervals is equivalent to treating the intervals as having a standard error that is the sum of their standard errors, which is too large for several reasons:
>
> - The width of the intervals accounts for variation in the estimate as well as the baseline. The desired comparison between models will cancel out the baseline, meaning that the eye comparison is double counting non-existent variation.
> - We are effectively adding standard errors, which, even if our samples were independent, would produce an overestimate of the variation: sqrt(SE₀² + SE₁²) < SE₀ + SE₁.
> - Since these are paired intervals, the samples are not independent. Predictions are highly correlated, with hard-to-predict individuals being generally hard to predict for both models (and the opposite). This high correlation means the paired prediction comparison you want to make actually has far less variance.
>
> **KEY:** If the intervals on this visual do not overlap, the faithful interval of the difference will not overlap with zero, but if the intervals on the visual do overlap, it is not guaranteed that the faithful interval will overlap with zero.

## General Takeaways

> **KEY:** Smaller and simpler models not only are easier on the consumer, but they may also be more predictive (of certain health outcomes).

- Certain classes of nutrients, such as flavonoids, are currently excluded from the FDA label, yet they collectively showed favored selection and high predictive performance.
- While currently complex, flavonoids (with their simplified interpretation as the compounds that give plant matter their color) are a candidate for integration.
