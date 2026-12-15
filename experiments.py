"""Run the rolling sensitivity experiments on the processed East Bay trips."""
import argparse
from pathlib import Path
from time import perf_counter

import pandas as pd

import config
from simulate import POLICIES, run, scenario_days, summarize

CREW_CAPACITIES = (10, 20, 30, 40, 50, 60, 75, 100)


def sweep(data_dir, output, settings, policies, crew_prices=False):
    start = perf_counter()
    tables = []
    for overrides in settings:
        daily, params = run(data_dir=data_dir, policies=policies, **overrides)
        summary, extra = summarize(daily)
        print(f"Parameters: {params}", flush=True)
        if crew_prices:
            binding = daily.loc[daily["bikes_moved"].ge(params["B"] - 0.5)]
            by_policy = binding.groupby("policy")["crew_shadow_price"]
            summary["crew_shadow_price_binding"] = by_policy.mean()
            summary["binding_nights"] = by_policy.size().reindex(summary.index, fill_value=0)
            summary["binding_share"] = summary["binding_nights"] / summary["days"]
        print(summary.to_string(), flush=True)
        for name, value in extra.items():
            print(f"{name}: {value}")
        tables.append(summary.reset_index().assign(**overrides))
    columns = [*settings[0], "policy", *summary.columns]
    pd.concat(tables, ignore_index=True)[columns].to_csv(output, index=False)
    print(f"Saved {output} in {perf_counter() - start:.2f} s", flush=True)


def report_weekend_scenarios(data_dir, k):
    bounds = pd.read_csv(data_dir / "bounds.csv", usecols=["day"], parse_dates=["day"])
    days = pd.DatetimeIndex(bounds["day"].unique()).sort_values()
    print(f"K={k} actual scenarios by weekend test day:")
    for idx in range(max(0, len(days) - config.TEST_DAYS), len(days)):
        if days[idx].dayofweek >= 5:
            selected = scenario_days(days, idx, k)
            print(f"  {days[idx].date()}: {0 if selected is None else len(selected)}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=Path("data/processed"))
    parser.add_argument("--out", type=Path, default=Path("results"))
    parser.add_argument("--only", choices=("K", "B", "penalty"), help="Run a single sweep")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)

    if args.only in (None, "K"):
        k_values = (1, 3, 5, 10, 20, 40)
        sweep(args.data, args.out / "exp_K.csv",
              [{"K": k} for k in k_values], ["ev", "saa", "oracle"])
        report_weekend_scenarios(args.data, k_values[-1])
    if args.only in (None, "B"):
        sweep(args.data, args.out / "exp_B.csv",
              [{"B": b} for b in CREW_CAPACITIES], POLICIES, crew_prices=True)
    if args.only in (None, "penalty"):
        sweep(args.data, args.out / "exp_penalty.csv",
              [{"p_e": penalty, "p_f": penalty / 2} for penalty in (2, 4, 8, 16)], POLICIES)


if __name__ == "__main__":
    main()
