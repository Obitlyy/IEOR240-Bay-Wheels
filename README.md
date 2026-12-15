# Bay Wheels overnight rebalancing

**Which bikes should a bike-share company move overnight?** This project uses three months of real Bay Wheels trip data to compare ways of planning the nightly truck moves that keep bike-share stations usable. It includes the optimization models, a day-by-day test on real rides, a written report and an interactive dashboard.

**The short answer:** planning for a range of possible tomorrows, instead of one average day, cut the daily cost by **$30.32 (12%)** while moving fewer bikes. That is roughly $11,000 a year across the 166 East Bay stations studied, using the cost estimates we assumed.

![Dashboard overview: the question, the finding and the cost of each plan](docs/screenshots/01-overview.png)

## Contents

1. [The problem](#1-the-problem)
2. [Key results](#2-key-results)
3. [The dashboard](#3-the-dashboard)
4. [Setup and how to run everything](#4-setup-and-how-to-run-everything)
5. [The dataset](#5-the-dataset)
6. [Data cleaning](#6-data-cleaning)
7. [Methodology](#7-methodology)
8. [Results and analysis](#8-results-and-analysis)
9. [Discussion](#9-discussion)
10. [Known issues and troubleshooting](#10-known-issues-and-troubleshooting)
11. [Repository layout](#11-repository-layout)

---

## 1. The problem

Bay Wheels is the Bay Area's bike-share system. Riders take a bike from one station and leave it at another. Because trips are lopsided, with commuters heading downhill and toward BART in the morning and back in the evening, some stations run out of bikes while others fill up completely. Two things then go wrong:

- **Failed pickup.** A rider arrives at an empty station and can't get a bike.
- **Failed return.** A rider arrives at a full station and has nowhere to dock the bike.

Each night, crews load bikes onto trucks and move them from stations that will have too many to stations that will run short. Trucks and crews cost money, and tomorrow's demand is uncertain, so the operator has to decide **which moves are worth making**. That decision is an optimization problem with two parts:

1. **Limited budget.** Every bike moved costs handling time and driving distance, so not every shortage is worth fixing.
2. **Uncertain demand.** A station might run empty on half of all weekdays and be fine on the others. A plan built on the "average" day treats it as only slightly short and under-protects it.

We compare four ways of making the decision:

| Plan | What it does | Name in the report |
| --- | --- | --- |
| No rebalancing | Leaves bikes wherever riders dropped them | No rebalancing |
| Average-day plan | Plans around one typical day, the average of the last 20 similar days | Deterministic (expected-value, EV) model |
| Many-days plan | Plans around all of the last 20 similar days at once, so it is ready for busy and quiet days | Two-stage stochastic program, solved by sample average approximation (SAA) |
| Perfect hindsight | Knows exactly what tomorrow will bring. Impossible in practice, so it is a benchmark only | Oracle |

"Similar days" means weekdays are compared with weekdays and weekends with weekends.

## 2. Key results

Average outcome per day over the 28 test days (Nov 3 to Nov 30, 2026), 166 East Bay stations:

| Plan | Bikes moved per night | Moving cost | Failed pickups | Failed returns | **Total cost per day** |
| --- | ---: | ---: | ---: | ---: | ---: |
| No rebalancing | 0.0 | $0.00 | 76.5 | 157.2 | **$620.50** |
| Average-day plan | 52.5 | $82.90 | 23.6 | 35.1 | **$247.40** |
| Many-days plan | 47.4 | $79.15 | 16.3 | 36.4 | **$217.08** |
| Perfect hindsight | 53.1 | $87.19 | 0.0 | 0.1 | **$87.47** |

- **Any rebalancing pays off.** The average-day plan cuts the daily cost by 60%, from $620.50 to $247.40.
- **Planning for many days does better still.** It saves another **$30.32 a day (12.3%)** and moves fewer bikes. Most of the saving comes from failed pickups, which fall by 31% (23.6 to 16.3 a day).
- **It wins on most days, not just on average.** The many-days plan was cheaper on **21 of the 28** test days.
- **Better forecasts are worth even more.** Perfect hindsight would save another **$129.61 a day**, so most of the remaining loss is a forecasting problem, not an optimization problem.

In the report's terms, the value of the stochastic solution (VSS) is $30.32 a day and the expected value of perfect information (EVPI) is $129.61 a day.

## 3. The dashboard

**Live version: https://bay-wheels-489054626388.us-west1.run.app/**

The `dashboard/` folder contains an interactive web page that explains the study to someone with no background in it. It is written for a general audience, for example a manager, and avoids technical terms where it can.

**Map of one night's moves.** Each circle is a station, and each arc is bikes moved by truck on the night of Nov 16 to 17. You can switch between the three plans, size the circles by dock count or by how unpredictable demand is, and tap any station for details.

![Map of the East Bay with the stations and one night's truck moves](docs/screenshots/02-map.png)

**Plain-language explanation.** Every plan, cost and step of the test is defined on the page.

![How to read this page: the four plans, what counts as a cost, and how the test works](docs/screenshots/03-how-to-read.png)

**Daily results.** The cost of each plan on each of the 28 test days. Hovering over a day shows all four values.

![Daily cost of each plan over the 28 test days](docs/screenshots/04-daily-cost.png)

**Analysis charts.** These show the cost breakdown, the effect of looking back more days, the effect of higher penalties and crew limits, solver speed, and the stations that receive bikes.

![Analysis charts: cost breakdown, number of past days, penalty and crew-capacity sweeps](docs/screenshots/05-analysis-charts.png)

The data on the page is a fixed snapshot of the study's results. It does not update in real time. Only the street map loads live, from OpenFreeMap's free OpenStreetMap tiles.

## 4. Setup and how to run everything

### Requirements

- **Python 3.11 or later**, with `numpy`, `pandas`, `scipy` (1.9 or later) and `matplotlib`. The linear programs are solved with SciPy's built-in HiGHS solver, so no Gurobi licence is needed.
- **Node.js 18 or later** and npm, only for the dashboard.

```bash
pip install numpy pandas scipy matplotlib
```

### Step 1: clone and restore the data

The data, results, figures and tests are stored in seven archive files (`project-data-*.tar.gz.part`) to keep the repository small. Restore them after cloning:

```bash
git clone https://github.com/Obitlyy/IEOR240-Bay-Wheels.git
cd IEOR240-Bay-Wheels
python3 restore_project_files.py
```

This checks every file against its recorded fingerprint and creates `raw/`, `data/processed/`, `results/`, `figures/`, `report/` and `tests/`. These folders are deliberately not tracked by git.

### Step 2: run the simulation

The restored processed data is enough to reproduce every result without downloading anything:

```bash
python3 simulate.py
```

It takes about 6 seconds and prints the average daily outcome of each plan, plus the VSS and EVPI. It writes `results/daily_base.csv`, `results/summary_base.csv` and the sample night's moves (`results/sample_night_moves_*.csv`). The output matches the archived results exactly, apart from solver timings.

### Step 3: run the sensitivity experiments (optional)

```bash
python3 simulate.py --K 5 --tag K5                 # look back 5 days instead of 20
python3 simulate.py --B 50 --tag B50               # crew can move at most 50 bikes a night
python3 simulate.py --p_e 8 --tag pe8              # failed pickup costs $8 instead of $4
python3 simulate.py --method highs-ipm --tag ipm   # interior point instead of dual simplex
python3 experiments.py                             # the full K, B and penalty sweeps
python3 bench_solvers.py                           # solver timing comparison
python3 make_figures.py                            # report figures into figures/
```

Always pass a `--tag` when changing a parameter, so the base results are not overwritten. Record new runs in `results/RUN_LOG.md`.

### Step 4: run the dashboard

```bash
cd dashboard
npm install
npm run dev
```

Open the address it prints (usually http://localhost:5173). After re-running experiments, rebuild the dashboard's data file from the repository root with `python3 dashboard/prep.py`. To build a static version for hosting, run `npm run build` inside `dashboard/`. The result goes to `dashboard/dist/`, which can be served by any static host such as GitHub Pages or Netlify.

### Rebuilding the processed data from raw trips (optional)

Only needed to change the region or redo the cleaning:

```bash
python3 prep_data.py --trips "raw/*.csv" --region eastbay --capacity-json raw/station_information.json
python3 prep_data.py --trips "raw/*.csv" --region sf --capacity-json raw/station_information.json --out data/sf
```

New trip files come from the [Bay Wheels system data page](https://www.lyft.com/bikes/bay-wheels/system-data). A fresh station capacity snapshot can be downloaded with:

```bash
curl -o raw/station_information.json https://gbfs.lyft.com/gbfs/2.3/bay/en/station_information.json
```

Use the archived snapshot to reproduce the reported numbers exactly.

## 5. The dataset

All inputs are public Bay Wheels data.

**Trip records.** Bay Wheels publishes one file of completed rides per month. We use September, October and November 2026, which add up to **1,755,512 trips** across the whole Bay Area. Each row is one ride:

| Field | Example |
| --- | --- |
| `ride_id` | 3594989499770727941 |
| `rideable_type` | electric_bike (1,454,089 trips) or classic_bike (301,423) |
| `started_at`, `ended_at` | 2026-10-09 19:30:20, 2026-10-09 19:35:08 |
| `start_station_name`, `start_station_id` | Page St at Scott St, SF-K19 |
| `end_station_name`, `end_station_id` | Page St at Masonic Ave, SF-K16 |
| `start_lat`, `start_lng`, `end_lat`, `end_lng` | trip coordinates |
| `member_casual` | member or casual |

**Station capacities.** The number of docks at each station comes from a snapshot of Bay Wheels' public live station feed (`raw/station_information.json`, in the standard GBFS format).

**Study area.** Berkeley (48 stations), Emeryville (15) and Oakland (103): **166 stations** with 11 to 35 docks each, 20.5 on average. San Francisco is used only as a larger test case for solver speed.

The data is historical. Bay Wheels publishes trip records monthly after the fact, so the study is not real time.

## 6. Data cleaning

`prep_data.py` turns the raw trip files into four model inputs in `data/processed/`. In order:

1. **Standardise columns.** Bay Wheels has used two file layouts over the years. Both are mapped to one set of column names.
2. **Parse times.** Start and end times are converted to timestamps, and rows with unreadable times are dropped.
3. **Clean station IDs.** Blank or placeholder IDs ("nan", "None") are treated as missing. About 15% of trips have no start station (265,915) and a similar number have no end station (278,069). These are e-bikes picked up or left away from any dock. They don't touch a station's inventory, so they are excluded from the station counts.
4. **Locate stations.** Each station's position is the median of all coordinates recorded for it. This removes GPS noise in individual trips.
5. **Select the region.** Stations inside a box around Berkeley, Emeryville and Oakland are kept (latitude 37.77 to 37.90, longitude -122.32 to -122.20).
6. **Drop rarely used stations.** Stations with fewer than 30 pickups and returns over the three months are dropped. In this data every East Bay station passed, so all 166 remain.
7. **Attach dock counts.** Each station is matched to the live station feed by its short code, then by ID, by name, or by the nearest feed station within 50 metres. All 166 matched by short code, so no station needed a default capacity.
8. **Compute distances.** Road distance between stations is the straight-line (haversine) distance times 1.3, a standard allowance for street detours (`dist_km.npy`).
9. **Build the event log.** Every pickup and return at a study station becomes one event (`events.csv`, 309,608 events). Both events of a trip are filed under the day the trip started, so a ride past midnight still counts toward the day it began. When a pickup and a return happen at exactly the same time, the pickup is processed first, the more cautious choice.
10. **Summarise each day in two numbers per station** (`bounds.csv`, 92 days from Aug 31 to Nov 30). Replaying a day's events in order gives a running total of bikes gained or lost at each station. From it:
    - **L** is the fewest bikes the station needed at the start of the day never to run empty.
    - **M** is the largest net inflow during the day. The station can start with at most **U = capacity − M** bikes and never fill up.

    The average station needs L = 2.6 bikes at the start of the day, but on 2.1% of station-days it needs more than half its docks. Those volatile days are what the many-days plan prepares for.

## 7. Methodology

The full formulation, with notation, is in the [final report](IEOR240_Bay_Wheels_Report.pdf) and at the top of `model.py`.

### Decisions and costs

For one night, the decisions are **how many bikes to move between each pair of stations** and, as a result, **how many bikes each station starts the day with**. The costs, all assumptions chosen for the study:

| Cost or limit | Value |
| --- | --- |
| Handling one bike | $1 |
| Driving | $0.50 per bike per km |
| Failed pickup | $4 each |
| Failed return | $2 each (lower, because e-bikes can be locked to a nearby rack) |
| Crew capacity | at most 150 bikes moved per night |
| Longest allowed move | 5 km (13,286 possible station pairs) |

### Average-day plan (deterministic minimum-cost flow, course method)

Average L and U over the last 20 similar days, then choose the moves that minimise moving cost plus the penalty for falling short of that average day:

$$
\min \sum_{(i,j)} c_{ij}\,x_{ij} + \sum_i \Big(4\,(\bar L_i - y_i)^+ + 2\,(y_i - \bar U_i)^+\Big)
$$

subject to flow conservation at every station, the crew limit and the dock bounds. This is a minimum-cost network flow problem with integer data, so the linear program returns whole-bike moves without needing integer programming. We checked this after every solve.

### Many-days plan (two-stage stochastic program, non-course method)

Instead of one averaged day, treat each of the last 20 similar days as an equally likely version of tomorrow. Tonight's moves are chosen first (stage one). Failed pickups and returns are then counted under each possible tomorrow (stage two), and the plan minimises the moving cost plus the **average** penalty over all 20 days. Replacing the unknown expectation with an average over observed days is called sample average approximation (SAA). The result is a single linear program with 20,092 variables and 6,807 constraints, solved in about 0.03 seconds.

**Why it should help.** Adding one bike to a station saves $4 on each past day it would have run empty, and costs $2 on each day it would have overflowed. The many-days plan keeps adding bikes until those two sides balance, which is the classic newsvendor rule from inventory management. Stations whose demand swings a lot get a safety buffer, and the buffer grows when lost trips cost more. The average-day plan only sees one number per station, so it never adds a buffer.

### Perfect hindsight (benchmark)

The same model, solved with the real next day's L and U. It shows how much better forecasting could still save.

### How the plans are tested: replaying real trips

We do **not** score a plan by its own model estimate, because the per-station summaries ignore interactions between stations. Instead, for each of the last 28 days (Nov 3 to 30, 2026):

1. **Night.** The plan sees the current bike counts and the 20 previous similar days, using nothing from the future, and chooses its moves.
2. **Day.** The day's real trips are replayed one by one in time order. A pickup at an empty station is a failed pickup, and that trip's return is cancelled. A return at a full station is a failed return, and the bike stays at the station locked to a rack.
3. **Carry over.** The day's end becomes the next night's starting point. Every plan starts the test period with all stations half full.

The cost of a day is the moving cost plus $4 per failed pickup plus $2 per failed return.

## 8. Results and analysis

All numbers below come from the files in `results/`.

**Where the saving comes from.** The many-days plan cuts failed pickups by 31% while failed returns barely change. It sends bikes to stations that run short on some days, even if they have enough on an average day.

**How many past days to plan with.** Most of the benefit arrives within the first few days:

| Past days used | 1 | 3 | 5 | 10 | 20 | 40 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Average-day plan | $296.59 | $254.75 | $248.71 | $247.43 | $247.40 | $240.60 |
| Many-days plan | $296.59 | $246.71 | $223.05 | $221.59 | $217.08 | $215.81 |

With one day the two plans are identical. Extra days only improve the average-day plan's estimate of the average, while the many-days plan also learns how much demand varies.

**When failed trips cost more.** As the penalty for a failed pickup rises (a failed return counts as half), the average-day plan keeps moving about 52 bikes a night, while the many-days plan adds a bigger safety buffer:

| Penalty per failed pickup | $2 | $4 | $8 | $16 |
| --- | ---: | ---: | ---: | ---: |
| Average-day plan, bikes moved | 39 | 52.5 | 52 | 52 |
| Many-days plan, bikes moved | 22 | 47 | 67 | 85 |
| Saving from the many-days plan | $1.04 | $30.32 | $146.20 | $358.83 |

**Crew capacity.** The crew limit stops binding at about 100 bikes a night. Below that, each extra bike of capacity is worth the most when crews are small. The model's own estimate of that value (its shadow price) falls from $4.08 per bike at a 10-bike limit to $1.59 at 40 for the average-day plan, and from $2.72 to $0.45 for the many-days plan. In the replay, though, raising the limit from 10 to 20 bikes saves the many-days plan $11.55 per extra bike per day. That is well above its own estimate, because bikes moved tonight keep helping on later days. The many-days plan is cheaper than the average-day plan at every limit on the main grid (10 to 100 bikes). A finer run found two exceptions, at 25 bikes (the many-days plan costs $13.96 more) and at 35 bikes ($0.96 more).

**What a night's plan looks like.** On the night of Nov 16 to 17, the many-days plan moves 33 bikes in 19 trips. 82% of those bikes travel less than 2 km. The largest flows leave Downtown Berkeley BART and nearby stations and go south of the UC Berkeley campus (Haste St at College Ave, Channing Way at Shattuck Ave), where morning demand empties the docks.

**Solver speed.** HiGHS dual simplex solved every benchmark instance 2 to 22 times faster than the interior-point method, with identical answers: 0.04 s against 0.85 s in the East Bay when looking back 40 days, and 0.32 s against 2.16 s on the larger San Francisco instance (54,111 variables). The problem's sparse network structure favours simplex.

## 9. Discussion

**What it means.** For a bike-share operator, the change is cheap to adopt. The same trip logs and dock counts are used, the model solves in a fraction of a second, and the output is a whole-bike move list. Planning against a sample of recent days, rather than their average, lowers costs and adapts automatically to how costly a lost trip is.

**Limitations.**

1. **Hidden demand.** Trip records only show rides that happened. Someone who walks away from an empty station leaves no record, so demand at chronically empty stations is undercounted.
2. **Dockless trips.** About 15% of trips start or end away from a dock and are left out of the station counts.
3. **Simplified moving costs.** Moves are charged per bike and kilometre. Real truck routes, truck capacity and shift lengths are not modelled.
4. **Overnight only.** Real operators also rebalance during the day.
5. **Stations treated separately in planning.** The L and U summaries ignore interactions between stations. The trip replay captures them, which is why it is used for scoring.
6. **Holidays.** Thanksgiving (Nov 26) and the day after are treated as ordinary weekdays.
7. **Assumed costs.** The dollar values are estimates for the study, not Bay Wheels' actual figures.

**Next steps.** The $130 a day still available with a perfect forecast points to better forecasting as the first priority: choose the past days to plan with by weather and holidays, not just by weekday versus weekend. After that, add truck routing constraints and correct for hidden demand at stations that often run empty.

**Notes on the written report.** While checking the report against the results files, we found three statements to correct in the next revision:

- The solver speed-up is 2 to 22 times, not 3 to 22. The San Francisco instance looking back 20 days was only 2.2 times faster.
- "EV is cheapest at B = 50" holds on the main capacity grid only. The finer run in `results/exp_B_round1.csv` is lower at B = 45 ($234.29).
- The capacity exceptions where SAA costs more than EV are B = 25 and B = 35, not only B = 25.

## 10. Known issues and troubleshooting

| Problem | Cause and fix |
| --- | --- |
| `restore_project_files.py` reports a missing or corrupt part | A `.tar.gz.part` file did not download completely. Re-clone, or fetch the file again with `git lfs` if your clone uses it. |
| `restore_project_files.py` fails with an attribute error | It needs Python 3.11 or later (`hashlib.file_digest`). |
| `simulate.py` prints a `DtypeWarning` | Harmless. Pandas is warning about a mixed-type column in `events.csv`. Results are unaffected. |
| The dashboard map stays blank | The map tiles come from `tiles.openfreemap.org`. Check your internet connection, or a firewall that blocks it. Everything else on the page still works and a message explains the problem. Some hosted previews, such as Claude artifacts, block outside content, so the map only works when the page is hosted normally. |
| The browser console shows "Expected value to be of type number, but found null" | Harmless warnings from the free map style. They don't affect the page. |
| `npm install` fails | Use Node.js 18 or later (`node -v`). |
| New experiment results don't appear on the dashboard | Run `python3 dashboard/prep.py` from the repository root, then refresh the page. |
| Results differ slightly in `solve_time` | Expected. Timings depend on the machine. All cost and count columns should match exactly. |

## 11. Repository layout

| Path | Contents |
| --- | --- |
| `IEOR240_Bay_Wheels_Report.pdf`, `main.tex` | **Final written report** and its LaTeX source. This is the current version |
| `config.py` | Region boundaries, station feed URLs and model parameters |
| `prep_data.py` | Data cleaning: raw trips into `data/processed/` |
| `model.py` | The linear programs for both plans, shadow prices and rounding |
| `simulate.py` | Day-by-day replay of the four plans |
| `experiments.py` | Sensitivity sweeps (past days, crew capacity, penalty) |
| `bench_solvers.py` | Dual simplex against interior point timing |
| `make_figures.py` | Report figures |
| `restore_project_files.py`, `project-data-*.tar.gz.part`, `project_manifest.json` | Archive of data, results, figures and tests, and the script that restores them |
| `dashboard/` | Interactive dashboard (React, MapLibre, deck.gl). `prep.py` builds its data file |
| `docs/screenshots/` | Dashboard screenshots used in this README |
| `RUN_LOG_EN.md` | Experiment log |

Restored by `restore_project_files.py` (not tracked by git): `raw/` (trip files and station feed snapshot), `data/processed/`, `results/`, `figures/`, `report/` (**old drafts of the report**, kept for reference; the final report is `IEOR240_Bay_Wheels_Report.pdf` in the repository root) and `tests/` (synthetic smoke-test data only, never used for reported results).

---

**Data and credits.** Trip data and station information from [Bay Wheels system data](https://www.lyft.com/bikes/bay-wheels/system-data). Map © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, served by [OpenFreeMap](https://openfreemap.org/). This is an independent project and is not affiliated with Bay Wheels or Lyft.
