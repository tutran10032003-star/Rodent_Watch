# Evidence data and reproducibility

This folder contains evidence snapshots and validation outputs used by the Rodent Watch project.

## Full evidence snapshot

### `evidence.json`

This file was assembled from the complete JSON output pasted by the project owner into the project chat. It includes:
- Dataset metadata and annual, monthly, weekday, descriptor, and borough summaries.
- All 59 Community Boards, including board × month counts, board × year counts, board totals, borough mapping, and descriptor breakdowns.
- Weather correlations, temperature bands, and the 10/10 validation result.

**Provenance limitation:** this file is transcribed from the supplied notebook output, not independently regenerated from the original CSV inside this repository. It is a structured snapshot of the supplied output, not raw 311 records.

### `evidence_log.txt`

A readable validation log reconstructed from the notebook run output pasted by the project owner. It is not the original downloaded log file.

### `evidence_from_notebook.json`

An older partial snapshot retained for traceability. It is marked PARTIAL and should not be used as the current full evidence snapshot.

## Rebuild from source data

The repository root contains `build_evidence.py`.

Run it in a working folder containing:
- `build_evidence.py`
- `rodent_311_full.csv`
- `weather_history.csv` (optional)

Command:

```bash
python build_evidence.py
```

The script writes `evidence.json` and `evidence_log.txt`. The source CSVs are not stored in this repository. To replace the chat-transcribed snapshot with a reproducible script output, run the script against the original source files and commit the resulting files.

## Validation and interpretation notes

- Supplied run: 246,192 rows; 244,744 valid Community Board rows; 1,448 flagged rows; 10/10 checks passed.
- Borough shares: Brooklyn 36.8%, Manhattan 26.2%, Queens 17.3%, Bronx 16.2%, Staten Island 3.5%.
- 2026 is partial through 2026-12-02; the last complete day is 2026-12-01.
- The daily series has 2,527 days, while the weather analysis uses 2,524 matched days.
- Weather correlations are descriptive: overall temperature correlation 0.55; average within-month correlation 0.22. Do not interpret these as causal effects.
- Weather credit: Open-Meteo.com (CC BY 4.0).
- The older partial snapshot includes a change-test prediction of "about -30%" alongside a measured mean P90 change of -18.1%. Do not present the prediction as a measured result without supporting analysis.

## Operational baseline note

The script header mentions `board_summary.csv`, but the current script does not read it. P75/P90 baselines therefore remain a separate input to the operational decision logic.


## Board threshold files

- `board_summary_105w.csv` is the current operational baseline, copied from the supplied `board_summary(1).xls` file. It contains all 59 boards with mean, P75 and P90 over 105 calendar weeks (01 Dec 2024–29 Nov 2026).
- `board_summary_7yr.csv` preserves the earlier seven-year baseline for comparison. It is not used by the current daily decision rule.
- The operational dashboard uses the 105-week P75/P90 values for baseline classification. The 7-year file is retained as historical comparison evidence.

See [data_dictionary.md](data_dictionary.md) for field definitions, source notes and the published Sheet schema.
