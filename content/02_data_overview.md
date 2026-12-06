# 2. Data Overview

## Source: National Health and Nutrition Examination Survey (NHANES)

A comprehensive database organized as cohorts. For each cohort, the organization collects:

| Data type | Contents |
|---|---|
| **Demographic** | Race, income, age, etc. |
| **Dietary** | Two-day recall of all foods eaten, and 65 associated nutrients for each serving |
| **Examination** | Physical doctor examination |
| **Laboratory** | Blood test and other related lab work |
| **Questionnaire** | Smoking, alcohol, consumer history, and other background questions |

In addition to this data, the site also maintains two separate sites that provide additional nutrition information beyond the 65 associated nutrients:

| Source | What it adds |
|---|---|
| **FPED** | Encodes foods into food patterns/groups (dairy, vegetable, fruit, meat, etc.) |
| **Flavonoids** | Roughly 30 additional compounds from plants, generally associated with pigment (potent antioxidants) |

## Combining the Data

**Cohort: 2017-2018**

**Why pre-COVID?**

- Originally, we intended to pull multiple cohorts.
- Large overhauls to the database were made post-COVID, meaning that the data was not necessarily compatible.
- We had to choose one, and there is much more pre-COVID data.
- Post-COVID data is actually more intricate and contains more information.

**Where to look:** the merge is done in `notebooks/01_cleaning_combining.ipynb`, and every column of the final analytic file is described in `data/data_dictionary/data_dictionary.md`.

The data described above was scattered across over 12 tables, but cleaning was a smooth process because of the unified SEQN IDs. The notebook builds the data in three parts: diets, demographics, and the final merge. It also builds a separate food table.

### Column processing

- For each table, the relevant columns were selected for the analysis, replacing codebook missing values with NaNs.
- Some columns (like smoking status) required a new column built by combining responses from many columns.
- Other columns had multiple readings of a certain metric (such as blood pressure), so the average of these entries was taken.
- After processing these columns, extreme values were observed, and implausible values (such as more high-activity minutes than minutes usually awake) were set to NaN.

### Row processing

- Each row in the raw data represents a single food instance consumed by an individual during their dietary recall.
- All of the relevant food information (flavonoids, nutrients, food groups) was first merged for that food and serving, and then each individual's consumption for a single day was aggregated (summing the total nutrients).
- At this point, the data had rows that represented person-days and their relevant consumption details on those days (including densities of nutrients, not just raw aggregates).
- Only people that met a set of strict criteria were retained as observations:

| Criterion | Rationale |
|---|---|
| **Plausible caloric intake**<br>Men: 800 to 4200 calories<br>Women: 500 to 3500 calories | While values more extreme than this are possible, they either are not representative of the average person's diet or they represent statistical anomalies |
| **Not pregnant** | Pregnant women have dietary needs, tendencies, and trends that are not reflective of average adults |
| **Over 20 years old** | Like pregnant women, children have dietary needs, tendencies, and trends that are not reflective of adults |
| **No diabetes/diabetes medication** | We did this for HbA1c, the project's original outcome: HbA1c is heavily influenced by diabetes status, and medication actively attempts to reduce it, so the proxy for diabetics would be more representative of their medication than their metabolic health. The project later shifted to the waist-to-height ratio (WtHR) |

**How many people each step removed** (from `data_dictionary.md`):

| Step | Removed | Remaining |
|---|---|---|
| All NHANES 2017-2018 participants | | 9,254 |
| Adults 20+ | 3,685 | 5,569 |
| Has HbA1c | 551 | 5,018 |
| Reliable dietary recall (at least one day) | 457 | 4,561 |
| Not pregnant | 43 | 4,518 |
| No diagnosed diabetes | 728 | 3,790 |
| No insulin or diabetes pills | 60 | 3,730 |
| Plausible energy on every recall day | 444 | 3,286 |

### Validation checks

- Calorie totals built from the food rows were checked against NHANES's own pre-aggregated totals. Some people drop out because they did not complete any dietary recall for day 1.
- Nutrient totals were checked the same way. The small differences come from rounding in the stored rates (less than 0.4 mg in absolute terms).

### Additional considerations

- As discussed in the limitations, this is a cross-sectional study that assumes current diet is representative of past diet.
- This is often true, but there are extreme cases (such as forms of dieting) where this no longer holds.
- About 338 people (about 10%) are on some form of weight-loss, diabetic, low-sugar, or low-carb diet.
- It is not standard practice to exclude them: dieting is subjective, and excluding them may leave the sample not representative of its potential users.
- It may be worth doing a second analysis on the non-dieters if time permits.

## Final Data Results

| File | Rows x columns | Each row represents |
|---|---|---|
| `Analytic_cohort.csv` | 3286 x 305 | A valid person, including their demographic information, health outcomes/markers, and averaged dietary details. Dietary details include totals and densities (per 1k cal) |
| `Diet_person.csv` | 7495 x 280 | A person with any diet record (including those later excluded). Dietary details include totals and densities (per 1k cal) |
| `Person_details.csv` | 9254 x 26 | A person with any demographic details (including those later excluded). These demographic details are uncollapsed |
| `Food_table.csv` | 7082 x 144 | A food that appeared in the dietary recall, and its associated rates (per 1k cal) |

**Columns in `Analytic_cohort.csv`** (from `data_dictionary.md`):

| Group | Columns |
|---|---|
| Identifier | 1 |
| Demographics (controls) | 6 |
| Outcomes | 8 |
| Lifestyle (controls) | 5 |
| Diabetes questionnaire (exclusion inputs) | 3 |
| Exclusion flags | 3 |
| Diet: recall summary | 2 |
| Diet: nutrients (daily) | 65 |
| Diet: food groups (daily) | 37 |
| Diet: flavonoids (daily) | 37 |
| Diet: nutrients per 1,000 kcal | 64 |
| Diet: food groups per 1,000 kcal | 37 |
| Diet: flavonoids per 1,000 kcal | 37 |
| **Total** | **305** |

### How `Food_table.csv` keeps its precision

- The nutrition facts associated with each food were recorded both in the person entries and in a separate data file.
- However, in the separate data file, the reference values were rounded, resulting in significant loss of precision.
- To recover the original precision, the largest serving for a given food was taken from the person entries and the per-unit nutrition content for the food was rederived. The largest serving diminishes the rounding error.
