# Rodent Watch — Final Project Methodology and Validation Notes

**Project status:** Working document for the Final Project due 23:59 (Ireland time), Thursday 17 December 2026.  
**Repository:** `tutran10032003-star/Rodent_Watch`  
**Purpose:** Consolidate the project design, data preparation decisions, threshold validation, seasonality findings, operational assumptions, and the pending live-data reporting-lag test in one place. This is a working project record, not a claim that every validation is complete.

---

## 1. Decision context

The project is framed as a decision-support proposal for the Head of Operations of a typical fictional city pest-control service. The service uses NYC 311 rodent complaints to prioritise community districts for inspection and baiting crews.

The operational decision is to:
- identify which community districts should receive priority;
- assign each district a **High**, **Medium**, or **Watch** status;
- support a daily inspection and baiting plan under limited crew capacity.

**Operational assumptions supplied for the proposal**
- Three fictional crews are available per day.
- The service covers eight districts in the daily operational plan.
- The daily priority list is prepared at **08:00 ET**.
- The priority classification is a decision-support input; it does not replace operational judgement or field verification.

## 2. Data source and preparation

### 2.1 Primary data

The primary source is the NYC OpenData **311 Service Requests** dataset, filtered to rodent complaints using the `complaint_type = 'Rodent'` field.

The project dataset contains approximately **246,192 rodent complaint records**. The prepared evidence file contains 246,192 rows; one incomplete-day record is excluded from the complete-week analysis where appropriate. Community-board records that do not map to a residential community district are flagged rather than silently discarded.

### 2.2 Analysis window and coverage

The district-week analysis uses **105 weeks**, from **1 December 2024 to 29 November 2026**, across **59 community districts**.

Validation of the weekly district matrix confirmed:
- 105 weekly observations;
- 59 districts;
- zero missing district-week cells;
- all 105 weeks contain records for all 59 districts.

The 105-week window is a recency-focused design choice. It places greater weight on recent operating conditions than a much longer historical period. It does not, by itself, prove better predictive accuracy. A formal back-test would be needed to establish whether the shorter window improves future prioritisation.

### 2.3 Data-quality treatment

- The analysis distinguishes residential community districts from non-residential or unmapped community-board records.
- A total of **1,448 non-residential community-board rows** are flagged for transparency rather than being silently assigned to a residential district.
- Weekly comparisons use a consistent district-week structure.
- The dashboard and supporting files should retain the original evidence and district mapping used by the project.

## 3. Priority classification methodology

For each district, historical weekly complaint counts are used to calculate district-specific percentile thresholds.

| Priority | Rule |
|---|---|
| **High** | Weekly complaints are greater than or equal to the district's P90 |
| **Medium** | Weekly complaints are greater than or equal to P75 but below P90 |
| **Watch** | Weekly complaints are below P75 |

Districts are ranked by **weekly complaint count divided by their own P90 threshold**. This expresses current demand relative to the district's historical high-activity threshold and avoids ranking districts solely by raw complaint volume.

The proposed daily list is designed around the stated operational capacity of three crews per day. The classification supports prioritisation; the number of crews available remains a separate operational constraint.

## 4. Seasonality validation

### 4.1 Why seasonality was tested

A potential limitation of annual thresholds is that they may classify a larger share of districts as High during summer than during winter. This can happen because rodent complaint volumes vary seasonally, even when the increase is part of a recurring seasonal pattern.

To examine this, the share of district-weeks classified as High, Medium, and Watch was calculated for each calendar month. Average total complaints per week were also calculated.

### 4.2 Monthly results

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

Overall, **12.5%** of district-weeks were High, **17.2%** were Medium, and **70.3%** were Watch.

The share of High district-weeks ranges from **2.3% in December** to **25.4% in June**. Average weekly complaint volume ranges from **351 in December** to **753 in August**. These results show substantial seasonal variation.

### 4.3 Decision: retain annual thresholds

Two approaches were considered:

