"""
build_evidence.py - builds evidence.json (real counts) for the Evidence page.

Run in the same folder as the input files:
    python build_evidence.py

Inputs : rodent_311_full.csv (246,192 rows, from the download notebook)
         weather_history.csv (optional, 2,527 days, from Step 2)
Outputs: evidence.json       (the page reads this; commit it next to index.html)
         evidence_log.txt    (printed output + PASS/FAIL checks: keep for the appendix)

Checks: 8 fixed checks run only when the CSV has exactly 246,192 rows:
5 comparisons with saved Step 1 notebook outputs and 3 internal consistency checks.
7 structural checks run regardless of row count. These checks assess consistency
of the downloaded file; they do not independently verify the original source data.
The SHA-256 identifies the exact CSV used. Nothing is estimated.
"""

import hashlib
import json
import math
import sys
from datetime import datetime, timezone

import pandas as pd

LIMITS = {
    "MANHATTAN": 12,
    "BRONX": 12,
    "BROOKLYN": 18,
    "QUEENS": 14,
    "STATEN ISLAND": 3,
}
SRC = "rodent_311_full.csv"
EXPECTED_ROWS = 246192
log_lines = []


def safe_float(value, digits=2):
    """Round a number, or return None if it is NaN or infinite."""
    value = float(value)
    return round(value, digits) if math.isfinite(value) else None


def say(*args):
    line = " ".join(str(value) for value in args)
    print(line)
    log_lines.append(line)


# ---- source identity and required-field validation ----
sha256 = hashlib.sha256()
with open(SRC, "rb") as source_file:
    for chunk in iter(lambda: source_file.read(1 << 20), b""):
        sha256.update(chunk)
source_sha256 = sha256.hexdigest()

df = pd.read_csv(SRC, dtype=str)
if "complaint_type" not in df.columns:
    raise SystemExit("Missing required column: complaint_type")

types = sorted(df["complaint_type"].dropna().str.strip().unique())
has_blank_type = bool(
    df["complaint_type"].isna().any()
    or (df["complaint_type"].fillna("").str.strip() == "").any()
)
if types != ["Rodent"] or has_blank_type:
    raise SystemExit(
        "Expected complaint_type = Rodent on every row with no blanks; "
        f"found values: {types}; blanks: {has_blank_type}"
    )

required_columns = ["created_date", "community_board", "descriptor", "borough"]
missing_columns = [column for column in required_columns if column not in df.columns]
if missing_columns:
    raise SystemExit(f"Missing required columns: {missing_columns}")

df["created_date"] = pd.to_datetime(df["created_date"], errors="raise")
say("Source file:", SRC, "| SHA-256:", source_sha256)
say("complaint_type values in file:", types)
say("Rows:", len(df), "| range:", df["created_date"].min(), "to", df["created_date"].max())

# ---- board cleaning (same rule as Step 1: flag, do not drop) ----
parts = df["community_board"].str.extract(
    r"^(\d{2}) (MANHATTAN|BRONX|BROOKLYN|QUEENS|STATEN ISLAND)$"
)
num = pd.to_numeric(parts[0], errors="coerce")
boro = parts[1]
valid = num.notna() & (num >= 1) & (num <= boro.map(LIMITS))
df["board_clean"] = None
df.loc[valid, "board_clean"] = (
    boro[valid] + " " + num[valid].astype(int).astype(str).str.zfill(2)
)

# ---- complete days only (the last day in the file may be partial) ----
last_day = df["created_date"].dt.normalize().max()
last_complete = last_day - pd.Timedelta(days=1)
say(
    "Last day in file (partial, dropped for daily averages):",
    last_day.date(),
    "| last complete day:",
    last_complete.date(),
)
cdf = df[df["created_date"].dt.normalize() <= last_complete].copy()
cdf["day"] = cdf["created_date"].dt.normalize()
cdf["year"] = cdf["created_date"].dt.year
cdf["month"] = cdf["created_date"].dt.month

out = {
    "meta": {
        "rows": int(len(df)),
        "date_min": str(df["created_date"].min().date()),
        "date_max": str(df["created_date"].max().date()),
        "last_complete_day": str(last_complete.date()),
        "valid_board_rows": int(valid.sum()),
        "flagged_board_rows": int((~valid).sum()),
        "source": "NYC Open Data 311 (erm2-nwe9), complaint_type = 'Rodent'",
        "generated_by": "build_evidence.py",
        "generated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
        "source_file": SRC,
        "source_sha256": source_sha256,
        "method_assumption": (
            "The last calendar day in the file is treated as partial and excluded "
            "from daily averages and complete-month counts."
        ),
    }
}

# ---- by year (all rows, as in Step 1) ----
yr = df["created_date"].dt.year.value_counts().sort_index()
out["by_year"] = [
    {"year": int(year), "count": int(count), "partial": bool(year == last_day.year)}
    for year, count in yr.items()
]
say("\nRows per year:\n" + yr.to_string())

