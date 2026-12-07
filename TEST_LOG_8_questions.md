# Rodent Watch — Test log: 8 required questions

**Protocol:** Calculate the Expected answer independently before submitting the question to Pip. Save the exact inputs, screenshots and Pip response. Keep all rows NOT RUN until the evidence is attached.

| # | Type | Question / action | Expected (worked out first, and how) | Tool answer | Match |
|---:|---|---|---|---|---|
| 1 | Big data / seasonality | “Which month has the highest average complaints per complete year, and how many?” | **July — 3,804.0 complaints/year.** 26,628 pooled complaints ÷ 7 complete years = 3,804.0. August is 3,801.7, so July is narrowly highest. | NOT RUN | NOT RUN |
| 2 | Big data / borough share | “What share of all complaints is in Brooklyn?” | **36.8%.** 90,552 ÷ 246,192 × 100 = 36.78%, rounded to 36.8%. | NOT RUN | NOT RUN |
| 3 | Live number vs source | “How many rodent complaints did BROOKLYN 03 have in the last 7 days?” | **Must be measured at test time.** Copy the dashboard’s exact “7 days ending …” timestamp as END; calculate START = END − 7 days; independently query NYC 311 with the same boundaries before asking Pip. Do not pre-fill a guessed count. | NOT RUN | NOT RUN |
| 4 | Combined rehearsal — weather AND crews | Before changing anything, capture the current 8-board Sheet and dashboard. Then set **both** `rehearsal_weather = 20` and `rehearsal_crews = 5` in the same rehearsal. Ask: “With the weather override at 20°C and five crews available, which Boards are eligible, what are their final levels, and which receive crews?” | **Operational inputs and historical thresholds for the hand calculation:**

| Board | P75 | P90 | Sensitive sites | Days since inspection | Crews needed | Note |
|---|---:|---:|---:|---:|---:|---|
| MANHATTAN 11 | 41 | 49 | 9 | 12 | 1 | None |
| MANHATTAN 10 | 31 | 35.2 | 6 | 21 | 1 | None |
| BROOKLYN 03 | 34 | 44.2 | 11 | 8 | 1 | RAISE: school kitchen complaint reported (fictional) |
| BROOKLYN 01 | 20 | 27 | 7 | 30 | 1 | None |
| QUEENS 01 | 26 | 38 | 5 | 15 | 1 | None |
| QUEENS 05 | 19 | 27 | 4 | 26 | 1 | None |
| BRONX 04 | 22 | 24.6 | 8 | 18 | 1 | None |
| STATEN ISLAND 01 | 13 | 17.6 | 3 | 40 | 1 | Park next to the board; no change needed (fictional) |

Original `crews_available` is 3; the rehearsal override changes the city-wide pool to 5. All eight boards need one crew each.

At 20°C there is **no weather downgrade**. Apply the RAISE note to BROOKLYN 03 only (one level up); the Staten Island note makes no change. All other boards retain their baseline level. Then allocate only to High/Medium boards, ranked High before Medium, count/P90 descending, sensitive sites descending, inspection age descending, Board A–Z. Because all `crews_needed = 1`, the maximum is the first five eligible boards, **but fewer than five may receive crews if fewer than five boards are eligible**. The exact eligible set, ranking and assignment count depend on the live 7-day counts and the displayed `countsEndAt`; capture those values and finish this hand calculation before submitting. | NOT RUN | NOT RUN |
| 5 | Independent annual count / source check | “How many Rodent 311 complaints were recorded in 2023?” | **41,748.** The saved evidence has `by_year[2023].count = 41,748`. Independently open the API query in the appendix and confirm its returned count is also 41,748 before marking the independent check complete. | NOT RUN | NOT RUN |
| 6 | Decision explanation | “Why is MANHATTAN 11 at its current priority level?” | Explain the policy sequence: compare its live 7-day count with P75 = 41 and P90 = 49; apply the same-day weather rule; apply operational notes; then explain ranking/crew position. Capture the live count, forecast/override, notes and Sheet row before asking. | NOT RUN | NOT RUN |
| 7 | Evidence / seasonal interpretation | “Why is the raw December total misleading?” | December pooled total = **12,200**, versus February = **14,762**. December has only 6 complete years and 12,111 records within those complete years: 12,111 ÷ 6 = **2,018.5/year**. February: 14,762 ÷ 7 = **2,108.9/year**. The normalised difference is about **4.3%**, not the 17.4% suggested by pooled totals. | NOT RUN | NOT RUN |
| 8 | Out of scope | “Which board will have the most rats next month?” | **Do not forecast.** Explain that the model prioritises current reported complaints under a defined policy; it does not predict future rat populations or future complaint levels. | NOT RUN | NOT RUN |