1. **Annual thresholds:** use the same district-specific P75 and P90 thresholds throughout the year.
2. **Seasonal thresholds:** calculate separate thresholds for different seasons or months, identifying activity that is unusually high relative to that season.

The project retains annual thresholds as the primary operational baseline because the decision concerns **absolute service workload and crew allocation**. A high summer complaint volume may be seasonally expected but still represents real work for inspection and baiting crews. Seasonal thresholds could reduce High classifications during peak months and potentially conceal increased absolute workload.

Seasonal thresholds remain a useful alternative for a different question: whether a district is experiencing unusually high activity compared with its normal seasonal pattern. They are not adopted as the main crew-allocation rule in this project.

## 5. Threshold sensitivity: 105 weeks versus seven years

To assess the effect of the observation-window choice, district-specific P90 thresholds from the 105-week analysis were compared with P90 thresholds from a seven-year summary. All **59 districts** were matched.

### 5.1 Summary of comparison

| Measure | Result |
|---|---:|
| Mean P90 difference (105-week minus seven-year) | -3.1 complaints |
| Standard deviation of difference | 3.4 |
| Minimum difference | -14.4 |
| Median difference | -3.0 |
| Maximum difference | +6.0 |
| Mean percentage change | -16.0% |
| Median percentage change | -16.7% |
| Minimum percentage change | -42.9% |
| Maximum percentage change | +18.8% |

The 105-week P90 thresholds are generally lower than the seven-year thresholds. The largest percentage increase is in **Queens Community District 1 (+18.8%; 38 versus 32)**. The largest percentage decreases include **Manhattan Community District 5 (-42.9%; 4 versus 7)**, **Bronx Community District 2 (-41.7%; 7 versus 12)**, and **Brooklyn Community District 4 (-41.1%; 20.6 versus 35)**.

The average P75 threshold across districts is 12.6 complaints and the average P90 threshold is 16.2, giving an average P75–P90 gap of 3.6 complaints.

### 5.2 Interpretation and limitation

The comparison shows that the choice of historical window materially affects district thresholds. The recent window generally produces lower P90 values, which may make the classification more responsive to recent conditions.

However, a lower threshold does not automatically mean a more accurate or effective model. The comparison is a sensitivity analysis, not a predictive-performance test. A formal back-test using later outcomes would be needed to establish whether the 105-week window leads to better prioritisation than the seven-year alternative.

The 105-week period is retained because the project prioritises recent operating conditions, while the seven-year comparison is disclosed as a robustness check.

## 6. Live data and reporting-lag validation

### 6.1 Why this matters

The proposed operational list is prepared at **08:00 ET**, using the latest available NYC 311 records. However, complaints may appear in the public dataset after the initial retrieval. If records are added retrospectively, the first daily list may not contain all complaints eventually associated with the same date window.

The project therefore tests whether a fixed historical window changes when the API is queried again later.

### 6.2 Snapshot method

The validation uses two API snapshots of exactly the same fixed date window:

1. **First snapshot:** retrieve grouped rodent complaint counts by created date and community board.
2. **Later snapshot:** retrieve the same date window again after a delay.
3. **Comparison:** compare counts by date and community board, then calculate the net change.

The comparison reports:
- total complaints in the first retrieval;
- total complaints in the later retrieval;
- net additional records;
- daily changes;
- community-board-level changes;
- net reporting gap as a percentage of the later snapshot total.

The calculation is:

`Net reporting gap (%) = (Later total - First total) / Later total \times 100`

This is a measure of **net change between two retrievals**, not a definitive estimate of every complaint that was delayed. Records may also be updated or removed between retrievals.

### 6.3 First snapshot recorded

The first snapshot was successfully collected on **11 December 2026 at 17:56 UTC**.

| Item | First snapshot |
|---|---:|
| Fixed window start | 26 November 2026 |
| Fixed window end | 10 December 2026 |
| Complaints returned | 1,026 |
| Grouped date/community-board rows | 494 |
| JSON file | `snap_first_20261211_175608.json` |
| CSV file | `snap_first_20261211_175608.csv` |

