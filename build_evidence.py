"""
build_evidence.py  -  builds evidence.json (real counts) for the Evidence page.

Run in the same folder as the three input files:
    python build_evidence.py

Inputs : rodent_311_full.csv      (prepared NYC 311 rodent complaint records)
         weather_history.csv      (optional historical weather observations)
Outputs: evidence.json            (aggregate historical evidence snapshot)
         evidence_log.txt         (printed output + PASS/FAIL checks)

The 105-week P75/P90 thresholds are stored separately in
data/board_summary_105w.csv. This script does not read or regenerate that file.
The 7-year comparison baseline is data/board_summary_7yr.csv.

Nothing is estimated. Every number is a count or an average of counts.
"""
import json, sys
import pandas as pd

LIMITS = {"MANHATTAN": 12, "BRONX": 12, "BROOKLYN": 18, "QUEENS": 14, "STATEN ISLAND": 3}
log_lines = []


def say(*a):
    s = " ".join(str(x) for x in a)
    print(s)
    log_lines.append(s)


df = pd.read_csv("rodent_311_full.csv", dtype=str)
df["created_date"] = pd.to_datetime(df["created_date"])
say("Rows:", len(df), "| range:", df["created_date"].min(), "to", df["created_date"].max())

# ---- board cleaning (same rule as Step 1: flag, do not drop) ----
parts = df["community_board"].str.extract(r"^(\d{2}) (MANHATTAN|BRONX|BROOKLYN|QUEENS|STATEN ISLAND)$")
num = pd.to_numeric(parts[0], errors="coerce")
boro = parts[1]
valid = num.notna() & (num >= 1) & (num <= boro.map(LIMITS))
df["board_clean"] = None
df.loc[valid, "board_clean"] = boro[valid] + " " + num[valid].astype(int).astype(str).str.zfill(2)

# ---- complete days only (the last day in the file may be partial) ----
last_day = df["created_date"].dt.normalize().max()
last_complete = last_day - pd.Timedelta(days=1)
say("Last day in file (partial, dropped for daily averages):", last_day.date(), "| last complete day:", last_complete.date())
cdf = df[df["created_date"].dt.normalize() <= last_complete].copy()
cdf["day"] = cdf["created_date"].dt.normalize()
cdf["year"] = cdf["created_date"].dt.year
cdf["month"] = cdf["created_date"].dt.month

out = {"meta": {
    "rows": int(len(df)),
    "date_min": str(df["created_date"].min().date()),
    "date_max": str(df["created_date"].max().date()),
    "last_complete_day": str(last_complete.date()),
    "valid_board_rows": int(valid.sum()),
    "flagged_board_rows": int((~valid).sum()),
    "source": "NYC Open Data 311 (erm2-nwe9), complaint_type = 'Rodent'",
}}

# ---- by year (all rows, as in Step 1) ----
yr = df["created_date"].dt.year.value_counts().sort_index()
out["by_year"] = [{"year": int(k), "count": int(v), "partial": bool(k == last_day.year)} for k, v in yr.items()]
say("\nRows per year:\n" + yr.to_string())

# ---- by month: pooled AND average per observed year ----
# a calendar month of a year counts as observed only if the whole month is complete
mm = []
for m in range(1, 13):
    yrs = []
    for y in range(df["created_date"].dt.year.min(), df["created_date"].dt.year.max() + 1):
        end = (pd.Timestamp(year=y, month=m, day=1) + pd.offsets.MonthEnd(0)).normalize()
        start = pd.Timestamp(year=y, month=m, day=1)
        if end <= last_complete and start >= df["created_date"].dt.normalize().min():
            yrs.append(y)
    cnt = int(((cdf["month"] == m) & (cdf["year"].isin(yrs))).sum())
    pooled_all = int((df["created_date"].dt.month == m).sum())
    mm.append({"month": m, "pooled_all_rows": pooled_all, "complete_years": len(yrs),
               "count_complete_years": cnt, "avg_per_year": round(cnt / len(yrs), 1) if yrs else None})
out["by_month"] = mm
say("\nBy month (pooled vs average per complete year):")
for r in mm:
    say(f"  {r['month']:>2}: pooled={r['pooled_all_rows']:>6}  complete_years={r['complete_years']}  avg/year={r['avg_per_year']}")

# ---- by weekday: average complaints per day ----
daily = cdf.groupby("day").size().rename("n")
dow = daily.groupby(daily.index.day_name()).agg(["count", "mean"]).round(1)
order = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
out["by_weekday"] = [{"weekday": d, "days": int(dow.loc[d, "count"]), "avg_per_day": float(dow.loc[d, "mean"]), "count": int(dsum.loc[d])} for d in order]
say("\nAverage complaints per day by weekday:\n" + dow.reindex(order).to_string())

# ---- by descriptor (this is the 'descriptor' column; complaint_type is always 'Rodent') ----
ds = df["descriptor"].value_counts()
out["by_descriptor"] = [{"descriptor": k, "count": int(v), "pct": round(v / len(df) * 100, 1)} for k, v in ds.items()]
say("\nBy descriptor:\n" + ds.to_string())

# ---- by borough ----
borough_clean = df["borough"].fillna("").astype(str).str.strip().replace("", "Unspecified")
bs = borough_clean.value_counts()
out["by_borough"] = [{"borough": k, "count": int(v), "pct": round(v / len(df) * 100, 1)} for k, v in bs.items()]
say("\nBy borough:\n" + (bs / len(df) * 100).round(1).to_string())
out["boards_per_borough"] = LIMITS

