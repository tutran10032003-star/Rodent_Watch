# Rodent Watch

NYC rodent complaint intelligence and crew-allocation decision support for the Head of Pest Control Operations.

## Dashboard
Open `index.html` through GitHub Pages or a local static web server. The page loads:
- Historical evidence from `data/evidence.json`.
- 105-week board thresholds from `data/board_summary_105w.csv`.
- Live rolling 7-day and 28-day NYC 311 rodent counts from the public NYC Open Data API.
- Tomorrow's NYC maximum temperature from Open-Meteo.
- Fictional coursework operational inputs from the published Google Sheet.

The dashboard does not produce an allocation if live 311 data or the Sheet cannot be loaded, if city-wide crew values conflict, or if required board fields are missing. If the weather API fails, it skips the weather adjustment and says so. The operational Sheet values are fictional assumptions and must not be used for real dispatch.

## Decision policy
See [Decision_Policy.md](Decision_Policy.md). The rules run in this order: baseline classification, weather adjustment, operational notes adjustment, final priority, ranking and crew allocation. AI Pip explains the result but cannot change it.

## Evidence and reproducibility
- [Historical evidence snapshot](data/evidence.json)
- [Reconstructed validation log](data/evidence_log.txt)
- [105-week baseline](data/board_summary_105w.csv)
- [7-year comparison baseline](data/board_summary_7yr.csv)
- [Data dictionary and source notes](data/data_dictionary.md)

**Important provenance note:** the aggregate evidence JSON and text log were reconstructed from notebook output pasted by the project owner; they are not raw 311 records and were not independently regenerated from the original CSV in this repository. The board threshold CSVs were copied from the supplied baseline files.

## Attribution
- NYC Open Data 311 Service Requests: https://data.cityofnewyork.us/
- Weather data by Open-Meteo.com (CC BY 4.0): https://open-meteo.com/

**AI can make mistakes; a person makes the final decision.**
