# AGENTS.md — IEOR 240 Course Project: Bay Wheels Overnight Rebalancing Optimization

## Project Overview

This project uses real Bay Wheels bike-share trip data to study overnight station rebalancing in the East Bay (Berkeley, Emeryville, and Oakland).

Each night, the model determines how many bikes to move between stations to minimize the combined cost of rebalancing and next-day lost demand (customers unable to rent a bike or return one).

- **Deterministic model (course method):** A minimum-cost-flow linear program (LP) using a single demand forecast: the average demand over the previous K days.
- **SAA model (additional method):** A two-stage stochastic program that treats the previous K days of the same type (weekday or weekend) as demand scenarios.
- **Evaluation:** A rolling simulation replays actual trip records, event by event, over the most recent 28 days. It compares four strategies:
  - `none`: no rebalancing
  - `ev`: deterministic model
  - `saa`: Sample Average Approximation model
  - `oracle`: assumes the day's demand is known in advance and serves as a lower bound

The mathematical formulation and notation in the formulation document are authoritative. The same formulation is also documented in the comments at the top of `model.py`.

## Project Structure

| Path | Description |
| --- | --- |
| `raw/` | Raw data: three months of trip CSV files and `station_information.json` (station capacities). **Read-only: never modify or delete these files.** |
| `config.py` | Geographic scope and all model parameters |
| `prep_data.py` | Processes raw data into `data/processed/` (`stations.csv`, `dist_km.npy`, `events.csv`, `bounds.csv`) |
| `model.py` | LP formulation and solver (SciPy HiGHS), dual prices, and rounding |
| `simulate.py` | Rolling simulation; `run()` can be imported by other scripts |
| `results/` | Simulation output CSV files and `RUN_LOG.md` |
| `figures/` | PNG figures for the report |
| `tests/make_fake_data.py` | Synthetic data used only to verify that the code runs. **Never put results based on fake data in `results/` or `figures/`.** |

## Rules and Constraints

1. **Do not change the model formulation or simulation logic.** The objective function and constraints in `model.py`, as well as the rental and return rules in `simulate_day` in `simulate.py`, must remain consistent with the formulation in the report. If you find a bug or believe a change is needed, document the issue and proposed fix in `results/RUN_LOG.md` first. Do not make the change yourself.
2. **Permitted changes:** Add scripts or command-line arguments; optimize performance without changing results; modify plotting code; and fix clear engineering issues involving paths, encoding, or dependencies.
3. **Report unexpected results honestly.** For example, if SAA performs worse than EV, record that result as observed. Do not tune parameters simply to make results look better.
4. **Log every experiment.** Append the command, parameters, and printed summary tables for every experiment to `results/RUN_LOG.md`. Include a timestamp.
5. **Dependencies:** Use only `numpy`, `pandas`, `scipy`, and `matplotlib`. Python version must be 3.10 or higher.
6. **Figures:** Use Matplotlib and save figures as PNG at 200 dpi. All labels must be in English, since the report is in English. Include units on axis labels. Do not add figure titles; put titles in the report captions instead.