# ---- by month: pooled AND average per observed year ----
# A calendar month/year is observed only if the whole month is complete.
mm = []
first_date = df["created_date"].dt.normalize().min()
for month in range(1, 13):
    observed_years = []
    for year in range(df["created_date"].dt.year.min(), df["created_date"].dt.year.max() + 1):
        month_end = (
            pd.Timestamp(year=year, month=month, day=1) + pd.offsets.MonthEnd(0)
        ).normalize()
        month_start = pd.Timestamp(year=year, month=month, day=1)
        if month_end <= last_complete and month_start >= first_date:
            observed_years.append(year)

    complete_count = int(
        ((cdf["month"] == month) & (cdf["year"].isin(observed_years))).sum()
    )
    pooled_count = int((df["created_date"].dt.month == month).sum())
    mm.append({
        "month": month,
        "pooled_all_rows": pooled_count,
        "complete_years": len(observed_years),
        "count_complete_years": complete_count,
        "avg_per_year": round(complete_count / len(observed_years), 1)
        if observed_years else None,
    })

out["by_month"] = mm
say("\nBy month (pooled vs average per complete year):")
for row in mm:
    say(
        f"  {row['month']:>2}: pooled={row['pooled_all_rows']:>6}  "
        f"complete_years={row['complete_years']}  avg/year={row['avg_per_year']}"
    )

# ---- by weekday: average complaints per day ----
daily = cdf.groupby("day").size().rename("n")
dow = daily.groupby(daily.index.day_name()).agg(["count", "mean"]).round(1)
weekday_order = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
weekday_sums = daily.groupby(daily.index.day_name()).sum()
out["by_weekday"] = [
    {
        "weekday": day,
        "days": int(dow.loc[day, "count"]),
        "avg_per_day": float(dow.loc[day, "mean"]),
        "count": int(weekday_sums.loc[day]),
    }
    for day in weekday_order
]
say("\nAverage complaints per day by weekday:\n" + dow.reindex(weekday_order).to_string())

# ---- by descriptor (complaint_type is always Rodent) ----
descriptor_counts = df["descriptor"].value_counts()
out["by_descriptor"] = [
    {"descriptor": key, "count": int(value), "pct": round(value / len(df) * 100, 1)}
    for key, value in descriptor_counts.items()
]
say("\nBy descriptor:\n" + descriptor_counts.to_string())

# ---- by borough ----
borough_counts = df["borough"].fillna("Unspecified").value_counts()
out["by_borough"] = [
    {"borough": key, "count": int(value), "pct": round(value / len(df) * 100, 1)}
    for key, value in borough_counts.items()
]
say("\nBy borough:\n" + (borough_counts / len(df) * 100).round(1).to_string())
out["boards_per_borough"] = LIMITS

# ---- board totals and board x month (valid boards only) ----
valid_rows = df[valid].copy()
valid_rows["month"] = valid_rows["created_date"].dt.month
valid_rows["year"] = valid_rows["created_date"].dt.year
board_month = (
    valid_rows.groupby(["board_clean", "month"])
    .size()
    .unstack(fill_value=0)
    .reindex(columns=range(1, 13), fill_value=0)
)
board_year = valid_rows.groupby(["board_clean", "year"]).size().unstack(fill_value=0)

out["board_month"] = {
    board: [int(value) for value in row]
    for board, row in board_month.iterrows()
}
out["board_year"] = {
    "years": [int(column) for column in board_year.columns],
    "rows": {
        board: [int(value) for value in row]
        for board, row in board_year.iterrows()
    },
}
out["board_total"] = {
    board: int(value)
    for board, value in valid_rows["board_clean"].value_counts().items()
}
out["board_descriptor"] = {
    board: {key: int(value) for key, value in group["descriptor"].value_counts().items()}
    for board, group in valid_rows.groupby("board_clean")
}
out["board_borough"] = {
    board: board.rsplit(" ", 1)[0] for board in board_month.index
}

