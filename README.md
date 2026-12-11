# Bay Wheels Overnight Rebalancing Optimization (IEOR 240 Project)

This project compares deterministic and stochastic overnight bike rebalancing for Bay Wheels. See the formulation document for model definitions and notation. The core model depends on `numpy`, `pandas`, and `scipy` (≥ 1.9). Linear programs are solved with SciPy's HiGHS solver; no Gurobi license is required. Figures also require `matplotlib`.

## Start here

- [Latest report (PDF)](IEOR240_Bay_Wheels_Report.pdf)
- [Latest LaTeX source](main.tex)
- [Project handoff and reproduction guide](gitrecord.md)
- [Experiment run log (English translation)](RUN_LOG_EN.md)

The seven archive parts in the repository contain the original data, results, figures, report files, and tests. After cloning the repository, restore these folders with:

```bash
python3 restore_project_files.py
```

The restoration script requires Python 3.11 or later. The archived processed data and results are sufficient to review or reproduce the experiments without downloading the raw data again.

## 1. Download the real data (if rebuilding inputs)

1. Visit <https://www.lyft.com/bikes/bay-wheels/system-data> and download three months of trip data (September–November 2026 for this study). Files are named like `YYYYMM-baywheels-tripdata.csv.zip`. Place them in `raw/`. On macOS, automatically extracted files can be matched with `raw/*.csv`; otherwise use `raw/*.zip`.
   - Three months provide up to 20 preceding days of the same type (weekday or weekend) for each test day, plus four weeks for testing.
2. Download station capacities if a new GBFS snapshot is needed:

```bash
curl -o raw/station_information.json https://gbfs.lyft.com/gbfs/2.3/bay/en/station_information.json
```

Use the archived capacity snapshot to reproduce the reported results.

## 2. Run the project

```bash
# Preprocess East Bay stations, match capacities, compute distances and daily L/M bounds.
python prep_data.py --trips "raw/*.csv" --region eastbay --capacity-json raw/station_information.json

# Rolling simulation: evaluate four policies over the last 28 days.
python simulate.py
```

`simulate.py` prints daily averages for each policy, along with VSS and EVPI, and saves:

- `results/daily_base.csv`: daily details for each policy
- `results/summary_base.csv`: daily averages
- `results/sample_night_moves_*.csv`: rebalancing flows for a representative night in the middle of the test period, used to plot the map

## 3. Sensitivity experiments

```bash
python simulate.py --K 5 --tag K5                 # Number of scenarios
python simulate.py --B 50 --tag B50               # Overnight moving capacity
python simulate.py --p_e 8 --tag pe8              # Lost-pickup penalty
python simulate.py --method highs-ipm --tag ipm   # Interior point vs. default dual simplex
python prep_data.py --trips "raw/*.csv" --region sf --capacity-json raw/station_information.json --out data/sf  # Larger San Francisco region
```

## Files

| File | Purpose |
| --- | --- |
| `config.py` | Regional boundaries, GBFS URLs, and model parameters |
| `prep_data.py` | Convert raw data into model inputs |
| `model.py` | LP formulation and solution (shared by EV and SAA), shadow prices, and rounding |
| `simulate.py` | Rolling simulation and comparison of four policies |
| `experiments.py` | Sensitivity experiments |
| `bench_solvers.py` | Solver performance comparisons |
| `make_figures.py` | Generate figures for the report |
| `tests/make_fake_data.py` | Synthetic data for smoke testing only. **Do not use these results in the report.** |
