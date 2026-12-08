# Rodent Watch — Insight register

**Data:** NYC 311 rodent complaints, 1 Jan 2020–2 Dec 2026 (246,192 records; `complaint_type = 'Rodent'`). The saved aggregates are `data/evidence.json` and `data/evidence_log.txt`, rebuilt from `rodent_311_full.csv` by `build_evidence.py` on 8 Dec 2026 (15/15 checks; source SHA-256 `8767c27defe8…` recorded in the file). Board thresholds are in `data/board_summary_105w.csv`.

These records measure reported complaints, not rat abundance. The 2026 data are partial-year through 2 Dec and should not be compared with full-year totals without adjusting for exposure time.

**Rubric mapping:** Scale-only insights: INS-01, INS-05 and INS-06. Insight correcting a misleading total: INS-03.

## Summary

| ID | Insight | Decision relevance |
|---|---|---|
| INS-01 | MANHATTAN 11's 2025 spike materially raises its 105-week thresholds; excluding 2025 reduces P75/P90 to 14/17.8. | Keep the official thresholds unchanged until an authorised policy review considers the sensitivity result. |
| INS-02 | QUEENS 01's 2026 partial-year total is already 46.7% above its 2025 full-year total, while the city-wide daily rate has fallen. | Flag QUEENS 01 for review; do not change the dispatch rule based on this historical comparison alone. |
| INS-03 | December's pooled total appears 17.4% below February, but the complete-year average is only 4.3% lower. | Show complete-year coverage and normalised averages alongside pooled totals. |
| INS-04 | Temperature and complaints are positively associated overall, but the relationship is much weaker within months. | Retain a modest below-10°C weather downgrade; do not interpret correlation as causation. |
| INS-05 | Mondays average 114.2 complaints and Saturdays 69.6; Saturday is 39% lower. | Use a rolling 7-day count so every weekday is represented. |
| INS-06 | July and August have the highest monthly averages; winter months are about 40–47% lower than July. | Keep the annual P75/P90 baseline and apply the separate cold-weather downgrade; do not create seasonal thresholds without approval. |
| INS-07 | Recorded complaints declined after 2023; 2026's daily rate is about 10% below 2025. | Keep the 105-week baseline documented and monitor descriptor-definition sensitivity. |
| INS-08 | Rat Sighting accounts for 63.2% of all records; descriptor mix is not uniform. | Use the same descriptor definition for historical thresholds and live counts. |

## INS-01 — MANHATTAN 11's 2025 spike may influence its thresholds

**Question:** Could the unusually high 2025 count be raising MANHATTAN 11's 105-week P75 and P90 thresholds?

- **Observed values:** MANHATTAN 11 recorded 1,758 complaints in 2025 (52 calendar weeks; 33.8 per week) and 474 from 1 Jan to 2 Dec 2026 (48 weeks; 9.9 per week).
- **Historical baseline:** The 105-week mean is 23.2 complaints/week, P75 is 41 and P90 is 49, based on `data/board_summary_105w.csv`.
- **Live-count context:** A 7-day count of 41 is approximately 4.1 times the board's 2026 weekly average of 9.9. This comparison is descriptive and does not by itself establish a change in underlying rodent abundance.
- **Descriptor mix:** “Signs of Rodents” accounts for 5,795 of 9,606 MANHATTAN 11 records (60.3%). The next-highest board share in the saved board-level descriptor table is BRONX 01 at 13.7%.
- **How checked:** Rebuilt MANHATTAN 11 weekly counts from the NYC 311 API for the same 105-week window (1 Dec 2024–29 Nov 2026), using 105 Sunday-ending weekly bins and inclusive linear percentile interpolation (PERCENTILE.INC / linear). The reconstructed full-window P75/P90 reproduce the committed baseline exactly (41/49).
- **Sensitivity result:** **COMPLETED — 7 Dec 2026.** Excluding the 52 weekly observations ending in 2025 leaves 53 observations. Recomputed mean = **12.0**, P75 = **14.0**, P90 = **17.8**. Compared with the full-window baseline, P75 falls by **27.0 (65.9%)** and P90 falls by **31.2 (63.7%)**.
- **Source-snapshot caveat:** The live API reconstruction's full-window mean is **22.9048**, versus **23.2** in the committed baseline, although the full-window P75/P90 match exactly. The API query returned calendar-year totals of 176 (2024), 1,758 (2025) and 471 (2026, only through 29 Nov); the earlier 2026 observation of 474 runs through 2 Dec. Treat the mean mismatch as a small source-snapshot difference and retain it in the audit trail.
- **Decision change:** Do not silently replace the official P75/P90 thresholds. Keep 41/49 in the operational baseline until an authorised policy review approves a change. The sensitivity result shows the 2025 spike materially affects the threshold distribution; it does not prove that the underlying rat population changed by the same proportion as complaints.

