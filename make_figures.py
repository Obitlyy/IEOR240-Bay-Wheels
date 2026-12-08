"""Render the seven report figures and the policy summary from experiment CSVs."""
import argparse
import math
from pathlib import Path

import matplotlib

matplotlib.use("Agg")

import matplotlib.dates as mdates
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D
from matplotlib.patches import Patch
from matplotlib.ticker import ScalarFormatter
import pandas as pd

import config
from simulate import POLICIES, summarize

POLICY_STYLE = {
    "none": ("No rebalancing", "#616A76"),
    "ev": ("Deterministic (EV)", "#225EAC"),
    "saa": ("SAA", "#087A68"),
    "oracle": ("Oracle", "#A65E08"),
}
COST_METRICS = ["bikes_moved", "move_cost", "lost_pickups", "lost_returns", "total_cost"]
LANDMARK_OFFSETS = {
    "Downtown Berkeley BART": (-16, 32),
    "MacArthur BART": (12, 8),
    "12th St": (15, 14),
}
MOVE_WIDTH_PER_BIKE = 0.48


def save(fig, out, filename, **options):
    fig.savefig(out / filename, dpi=200, **options)
    plt.close(fig)


def policy_line(ax, data, policy, x, y="total_cost", **style):
    label, color = POLICY_STYLE[policy]
    ax.plot(data[x], data[y], color=color, label=label, **style)


def policy_cost(daily, out):
    costs = daily.groupby("policy").mean(numeric_only=True).loc[POLICIES]
    components = [
        (costs["move_cost"], "Rebalancing", ""),
        (config.PARAMS["p_e"] * costs["lost_pickups"], "Lost pickups", "///"),
        (config.PARAMS["p_f"] * costs["lost_returns"], "Lost returns", "..."),
    ]
    fig, ax = plt.subplots(figsize=(8.4, 4.3), layout="constrained")
    colors = [POLICY_STYLE[policy][1] for policy in POLICIES]
    bottom = pd.Series(0.0, index=costs.index)
    for values, _, hatch in components:
        ax.bar(range(len(POLICIES)), values, bottom=bottom, color=colors,
               width=0.62, edgecolor="white", hatch=hatch, linewidth=0.7)
        bottom += values
    for pos, total in enumerate(costs["total_cost"]):
        ax.annotate(f"${total:,.2f}", (pos, total), xytext=(0, 5), textcoords="offset points",
                    ha="center", fontsize=9)
    ax.set_xticks(range(len(POLICIES)), [POLICY_STYLE[p][0] for p in POLICIES])
    ax.set(ylabel="Mean total cost ($/day)", ylim=(0, costs["total_cost"].max() * 1.15))
    ax.legend(handles=[Patch(facecolor="#53606C", edgecolor="white", hatch=hatch, label=label)
                       for _, label, hatch in components], frameon=False, ncols=3)
    save(fig, out, "fig1_policy_cost.png")


def daily_cost(daily, out):
    fig, ax = plt.subplots(figsize=(9.2, 4.4), layout="constrained")
    holidays = pd.Timestamp("2026-11-26"), pd.Timestamp("2026-11-28")
    half_day = pd.Timedelta(hours=12)
    ax.axvspan(holidays[0] - half_day, holidays[1] - half_day, color="#E4E6E9",
               label="Nov 26–27")
    for policy in POLICIES:
        data = daily.loc[daily["policy"].eq(policy)].sort_values("day")
        policy_line(ax, data, policy, "day")
    ax.xaxis.set_major_locator(mdates.DayLocator(interval=4))
    ax.xaxis.set_major_formatter(mdates.DateFormatter("%b %d"))
    ax.set(xlabel="Date (2026)", ylabel="Total cost ($/day)", ylim=(0, None))
    ax.set_xlim(daily["day"].min() - half_day, daily["day"].max() + half_day)
    handles, labels = ax.get_legend_handles_labels()
    ax.legend(handles[1:] + handles[:1], labels[1:] + labels[:1],
              loc="upper center", bbox_to_anchor=(0.5, 1.12), ncols=5, frameon=False)
    save(fig, out, "fig2_daily_cost.png")


def k_sweep(exp, out):
    fig, ax = plt.subplots(figsize=(7.5, 4.4), layout="constrained")
    for policy in ("ev", "saa"):
        data = exp.loc[exp["policy"].eq(policy)].sort_values("K")
        policy_line(ax, data, policy, "K", marker="o", markersize=4)
    oracle = exp.loc[exp["policy"].eq("oracle"), "total_cost"]
    if oracle.nunique() != 1:
        raise ValueError("Oracle total cost must be constant across K for the horizontal reference")
    label, color = POLICY_STYLE["oracle"]
    ax.axhline(oracle.iloc[0], label=label, color=color, linestyle="--")
    ax.set(xscale="log", xlabel="Maximum lookback (same-type days, K)",
           ylabel="Mean total cost ($/day)")
    ax.set_xticks(sorted(exp["K"].unique()))
    ax.xaxis.set_major_formatter(ScalarFormatter())
    ax.legend(frameon=False)
    save(fig, out, "fig3_K_sweep.png")


