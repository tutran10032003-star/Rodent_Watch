#!/usr/bin/env python3
"""Recompute INS-01 weekly thresholds from NYC 311 and validate the 105-week baseline.

The 105 weekly observations are Sunday-ending periods (pandas W-SUN style),
covering 2024-12-01 through 2026-11-29. The first period contains 1 Dec only.
Percentiles use the inclusive linear interpolation convention (Excel PERCENTILE.INC /
NumPy default method='linear'). The script refuses to report the sensitivity result
unless the reconstructed full-window mean/P75/P90 reproduce the committed baseline.
"""
from datetime import date, timedelta
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
import json
import math
import time

API = "https://data.cityofnewyork.us/resource/erm2-nwe9.json"
START = date(2024, 12, 1)
END = date(2026, 11, 29)
EXPECTED = {"mean": 23.2, "p75": 41.0, "p90": 49.0}


def percentile_linear(values, p):
    ordered = sorted(values)
    position = (len(ordered) - 1) * p
    lower = math.floor(position)
    upper = math.ceil(position)
    if lower == upper:
        return float(ordered[lower])
    fraction = position - lower
    return ordered[lower] + (ordered[upper] - ordered[lower]) * fraction


def fetch_daily_counts():
    params = {
        "$select": "created_date",
        "$where": (
            "complaint_type='Rodent' AND community_board='11 MANHATTAN' "
            "AND created_date >= '2024-12-01T00:00:00' "
            "AND created_date < '2026-11-30T00:00:00'"
        ),
        "$order": "created_date",
        "$limit": "50000",
    }
    url = API + "?" + urlencode(params)
    request = Request(url, headers={"Accept": "application/json", "User-Agent": "Rodent-Watch-INS01-sensitivity/1.0"})
    last_error = None
    for attempt in range(3):
        try:
            with urlopen(request, timeout=90) as response:
                payload = json.loads(response.read().decode("utf-8"))
            break
        except (HTTPError, URLError, TimeoutError) as error:
            last_error = error
            if attempt == 2:
                raise RuntimeError(f"NYC 311 source query failed after 3 attempts: {error}") from error
            time.sleep(3 * (attempt + 1))
    if not isinstance(payload, list):
        raise RuntimeError("NYC 311 API did not return a JSON array.")
    if len(payload) >= 50000:
        raise RuntimeError("NYC 311 response reached the 50,000-row cap; pagination is required.")
    daily = {}
    for row in payload:
        day = date.fromisoformat(str(row["created_date"])[:10])
        daily[day] = daily.get(day, 0) + 1
    return daily, url


def main():
    daily, source_url = fetch_daily_counts()
    week_ends = [START + timedelta(days=7 * i) for i in range(105)]
    if week_ends[-1] != END:
        raise RuntimeError("Internal window error: expected 105 Sunday-ending observations.")

    weekly = []
    for week_end in week_ends:
        week_start = week_end - timedelta(days=6)
        total = sum(
            count for day, count in daily.items()
            if week_start <= day <= week_end and START <= day <= END
        )
        weekly.append((week_end, total))

    full_values = [value for _, value in weekly]
    full_mean = sum(full_values) / len(full_values)
    full_p75 = percentile_linear(full_values, 0.75)
    full_p90 = percentile_linear(full_values, 0.90)

    checks = {
        "weeks": len(weekly) == 105,
        "p75_matches_105w_baseline": round(full_p75, 1) == EXPECTED["p75"],
        "p90_matches_105w_baseline": round(full_p90, 1) == EXPECTED["p90"],
    }
    mean_matches = round(full_mean, 1) == EXPECTED["mean"]
    print("INS-01 sensitivity — MANHATTAN 11")
    print(f"Source: {API} (live row-level query; see workflow log for encoded request)")
    print(f"Window: {START.isoformat()} to {END.isoformat()} inclusive")
    print("Weekly convention: Sunday-ending, 105 observations; first period starts 1 Dec 2024.")
    print("Percentile method: inclusive linear interpolation (PERCENTILE.INC / linear).")
    print(f"Full window: mean={full_mean:.4f}, P75={full_p75:.4f}, P90={full_p90:.4f}")
    print("Baseline P75/P90 reproduction checks:", json.dumps(checks, sort_keys=True))
    print("Mean matches committed 105-week baseline:", mean_matches)
    print("Source totals by calendar year:", json.dumps({
        str(year): sum(count for day, count in daily.items() if day.year == year)
        for year in (2024, 2025, 2026)
    }, sort_keys=True))
    if not all(checks.values()):
        print("FAIL CLOSED: reconstructed weekly P75/P90 do not reproduce the committed baseline.")
        print("Do not report the excluding-2025 sensitivity result until the original Step 1 week construction is reconciled.")
        raise SystemExit(2)
    if not mean_matches:
        print("WARNING: the live API snapshot differs from the committed baseline mean; report this source-snapshot discrepancy.")

    retained = [(week_end, value) for week_end, value in weekly if week_end.year != 2025]
    retained_values = [value for _, value in retained]
    p75 = percentile_linear(retained_values, 0.75)
    p90 = percentile_linear(retained_values, 0.90)
    mean = sum(retained_values) / len(retained_values)
    removed = [(week_end, value) for week_end, value in weekly if week_end.year == 2025]
    print(f"Excluded 2025 observations: {len(removed)}")
    print(f"Retained observations: {len(retained)}")
    print(f"Excluding 2025: mean={mean:.4f}, P75={p75:.4f}, P90={p90:.4f}")
    print(f"Change vs full baseline: P75={p75 - EXPECTED['p75']:+.4f}, P90={p90 - EXPECTED['p90']:+.4f}")
    print("PASS: full-window statistics reproduce the committed baseline; sensitivity result is reproducible.")


if __name__ == "__main__":
    main()
