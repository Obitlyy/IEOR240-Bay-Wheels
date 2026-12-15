"""Bundle the project's processed data and results into dashboard/public/data.json.

Reads only files under data/processed/ and results/ (never raw/). Run from the repo root:
    python3 dashboard/prep.py
"""
import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dashboard" / "public" / "data.json"


def r(x, n=2):
    return None if pd.isna(x) else round(float(x), n)


st = pd.read_csv(ROOT / "data/processed/stations.csv")
bounds = pd.read_csv(ROOT / "data/processed/bounds.csv", parse_dates=["day"])
daily = pd.read_csv(ROOT / "results/daily_base.csv")
summary = pd.read_csv(ROOT / "results/summary_base.csv")

# Per-station demand statistics over the whole history: L is the start-of-day
# inventory needed so no pickup fails; its day-to-day spread is what SAA hedges.
g = bounds.groupby("station")["L"]
stats = pd.DataFrame({"meanL": g.mean(), "sdL": g.std(), "maxL": g.max()})
region = {"BK": "Berkeley", "EM": "Emeryville", "OK": "Oakland"}
stations = []
for i, s in st.iterrows():
    row = stats.loc[i] if i in stats.index else None
    stations.append(dict(
        id=s.station, name=s["name"], lat=r(s.lat, 6), lon=r(s.lon, 6),
        cap=int(s.capacity), region=region.get(s.station.split("-")[0], "Other"),
        meanL=r(row.meanL) if row is not None else 0,
        sdL=r(row.sdL) if row is not None else 0,
    ))

moves = {}
for p in ["ev", "saa", "oracle"]:
    m = pd.read_csv(ROOT / f"results/sample_night_moves_{p}.csv")
    moves[p] = [dict(f=a, t=b, n=int(n)) for a, b, n in zip(m.from_station, m.to_station, m.bikes)]

days = sorted(daily.day.unique())
sample_day = days[len(days) // 2]  # simulate.py saves the mid-period night


def recs(df, cols):
    return [{c: (v if isinstance(v, str) else r(v, 4)) for c, v in zip(cols, row)} for row in df[cols].itertuples(index=False)]


data = dict(
    meta=dict(test_start=days[0], test_end=days[-1], sample_day=sample_day, n_days=len(days),
              params=dict(h=1.0, kappa=0.5, p_e=4.0, p_f=2.0, B=150, R_km=5.0, K=20)),
    stations=stations,
    moves=moves,
    summary=recs(summary, ["policy", "bikes_moved", "move_cost", "lost_pickups", "lost_returns", "total_cost"]),
    daily=recs(daily, ["day", "policy", "bikes_moved", "move_cost", "lost_pickups", "lost_returns", "total_cost", "trips"]),
    K=recs(pd.read_csv(ROOT / "results/exp_K.csv"), ["K", "policy", "bikes_moved", "total_cost"]),
    B=recs(pd.read_csv(ROOT / "results/exp_B.csv"), ["B", "policy", "bikes_moved", "total_cost", "crew_shadow_price_binding", "binding_share"]),
    pen=recs(pd.read_csv(ROOT / "results/exp_penalty.csv"), ["p_e", "policy", "bikes_moved", "total_cost"]),
    bench=recs(pd.read_csv(ROOT / "results/bench_solvers.csv"), ["region", "K", "method", "n_vars", "solve_time_median"]),
)
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(data, separators=(",", ":")))
print(f"wrote {OUT} ({OUT.stat().st_size/1024:.1f} KB); sample night {sample_day}")