## INS-02 — QUEENS 01's 2026 partial-year total is already above 2025

**Question:** Is QUEENS 01 moving differently from the city-wide trend?

- **Observed values:** QUEENS 01 recorded 893 complaints in 2025 and 1,310 from 1 Jan to 2 Dec 2026. The partial-year raw total is **46.7% higher** than the 2025 full-year total.
- **Exposure-adjusted comparison:** Using the stated 52-week and 48-week conventions, the rates are approximately **17.2 per week** in 2025 and **27.3 per week** in 2026. The weekly rate comparison is distinct from the 46.7% raw-total increase.
- **City context:** The city-wide daily rate fell from 85.8 complaints/day in 2025 to 77.1/day in 2026 through 2 Dec, a decrease of about 10%.
- **Board thresholds:** QUEENS 01's 105-week P75 is 26 and P90 is 38 complaints/week.
- **How checked:** Compare board-level annual counts and exposure-adjusted weekly rates with the city-wide daily rates; use the 105-week board threshold file for the P75/P90 context.
- **Decision change:** Flag QUEENS 01 for monitoring and operational review. Do not treat the historical aggregate as a live dispatch signal or change the policy thresholds from this comparison alone.

## INS-03 — Pooled December totals give a misleading month comparison

**Question:** Does December really have substantially fewer complaints than February?

- **Observed values:** The pooled December total is 12,200, apparently 17.4% below February's 14,762.
- **Coverage adjustment:** December has only 6 complete years in the comparison. Excluding the 89 records from partial December 2026 leaves 12,111 records, or **2,018.5 per complete year** (12,111 ÷ 6).
- **February:** February has 7 complete years and averages **2,108.9 per complete year** (14,762 ÷ 7).
- **Result:** The normalised December average is only about **4.3% lower** than February, not 17.4%.
- **How checked:** Use `by_month` in `data/evidence.json`; divide the count from complete years by the number of complete years for each month.
- **Decision change:** Present complete-year coverage and per-year averages alongside pooled totals. Do not use the unadjusted pooled comparison to claim a large seasonal difference.

## INS-04 — Temperature is associated with complaint volume, but month explains part of the relationship

**Question:** How strongly do daily rodent complaints move with temperature, and does the relationship remain within the same month?

- **Observed values:** The weather comparison uses 2,524 matched days. The overall correlation between daily maximum temperature and complaints is **r = 0.55**.
- **Within-month comparison:** The average of the month-specific correlations is **r = 0.22**. Examples include January 0.41, February 0.57 and July -0.01.
- **Temperature bands:** Days below 10°C average **70.5 complaints/day** (657 days), compared with **107.0/day** at or above 10°C (1,867 days).
- **Rain check:** Summer complaint averages are 122.1 after a rainy day and 122.5 after a dry day, showing almost no difference in this descriptive comparison.
- **How checked:** Temperature bands and correlations from `data/evidence.json`; rain check from the Step 2 notebook output.
- **Decision change:** The evidence supports only a modest cold-weather adjustment. The policy's below-10°C downgrade should remain a cautious operational rule, not a causal claim that cold weather reduces rat abundance or complaints.

## INS-05 — Complaint volume differs by weekday

**Question:** Are complaints evenly distributed across the days of the week?

- **Observed values:** Average daily complaints are Monday 114.2, Tuesday 113.0, Wednesday 109.2, Thursday 105.8, Friday 96.6, Saturday 69.6 and Sunday 73.5.
- **Comparison:** Saturday averages **39% fewer complaints than Monday**.
- **Coverage:** Each weekday has 361 complete days in the saved weekday summary. The weekday counts sum to 246,191 because the single record on 2 Dec 2026 is excluded from the complete-day calculation; the daily series contains 2,527 complete days.
- **How checked:** Compare the `by_weekday` values in `data/evidence.json`, using average complaints per complete day rather than pooled totals alone.
- **Decision change:** Use a rolling 7-day window for operational prioritisation so that each weekday is represented once. Avoid comparing a single weekday with a full week or interpreting reporting patterns as direct changes in rodent abundance.

