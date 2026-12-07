# Evidence snapshot

This folder contains evidence inputs used by the Rodent Watch dashboard.

## `evidence_from_notebook.json`

A formatted JSON snapshot copied from saved notebook outputs. It is intentionally marked as `PARTIAL` because it has not been regenerated from the complete source dataset in this build.

### Main sections

| Key | Meaning |
|---|---|
| `meta` | Row count, date range, and valid/flagged Community Board rows |
| `by_year` | Annual complaint totals; `partial: true` marks an incomplete year |
| `by_month` | Pooled monthly totals and approximate average per year |
| `by_weekday` | Average complaints per weekday |
| `by_borough` | Borough share of complaints |
| `boards_per_borough` | Number of Community Boards represented in each borough |
| `weather` | Weather/complaint correlations and temperature bands |
| `change_test` | Comparison of P90 baselines across 105-week and 361-week windows |
| `audit_notes` | Known caveats that must be resolved before publication |

## Important validation notes

- Rebuild the final evidence file from the source CSV using `build_evidence.py`; do not treat this partial snapshot as the final analytical output.
- The borough percentages in the JSON are preserved exactly as supplied, but they conflict with earlier project notes: this snapshot says Brooklyn 36.8% / Manhattan 26.2%, while earlier notes say Manhattan 36.8% / Brooklyn 26.2%. Verify against the source rows.
- The `change_test.prediction` value (`about -30%`) conflicts with the reported mean P90 change (`-18.1%`). Use the measured result unless a rebuilt analysis establishes otherwise.
- Weather correlation is descriptive, not causal. Weather credit: Open-Meteo.com (CC BY 4.0).
- The 2026 annual total is partial through the date recorded in `meta.date_max`.

This snapshot is for development and evidence traceability. It should not be presented as live NYC 311 data or as a fully regenerated evidence dataset.
