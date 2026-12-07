# Rodent Watch data dictionary

## Historical evidence: `data/evidence.json`
| Field | Meaning |
|---|---|
| `meta.rows` | All prepared NYC 311 rodent complaint records in the saved snapshot. |
| `meta.valid_board_rows` | Records mapped to one of the 59 valid Community Boards. |
| `meta.flagged_board_rows` | Records whose Community Board could not be mapped under the preparation rule. |
| `by_year` | Complaint records by year; 2026 is partial through the saved file's end date. |
| `by_month` | Pooled monthly counts and average per complete year. Use the average for seasonal comparison because December has only six complete years. |
| `by_weekday` | Average daily complaints by weekday. |
| `by_descriptor` | Complaint descriptor counts. The NYC 311 complaint type is Rodent; descriptor is the category. |
| `by_borough` | Record counts and shares by borough. |
| `board_month` | Historical counts by Community Board and calendar month. |
| `board_year` | Historical counts by Community Board and year. |
| `board_total` | Historical counts by Community Board. |
| `weather` | Descriptive historical temperature relationships and temperature bands. Not a forecast or causal estimate. |
| `checks` | Validation check totals from the supplied notebook output. |

**Provenance:** `evidence.json` and `evidence_log.txt` were reconstructed from notebook output pasted by the project owner into the project chat. They are aggregate snapshots, not raw records and were not regenerated from the original CSV in this repository.

## Board thresholds
- `data/board_summary_105w.csv`: one row per Community Board, with `mean`, `p75`, and `p90` over 105 calendar weeks (01 Dec 2024–29 Nov 2026). This is the operational baseline used by Decision Policy v1.
- `data/board_summary_7yr.csv`: the earlier 7-year comparison baseline. It is retained for comparison and is not used for daily classification.
- `weeks`: number of weekly observations in the baseline.

## Published operational Sheet
The public CSV is read at runtime. Expected columns:

| Column | Meaning | Trust label |
|---|---|---|
| `board_id` | Community Board identifier, normalised to e.g. BROOKLYN 03. | Identifier |
| `crews_available` | Total city-wide crews available, repeated across rows. | Fictional coursework assumption |
| `crews_needed` | Crews required by this board if selected. | Fictional coursework assumption |
| `sensitive_sites` | Count of sensitive sites used as a tie-breaker. | Fictional coursework assumption |
| `last_inspection_days` | Days since the last inspection, used as a tie-breaker. | Fictional coursework assumption |
| `notes` | Optional RAISE or LOWER operational note. | Fictional coursework assumption |
| `rehearsal_weather` | Optional row-level temperature override. | What-if control |
| `rehearsal_crews` | Optional city-wide crew-count override; first non-blank value is used. | What-if control |

The Sheet's sensitive-site, inspection-age, notes and crew fields are simulated assumptions for coursework, not verified operational records.

## Live sources
- **NYC Open Data 311 API:** `https://data.cityofnewyork.us/resource/erm2-nwe9.json`; filter `complaint_type='Rodent'`; group by `community_board`; retrieve rolling 7-day and 28-day counts on page load. The 28-day count is context only and is not part of the approved tie-break.
- **Open-Meteo Forecast API:** `https://open-meteo.com/`; New York City daily `temperature_2m_max`; tomorrow's maximum is used for the <10°C adjustment. Attribution: Weather data by Open-Meteo.com (CC BY 4.0).

## Decision output
The deterministic policy is documented in the repository root `Decision_Policy.md`. Pip receives a read-only summary of the computed result and may explain it, but cannot change priority or allocation.
