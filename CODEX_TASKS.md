# CODEX_TASKS.md — Run the Real Data, Complete Experiments, and Generate Report Figures

Read `AGENTS.md` for the project background and rules. Complete the six tasks in order and append a record to `results/RUN_LOG.md` after each task.

---

## Task 1: Environment and station capacities

```bash
cd ~/Desktop/"IEOR240 Project"
pip3 install numpy pandas scipy matplotlib
curl -o raw/station_information.json https://gbfs.lyft.com/gbfs/2.3/bay/en/station_information.json
```

**Check:** `json.load` can read `raw/station_information.json`, and `data.stations` is nonempty. SciPy must be ≥ 1.9 (for `res.ineqlin.marginals`).

## Task 2: Preprocessing

```bash
python3 prep_data.py --trips "raw/*.csv" --region eastbay --capacity-json raw/station_information.json
python3 prep_data.py --trips "raw/*.csv" --region sf --capacity-json raw/station_information.json --out data/sf
```

**Check and record in RUN_LOG:**

- Station count, date range, and event count (copy the script output directly).
- The fraction of `default` capacity sources. If it exceeds 10%, list the station IDs and names and investigate whether GBFS changed IDs (e.g., `BK-D7` to `BK-D7-1`). An additional matching rule may be added to `attach_capacity` (e.g., remove the `-1` suffix before matching), but keep the other logic.
- The test period is the last 28 days of the dataset (expected: 2026-11-03 to 2026-11-30). Note that November 26 (Thanksgiving) and November 27 are holidays with demand patterns resembling weekends, but the model treats them as weekdays.

## Task 3: Baseline simulation

```bash
python3 simulate.py --tag base
```

**Check and record in RUN_LOG:**

- Paste the printed summary table as produced.
- Expected average daily cost ordering: `none` > `ev` ≥ `saa` ≥ `oracle`. Record any exceptions and the three most unusual days from `results/daily_base.csv`. **Do not tune parameters.**
- `Max LP fractionality`: expected to be 0 (integer LP solutions in this replay). Record the maximum if it is nonzero.
- Runtime.

## Task 4: Sensitivity experiment script, `experiments.py`

Create `experiments.py` using `from simulate import run, summarize` (without subprocess). Each experiment saves a long-format CSV in `results/`, with columns for experiment parameters, `policy`, and each daily average metric from `summarize()`.

**First make a small change:** in `scenario_days()` in `simulate.py`, change `min_k=3` to `min_k=min(3, K)`. Otherwise K=1 skips all test days. This is the only permitted change to replay logic.

| Experiment | Parameter values | Policies | Other parameters | Output |
| --- | --- | --- | --- | --- |
| K sweep | `K` ∈ {1, 3, 5, 10, 20, 40} | ev, saa, oracle | Defaults | `results/exp_K.csv` |
| Crew capacity | `B` ∈ {25, 50, 100, 150, 200, 300, 400} | none, ev, saa, oracle | Defaults | `results/exp_B.csv` |
| Penalty | `p_e` ∈ {2, 4, 8, 16}, with `p_f = p_e / 2` | none, ev, saa, oracle | Defaults | `results/exp_penalty.csv` |

Additional requirements:

- Add `crew_shadow_price_binding` to `exp_B.csv`: average `crew_shadow_price` only over nights with moves ≥ B − 0.5, calculated from the daily table returned by `run()`.
- For the K sweep, fewer than 40 same-type historical days may be available for weekends. The script uses all available days automatically. Record the actual scenario counts for weekend test days at K=40.
- Record total runtime for each experiment.

## Task 5: Solver comparison script, `bench_solvers.py`

Compare the solve times of HiGHS dual simplex (`highs-ds`) and interior point (`highs-ipm`) on LPs of different sizes. Solve only a single-night LP, without replay:

- Data: `data/processed` (East Bay) and `data/sf` (San Francisco).
- Single-night LP construction: `s = round(C/2)`; scenarios are the K most recent same-type days preceding the first test day; use default parameters.
- Grid: region ∈ {eastbay, sf} × K ∈ {1, 5, 10, 20, 40} × method ∈ {highs-ds, highs-ipm}. Repeat each combination three times and take the median runtime.
- Output `results/bench_solvers.csv` with columns `region, K, method, n_vars, n_cons, solve_time_median, objective`.
- **Check:** for each (region, K), the relative objective difference between the two solvers must be < 1e-6. Flag exceptions in RUN_LOG.

## Task 6: Report figures, `make_figures.py`

Read the CSVs in `results/` and generate the following figures in `figures/`. Each is a 200 dpi PNG with English labels, no title, and dollar units written as `$/day`. Use consistent colors and policy names throughout: `No rebalancing`, `Deterministic (EV)`, `SAA`, `Oracle`.

| File | Content | Plot |
| --- | --- | --- |
| `fig1_policy_cost.png` | Average daily cost breakdown for four policies (`daily_base.csv`) | One stacked bar per policy: moving cost, lost-pickup penalty (p_e × lost_pickups), and lost-return penalty (p_f × lost_returns). The three components sum to total cost; label the total above each bar. |
| `fig2_daily_cost.png` | Total cost on each test day | Date on x-axis, one line per policy; shade November 26 and 27 in light gray. |
| `fig3_K_sweep.png` | Effect of scenario count K on out-of-sample cost (`exp_K.csv`) | K on a logarithmic x-axis, average daily total cost on y-axis; EV and SAA lines with markers and an oracle horizontal dashed line. |
| `fig4_crew_capacity.png` | Value of crew capacity B (`exp_B.csv`) | Two panels: average daily total cost vs. B for four policies, and SAA `crew_shadow_price_binding` vs. B. |
| `fig5_penalty.png` | Effect of penalty (`exp_penalty.csv`, SAA only) | Two panels: average daily bikes moved vs. p_e and average daily lost trips (lost_pickups + lost_returns) vs. p_e. |
| `fig6_solver_time.png` | Solver comparison (`bench_solvers.csv`) | Number of variables vs. solve time on log-log axes; colors distinguish solvers and marker shapes distinguish regions. |
| `fig7_moves_map.png` | SAA plan for a representative night in the middle of testing (`results/sample_night_moves_saa.csv` and `data/processed/stations.csv`) | All stations are gray dots sized by capacity; arrows run from origin to destination with width proportional to bikes moved. Use longitude and latitude axes, correct aspect ratio by cos(latitude), and omit a basemap. |

Also save `results/table_policy_summary.csv` with daily averages for bikes_moved, move_cost, lost_pickups, lost_returns, and total_cost for each of the four policies, plus two rows for VSS and EVPI. Round to two decimal places for the report.

---

## Completion criteria

- [ ] `results/RUN_LOG.md` records commands, outputs, and checks for Tasks 1–6.
- [ ] `results/` includes `daily_base.csv`, `summary_base.csv`, `exp_K.csv`, `exp_B.csv`, `exp_penalty.csv`, `bench_solvers.csv`, `table_policy_summary.csv`, and `sample_night_moves_*.csv`.
- [ ] `figures/` contains seven figures.
- [ ] No changes to files in `raw/`, model constraints, or pickup/return rules (except the stated `min_k` change).
- [ ] RUN_LOG ends with a section titled "Issues requiring human review," listing all anomalies and unanswered decisions.
