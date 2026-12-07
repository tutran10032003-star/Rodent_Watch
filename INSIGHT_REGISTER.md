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

## Evidence integrity note

The saved aggregate snapshot now reconciles to 59 Boards and 244,744 valid-board rows, including BRONX 08. Its board totals, board-month totals, board-year totals and board-descriptor totals each sum to 244,744; borough totals sum to all 246,192 records after assigning blank borough values to “Unspecified”. This is a restoration from the previously supplied complete aggregate output, not a fresh raw-CSV rebuild in this commit. The source CSV rebuild and matching original log remain a separate verification task.
