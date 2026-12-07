# Rodent Watch — Change log

## 7 December 2026 — Review feedback follow-up

| Feedback area | Change made | Verification status |
|---|---|---|
| Rolling live complaint windows | Both 7-day and 28-day counts are anchored to the latest published NYC 311 rodent record; the ending timestamp is shown in the dashboard. | Source reviewed; live API comparison pending. |
| Rehearsal crew allocation | Removed the hard-coded three-board cap. The crew pool and each board's `crews_needed` now determine how many eligible boards can be assigned. | Source reviewed; multi-board rehearsal run pending. |
| Weather timing | Uses today's Open-Meteo daily maximum (`temperature_2m_max[0]`) and its date (`daily.time[0]`). | Source reviewed; live forecast comparison pending. |
| Operational note parsing | RAISE/LOWER are matched at the beginning of a note; conflicting instructions require manual review. | Source reviewed; scenario tests pending. |
| Error visibility and dependency stability | Added visible error styling and pinned Chart.js to version 4.4.7. | Source reviewed; browser check pending. |
| Decision policy scope | Clarified the 8-board operational scope, limitations, data lag, and human approval requirement. | Documentation reviewed. |
| Pip decision-rule wording | Updated the weather rule from tomorrow to today's forecast maximum to match the code and policy. | Source updated; deployed UI check pending. |

See [TEST_LOG.md](./TEST_LOG.md) for completed checks and remaining validation.

**Important:** These changes improve the coursework decision-support prototype. They do not establish that the dashboard is ready for real-world dispatch. Live API comparisons, browser checks, and rebuilding evidence from the original source CSV remain outstanding.
