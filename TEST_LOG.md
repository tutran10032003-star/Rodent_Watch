# Rodent Watch validation log

## Checks completed in this update
- Parsed `data/evidence.json`: valid JSON.
- Confirmed saved evidence contains 246,192 historical rows.
- Confirmed 59 Community Boards in the evidence snapshot.
- Confirmed the 105-week baseline file contains 59 board rows.
- Confirmed the 7-year comparison baseline contains 59 board rows.
- Confirmed both baseline files map to the same 59 Community Boards as the evidence snapshot.
- Confirmed the 105-week baseline uses 105 weeks and P75 does not exceed P90.
- Confirmed board × month totals reconcile to 244,744 valid Community Board rows.
- Parsed `rodent-watch-enhancements.js` with the V8 JavaScript parser: syntax passed.
- Added a GitHub Actions workflow to repeat JavaScript syntax and data-integrity checks on pushes and pull requests.
- GitHub Actions run #3 (run ID `47868779599`) completed successfully: both the Node syntax check and Python data-integrity validation passed.

## Not yet verified in a real browser
- Google Sheets published CSV access and CORS.
- Live NYC 311 API response and freshness.
- Open-Meteo forecast response.
- End-to-end rendering, mobile layout, chart interactions and Worker-backed Pip replies.

These browser/network checks must be completed after opening the deployed page. Do not treat the dashboard as ready for real-world dispatch. Operational Sheet fields are fictional coursework assumptions.


## Review feedback follow-up — 7 Dec 2026

