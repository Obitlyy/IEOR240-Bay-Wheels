"""Time HiGHS dual simplex and interior point on single-night LPs."""
import argparse
from pathlib import Path
from time import perf_counter

import pandas as pd

import config
from model import build_arcs, solve_rebalancing
from simulate import initial_inventory, load_processed, scenario_days

METHODS = ("highs-ds", "highs-ipm")
K_VALUES = (1, 5, 10, 20, 40)
REPEATS = 3
REL_TOL = 1e-6


def benchmark_region(region, data_dir):
    data = load_processed(data_dir)
    capacities = data.stations["capacity"].to_numpy(dtype=int)
    start_inventory = initial_inventory(capacities)
    arcs = build_arcs(data.dist, config.PARAMS["R_km"])
    night_idx = len(data.days) - config.TEST_DAYS
    if night_idx <= 0:
        raise ValueError(f"{region}: at least {config.TEST_DAYS + 1} days are required")
    print(f"{region}: first test day {data.days[night_idx].date()}, {len(data.stations)} stations")

    for k in K_VALUES:
        selected = scenario_days(data.days, night_idx, k)
        if selected is None or len(selected) < k:
            raise ValueError(f"{region}: fewer than {k} same-type days before the test period")
        params = {**config.PARAMS, "K": k}
        lower_k, slack_k = data.L[selected], data.M[selected]
        solutions = {method: [] for method in METHODS}
        for repeat in range(REPEATS):
            # Alternate the order to reduce systematic timing bias.
            methods = METHODS if repeat % 2 == 0 else METHODS[::-1]
            for method in methods:
                solution = solve_rebalancing(start_inventory, capacities, data.dist,
                                             lower_k, slack_k, params, method=method, arcs=arcs)
                solutions[method].append(solution)
        for method, runs in solutions.items():
            median_run = sorted(runs, key=lambda sol: sol["solve_time"])[REPEATS // 2]
            yield dict(region=region, K=k, method=method, n_vars=median_run["n_vars"],
                       n_cons=median_run["n_cons"], solve_time_median=median_run["solve_time"],
                       objective=median_run["objective"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--eastbay", type=Path, default=Path("data/processed"))
    parser.add_argument("--sf", type=Path, default=Path("data/sf"))
    parser.add_argument("--out", type=Path, default=Path("results/bench_solvers.csv"))
    args = parser.parse_args()
    start = perf_counter()
    print(f"Default model parameters: {config.PARAMS}")
    print(f"{REPEATS} repetitions per (region, K, method); K values: {K_VALUES}")
    rows = []
    for region, data_dir in (("eastbay", args.eastbay), ("sf", args.sf)):
        rows.extend(benchmark_region(region, data_dir))
    results = pd.DataFrame(rows)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    results.to_csv(args.out, index=False)
    print(results.to_string(index=False))

    objectives = results.pivot(index=["region", "K"], columns="method", values="objective")
    ds, ipm = (objectives[method] for method in METHODS)
    error = (ds - ipm).abs().div(ds.abs().where(ds.ne(0), ipm.abs())).fillna(0)
    print("\nRelative objective errors:")
    print(error.to_string(float_format=lambda value: f"{value:.3g}"))
    failed = error[error.ge(REL_TOL)]
    if failed.empty:
        print(f"All objective comparisons < {REL_TOL:.0e}. Max: {error.max():.3g}")
    else:
        print(f"WARNING: relative objective error >= {REL_TOL:.0e}:\n{failed.to_string()}")
    print(f"Saved {args.out} in {perf_counter() - start:.2f} s")


if __name__ == "__main__":
    main()