# ---- board totals and board x month (valid boards only), so the page can filter and re-add ----
ok = df[valid].copy()
ok["month"] = ok["created_date"].dt.month
ok["year"] = ok["created_date"].dt.year
bm = ok.groupby(["board_clean", "month"]).size().unstack(fill_value=0).reindex(columns=range(1, 13), fill_value=0)
by = ok.groupby(["board_clean", "year"]).size().unstack(fill_value=0)
out["board_month"] = {b: [int(x) for x in row] for b, row in bm.iterrows()}
out["board_year"] = {"years": [int(c) for c in by.columns], "rows": {b: [int(x) for x in row] for b, row in by.iterrows()}}
out["board_total"] = {b: int(v) for b, v in ok["board_clean"].value_counts().items()}
out["board_descriptor"] = {b: {k: int(v) for k, v in g["descriptor"].value_counts().items()}
                           for b, g in ok.groupby("board_clean")}
out["board_borough"] = {b: b.rsplit(" ", 1)[0] for b in bm.index}

# ---- weather (optional) ----
try:
    w = pd.read_csv("weather_history.csv", index_col=0, parse_dates=True)
    d = daily.to_frame("complaints").join(w, how="inner")
    d["temp_lag3"] = d["temp_max"].shift(1).rolling(3).mean()
    d = d.dropna()
    d["month"] = d.index.month
    overall = d["complaints"].corr(d["temp_max"])
    within = d.groupby("month").apply(lambda g: g["complaints"].corr(g["temp_max"]), include_groups=False)
    bands = pd.cut(d["temp_max"], [-20, 0, 10, 20, 30, 50], labels=["<=0C", "0-10C", "10-20C", "20-30C", ">30C"])
    bt = d.groupby(bands, observed=True)["complaints"].agg(["count", "mean"]).round(1)
    cold = d[d["temp_max"] < 10]["complaints"]
    warm = d[d["temp_max"] >= 10]["complaints"]
    out["weather"] = {
        "days_used": int(len(d)),
        "corr_overall_temp_max": round(float(overall), 2),
        "corr_within_month_avg": round(float(within.mean()), 2),
        "corr_within_month": {int(k): round(float(v), 2) for k, v in within.items()},
        "bands": [{"band": str(k), "days": int(r["count"]), "avg_complaints": float(r["mean"])} for k, r in bt.iterrows()],
        "below_10C": {"days": int(len(cold)), "avg_complaints": round(float(cold.mean()), 1)},
        "at_or_above_10C": {"days": int(len(warm)), "avg_complaints": round(float(warm.mean()), 1)},
        "credit": "Weather data by Open-Meteo.com (CC BY 4.0)",
    }
    say("\nWeather: overall r =", out["weather"]["corr_overall_temp_max"],
        "| within-month avg r =", out["weather"]["corr_within_month_avg"])
    say("Below 10C:", out["weather"]["below_10C"], "| 10C and above:", out["weather"]["at_or_above_10C"])
except FileNotFoundError:
    say("\nweather_history.csv not found: weather block skipped")

# ---- CHECKS against the numbers already printed in the notebooks (independent of this script) ----
say("\nCHECKS (expected values are from the saved notebook outputs)")
checks = []


def chk(name, ok_):
    checks.append(bool(ok_))
    say(("PASS  " if ok_ else "FAIL  ") + name)


if len(df) == 246192:  # only meaningful on the 03/12/2026 download
    chk("rows == 246,192", True)
    exp_year = {2020: 27583, 2021: 38809, 2022: 41121, 2023: 41748, 2024: 39726, 2025: 31312, 2026: 25893}
    chk("rows per year match Step 1", {int(k): int(v) for k, v in yr.items()} == exp_year)
    exp_b = {"BROOKLYN": 36.8, "MANHATTAN": 26.2, "QUEENS": 17.3, "BRONX": 16.2, "STATEN ISLAND": 3.5}
    chk("borough shares match Step 1", all(abs(bs.get(k, 0) / len(df) * 100 - v) < 0.05 for k, v in exp_b.items()))
    chk("valid boards == 59", ok["board_clean"].nunique() == 59)
    chk("valid + flagged == rows", int(valid.sum()) + int((~valid).sum()) == len(df))
    chk("descriptor counts sum to rows", int(ds.sum()) == len(df))
    chk("pooled months sum to rows", sum(r["pooled_all_rows"] for r in mm) == len(df))
    chk("days in daily series == 2,527", len(daily) == 2527)
else:
    say("(row count differs from 246,192: the download has grown, so the fixed checks are skipped)")
chk("valid boards == 59", ok["board_clean"].nunique() == 59)
chk("board_total has 59 boards", len(out["board_total"]) == 59)
chk("board_total sums to valid rows", sum(out["board_total"].values()) == int(valid.sum()))
chk("board_year sums to valid rows", sum(sum(v) for v in out["board_year"]["rows"].values()) == int(valid.sum()))
chk("board_descriptor sums to board_total", all(sum(out["board_descriptor"][b].values()) == out["board_total"][b] for b in out["board_total"]))
chk("board_month sums to valid rows", sum(sum(v) for v in out["board_month"].values()) == int(valid.sum()))
chk("by_borough sums to all rows", sum(r["count"] for r in out["by_borough"]) == len(df))
chk("by_weekday counts sum to daily rows", sum(r["count"] for r in out["by_weekday"]) == int(daily.sum()))
chk("no board has more months than 12", all(len(v) == 12 for v in out["board_month"].values()))
out["checks"] = {"passed": int(sum(checks)), "total": len(checks)}

with open("evidence.json", "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
with open("evidence_log.txt", "w", encoding="utf-8") as f:
    f.write("\n".join(log_lines))
say("\nWrote evidence.json and evidence_log.txt |", out["checks"]["passed"], "of", out["checks"]["total"], "checks passed")
sys.exit(0 if all(checks) else 1)