# ---- weather (optional) ----
try:
    weather = pd.read_csv("weather_history.csv", index_col=0, parse_dates=True)
    joined = daily.to_frame("complaints").join(weather, how="inner")
    # Match Step 2's 3-day lag row exclusion (2,527 -> 2,524).
    joined["temp_lag3"] = joined["temp_max"].shift(1).rolling(3).mean()
    joined = joined.dropna(subset=["complaints", "temp_max", "temp_lag3"])
    joined["month"] = joined.index.month

    overall_corr = joined["complaints"].corr(joined["temp_max"])
    within_month_corr = joined.groupby("month").apply(
        lambda group: group["complaints"].corr(group["temp_max"]),
        include_groups=False,
    )
    bands = pd.cut(
        joined["temp_max"],
        [-20, 0, 10, 20, 30, 50],
        labels=["<=0C", "0-10C", "10-20C", "20-30C", ">30C"],
    )
    band_table = (
        joined.groupby(bands, observed=True)["complaints"]
        .agg(["count", "mean"])
        .round(1)
    )
    cold = joined[joined["temp_max"] < 10]["complaints"]
    warm = joined[joined["temp_max"] >= 10]["complaints"]

    out["weather"] = {
        "days_used": int(len(joined)),
        "corr_overall_temp_max": safe_float(overall_corr),
        "corr_within_month_avg": safe_float(within_month_corr.mean()),
        "corr_within_month": {
            int(month): safe_float(value) for month, value in within_month_corr.items()
        },
        "bands": [
            {
                "band": str(key),
                "days": int(row["count"]),
                "avg_complaints": float(row["mean"]),
            }
            for key, row in band_table.iterrows()
        ],
        "below_10C": {
            "days": int(len(cold)),
            "avg_complaints": safe_float(cold.mean(), 1),
        },
        "at_or_above_10C": {
            "days": int(len(warm)),
            "avg_complaints": safe_float(warm.mean(), 1),
        },
        "note": (
            "First 3 days dropped to match Step 2 (3-day lagged temperature). "
            "Correlations use same-day temp_max; the lag only determines which "
            "rows are retained. Descriptive, not causal."
        ),
        "credit": "Weather data by Open-Meteo.com (CC BY 4.0)",
    }
    say(
        "\nWeather: overall r =",
        out["weather"]["corr_overall_temp_max"],
        "| within-month avg r =",
        out["weather"]["corr_within_month_avg"],
    )
    say(
        "Below 10C:",
        out["weather"]["below_10C"],
        "| 10C and above:",
        out["weather"]["at_or_above_10C"],
    )
except FileNotFoundError:
    say("\nweather_history.csv not found: weather block skipped")

# ---- checks ----
say("\nCHECKS (notebook comparisons are consistency checks, not independent source verification)")
checks = []


def check(name, passed):
    checks.append(bool(passed))
    say(("PASS  " if passed else "FAIL  ") + name)


if len(df) == EXPECTED_ROWS:
    say("Fixed checks: 5 saved-notebook comparisons + 3 internal consistency checks")
    # Five comparisons with values saved in the Step 1 notebook.
    check("rows == 246,192", True)
    expected_years = {
        2020: 27583, 2021: 38809, 2022: 41121, 2023: 41748,
        2024: 39726, 2025: 31312, 2026: 25893,
    }
    check(
        "rows per year match Step 1",
        {int(key): int(value) for key, value in yr.items()} == expected_years,
    )
    expected_borough_shares = {
        "BROOKLYN": 36.8,
        "MANHATTAN": 26.2,
        "QUEENS": 17.3,
        "BRONX": 16.2,
        "STATEN ISLAND": 3.5,
    }
    check(
        "borough shares match Step 1",
        all(
            abs(borough_counts.get(key, 0) / len(df) * 100 - expected) < 0.05
            for key, expected in expected_borough_shares.items()
        ),
    )
    check("valid boards == 59", valid_rows["board_clean"].nunique() == 59)
    check("days in daily series == 2,527", len(daily) == 2527)

    # Three internal consistency checks.
    check(
        "valid + flagged == rows",
        int(valid.sum()) + int((~valid).sum()) == len(df),
    )
    check("descriptor counts sum to rows", int(descriptor_counts.sum()) == len(df))
    check("pooled months sum to rows", sum(row["pooled_all_rows"] for row in mm) == len(df))
else:
    say(
        f"Fixed checks skipped: row count is {len(df):,}, "
        f"not the required {EXPECTED_ROWS:,}."
    )

# Seven structural checks run regardless of row count.
say("Structural checks: 7")
check(
    "by_borough sums to rows",
    sum(row["count"] for row in out["by_borough"]) == len(df),
)
check("board_total has 59 boards", len(out["board_total"]) == 59)
check(
    "board_total sums to valid rows",
    sum(out["board_total"].values()) == int(valid.sum()),
)
check(
    "board_year sums to valid rows",
    sum(sum(values) for values in out["board_year"]["rows"].values()) == int(valid.sum()),
)
check(
    "board_descriptor sums to board_total",
    all(
        sum(out["board_descriptor"][board].values()) == out["board_total"][board]
        for board in out["board_total"]
    ),
)
check(
    "board_month sums to valid rows",
    sum(sum(values) for values in out["board_month"].values()) == int(valid.sum()),
)
check(
    "no board has more than 12 months",
    all(len(values) == 12 for values in out["board_month"].values()),
)

out["checks"] = {
    "passed": int(sum(checks)),
    "total": len(checks),
    "fixed_checks_run": len(df) == EXPECTED_ROWS,
    "fixed_checks_expected": 8,
    "structural_checks_expected": 7,
    "scope": (
        "Consistency checks on the downloaded file; not independent verification "
        "of the original source data."
    ),
}

# Write JSON, then append the final summary to the log before writing the log file.
with open("evidence.json", "w", encoding="utf-8") as evidence_file:
    json.dump(out, evidence_file, ensure_ascii=False, separators=(",", ":"), allow_nan=False)

say(
    "\nWrote evidence.json and evidence_log.txt |",
    out["checks"]["passed"],
    "of",
    out["checks"]["total"],
    "checks passed",
)
with open("evidence_log.txt", "w", encoding="utf-8") as log_file:
    log_file.write("\n".join(log_lines) + "\n")

sys.exit(0 if all(checks) else 1)
