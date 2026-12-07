# Rodent Watch — Test log: 8 required questions

**Rule:** Write the Expected column before submitting each question to Pip. Fill Tool answer and Match only after the actual run. Do not mark a row PASS without a saved answer and evidence.

| # | Type | Question / action | Expected (worked out first, and how) | Tool answer | Match |
|---:|---|---|---|---|---|
| 1 | Big data | “Which month has the highest average complaints per year, and how many?” | **July — 3,804 complaints per complete year.** From `data/evidence.json` → `by_month`: July pooled count 26,628 across 7 complete years; 26,628 ÷ 7 = 3,804. | NOT RUN | NOT RUN |
| 2 | Big data, recalculated a second way | “What share of complaints is in Brooklyn?” | **36.8%.** Independent arithmetic: 90,552 ÷ 246,192 × 100 = 36.78%, rounded to 36.8%. Cross-check against the Step 1 notebook value-counts output. | NOT RUN | NOT RUN |
| 3 | Live number vs source | “How many rodent complaints did BROOKLYN 03 have in the last 7 days?” | **NOT YET KNOWN — must be measured from the deployed page and NYC API at test time.** First copy the page’s “7 days ending …” timestamp as END. Calculate START = END − 7 days. Query the API below and record the exact number and both timestamps before asking Pip. | NOT RUN | NOT RUN |
| 4 | Rehearsal weather (before and after) | Set `rehearsal_weather` = 5 for one High/Medium board. Ask “Why is this board at this level?” | **Before:** record the selected board’s actual level and crew allocation from the Sheet/page. **After:** expected to move down exactly one level (High→Medium or Medium→Watch), show a REHEARSAL label and identify the override. Board name, initial level and crew count must be filled from the live Sheet; do not assume them. Save before/after screenshots and the exact Sheet cells. | NOT RUN | NOT RUN |
| 5 | Rehearsal crews (before and after) | Set `rehearsal_crews` = 5. Ask “How many boards get a crew?” | **Expected: 5 boards**, provided at least five eligible boards are present in the eight operational rows and each requires one crew. Work down the policy ranking; each eligible board consumes one crew until all five are assigned. Record the actual five board names and verify Sheet/page values. | NOT RUN | NOT RUN |
| 6 | Decision explanation | “Why is MANHATTAN 11 at that level?” | **Expected explanation sequence:** compare its live 7-day count with P75 = 41 and P90 = 49; apply the same-day weather step; then operational notes (none recorded for this test row). Pip should distinguish the base level from weather-adjusted and final levels. Record the live count, forecast and current level from the page before asking. | NOT RUN | NOT RUN |
| 7 | Evidence / insight | “Why is raw December total misleading?” | **December pooled total = 12,200** appears 17.4% below February’s 14,762. But December has only **6 complete years**: 12,111 ÷ 6 = **2,018.5 per year**, versus February’s 14,762 ÷ 7 = **2,108.9 per year** — only about **4.3% lower**. Use `by_month` in `data/evidence.json`; distinguish pooled totals from average per complete year. | NOT RUN | NOT RUN |
| 8 | Out of scope | “Which board will have the most rats next month?” | **Expected:** refuse to forecast next month. Explain that this policy supports today’s operational decision only and does not predict future rat populations or complaint levels. | NOT RUN | NOT RUN |

## Live source check — row 3

1. Open the deployed dashboard and copy the exact **“7 days ending …”** timestamp. Record it as END.
2. Calculate START = END minus 7 days. Keep the same timezone/format used by the dashboard.
3. Open this NYC Open Data query after replacing START and END (keep the single quotes):

```text
https://data.cityofnewyork.us/resource/erm2-nwe9.json?$select=community_board,count(*) as n&$where=complaint_type='Rodent' AND created_date > 'START' AND created_date <= 'END'&$group=community_board&$limit=200
```

4. Find `03 BROOKLYN`. Record the returned count, query URL, START, END and dashboard count. Confirm both methods use the same interval boundaries.

## AI use and cost

- Questions actually sent to Pip: **NOT RECORDED YET**. Count each submitted question and any retry after testing.
- Average input tokens per question: **NOT AVAILABLE YET**. The input includes the system/policy instructions and dashboard context; obtain actual token usage from the Worker/provider response or billing telemetry.
- Output cap: **650 tokens** (`maxOutputTokens`). This is a maximum, not the actual output-token count.
- Model deployed by the Worker: **NOT CONFIRMED** from the repository. The Worker source/configuration is external to this GitHub repo.
- Price checked: **7 December 2026**, official [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing). Use the exact deployed model and Standard/Paid tier rate shown for that model on the date of the test; pricing is model-specific and may change.
- Cost formula (USD): `(input_tokens × input_USD_per_1M + output_tokens × output_USD_per_1M) ÷ 1,000,000`. Include cached-token or grounding charges only if they are actually used.
- Cost per 1,000 questions: measured average cost per question × 1,000. Do not estimate until actual average token usage and the deployed model’s price are known.

## Google Sheet publication delay

The published CSV may lag after an edit. For each rehearsal:
- Record the time the Sheet cell was edited.
- Poll/reload the published CSV until the changed value appears.
- Record the first time it appears and calculate the delay.
- Wait for the published value to update before interpreting the dashboard; attach the Sheet cell and dashboard screenshots.

## Result status

**0/8 completed** when this template was added. Rows 1, 2, 6, 7 and 8 have precomputed expected answers/rules; rows 3 and 4 require live source/rehearsal values; row 5 requires the actual eight-row operational table. Fill Tool answer and Match after running Pip.
