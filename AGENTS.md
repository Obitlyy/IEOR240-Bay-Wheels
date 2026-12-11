# AGENTS.md — IEOR 240 Course Project: Bay Wheels Overnight Rebalancing

## Project overview

Using real trip data from Bay Wheels, the Bay Area bike-share system, this project studies overnight rebalancing for East Bay stations in Berkeley, Emeryville, and Oakland. Each night, the operator decides how many bikes to move between stations to minimize moving costs plus penalties for unsuccessful pickups and returns the next day.

- **Deterministic model (course method):** min-cost flow LP using a single demand forecast (the average of the last K historical days).
- **SAA model (non-class method):** two-stage stochastic programming using the last K days of the same type (weekday or weekend) as individual scenarios.
- **Evaluation:** rolling simulation that replays actual trips in chronological order over the last 28 days and compares four policies: `none` (no rebalancing), `ev` (deterministic), `saa`, and `oracle` (knows the day's demand and serves as a benchmark).

See the formulation document for the mathematical model and notation. The opening comments in `model.py` contain the same equations.

## File structure

| Path | Contents |
| --- | --- |
| `raw/` | Raw data: three months of trip CSVs and `station_information.json` (station capacities). **Read-only; never modify or delete.** |
| `config.py` | Regional boundaries and model parameters |
| `prep_data.py` | Raw data to `data/processed/` (stations.csv, dist_km.npy, events.csv, bounds.csv) |
| `model.py` | LP formulation and solution (SciPy HiGHS), shadow prices, rounding |
| `simulate.py` | Rolling simulation; other scripts can import `run()` |
| `results/` | Simulation output CSVs and `RUN_LOG.md` |
| `figures/` | Report figures (PNG) |
| `tests/make_fake_data.py` | Synthetic smoke-test data only. **Never put the resulting outputs in results/ or figures/.** |

## Rules

1. **Do not change the model or replay rules.** The objective and constraints in `model.py` and the pickup/return rules in `simulate_day` in `simulate.py` correspond to the report's formulation. If you find a bug or believe changes are needed, document the issue and proposal in `results/RUN_LOG.md` first.
2. Permitted changes: new scripts, new command-line arguments, performance optimizations that preserve results, plotting code, and fixes to obvious engineering issues (paths, encoding, dependencies).
3. Record unexpected results faithfully (e.g., SAA performing worse than EV). **Do not tune parameters to make the results look better.**
4. Append experiment commands, parameters, and printed summary tables to `results/RUN_LOG.md` with timestamps.
5. Use only `numpy`, `pandas`, `scipy`, and `matplotlib` as dependencies. Python ≥ 3.10.
6. Figures: matplotlib, 200 dpi PNG, English labels, units on axes, and captions in the report rather than titles in the figures.
