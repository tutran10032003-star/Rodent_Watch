import csv
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
evidence = json.loads((root / "data/evidence.json").read_text(encoding="utf-8"))

def read_csv(path):
    with path.open(newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))

baseline_105 = read_csv(root / "data/board_summary_105w.csv")
baseline_7y = read_csv(root / "data/board_summary_7yr.csv")
boards = set(evidence["board_month"])

assert evidence["meta"]["rows"] == 246192, "Unexpected historical row count"
assert evidence["checks"]["passed"] == evidence["checks"]["total"], "Evidence validation checks are not all passing"
assert len(boards) == 59, "Expected 59 Community Boards in evidence"
assert len(baseline_105) == 59, "Expected 59 rows in 105-week baseline"
assert len(baseline_7y) == 59, "Expected 59 rows in 7-year baseline"
assert {r["board_clean"] for r in baseline_105} == boards, "105-week baseline board keys do not match evidence"
assert {r["board_clean"] for r in baseline_7y} == boards, "7-year baseline board keys do not match evidence"
assert all(int(r["weeks"]) == 105 for r in baseline_105), "105-week file has an unexpected window"
assert all(float(r["p75"]) <= float(r["p90"]) for r in baseline_105), "P75 must not exceed P90"
valid_rows = evidence["meta"]["valid_board_rows"]
assert len(evidence["board_total"]) == 59, "Expected 59 board totals"
assert sum(evidence["board_total"].values()) == valid_rows, "Board totals do not reconcile"
assert sum(sum(v) for v in evidence["board_month"].values()) == valid_rows, "Board-month totals do not reconcile"
assert sum(sum(v) for v in evidence["board_year"]["rows"].values()) == valid_rows, "Board-year totals do not reconcile"
assert all(sum(evidence["board_descriptor"][b].values()) == evidence["board_total"][b] for b in boards), "Board descriptor totals do not reconcile"
assert sum(r["count"] for r in evidence["by_borough"]) == evidence["meta"]["rows"], "Borough totals do not reconcile to all records"
assert all("days" in r and "avg_per_day" in r for r in evidence["by_weekday"]), "Weekday summary fields are missing"
print("PASS: evidence JSON, 59 boards, both baseline files, percentile order, and board/borough aggregate reconciliation")
