# IEOR 240 Bay Wheels · Claude handoff

**Repository** [Obitlyy/IEOR240-Bay-Wheels](https://github.com/Obitlyy/IEOR240-Bay-Wheels), branch `main`. It is private, so use an authorized GitHub connection or ask the repository owner for a downloaded copy if Claude cannot open the link.

## What the project does

The East Bay study asks how to move bikes overnight to minimize relocation costs and penalties for unsuccessful pickups and returns. It compares no moves, deterministic expected-value planning (EV), scenario-based planning (SAA), and an oracle. EV and SAA call the same sparse HiGHS LP. EV uses mean historical bounds. SAA uses individual historical bounds from the same day type, weekday or weekend. The oracle uses the test day's bounds. Each policy carries its own inventory through a chronological replay of actual trips.

The data contains 1,755,512 trip records from the September–November 2026 exports and a GBFS station-capacity snapshot. The baseline replays November 3–30 for 166 East Bay stations. The 209-station San Francisco data is a separate solver benchmark input. Recorded trips capture observed activity and do not include riders turned away before a trip begins.

## Open these first

| Path | What to look for |
| --- | --- |
| `README.md`, `AGENTS.md` | Project overview and experiment constraints |
| `config.py`, `prep_data.py` | Defaults, station selection, trip events, and daily cumulative-flow bounds |
| `model.py`, `simulate.py` | LP builder, shadow prices, and rolling replay |
| `experiments.py`, `bench_solvers.py`, `make_figures.py` | Sensitivity experiments, solver timings, and report figures |
| `results/RUN_LOG.md`, `results/table_policy_summary.csv` | Run provenance and the baseline numbers |
| `results/exp_B.csv`, `results/exp_B_round1.csv` | Current crew-capacity grid and archived prior sweep |
| `report/main.tex`, `report/report.md` | Report source and Markdown draft. `reviesed_report.md` is a separate original draft |
| `report/overleaf_upload.zip` | Current local Overleaf submission snapshot, archived as found |
| `tests/make_fake_data.py` | Synthetic smoke-test generator |

## Restore and reproduce

The root Python files and Markdown documents are plain Git files. The seven `project-data-*.tar.gz.part` files contain the original `raw/`, `data/`, `results/`, `figures/`, `report/`, and `tests/` files. All seven parts are required. Their contents restore to their original paths. The chunk, assembled archive, and restored file hashes are recorded in `project_manifest.json`.

```bash
git clone https://github.com/Obitlyy/IEOR240-Bay-Wheels.git
cd IEOR240-Bay-Wheels
python3 restore_project_files.py
```

The restore script uses Python 3.11+ and only the standard library. It verifies SHA-256 checksums and preserves conflicting local files. Run `python3 restore_project_files.py --check` to verify the payload without writing extracted files.

The snapshot includes the processed inputs and outputs. Reuse them for review. To reproduce results in a disposable clone, use these commands from the repository root.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install numpy==2.4.6 pandas==2.3.3 scipy==1.18.1 matplotlib==3.11.2
python simulate.py --tag base
python experiments.py
python bench_solvers.py
python make_figures.py
```

The reference environment used Python 3.14.10. Python package wheel availability varies by version and platform. Running the commands writes experiment outputs. The preprocessing steps in `README.md` are only needed to rebuild the selected-region inputs and can use the stored GBFS JSON instead of querying the live feed.

## Findings and interpretation

- Baseline mean costs in USD/day are **620.50** for no moves, **247.40** for EV, **217.08** for SAA, and **87.47** for the oracle. The rounded report totals give VSS **30.32** and EVPI **129.61**.
- The current capacity grid is 10, 20, 30, 40, 50, 60, 75, and 100 bikes per night. In the archived run at 25, SAA cost 13.96 USD/day more than EV. Avoid extrapolating SAA dominance from the current grid.
- The one-night LP's shadow price and the multi-day replay cost difference measure different quantities. The oracle's one-night decisions can carry a worse inventory into a later day. On the current grid, the oracle costs more than SAA at a capacity of 10.
- Known report follow-ups include the team names, video URL, and repository link placeholders in `report/main.tex`. Use checked-in result CSVs and active source code to verify any claim, particularly when drafts differ.

Keep the original trip inputs intact. Before changing a model or replay assumption, write down its expected impact and compare it with the checked-in baseline.
