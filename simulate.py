"""Step 3: rolling day-by-day evaluation on real trips.

Each night every policy sees its own current inventory s and the K previous
same-type days (weekday/weekend), solves its LP and moves bikes. The next
day's real trips are then replayed trip by trip:
  - departure from an empty station  -> lost pickup, and that trip's arrival is cancelled
  - arrival at a full station        -> lost return; the bike stays there (locked nearby)
End-of-day inventory becomes the next night's s.

Usage
-----
    python simulate.py                       # defaults from config.py
    python simulate.py --K 5 --B 100 --tag K5_B100
"""
import argparse
import os
from typing import NamedTuple

import numpy as np
import pandas as pd

import config
from model import build_arcs, integer_moves, solve_rebalancing

POLICIES = ["none", "ev", "saa", "oracle"]
MIN_SCENARIOS = 3  # skip a test day with fewer same-type history days than this (or than K)
NO_EVENTS = (np.array([], int),) * 3


class ProcessedData(NamedTuple):
    stations: pd.DataFrame
    dist: np.ndarray            # (N, N) road distance in km
    days: pd.DatetimeIndex      # every day in bounds.csv, sorted
    L: np.ndarray               # (days, N) bikes needed at the start of each day
    M: np.ndarray               # (days, N) peak net inflow, so U = capacity - M
    events_by_day: dict         # day -> (stations, kinds, trip_ids) in time order


def load_processed(data_dir):
    stations = pd.read_csv(f"{data_dir}/stations.csv")
    dist = np.load(f"{data_dir}/dist_km.npy")
    bounds = pd.read_csv(f"{data_dir}/bounds.csv", parse_dates=["day"])
    events = pd.read_csv(f"{data_dir}/events.csv", parse_dates=["day", "time"])
    days = np.sort(bounds.day.unique())

    def per_day(column):
        return bounds.pivot(index="day", columns="station", values=column).reindex(
            index=days, columns=range(len(stations)), fill_value=0).values

    events_by_day = {d: (g.station.values, g.kind.values, g.trip_id.values)
                     for d, g in events.sort_values(["day", "time", "kind"]).groupby("day")}
    return ProcessedData(stations, dist, pd.DatetimeIndex(days), per_day("L"), per_day("M"), events_by_day)


def initial_inventory(capacity):
    """Every policy starts the test period with each station half full."""
    return np.round(capacity / 2).astype(int)


def simulate_day(inv, C, stations, kinds, trip_ids):
    inv = inv.copy()
    lost_pick = lost_ret = 0
    cancelled = set()
    for s, k, t in zip(stations, kinds, trip_ids):
        if k == -1:
            if inv[s] > 0:
                inv[s] -= 1
            else:
                lost_pick += 1
                cancelled.add(t)
        else:
            if t in cancelled:
                continue
            if inv[s] >= C[s]:
                lost_ret += 1
            inv[s] += 1
    return inv, lost_pick, lost_ret


def scenario_days(days, d_idx, K):
    """Indices of the K most recent days of the same type strictly before day d_idx."""
    weekend = days.dayofweek >= 5
    same = np.nonzero(weekend[:d_idx] == weekend[d_idx])[0]
    picked = same[-K:]
    return picked if len(picked) >= min(MIN_SCENARIOS, K) else None


def forecast(policy, data, history, d_idx):
    """The (L, M) scenarios a policy plans against: one averaged day, all history days, or the real day."""
    if policy == "ev":
        return np.round(data.L[history].mean(0))[None, :], np.round(data.M[history].mean(0))[None, :]
    if policy == "saa":
        return data.L[history], data.M[history]
    if policy == "oracle":
        return data.L[[d_idx]], data.M[[d_idx]]
    raise ValueError(f"policy {policy!r} does not plan moves")


