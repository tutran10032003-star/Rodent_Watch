#!/usr/bin/env python3
"""One-shot live API checks matching Rodent Watch's client-side query windows."""
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from zoneinfo import ZoneInfo
import json
import time

NYC = "https://data.cityofnewyork.us/resource/erm2-nwe9.json"
WEATHER = "https://api.open-meteo.com/v1/forecast?latitude=40.7128&longitude=-74.006&daily=temperature_2m_max&forecast_days=1&timezone=America%2FNew_York"


def get_json(url, params=None):
    target = url + (("?" + urlencode(params)) if params else "")
    request = Request(target, headers={"Accept": "application/json", "User-Agent": "Rodent-Watch-runtime-check/1.0"})
    for attempt in range(5):
        try:
            with urlopen(request, timeout=90) as response:
                return json.loads(response.read().decode("utf-8")), target
        except (HTTPError, URLError, TimeoutError) as error:
            if attempt == 4:
                raise RuntimeError(f"NYC/Open-Meteo request failed after 5 attempts: {error}") from error
            time.sleep(2 ** (attempt + 1))


def norm_board(value):
    text = str(value or "").strip().upper()
    parts = text.split()
    if len(parts) == 2 and parts[0].isdigit():
        return parts[1] + " " + parts[0].zfill(2)
    if len(parts) >= 2 and parts[-1].isdigit():
        return " ".join(parts[:-1]) + " " + parts[-1].zfill(2)
    return text


def main():
    print("Rodent Watch live API runtime snapshot")
    print("Captured UTC:", datetime.now(timezone.utc).isoformat())

    annual, annual_url = get_json(NYC, {
        "$select": "count(*) as n",
        "$where": "complaint_type='Rodent' AND created_date >= '2023-01-01T00:00:00' AND created_date < '2024-01-01T00:00:00'",
    })
    count_2023 = int(annual[0]["n"])
    print("2023 NYC 311 rodent count:", count_2023, "| expected from evidence:", 41748, "| match:", count_2023 == 41748)
    print("2023 query:", annual_url)

    latest, latest_url = get_json(NYC, {
        "$select": "created_date",
        "$where": (
            "complaint_type='Rodent' AND created_date >= '" +
            datetime.now(ZoneInfo("America/New_York")).strftime("%Y") +
            "-01-01T00:00:00'"
        ),
        "$order": "created_date DESC",
        "$limit": "1",
    })
    end_iso = str(latest[0]["created_date"])[:19]
    end_dt = datetime.fromisoformat(end_iso).replace(tzinfo=timezone.utc)
    start_iso = (end_dt - timedelta(days=7)).strftime("%Y-%m-%dT%H:%M:%S")
    grouped, board_url = get_json(NYC, {
        "$select": "community_board,count(*) as n",
        "$where": (
            "complaint_type='Rodent' AND created_date > '" + start_iso +
            "' AND created_date <= '" + end_iso + "'"
        ),
        "$group": "community_board",
        "$limit": "200",
    })
    board_counts = {}
    for row in grouped:
        board = norm_board(row.get("community_board"))
        board_counts[board] = board_counts.get(board, 0) + int(row.get("n", 0))
    target_count = board_counts.get("BROOKLYN 03", 0)
    print("Latest published rodent timestamp:", end_iso, "| query:", latest_url)
    print("BROOKLYN 03 rolling 7-day count:", target_count)
    print("Window (exclusive start, inclusive end):", start_iso, "to", end_iso)
    print("7-day grouped query:", board_url)

    weather, weather_url = get_json(WEATHER)
    weather_date = weather["daily"]["time"][0]
    weather_max = weather["daily"]["temperature_2m_max"][0]
    today_ny = datetime.now(ZoneInfo("America/New_York")).date().isoformat()
    print("Open-Meteo daily date:", weather_date, "| New York today:", today_ny)
    print("Open-Meteo daily maximum (°C):", weather_max)
    print("Weather date matches New York today:", weather_date == today_ny)
    print("Weather query:", weather_url)
    print("NOTE: These are API-level checks only. They do not prove browser rendering, Sheet propagation, Pip answers, or token billing.")


if __name__ == "__main__":
    main()