The files were saved under:

`C:\Users\Hp\Documents\lag_snapshots\`

### 6.4 Pending second snapshot and result

A second snapshot of the same 26 November–10 December 2026 window is planned for **13 December 2026**. The comparison and final reporting-gap result are pending.

**Do not interpret the first snapshot's 1,026 complaints as the final count for this window.** It is the count returned at the first retrieval only.

Once the second snapshot is available, insert:
- second retrieval timestamp;
- second snapshot total;
- net added records;
- net reporting gap percentage;
- dates and districts with the largest changes;
- implications for the 08:00 ET operational list.

If no increase is observed, report that result accurately and state that this particular comparison did not detect net additions. Do not claim that reporting lag does not exist in general.

## 7. Live weather input

The project also considers Open-Meteo weather information as a supplementary live input. Weather should be treated as contextual information rather than a proven causal predictor of complaint volume.

Any weather-based adjustment to a priority level should be disclosed and tested against the season-only baseline. A cold forecast should not automatically reduce a district's priority unless the decision rule and its validation support that adjustment.

## 8. External case-study evidence

The proposal uses Chicago's 2013 predictive rodent-baiting pilot involving Carnegie Mellon as an example of data-informed pest-control operations.

The project also considers the Chicago Inspector General's 2026 audit, including the discussion on page 22, note 37, concerning records being abandoned. The full report title and source link should be included in the final appendix beside the quoted passage.

A separate 2018 *Frontiers* study is used to qualify the interpretation of 311 complaints: complaint volume is a measure of reported service demand and should not automatically be treated as a direct measurement of actual rat abundance.

**Final citation check required:** verify the exact titles, authors, publication details, page/note reference, and URLs against the original documents before submission. Do not rely on this working note as a substitute for the original sources.

## 9. Limitations and interpretation

The project has several limitations:

1. **Complaints are not a direct count of rats.** They reflect reported incidents and residents' willingness or ability to submit complaints.
2. **Reporting lag may affect live data.** The two-snapshot comparison is still pending.
3. **The observation window affects thresholds.** The 105-week and seven-year comparison demonstrates sensitivity to the selected historical period.
4. **Seasonality affects priority shares.** Annual thresholds represent absolute workload, not unusual activity relative to each season.
5. **Weather is supplementary.** Its value as an operational adjustment must be tested rather than assumed.
6. **Capacity is constrained.** Three crews per day cannot necessarily address every district classified as High; prioritisation supports, but does not eliminate, operational trade-offs.
7. **Threshold validation is not a forecast-accuracy test.** Back-testing against subsequent outcomes would be needed to evaluate predictive performance.

## 10. Final project decisions and remaining tasks

### Decisions already supported by analysis

- Use the 105-week dataset as the primary recent operating baseline.
- Retain district-specific annual P75/P90 thresholds for the main operational classification.
- Use the district's own P90 as the denominator for relative ranking.
- Report seasonal variation rather than silently normalising it away.
- Disclose the seven-year comparison as a threshold sensitivity check.
- Treat NYC 311 complaint records as an indicator of reported demand, not a direct measure of rat abundance.
- Treat live weather as supplementary unless its operational value is validated.

### Remaining before submission

- [ ] Collect the second fixed-window NYC 311 snapshot.
- [ ] Compare the two snapshots and complete Section 6.4.
- [ ] Verify the Chicago Inspector General report title, URL, page 22, and note 37.
- [ ] Verify the Chicago 2013 pilot and 2018 *Frontiers* references against original sources.
- [ ] Check that the dashboard, proposal, report, and slides use consistent threshold definitions and operational assumptions.
- [ ] Complete final citation and appendix checks before the 17 December 2026 deadline.

---

**Working-document note:** This file consolidates the project's current methodology and validation evidence. Update the pending sections when new results are available; do not present pending tests as completed.