def crew_capacity(exp, out):
    fig, (left, right) = plt.subplots(1, 2, figsize=(10.1, 4.2), layout="constrained")
    for policy in POLICIES:
        data = exp.loc[exp["policy"].eq(policy)].sort_values("B")
        policy_line(left, data, policy, "B", marker="o", markersize=4)
    left.set(ylabel="Mean total cost ($/day)")
    left.legend(frameon=False)
    for policy, marker, offset, align in (
        ("ev", "s", (0, 10), "bottom"),
        ("saa", "o", (0, -8), "top"),
    ):
        data = exp.loc[exp["policy"].eq(policy) & exp["binding_share"].gt(0)].sort_values("B")
        policy_line(right, data, policy, "B", "crew_shadow_price_binding",
                    marker=marker, markersize=5)
        for row in data.itertuples(index=False):
            price = row.crew_shadow_price_binding
            right.annotate(f"{row.binding_share:.0%}", (row.B, price), xytext=offset,
                           textcoords="offset points", color=POLICY_STYLE[policy][1],
                           fontsize=8, ha="center", va=align,
                           bbox=dict(facecolor="white", alpha=0.9, edgecolor="none", pad=0.5))
    right.set_ylabel("Mean shadow price ($/additional bike)")
    right.margins(y=0.09)
    right.legend(loc="upper right", frameon=False)
    right.text(0.98, 0.79, "Labels show share of nights at capacity",
               transform=right.transAxes, ha="right", va="top", fontsize=8, color="#505963")
    ticks = sorted(exp["B"].unique())
    for ax in (left, right):
        ax.set_xlabel("Crew capacity (bikes/night)")
        ax.set_xticks(ticks)
        ax.set_xlim(ticks[0] - 6, ticks[-1] + 6)
    save(fig, out, "fig4_crew_capacity.png")


def penalty_sweep(exp, out):
    fig, (left, right) = plt.subplots(1, 2, figsize=(9.6, 4.1), layout="constrained")
    exp = exp.sort_values("p_e")
    for policy, marker in (("ev", "s"), ("saa", "o")):
        policy_line(left, exp.loc[exp["policy"].eq(policy)], policy, "p_e", "bikes_moved",
                    marker=marker, markersize=5)
    costs = exp.pivot(index="p_e", columns="policy", values="total_cost")
    vss = (costs["ev"] - costs["saa"]).round(2)
    bars = right.bar(vss.index, vss, width=1.2, color="#536482")
    right.bar_label(bars, labels=[f"{value:.2f}" for value in vss], padding=4, fontsize=9)
    right.margins(y=0.13)
    left.set_ylabel("Mean bikes moved (bikes/day)")
    right.set_ylabel("VSS (EV − SAA, $/day)")
    for ax in (left, right):
        ax.set_xlabel("Lost-pickup penalty p_e ($/trip; p_f = p_e / 2)")
        ax.set_xticks(vss.index)
    left.legend(frameon=False)
    save(fig, out, "fig5_penalty.png")


def solver_time(bench, out):
    methods = {
        "highs-ds": ("Dual simplex", "#225EAC"),
        "highs-ipm": ("Interior point", "#AA532D"),
    }
    regions = {"eastbay": ("East Bay", "o"), "sf": ("San Francisco", "s")}
    fig, ax = plt.subplots(figsize=(7.6, 4.6), layout="constrained")
    for (region, method), frame in bench.groupby(["region", "method"], sort=False):
        region_label, marker = regions[region]
        method_label, color = methods[method]
        ax.scatter(frame["n_vars"], frame["solve_time_median"], marker=marker, color=color,
                   label=f"{region_label} · {method_label}", s=32, edgecolor="white", linewidth=0.5)
    ax.set(xscale="log", yscale="log", xlabel="LP size (variables)",
           ylabel="Median solve time (seconds)")
    ax.legend(frameon=False)
    save(fig, out, "fig6_solver_time.png")