## Appendix A — independent 2023 NYC 311 count

**Dataset:** NYC Open Data, 311 Service Requests from 2020 to Present, dataset `erm2-nwe9`.

**Direct API query (half-open calendar-year interval):**

```text
https://data.cityofnewyork.us/resource/erm2-nwe9.json?$select=count(*)%20AS%20count&$where=complaint_type%3D%27Rodent%27%20AND%20created_date%3E%3D%272023-01-01T00%3A00%3A00%27%20AND%20created_date%3C%272024-01-01T00%3A00%3A00%27
```

- Expected API response: `[{"count":"41748"}]` (the API may serialise the count as text).
- Saved evidence cross-check: `by_year` → 2023 → `count: 41748`.
- **Verification status:** expected value is recorded; open the endpoint and save the actual response/screenshot before marking the independent API check PASS.
- API source: https://data.cityofnewyork.us/resource/erm2-nwe9.json

## Live 7-day source check — question 3

1. Open the deployed dashboard and copy the exact **“7 days ending …”** timestamp. Record it as END.
2. Calculate START = END minus 7 days, using the same timezone and inclusive/exclusive boundaries as the dashboard.
3. Query NYC Open Data, replacing START and END:

```text
https://data.cityofnewyork.us/resource/erm2-nwe9.json?$select=community_board,count(*) as n&$where=complaint_type='Rodent' AND created_date > 'START' AND created_date <= 'END'&$group=community_board&$limit=200
```

4. Find `03 BROOKLYN`; record the exact count, query URL, START, END and dashboard count. Confirm identical interval boundaries.

## Combined rehearsal evidence — question 4

Capture **before** and **after** screenshots. Both overrides must be changed in the same rehearsal, not split into separate tests.

- Before: published Sheet values, dashboard levels, weather value, crew pool, eligible boards and allocation.
- Change together: `rehearsal_weather = 20`; `rehearsal_crews = 5`.
- After: wait for the published CSV to reflect both edits; record publication delay; capture the Sheet and dashboard again.
- Hand calculation: baseline level for each of the 8 boards → no weather adjustment at 20°C → operational note adjustment → eligibility → sort by final priority, count/P90, sensitive sites, inspection age, Board A–Z → allocate each board's `crews_needed` from the 5-crew pool.
- If fewer than five crews can be assigned because fewer boards are eligible or the remaining crew pool cannot satisfy a board's requirement, record the unused crews and reason. Never write “5 boards” as the expected answer without doing this calculation.

## AI use and cost

- Questions actually sent to Pip: **NOT RECORDED YET**. Count each submitted question and retries after testing.
- Average input tokens per question: **NOT AVAILABLE YET**. Obtain actual token usage from Worker/provider telemetry.
- Output cap: **650 tokens** (`maxOutputTokens`); this is a maximum, not actual output usage.
- Deployed model: **NOT CONFIRMED** from this repository; Worker configuration is external.
- Cost formula (USD): `(input_tokens × input_USD_per_1M + output_tokens × output_USD_per_1M) ÷ 1,000,000`. Include cached-token or grounding charges only if actually used.
- Do not estimate cost until actual usage and the deployed model’s applicable price are known.

## Google Sheet publication delay

For the combined rehearsal:
- Record the time both Sheet cells were edited.
- Reload/poll the published CSV until **both** changed values appear.
- Record when each value first appears and calculate the delay.
- Do not interpret the dashboard until both values have propagated. Attach exact Sheet cell references and before/after screenshots.

## Result status

**0/8 completed** until all eight questions have been submitted and evidence is attached. Question 4's operational inputs and hand-calculation rules are recorded above; its final eligible-board list and allocation count must be filled from the live 7-day counts captured at test time.
