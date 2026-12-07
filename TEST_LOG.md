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
- [ ] Rebuild `data/evidence.json` and `data/evidence_log.txt` from the original `rodent_311_full.csv` source file. The source CSV is not present in the repository, so the existing aggregate snapshot/log have not been independently regenerated in this update.

**Status:** Source changes and documentation are committed; runtime/API and source-data rebuild checks remain outstanding. Do not use this log as evidence of live operational readiness.


### CI follow-up
- GitHub Actions run #26 (run ID `47925784187`) caught a syntax error introduced while changing the Pip weather-rule wording: an apostrophe terminated a single-quoted JavaScript string. The wording has been corrected to "Same-day forecast maximum..." in the latest commit. The correction passed in GitHub Actions run #28 (run ID `47925854511`); both validation steps completed successfully.