def moves_map(moves, stations, out):
    fig, ax = plt.subplots(figsize=(5.8, 7.0), layout="constrained")
    outgoing = moves.groupby("from_station")["bikes"].sum()
    incoming = moves.groupby("to_station")["bikes"].sum()
    net_outgoing = stations["station"].map(outgoing).fillna(0) - stations["station"].map(incoming).fillna(0)
    for mask, label, marker, color in (
        (net_outgoing.eq(0), "Other station", "o", "#A7AFB6"),
        (net_outgoing.gt(0), "Surplus (sends bikes)", "^", "#B44431"),
        (net_outgoing.lt(0), "Deficit (receives bikes)", "s", "#245898"),
    ):
        subset = stations.loc[mask]
        if not subset.empty:
            ax.scatter(subset["lon"], subset["lat"], s=subset["capacity"] * 1.05,
                       color=color, marker=marker, edgecolors="white", linewidths=0.35,
                       label=label, zorder=4)
    for row in moves.sort_values("bikes", ascending=False).itertuples(index=False):
        ax.annotate("", xy=(row.to_lon, row.to_lat), xytext=(row.from_lon, row.from_lat),
                    arrowprops=dict(arrowstyle="->", color=POLICY_STYLE["saa"][1],
                                    alpha=0.84, linewidth=MOVE_WIDTH_PER_BIKE * row.bikes,
                                    shrinkA=3.2, shrinkB=3.7, mutation_scale=9),
                    zorder=3)
    for keyword, (dx, dy) in LANDMARK_OFFSETS.items():
        matches = stations.loc[stations["name"].str.contains(keyword, case=False, regex=False, na=False)]
        if matches.empty:
            print(f"Map landmark skipped: no station name contains {keyword!r}")
            continue
        anchor = matches.iloc[0]
        print(f"Map landmark {keyword!r}: {anchor['name']} ({len(matches)} match(es))")
        ax.annotate(anchor["name"], (anchor["lon"], anchor["lat"]), xytext=(dx, dy),
                    textcoords="offset points", ha="left" if dx > 0 else "right",
                    va="center", fontsize=8, zorder=5,
                    bbox=dict(facecolor="white", edgecolor="none", alpha=0.92, pad=1),
                    arrowprops=dict(arrowstyle="-", color="#737D86", linewidth=0.65))
    ax.set(xlabel="Longitude (°)", ylabel="Latitude (°)",
           aspect=1 / math.cos(math.radians(stations["lat"].mean())))
    ax.margins(x=0.025, y=0.025)
    ax.ticklabel_format(useOffset=False)
    station_legend = ax.legend(loc="upper right", frameon=True, edgecolor="#E4E8ED", fontsize=8)
    ax.add_artist(station_legend)
    widths = [
        Line2D([], [], color=POLICY_STYLE["saa"][1], linewidth=MOVE_WIDTH_PER_BIKE * bikes,
               label=str(bikes)) for bikes in (1, 3, 6)
    ]
    ax.legend(handles=widths, title="Bikes moved (arrow width)", loc="lower left",
              frameon=True, edgecolor="#E4E8ED", fontsize=8, title_fontsize=8, ncols=3)
    save(fig, out, "fig7_moves_map.png", bbox_inches="tight")


def policy_table(daily, output):
    summary, cost_differences = summarize(daily)
    table = summary[COST_METRICS].copy()
    for label, value in cost_differences.items():
        table.loc[label.split()[0], "total_cost"] = value
    table.to_csv(output, float_format="%.2f")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--results", type=Path, default=Path("results"))
    parser.add_argument("--stations", type=Path, default=Path("data/processed/stations.csv"))
    parser.add_argument("--out", type=Path, default=Path("figures"))
    parser.add_argument("--round2-only", action="store_true", help="Render only figures 4, 5 and 7")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)

    plt.rcParams.update({
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.grid": True,
        "axes.grid.axis": "y",
        "axes.axisbelow": True,
        "axes.labelcolor": "#242C35",
        "grid.color": "#E4E8ED",
        "font.size": 10,
        "lines.linewidth": 1.8,
        "text.color": "#242C35",
        "xtick.color": "#3E4852",
        "ytick.color": "#3E4852",
    })
    results = args.results
    if not args.round2_only:
        daily = pd.read_csv(results / "daily_base.csv", parse_dates=["day"])
        policy_cost(daily, args.out)
        daily_cost(daily, args.out)
        k_sweep(pd.read_csv(results / "exp_K.csv"), args.out)
        solver_time(pd.read_csv(results / "bench_solvers.csv"), args.out)
        table = results / "table_policy_summary.csv"
        policy_table(daily, table)
    crew_capacity(pd.read_csv(results / "exp_B.csv"), args.out)
    penalty_sweep(pd.read_csv(results / "exp_penalty.csv"), args.out)
    moves_map(pd.read_csv(results / "sample_night_moves_saa.csv"),
              pd.read_csv(args.stations), args.out)
    print(f"Saved figures 4, 5 and 7 to {args.out}")
    if not args.round2_only:
        print(f"Saved figures 1, 2, 3 and 6 to {args.out} and {table}")


if __name__ == "__main__":
    main()