def run(data_dir="data/processed", test_days=config.TEST_DAYS, policies=POLICIES, method="highs-ds",
        save_moves_dir=None, **overrides):
    params = {**config.PARAMS, **overrides}
    data = load_processed(data_dir)
    C = data.stations.capacity.values.astype(int)
    arcs = build_arcs(data.dist, params["R_km"])
    test_idx = range(max(0, len(data.days) - test_days), len(data.days))
    sample_night = test_idx[len(test_idx) // 2]  # a mid-period night, drawn on the map
    sample_moves = {}

    inv = {p: initial_inventory(C) for p in policies}
    rows = []
    for d_idx in test_idx:
        history = scenario_days(data.days, d_idx, params["K"])
        if history is None:
            continue
        day = data.days[d_idx]
        events = data.events_by_day.get(day, NO_EVENTS)
        for p in policies:
            s = inv[p]
            sol = None
            if p == "none":
                y, move_cost, moved = s.copy(), 0.0, 0
            else:
                L, M = forecast(p, data, history, d_idx)
                sol = solve_rebalancing(s, C, data.dist, L, M, params, method=method, arcs=arcs)
                x_int, y = integer_moves(sol, s)
                move_cost = float(sol["arc_cost"] @ x_int)
                moved = int(x_int.sum())
                if d_idx == sample_night:
                    sample_moves[p] = x_int
            inv[p], lp, lr = simulate_day(y, C, *events)
            penalty = params["p_e"] * lp + params["p_f"] * lr
            rows.append(dict(
                day=day.date(), policy=p, bikes_moved=moved, move_cost=move_cost,
                lost_pickups=lp, lost_returns=lr, penalty=penalty, total_cost=move_cost + penalty,
                trips=int((events[1] == -1).sum()),
                solve_time=sol["solve_time"] if sol else 0.0,
                crew_shadow_price=sol["crew_shadow_price"] if sol else np.nan,
                max_fractionality=sol["max_fractionality"] if sol else np.nan,
                n_vars=sol["n_vars"] if sol else 0,
            ))
    if save_moves_dir:
        for p, x_int in sample_moves.items():
            save_moves(save_moves_dir, p, data.stations, arcs, x_int)
    return pd.DataFrame(rows), params


def save_moves(out_dir, policy, st, arcs, x_int):
    I, J = arcs
    k = np.nonzero(x_int)[0]
    pd.DataFrame({
        "from_station": st.station.values[I[k]], "from_name": st.name.values[I[k]],
        "from_lat": st.lat.values[I[k]], "from_lon": st.lon.values[I[k]],
        "to_station": st.station.values[J[k]], "to_name": st.name.values[J[k]],
        "to_lat": st.lat.values[J[k]], "to_lon": st.lon.values[J[k]],
        "bikes": x_int[k],
    }).to_csv(f"{out_dir}/sample_night_moves_{policy}.csv", index=False)


def summarize(df):
    g = df.groupby("policy").agg(
        days=("day", "nunique"), bikes_moved=("bikes_moved", "mean"),
        move_cost=("move_cost", "mean"), lost_pickups=("lost_pickups", "mean"),
        lost_returns=("lost_returns", "mean"), total_cost=("total_cost", "mean"),
        solve_time=("solve_time", "mean")).round(2)
    g = g.loc[[p for p in POLICIES if p in g.index]]
    t = g["total_cost"]
    extra = {}
    if {"ev", "saa"} <= set(t.index):
        extra["VSS (EV - SAA, $/day)"] = round(t["ev"] - t["saa"], 2)
    if {"saa", "oracle"} <= set(t.index):
        extra["EVPI (SAA - oracle, $/day)"] = round(t["saa"] - t["oracle"], 2)
    return g, extra


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default="data/processed")
    ap.add_argument("--out", default="results")
    ap.add_argument("--test-days", type=int, default=config.TEST_DAYS)
    ap.add_argument("--policies", nargs="+", default=POLICIES, choices=POLICIES)
    ap.add_argument("--method", default="highs-ds", choices=["highs-ds", "highs-ipm", "highs"])
    ap.add_argument("--tag", default="base", help="suffix for output files")
    for k, v in config.PARAMS.items():
        ap.add_argument(f"--{k}", type=type(v), default=v)
    args = ap.parse_args()

    os.makedirs(args.out, exist_ok=True)
    overrides = {k: getattr(args, k) for k in config.PARAMS}
    df, params = run(args.data, args.test_days, args.policies, args.method,
                     save_moves_dir=args.out, **overrides)
    df.to_csv(f"{args.out}/daily_{args.tag}.csv", index=False)
    summary, extra = summarize(df)
    summary.to_csv(f"{args.out}/summary_{args.tag}.csv")
    print(f"\nParameters: {params}")
    print("\nAverage per test day:")
    print(summary.to_string())
    for k, v in extra.items():
        print(f"{k}: {v}")
    print(f"\nMax LP fractionality seen: {df.max_fractionality.max():.3g}")
    print(f"Saved {args.out}/daily_{args.tag}.csv and summary_{args.tag}.csv")


if __name__ == "__main__":
    main()
