# Final Project — Seasonality and Threshold Validation

**Project:** NYC Rodent 311 Operations Prioritisation Tool  
**Analysis status:** Completed for the 105-week annual-threshold baseline  
**Data scope:** 59 community districts × 105 weekly observations  
**Reference period:** 1 December 2024 – 29 November 2026

---

## 1. Purpose

This analysis responds to feedback asking whether annual P75/P90 thresholds behave differently across seasons, and why the tool uses a 105-week reference window rather than the full historical dataset.

The current classification rules are:

- **High:** weekly district complaint count ≥ that district's P90.
- **Medium:** weekly district complaint count ≥ that district's P75 but below P90.
- **Watch:** weekly district complaint count below P75.

P75 and P90 are calculated separately for each community district. The thresholds are district-specific, not shared across all districts.

## 2. Data validation

The weekly district-level matrix contains:

| Validation item | Result |
|---|---:|
| Weekly observations | 105 |
| First week-ending date | 1 December 2024 |
| Last week-ending date | 29 November 2026 |
| Community districts | 59 |
| Missing values | 0 |
| Districts represented in every week | 59 |

All 105 weeks contain all 59 districts, with no missing values. This means the monthly classification shares are calculated on a consistent district-week panel.

The month is assigned using the month of the date in the weekly index, which represents the week-ending date. A week spanning two calendar months is assigned wholly to the month in which it ends.

## 3. Monthly seasonality results

The annual P75/P90 thresholds were applied to all 105 weeks. For each week, the percentage of the 59 districts classified as High, Medium, or Watch was calculated. These weekly percentages were then averaged by the month of the week-ending date.

| Month | Weeks | High (%) | Medium (%) | Watch (%) | Average total complaints per week |
|---|---:|---:|---:|---:|---:|
| January | 8 | 2.8 | 5.7 | 91.5 | 392 |
| February | 8 | 4.0 | 6.4 | 89.6 | 393 |
| March | 10 | 9.0 | 15.9 | 75.1 | 540 |
| April | 8 | 10.0 | 17.6 | 72.5 | 573 |
| May | 9 | 19.2 | 25.0 | 55.7 | 676 |
| June | 9 | 25.4 | 26.2 | 48.4 | 738 |
| July | 8 | 21.0 | 26.9 | 52.1 | 711 |
| August | 10 | 24.6 | 26.9 | 48.5 | 753 |
| September | 8 | 16.3 | 21.8 | 61.9 | 632 |
| October | 8 | 8.7 | 18.6 | 72.7 | 541 |
| November | 10 | 5.8 | 7.6 | 86.6 | 427 |
| December | 9 | 2.3 | 6.6 | 91.1 | 351 |

Across all district-weeks:

- **High:** 12.5%
- **Medium:** 17.2%
- **Watch:** 70.3%

### Interpretation

The share of district-weeks classified as High varies substantially by month. It ranges from 2.3% in December and 2.8% in January to 25.4% in June and 24.6% in August. Average weekly complaint volume also rises during the warmer months, from 351 in December and around 392–393 in January–February to 738 in June and 753 in August.

This indicates that the annual thresholds primarily identify **absolute workload relative to each district's overall reference-period distribution**. They do not measure whether a district's complaint volume is unusual relative to the same season.

The seasonal pattern is therefore material and should be acknowledged in the tool's interpretation.

## 4. Comparison: 105-week P90 versus seven-year P90

The P90 threshold calculated from the 105-week dataset was compared with the P90 threshold in the seven-year district summary, aligning the results by community district.

All 59 community districts were matched.

| Comparison statistic | Result |
|---|---:|
| Districts compared | 59 |
| Mean absolute difference (105-week P90 minus seven-year P90) | -3.1 complaints |
| Median absolute difference | -3.0 complaints |
| Mean percentage change | -16.0% |
| Median percentage change | -16.7% |
| Minimum percentage change | -42.9% |
| Maximum percentage change | +18.8% |

The 105-week P90 is lower than the seven-year P90 for most districts. The mean percentage change is -16.0%, and the median is -16.7%. There are exceptions: for example, QUEENS 01 has a 105-week P90 of 38 compared with 32 over seven years (+18.8%), while BROOKLYN 04 has 20.6 compared with 35 (-41.1%).

### Why use 105 weeks?

The 105-week window is a **recency-based design choice**. It gives more weight to recent operating conditions and reduces the influence of older observations that may no longer represent the current complaint environment. The comparison shows that the choice has a material effect on district thresholds: the recent-period P90 is lower for most districts.

However, this comparison alone does **not** prove that 105 weeks produces better forecasts or better crew-allocation decisions than seven years. It demonstrates the effect of using a more recent reference period. A formal performance comparison or backtest would be needed to establish that one window performs better.

## 5. Threshold design decision

For the current prototype, retain annual district-specific P75/P90 thresholds as the baseline.

The reason is that the operational decision concerns the allocation of a limited number of crews. A higher summer complaint volume may represent a genuine increase in workload, not merely an unusual deviation from the season. Normalising every season separately could make a high absolute workload appear less urgent simply because it is common in summer.

Seasonal thresholds remain a useful alternative for a different question: whether a district is experiencing unusually high activity compared with the same season in its own history. They can be tested alongside the annual baseline, but should not replace it without evaluating the effect on actual prioritisation and crew capacity.

**Important distinction:**
- Annual thresholds answer: *How high is this week's workload relative to the district's overall recent history?*
- Seasonal thresholds answer: *How unusual is this week's workload for this district at this time of year?*

The current tool uses the first interpretation.

## 6. Limitations and next validation step

This analysis evaluates seasonality in the historical weekly matrix. It does not test whether the latest NYC 311 records are complete when first retrieved.

The separate reporting-lag check requested in the feedback is still outstanding. It requires capturing the same created-date week from NYC OpenData at two different retrieval times, several days apart, then comparing the record counts overall and by district. Until that comparison is completed, the latest seven-day live count should be treated as potentially provisional.

The analysis also does not establish that complaint counts are a direct measure of rat abundance. They represent reported 311 complaints and may be affected by reporting behaviour and other factors.

## 7. Reproducibility and output files

The analysis was run using the existing Python variables and files:

- w: weekly complaint-count matrix, with 105 weeks as rows and 59 community districts as columns.
- summary2: district-level summary containing the 105-week P90.
- board_summary_7yr.csv: seven-year district-level summary containing the historical P90.

The following CSV outputs were exported:

- seasonality_high_share.csv — monthly High/Medium/Watch shares and average weekly complaint volume.
- p90_105w_vs_7yr.csv — district-level comparison of 105-week and seven-year P90 thresholds.
- thresholds_105w.csv — district-level P75 and P90 thresholds for the 105-week window.

---

**Status:** Seasonality and threshold-window comparison completed. Live 311 reporting-lag validation remains to be completed.
