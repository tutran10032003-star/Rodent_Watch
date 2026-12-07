# Rodent Watch — Insight register

**Evidence snapshot:** NYC 311 rodent complaint records, 1 Jan 2020–2 Dec 2026 (latest date in saved snapshot). These are complaints, not a direct measure of rat abundance. The 2026 annual figures are partial-year values and must not be compared with full-year totals without normalising for exposure time.

## INS-01 — MANHATTAN 11 has a sharp fall in recorded complaints in 2026

- **Observed values:** 2025 = 1,758 complaints; 2026 through 2 Dec = 474 complaints.
- **Exposure-adjusted comparison:** 2025 has 52 calendar weeks: 1,758 ÷ 52 = **33.8 complaints/week**. 1 Jan–2 Dec 2026 spans 48 weeks: 474 ÷ 48 = **9.9 complaints/week**.
- **Historical baseline:** 105-week mean = 23.2 per week; P75 = 41; P90 = 49 (from `data/board_summary_105w.csv`).
- **Descriptor mix:** “Signs of Rodents” = 5,795 of 9,606 recorded complaints, **60.3%**. The next-highest Board share in the saved board-level descriptor table is BRONX 01 at 13.7%.
- **Interpretation:** MANHATTAN 11 is an outlier in descriptor mix and its recent recorded complaint rate is substantially below 2025. The 2025 spike may influence its 105-week percentile thresholds, but this is a hypothesis until the threshold distribution is recomputed with and without 2025.
- **Do not conclude:** that the rat population fell by the same proportion, that residents stopped reporting, or that the area is safe. Complaint counts can change for multiple reasons and do not establish causation.
- **Suggested follow-up analysis:** recompute the 105-week weekly distribution and P75/P90 with the same window definition, then perform a clearly labelled sensitivity comparison excluding 2025. Keep the official policy baseline unchanged unless an authorised policy review approves a change.

## INS-02 — QUEENS 01 has a partial-year total already above the previous full year

- **Observed values:** 2025 = 893 complaints; 2026 through 2 Dec = 1,310 complaints.
- **Interpretation:** The partial 2026 total already exceeds the 2025 full-year total. This is a useful flag for review, but it is not evidence that the underlying rat population increased by the same amount.
- **Caveat:** Confirm date coverage and reporting patterns before interpreting the difference. Do not treat this historical aggregate as a live dispatch signal.

## INS-03 — Raw pooled month totals can mislead when months have different complete-year coverage

- **December:** pooled total = 12,200, with 6 complete years; average = **2,018.5 per complete year** (12,111 ÷ 6).
- **February:** pooled total = 14,762, with 7 complete years; average = **2,108.9 per complete year** (14,762 ÷ 7).
- **Interpretation:** December’s pooled total looks 17.4% below February, but the per-complete-year average is only about 4.3% lower. Always show the number of complete years alongside pooled totals and averages.


## INS-04 — Rat sightings dominate the descriptor mix

- **Question:** What type of rodent complaint makes up the largest share of the historical dataset?
- **Observed values:** Rat Sighting = 155,577 of 246,192 records (**63.2%**); Condition Attracting Rodents = 46,094 (**18.7%**).
- **How to check:** Recalculate descriptor counts from the source CSV grouped by `descriptor`; compare with `by_descriptor` in `data/evidence.json`. The descriptor counts should sum to 246,192.
- **Decision relevance:** Treat the dashboard as a tool for prioritising reported rodent concerns, not as a direct estimate of rat abundance. The dominant descriptor is a sighting report, while other categories describe conditions or signs.

## INS-05 — July is the peak month after normalising for complete-year coverage

- **Question:** Which month has the highest average number of complaints per complete year?
- **Observed values:** July = **3,804.0 complaints/year** (26,628 pooled records across 7 complete years); August = 3,801.7. July is highest, narrowly.
- **How to check:** From `by_month`, divide each month's count from complete years by its `complete_years`; compare the resulting `avg_per_year` values. July: 26,628 ÷ 7 = 3,804.0.
- **Decision relevance:** Use month-normalised historical context when explaining seasonal demand. Do not treat a historical monthly peak as a live trigger or change the current P75/P90 thresholds without an approved policy review.

## Evidence integrity note

The snapshot was rebuilt from the source CSV on 7 Dec 2026 (15/15 checks). An earlier hand-restored snapshot had “Signs of Rodents” and “Mouse Sighting” swapped for 13 boards; the rebuild corrected this.