## INS-06 — July and August are the peak months; winter averages are lower

**Question:** Which months have the highest and lowest average complaint totals after adjusting for complete-year coverage?

- **Observed values:** July averages **3,804.0 complaints/year** and August **3,801.7**. Winter examples are January 2,285.0, February 2,108.9 and December 2,018.5 per complete year.
- **Seasonal difference:** These winter monthly averages are approximately 40–47% below July's average.
- **How checked:** Use `by_month` in `data/evidence.json` and compare each month's count from complete years divided by its number of complete years. December uses six complete years; the other months use seven.
- **Decision change:** Retain the annual 105-week P75/P90 baseline and apply the separate below-10°C weather downgrade. Annual thresholds naturally mean fewer boards may reach High in winter. A seasonal baseline would be a separate policy change and should not be introduced without review and approval.

## INS-07 — Recorded complaints declined after 2023

**Question:** Does the recent city-wide trend support using a rolling historical baseline, and could changes in complaint descriptors affect the thresholds?

- **Observed values:** The annual total peaked at **41,748 in 2023**. The 2025 total was **31,312**, 25.0% below 2023.
- **Partial-year context:** The 2026 total through 2 Dec is 25,893 records. Its daily rate is approximately **77.1 complaints/day**, compared with **85.8/day** in 2025, a decrease of about 10%. Do not compare the partial-year raw total directly with a full-year total.
- **Baseline context:** The 105-week P90 is lower than the seven-year baseline in the comparison recorded in the Step 1 analysis. Examples: BROOKLYN 04 changes from 35.0 to 20.6 complaints/week; BROOKLYN 01 changes from 40 to 27.
- **Descriptor sensitivity:** The Step 1 change test found that removing “Condition Attracting Rodents” would remove 18.8% of rows and reduce mean P90 by 18.1%, with board-level changes ranging from 0% to 38.9%.
- **How checked:** Compare annual totals and daily rates in `data/evidence.json` and retain the descriptor-removal change-test result as a sensitivity check from the Step 1 notebook analysis.
- **Decision change:** Keep the documented 105-week baseline for the current policy and make the descriptor definition explicit. Recalculate both historical thresholds and live counts together if the complaint-type/descriptor inclusion rule changes.

## INS-08 — Rat Sighting is the dominant complaint descriptor

**Question:** Which descriptor categories make up the historical rodent complaint dataset?

- **Observed values:** Rat Sighting = **155,577 (63.2%)**; Condition Attracting Rodents = **46,094 (18.7%)**; Signs of Rodents = **26,984 (11.0%)**; Mouse Sighting = **17,481 (7.1%)**; Rodent Bite – PCS Only = **56**. The counts sum to 246,192.
- **How checked:** Recalculate descriptor counts from the source CSV grouped by `descriptor` and compare them with `by_descriptor` in `data/evidence.json`.
- **Interpretation:** The dataset combines sightings, signs and conditions that may attract rodents. These categories are not interchangeable measures of rat abundance.
- **Decision change:** Use the same descriptor definition when calculating historical P75/P90 thresholds and live complaint counts. If the definition changes, rebuild both sides consistently and document the impact before changing the operational policy.

## Evidence integrity note

The snapshot was rebuilt from the source CSV on 8 Dec 2026 (15/15 checks). An earlier hand-restored snapshot had “Signs of Rodents” and “Mouse Sighting” swapped for 13 boards; the rebuild corrected this.

The 15 checks are: 8 fixed checks that run only when the file has exactly 246,192 rows (5 compare with the saved Step 1 notebook output: row count, rows per year, borough shares, valid boards = 59, daily series = 2,527 days; 3 are internal sums) plus 7 structural reconciliation checks (borough, board and descriptor totals, board count, months per board). They show the file is internally consistent and matches the notebook; they are not an independent verification of NYC's source data.

Items that depend on runs outside this repository (the INS-01 API sensitivity run, the 2023 API count, and the Step 1 / Step 2 notebook figures quoted in INS-04 and INS-07) are recorded as reported by those runs and were not re-run when this register was updated.
