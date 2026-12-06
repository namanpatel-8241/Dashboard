# Do Nutrients in FDA Labels Actually Help Us Make Healthy Decisions?

## 1. Project Introduction

## Motivation

> **KEY:** Describing food is an inherently complex task, and there are many ways to go about doing so.

| Type of description | What it is |
|---|---|
| **Biological** | Foods are biologically composed of hundreds of molecules |
| **Human** | Humans have, and continue to, make classifications for foods that are mostly socially constructed systems (loosely) based on biology |

Contemporary descriptions generally rely on a combination of both.

### FDA and the label

The Food and Drug Administration (FDA) is responsible for informing consumers about food products, to help consumers protect themselves and make healthy choices.

**What is on the FDA nutrition label?** 13 nutrients (plus Calories) are mandated:

Total Fat, Saturated Fat, Cholesterol, Sodium, Carbohydrates, Fiber, Sugar, Added Sugars, Protein, Vitamin D, Calcium, Iron, and Potassium (plus Calories)

**Why are these items on the label?**

| Reason | Explanation |
|---|---|
| **Biochemical justification** | In the early 1900s, biochemists demonstrated that most of these nutrients cannot be synthesized by the body, meaning they must come from the diet. Others (such as macromolecules) were found to be the building blocks of all organisms and thus intuitively foundational |
| **Documented deficiencies** | The majority of America is/was vitamin D deficient |

### Is the label "optimal"?

When the FDA collapses foods into just 13 nutrients, it is a modeling decision that assumes that, given the information constraint, this description of food is the "optimal" way to inform consumers about the products. But what exactly do we mean by "optimal"?

| Kind of optimal | Question |
|---|---|
| **Informatively optimal** | Does this labeling scheme contain the most signal for predicting health outcomes? |
| **Discursively optimal** | Does this labeling scheme empower and practically inform consumers? |

**Possibly not...**

| Issue | Description |
|---|---|
| **Label gamification** | Companies construct products that look "good" on an FDA label but are generally of lower quality, e.g., high-protein/high-fiber products that are composed of contaminated fillers or isolates |
| **Nutrient vilification** | Exacerbation/enabling of eating disorders; a binary understanding of nutrition as a whole |
| **Overcomplex / information overload** | Decomposing a food into many constituent biological components may be overwhelming to the average consumer. The effective information reaching the intended audience is less than what is on the label |

## Goal

**Construct a label that simultaneously maximizes informative and discursive capacity.**

- Since these capacities are orthogonal, it is impossible to pin down a single recommendation without imposing a weighting on the two ("I care equally about both" vs. "I care more about one or the other").
- We do not need to settle this; we can instead **show all possibilities**.

## Research Question

**Model premise:** use labels as a way to judge how well certain food representations (labels) predict health.

| Objective | How it is modeled | Dominance |
|---|---|---|
| **Informatively optimal** | Represent diets using a proposed label and see how well it predicts a health outcome | A food representation that predicts health outcomes better than another is *informatively dominant* to that other representation |
| **Discursively optimal** | Establish a schema that assigns a value to a predictor based on its estimated discursive complexity | A food representation that has lower discursive complexity is *discursively dominant* to that other representation |

### The model in brief

We want to construct a model that takes in diet (according to a label) and predicts a health outcome.

- **Predictors (how do we represent someone's diet?):** dietary recall. Record the food intake of people (two-day recall) and average the result. Once we gather the foods for an individual, we feature engineer the representation of the diet based on the associated label.
- **Outcome (how do we represent someone's health outcome?):** health outcome is a broad term, and there is not a single metric that can capture it. This is a common issue in clinical settings. We want a metric that is *sustained*, meaning it reflects longer-term trends as opposed to volatile/short-term trends.
  - For instance, we would not want to use blood sugar because it can vary from hour to hour based on what you eat. Similarly, we would not want to use blood pressure or heart rate, which can also vary dramatically.
  - **Surrogate endpoints** are highly predictive markers of larger long-term issues. Not a guaranteed link, but highly correlated with certain outcomes.
