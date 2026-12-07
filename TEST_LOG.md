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