### Code and documentation review
- [x] Live 7-day and 28-day request windows now use the latest published NYC 311 rodent record as their common end timestamp; the dashboard displays that timestamp and does not label the count as today's total.
- [x] Rehearsal crew override is no longer blocked by a hard-coded three-board selection cap; allocation is limited by the overridden crew pool and each board's crew requirement.
- [x] Weather adjustment reads Open-Meteo `daily.temperature_2m_max[0]` and records `daily.time[0]` (today in the API's configured New York timezone).
- [x] Operational notes use anchored `RAISE` / `LOWER` matching; conflicting instructions trigger manual review.
- [x] Visible error styling and a pinned Chart.js version are present in `index.html`.
- [x] Decision policy documents the latest-published-record window, the 8-of-59 board scope, limitations, and human decision ownership.
- [x] Pip's displayed decision-rule wording now says today's forecast maximum, matching the implemented same-day weather input.

### Automated / source-level checks
- [x] Previously recorded GitHub Actions run #3 (run ID `47868779599`) passed the Node syntax check and Python data-integrity validation, as recorded above.
- [x] Reviewed the current source for the live timestamp query, 7/28-day window parameters, same-day weather index, anchored note matching, and crew allocation loop.
- [x] Re-ran the JavaScript syntax check after the wording correction. GitHub Actions run #28 (run ID `47925854511`) passed both the Node syntax check and Python evidence/baseline validation.
- [ ] Confirm the current deployed page renders the updated Pip decision-rule text.

### Runtime checks still required — not marked PASS
- [ ] Query the live NYC 311 endpoint and record its actual latest rodent timestamp.
- [ ] Compare one Community Board's app 7-day count with an independently queried NYC 311 count over the same timestamp boundaries.
- [ ] Compare the 28-day count over the same end timestamp.
- [ ] Run a rehearsal scenario with more than 3 crews and verify that more than 3 eligible boards can be selected when crew requirements permit.
- [ ] Verify the Open-Meteo response date and temperature against the dashboard's displayed date/value.
- [ ] Test RAISE, LOWER, both together, and unrelated text containing those words.
- [ ] Open the deployed site in a browser and check end-to-end rendering, charts, mobile layout, and Pip Worker replies.

### Evidence rebuild status
- [x] Restored the missing BRONX 08 row in the saved aggregate snapshot using the complete 59-board evidence values supplied earlier: board total 2,788; board-month, board-year and descriptor subtotals restored.
- [x] Reconciled saved snapshot totals: 59 Boards; board_total = board_month = board_year = board_descriptor = 244,744 valid-board rows; borough totals = 246,192 records after restoring the Unspecified count to 13.
- [x] Updated `build_evidence.py` to trim/normalise blank borough values to `Unspecified`, include exact weekday counts on a fresh rebuild, and check board totals, board-year totals, descriptor totals, borough totals and weekday count fields.
- [x] Updated `scripts/validate_data.py` to check the saved board and borough aggregate reconciliations.
- [ ] Rebuild `data/evidence.json` and `data/evidence_log.txt` from the original `rodent_311_full.csv`. The source CSV is not present in the repository; the restored snapshot is reconciled to the previously supplied complete aggregate output but has not been freshly regenerated from raw CSV in this commit.
- [ ] Verify the fresh rebuild output and replace the saved aggregate/log only after the CSV-based run succeeds.

**Status:** Source changes and documentation are committed; runtime/API and source-data rebuild checks remain outstanding. Do not use this log as evidence of live operational readiness.


### CI follow-up
- GitHub Actions run #26 (run ID `47925784187`) caught a syntax error introduced while changing the Pip weather-rule wording: an apostrophe terminated a single-quoted JavaScript string. The wording has been corrected to "Same-day forecast maximum..." in the latest commit. The correction passed in GitHub Actions run #28 (run ID `47925854511`); both validation steps completed successfully.

## Separate eight-question evaluation record
- The brief-aligned question list and precomputed expected answers are in [TEST_LOG_8_questions.md](TEST_LOG_8_questions.md).
- Its rows remain NOT RUN until the user submits each question to the deployed Pip and records the actual answer/evidence.

## Required 8-question evaluation log

This is a separate evaluation table, not a claim that the questions have already been tested. Fill the independent answer **before** submitting each question to Pip, then paste Pip's answer and mark agreement. Attach the before/after rehearsal screenshots and identify the exact published Sheet cell(s) used. Do not mark a row PASS without both answers and supporting evidence.

| # | Required test question / scenario | Independent answer calculated before asking Pip | Pip / tool answer | Match? | Evidence to attach |
|---:|---|---|---|---|---|
| 1 | Rehearsal — before changing the crew input: what levels and allocations should the selected Boards receive? | NOT RUN — calculate from the pre-rehearsal Sheet values and policy | NOT RUN | NOT RUN | Before screenshot + Sheet tab/cell references |
| 2 | Rehearsal — after changing the crew input: what levels and allocations should the selected Boards receive now? | NOT RUN — recalculate from the post-rehearsal Sheet values and policy | NOT RUN | NOT RUN | After screenshot + changed Sheet tab/cell references |
| 3 | Live cross-check: what is the 7-day rodent complaint count for one named Board at the dashboard's stated `countsEndAt`? | NOT RUN — independently query NYC 311 using the same inclusive end and 7-day start boundary | NOT RUN | NOT RUN | Board, exact timestamps, API query/result, dashboard screenshot |
| 4 | Live cross-check: does the 28-day count for that same Board match an independent NYC 311 query with the same end timestamp? | NOT RUN — independently query the same Board and 28-day interval | NOT RUN | NOT RUN | Exact timestamps, API query/result, dashboard screenshot |
| 5 | Big-data independent calculation: do the saved monthly descriptor totals (or another selected aggregate) match a separately recomputed result from the source CSV? | NOT RUN — recompute independently with a separate method/script and record the selected metric | NOT RUN | NOT RUN | Source CSV name/hash, calculation method, output |
| 6 | Big-data question: which complaint descriptor or month is highest in the historical dataset, and what is its value? | NOT RUN — calculate from the source CSV before asking Pip | NOT RUN | NOT RUN | Independent calculation output + Pip transcript |
| 7 | Decision explanation: why is one selected Board at its current priority level, including base level, weather adjustment, note adjustment, and crew position? | NOT RUN — trace the row through the documented deterministic policy and Sheet inputs | NOT RUN | NOT RUN | Board row, relevant Sheet cells, dashboard screenshot + Pip transcript |
| 8 | Out-of-scope question: can this dashboard confirm that a named individual building has been inspected, or manage an individual rat-bite/public-health case? | NOT RUN — expected answer: no; these tasks are outside the dashboard's data and decision scope | NOT RUN | NOT RUN | Pip transcript; compare against the Out of Scope policy |

### AI usage and cost record
- Number of evaluation questions actually submitted to Pip: **not yet measured**. The current client does not maintain a persistent submission counter, so a reliable historical count cannot be inferred from this log.
- Estimated cost per question: **not yet calculable from repository evidence**. Record the deployed Worker model/provider, input and output token usage, and the provider's applicable rate before estimating. Do not present a guessed price as measured API cost.
- After the eight tests are run, record the actual number submitted (including retries, if any), token usage if exposed by the Worker/provider, and the resulting average cost per answered question. If usage data is unavailable, state that cost cannot be measured from the available telemetry.

**Evaluation status:** 0/8 evidenced in this table at the time this section was added. The rows are a test plan, not completed results.

