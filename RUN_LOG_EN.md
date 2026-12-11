# Bay Wheels Experiment Run Log

## Task 1 · Environment and station capacities · 2026-12-07 15:21:04 PST

Commands (run from the project root; the following tasks all use .venv):
~~~sh
python3 -m venv .venv
.venv/bin/python -m pip --no-cache-dir install 'numpy<2.5' 'pandas<3' 'scipy>=1.9' matplotlib
curl -fSL --max-time 25 -o /tmp/ieor240-station_information.json https://gbfs.lyft.com/gbfs/2.3/bay/en/station_information.json
(set -o noclobber && cat /tmp/ieor240-station_information.json > raw/station_information.json)
~~~

~~~text
Python 3.14.10; NumPy 2.4.6; pandas 2.3.3; SciPy 1.18.1; matplotlib 3.11.2
GBFS json.load: 662 stations, 662 positive capacities
GBFS last_updated: 2026-12-07T23:20:13+00:00
GBFS SHA-256: 6c07ba82ee21ef2f090f7c73d24a459fe7dd250d44e592735d56ade39e9cfbd8
~~~

## Task 2 · Preprocessing · 2026-12-07 15:21:41 PST

~~~sh
python3 prep_data.py --trips "raw/*.csv" --region eastbay --capacity-json raw/station_information.json
python3 prep_data.py --trips "raw/*.csv" --region sf --capacity-json raw/station_information.json --out data/sf
~~~

~~~text
Loading trips ...
  reading raw/202609-lyftbikes-tripdata.csv
  reading raw/202610-baywheels-tripdata.csv
  reading raw/202611-baywheels-tripdata.csv
  1,755,512 trips, 2026-08-31 to 2026-11-30
Building station table ...
  166 stations in region 'eastbay'; capacity sources: {'gbfs_code': 166}
Building events and daily bounds ...
  309,608 events over 92 days

Summary (per station-day):
  mean L = 2.63, mean M = 2.70, mean capacity = 20.5
  station-days where L > capacity/2: 2.1%
Saved to data/processed/
Loading trips ...
  reading raw/202609-lyftbikes-tripdata.csv
  reading raw/202610-baywheels-tripdata.csv
  reading raw/202611-baywheels-tripdata.csv
  1,755,512 trips, 2026-08-31 to 2026-11-30
Building station table ...
  209 stations in region 'sf'; capacity sources: {'gbfs_code': 198, 'gbfs_name': 8, 'default': 3}
Building events and daily bounds ...
  1,787,207 events over 92 days

Summary (per station-day):
  mean L = 5.97, mean M = 8.81, mean capacity = 24.4
  station-days where L > capacity/2: 18.7%
Saved to data/sf/
eastbay: 166 stations, 92 days (2026-08-31 through 2026-11-30), default 0/166 (0.00%), test 2026-11-03 through 2026-11-30, 28 dates
sf: 209 stations, 92 days (2026-08-31 through 2026-11-30), default 3/209 (1.44%), test 2026-11-03 through 2026-11-30, 28 dates
~~~

The default-capacity share was below 10% in both regions, so the original matching logic was retained. The test period was 2026-11-03 to 2026-11-30. November 26 (Thanksgiving) and November 27 (the following day) were marked separately as holidays. Their demand may resemble weekends, but the model classifies them as weekdays by day of the week.

## Task 3 · Baseline simulation · 2026-12-07 15:22:04 PST

~~~sh
time python3 simulate.py --tag base
~~~

~~~text

Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 150, 'R_km': 5.0, 'K': 20}

Average per test day:
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time
policy                                                                                  
none      28         0.00       0.00         76.54        157.18      620.50        0.00
ev        28        52.50      82.90         23.57         35.11      247.40        0.02
saa       28        47.43      79.15         16.29         36.39      217.08        0.03
oracle    28        53.14      87.19          0.00          0.14       87.47        0.02
VSS (EV - SAA, $/day): 30.32
EVPI (SAA - oracle, $/day): 129.61

Max LP fractionality seen: 0
Saved results/daily_base.csv and summary_base.csv
/Users/yiyang/Desktop/IEOR240 Project/simulate.py:31: DtypeWarning: Columns (0) have mixed types. Specify dtype option on import or set low_memory=False.
  ev = pd.read_csv(f"{data_dir}/events.csv", parse_dates=["day", "time"])
python3 simulate.py --tag base  2.35s user 0.10s system 97% cpu 2.503 total
~~~

There were 28 consecutive test days and 28 records per policy, for 112 rows in total. The average daily costs followed none > ev ≥ saa ≥ oracle. The maximum LP fractionality was 0 in the baseline replay, which took 2.503 seconds.

## Task 4 · Sensitivity experiments · 2026-12-07 15:23:13 PST

~~~sh
python3 -u experiments.py
~~~

The minimum history requirement in scenario_days() was changed to min(3, K). The crew_shadow_price_binding field is blank for groups with no nights reaching the capacity threshold.

~~~text
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 150, 'R_km': 5.0, 'K': 1}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time
policy                                                                                  
ev        28        78.89     120.09         28.21         31.82      296.59        0.02
saa       28        78.89     120.09         28.21         31.82      296.59        0.02
oracle    28        53.14      87.19          0.00          0.14       87.47        0.02
VSS (EV - SAA, $/day): 0.0
EVPI (SAA - oracle, $/day): 209.12
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 150, 'R_km': 5.0, 'K': 3}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time
policy                                                                                  
ev        28        57.04      89.40         24.14         34.39      254.75        0.02
saa       28        67.36     104.57         18.50         34.07      246.71        0.02
oracle    28        53.14      87.19          0.00          0.14       87.47        0.02
VSS (EV - SAA, $/day): 8.04
EVPI (SAA - oracle, $/day): 159.24
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 150, 'R_km': 5.0, 'K': 5}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time
policy                                                                                  
ev        28        54.14      84.50         24.93         32.25      248.71        0.02
saa       28        56.50      90.83         16.86         32.39      223.05        0.02
oracle    28        53.14      87.19          0.00          0.14       87.47        0.02
VSS (EV - SAA, $/day): 25.66
EVPI (SAA - oracle, $/day): 135.58
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 150, 'R_km': 5.0, 'K': 10}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time
policy                                                                                  
ev        28        52.21      81.50         24.18         34.61      247.43        0.02
saa       28        50.54      82.95         16.75         35.82      221.59        0.02
oracle    28        53.14      87.19          0.00          0.14       87.47        0.02
VSS (EV - SAA, $/day): 25.84
EVPI (SAA - oracle, $/day): 134.12
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 150, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time
policy                                                                                  
ev        28        52.50      82.90         23.57         35.11      247.40        0.02
saa       28        47.43      79.15         16.29         36.39      217.08        0.03
oracle    28        53.14      87.19          0.00          0.14       87.47        0.02
VSS (EV - SAA, $/day): 30.32
EVPI (SAA - oracle, $/day): 129.61
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 150, 'R_km': 5.0, 'K': 40}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time
policy                                                                                  
ev        28        53.75      84.53         22.82         32.39      240.60        0.02
saa       28        47.43      79.67         16.14         35.79      215.81        0.04
oracle    28        53.14      87.19          0.00          0.14       87.47        0.02
VSS (EV - SAA, $/day): 24.79
EVPI (SAA - oracle, $/day): 128.34
Saved results/exp_K.csv in 11.73 s
K=40 actual scenarios by weekend test day:
  2026-11-07: 18
  2026-11-08: 19
  2026-11-14: 20
  2026-11-15: 21
  2026-11-21: 22
  2026-11-22: 23
  2026-11-28: 24
  2026-11-29: 25
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 25, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding
policy                                                                                                             
none      28          0.0       0.00         76.54        157.18      620.50        0.00                        NaN
ev        28         25.0      47.33         28.04         72.00      303.47        0.02                   2.451837
saa       28         25.0      46.93         30.11         75.04      317.43        0.04                   1.354307
oracle    28         25.0      46.99         24.00         63.50      269.99        0.02                   2.284702
VSS (EV - SAA, $/day): -13.96
EVPI (SAA - oracle, $/day): 47.44
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 50, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding
policy                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN
ev        28        45.75      76.61         21.29         37.04      235.83        0.02                   0.610162
saa       28        44.96      76.29         17.00         38.50      221.29        0.03                   0.217940
oracle    28        45.00      76.74          4.86         11.68      119.52        0.02                   1.316364
VSS (EV - SAA, $/day): 14.54
EVPI (SAA - oracle, $/day): 101.77
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 100, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding
policy                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN
ev        28        52.50      82.90         23.57         35.11      247.40        0.02                        NaN
saa       28        47.43      79.15         16.29         36.39      217.08        0.03                        NaN
oracle    28        53.14      87.19          0.00          0.14       87.47        0.02                        NaN
VSS (EV - SAA, $/day): 30.32
EVPI (SAA - oracle, $/day): 129.61
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 150, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding
policy                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN
ev        28        52.50      82.90         23.57         35.11      247.40        0.02                        NaN
saa       28        47.43      79.15         16.29         36.39      217.08        0.03                        NaN
oracle    28        53.14      87.19          0.00          0.14       87.47        0.02                        NaN
VSS (EV - SAA, $/day): 30.32
EVPI (SAA - oracle, $/day): 129.61
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 200, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding
policy                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN
ev        28        52.50      82.90         23.57         35.11      247.40        0.02                        NaN
saa       28        47.43      79.15         16.29         36.39      217.08        0.03                        NaN
oracle    28        53.14      87.19          0.00          0.14       87.47        0.02                        NaN
VSS (EV - SAA, $/day): 30.32
EVPI (SAA - oracle, $/day): 129.61
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 300, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding
policy                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN
ev        28        52.50      82.90         23.57         35.11      247.40        0.02                        NaN
saa       28        47.43      79.15         16.29         36.39      217.08        0.03                        NaN
oracle    28        53.14      87.19          0.00          0.14       87.47        0.02                        NaN
VSS (EV - SAA, $/day): 30.32
EVPI (SAA - oracle, $/day): 129.61
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 400, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding
policy                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN
ev        28        52.50      82.90         23.57         35.11      247.40        0.02                        NaN
saa       28        47.43      79.15         16.29         36.39      217.08        0.03                        NaN
oracle    28        53.14      87.19          0.00          0.14       87.47        0.02                        NaN
VSS (EV - SAA, $/day): 30.32
EVPI (SAA - oracle, $/day): 129.61
Saved results/exp_B.csv in 15.13 s
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 2, 'p_f': 1.0, 'B': 150, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time
policy                                                                                  
none      28         0.00       0.00         76.54        157.18      310.25        0.00
ev        28        39.21      61.02         30.82        101.89      224.55        0.02
saa       28        21.75      34.12         43.04        103.32      223.51        0.03
oracle    28        39.57      64.13          7.96         95.39      175.45        0.02
VSS (EV - SAA, $/day): 1.04
EVPI (SAA - oracle, $/day): 48.06
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4, 'p_f': 2.0, 'B': 150, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time
policy                                                                                  
none      28         0.00       0.00         76.54        157.18      620.50        0.00
ev        28        52.50      82.90         23.57         35.11      247.40        0.02
saa       28        47.43      79.15         16.29         36.39      217.08        0.03
oracle    28        53.14      87.19          0.00          0.14       87.47        0.02
VSS (EV - SAA, $/day): 30.32
EVPI (SAA - oracle, $/day): 129.61
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 8, 'p_f': 4.0, 'B': 150, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time
policy                                                                                  
none      28         0.00       0.00         76.54        157.18     1241.00        0.00
ev        28        52.43      82.79         23.61         35.00      411.65        0.02
saa       28        66.79     109.45          8.82         21.36      265.45        0.03
oracle    28        53.14      87.19          0.00          0.14       87.76        0.02
VSS (EV - SAA, $/day): 146.2
EVPI (SAA - oracle, $/day): 177.69
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 16, 'p_f': 8.0, 'B': 150, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time
policy                                                                                  
none      28         0.00       0.00         76.54        157.18     2482.00        0.00
ev        28        52.43      82.79         23.61         35.00      740.51        0.02
saa       28        85.43     137.97          6.57         17.32      381.68        0.03
oracle    28        53.14      87.19          0.00          0.14       88.33        0.02
VSS (EV - SAA, $/day): 358.83
EVPI (SAA - oracle, $/day): 293.35
Saved results/exp_penalty.csv in 8.38 s
~~~

The three sweeps produced 62 rows; all combinations covered 28 days. At K=1, SAA and EV were identical. At K=40, weekend forecasts actually used 18–25 scenarios. At B=25, SAA cost $317.43 per day, exceeding EV at $303.47. Results were flat for B≥100, with no nights reaching the specified threshold.

## Task 5 · Solver comparison · 2026-12-07 15:23:55 PST

~~~sh
python3 -u bench_solvers.py
~~~

For the single night before 2026-11-03, the starting inventory was round(C/2), and each K used the K most recent preceding weekdays. Constraint counts include both equality and inequality rows. Reported runtimes include linprog only, excluding LP construction and data loading.

~~~text
Default model parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 150, 'R_km': 5.0, 'K': 20}
3 repetitions per (region, K, method); K values: (1, 5, 10, 20, 40)
eastbay: first test day 2026-11-03, 166 stations
sf: first test day 2026-11-03, 209 stations
 region  K    method  n_vars  n_cons  solve_time_median   objective
eastbay  1  highs-ds   13784     499           0.017230   34.612840
eastbay  1 highs-ipm   13784     499           0.053834   34.612840
eastbay  5  highs-ds   15112    1827           0.019785  131.179198
eastbay  5 highs-ipm   15112    1827           0.101351  131.179198
eastbay 10  highs-ds   16772    3487           0.022079  129.487112
eastbay 10 highs-ipm   16772    3487           0.120476  129.487112
eastbay 20  highs-ds   20092    6807           0.027480  139.259977
eastbay 20 highs-ipm   20092    6807           0.107093  139.259977
eastbay 40  highs-ds   26732   13447           0.038442  144.107702
eastbay 40 highs-ipm   26732   13447           0.850584  144.107702
     sf  1  highs-ds   37809     628           0.074111 2447.857454
     sf  1 highs-ipm   37809     628           0.326400 2447.857454
     sf  5  highs-ds   39481    2300           0.121329 2698.156024
     sf  5 highs-ipm   39481    2300           0.517577 2698.156024
     sf 10  highs-ds   41571    4390           0.147564 2617.390508
     sf 10 highs-ipm   41571    4390           0.726471 2617.390508
     sf 20  highs-ds   45751    8570           0.191250 2589.968479
     sf 20 highs-ipm   45751    8570           0.423546 2589.968479
     sf 40  highs-ds   54111   16930           0.320063 2544.735678
     sf 40 highs-ipm   54111   16930           2.163711 2544.735678

Relative objective errors:
region   K 
eastbay  1    0
         5    0
         10   0
         20   0
         40   0
sf       1    0
         5    0
         10   0
         20   0
         40   0
All objective comparisons < 1e-06. Max: 0
Saved results/bench_solvers.csv in 20.38 s
~~~

## Task 6 · Report figures and tables · 2026-12-07 15:24:54 PST

~~~sh
MPLCONFIGDIR=/tmp/ieor240-mpl python3 make_figures.py
~~~

~~~text
Saved seven 200 dpi PNGs to figures and results/table_policy_summary.csv
policy,bikes_moved,move_cost,lost_pickups,lost_returns,total_cost
none,0.00,0.00,76.54,157.18,620.50
ev,52.50,82.90,23.57,35.11,247.40
saa,47.43,79.15,16.29,36.39,217.08
oracle,53.14,87.19,0.00,0.14,87.47
VSS,,,,,30.32
EVPI,,,,,129.61
~~~

Figure 7 uses the SAA plan for the night before the 2026-11-17 test day. VSS and EVPI in the table follow summarize(), subtracting average daily costs rounded to two decimal places. Using unrounded daily averages, VSS is $30.31/day.

Completion checklist verification:

~~~text
Base: 112 rows, 28 dates, max LP fractionality 0, costs balance; all sample moves reconcile.
Sweeps: 18 K rows, 28 B rows, 16 penalty rows; default rows match baseline non-timing metrics.
Benchmark: 20 rows, 10 objective comparisons, max relative error 0.
Report table: all five daily averages and both cost differences reconcile.
Figures: all 7 named PNGs are readable and tagged 200 dpi.
SHA-256: original ride CSVs, config, prep, LP model, and all simulation code outside min_k verified.
~~~

The SHA-256 values of the three original CSVs matched their pre-work values. Only the previously missing station-capacity JSON was added, as specified in Task 1. The LP, configuration, and preprocessing files matched their original hashes. The only replay change was min_k.

## Figures 4, 5, and 7 revised · 2026-12-07 15:33:11 PST

~~~sh
python3 -u experiments.py --only B
MPLCONFIGDIR=/tmp/ieor240-mpl python3 make_figures.py
~~~

Figure 4 changed B to 20–90 bikes per night in steps of 5 and reran all four policies over the original 28 days. Added binding_nights to count nights reaching the original B−0.5 threshold. Overlapping B=25 and 50 values matched the original results. At B=90, costs and service metrics matched the baseline. SAA shadow prices have 10 valid points for B=20–65; at B=65, just 1/28 nights reached the threshold. No tested point at B≥70 reached the threshold, and SAA cost remained at $217.08/day.

Figure 5 uses the original penalty experiment CSV and adds EV to both panels. As p_e rises from $4 to $16, lost trips decline from 58.68 to 58.61 per day for EV and from 52.68 to 23.89 per day for SAA.

Figure 7 retains the 2026-11-17 sample and all 166 stations, marking 15 sending stations, 17 receiving stations, and 19 directed flows. Landmarks use matched Bay Wheels station coordinates: Downtown Berkeley BART, Emeryville Public Market, MacArthur BART, Lake Merritt BART, and Jack London Square. The plot bounds were tightened around the stations. All three revised figures were visually inspected and verified as 200 dpi PNGs.

~~~text
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 20, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights
policy                                                                                                                             
none      28          0.0       0.00         76.54        157.18      620.50        0.00                        NaN               0
ev        28         20.0      36.78         37.96         92.71      374.07        0.02                   2.888577              28
saa       28         20.0      37.95         36.18         92.61      367.88        0.04                   1.742131              28
oracle    28         20.0      36.88         32.89         83.00      334.45        0.02                   3.056363              28
VSS (EV - SAA, $/day): 6.19
EVPI (SAA - oracle, $/day): 33.43
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 25, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights
policy                                                                                                                             
none      28          0.0       0.00         76.54        157.18      620.50        0.00                        NaN               0
ev        28         25.0      47.33         28.04         72.00      303.47        0.02                   2.451837              28
saa       28         25.0      46.93         30.11         75.04      317.43        0.04                   1.354307              28
oracle    28         25.0      46.99         24.00         63.50      269.99        0.02                   2.284702              28
VSS (EV - SAA, $/day): -13.96
EVPI (SAA - oracle, $/day): 47.44
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 30, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights
policy                                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0
ev        28        30.00      55.33         23.64         63.00      275.90        0.02                   2.113578              28
saa       28        30.00      55.79         25.14         59.29      274.94        0.04                   0.942181              28
oracle    28        29.89      55.09         17.79         40.61      207.45        0.02                   1.949254              27
VSS (EV - SAA, $/day): 0.96
EVPI (SAA - oracle, $/day): 67.49
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 35, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights
policy                                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0
ev        28        34.79      62.77         21.18         49.86      247.20        0.02                   1.727940              26
saa       28        34.86      62.52         22.04         48.75      248.16        0.04                   0.669753              27
oracle    28        34.29      61.73         13.82         31.00      179.02        0.02                   1.595089              26
VSS (EV - SAA, $/day): -0.96
EVPI (SAA - oracle, $/day): 69.14
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 40, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights
policy                                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0
ev        28        39.07      68.49         21.14         42.64      238.35        0.02                   1.593238              22
saa       28        39.18      68.59         19.57         43.46      233.80        0.03                   0.448437              25
oracle    28        38.39      67.74         10.89         23.39      158.10        0.02                   1.681840              23
VSS (EV - SAA, $/day): 4.55
EVPI (SAA - oracle, $/day): 75.7
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 45, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights
policy                                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0
ev        28        42.93      73.22         20.61         39.32      234.29        0.02                   1.003835              21
saa       28        42.89      73.56         17.68         40.96      226.21        0.03                   0.346779              18
oracle    28        41.75      72.43          7.25         16.18      133.78        0.02                   1.425027              21
VSS (EV - SAA, $/day): 8.08
EVPI (SAA - oracle, $/day): 92.43
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 50, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights
policy                                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0
ev        28        45.75      76.61         21.29         37.04      235.83        0.02                   0.610162              15
saa       28        44.96      76.29         17.00         38.50      221.29        0.03                   0.217940              14
oracle    28        45.00      76.74          4.86         11.68      119.52        0.02                   1.316364              18
VSS (EV - SAA, $/day): 14.54
EVPI (SAA - oracle, $/day): 101.77
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 55, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights
policy                                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0
ev        28        48.39      79.04         22.04         37.00      241.18        0.02                   0.417843              12
saa       28        46.54      78.05         16.64         37.18      218.98        0.03                   0.132610               9
oracle    28        47.61      80.01          3.79          8.89      112.94        0.02                   1.251606              15
VSS (EV - SAA, $/day): 22.2
EVPI (SAA - oracle, $/day): 106.04
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 60, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights
policy                                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0
ev        28        49.79      80.16         22.32         35.79      241.02        0.02                   0.511789               6
saa       28        47.14      78.70         16.50         36.50      217.70        0.03                   0.092199               5
oracle    28        49.25      82.31          1.96          6.46      103.09        0.02                   1.256732               9
VSS (EV - SAA, $/day): 23.32
EVPI (SAA - oracle, $/day): 114.61
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 65, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights
policy                                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0
ev        28        50.68      80.98         23.00         34.86      242.69        0.02                   0.439262               4
saa       28        47.36      78.99         16.39         36.39      217.35        0.03                   0.040595               1
oracle    28        50.32      83.59          1.39          4.18       97.52        0.02                   0.761595               9
VSS (EV - SAA, $/day): 25.34
EVPI (SAA - oracle, $/day): 119.83
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 70, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights
policy                                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0
ev        28        51.43      81.73         23.14         34.64      243.59        0.02                   0.362185               3
saa       28        47.43      79.15         16.29         36.39      217.08        0.03                        NaN               0
oracle    28        51.07      84.52          0.93          2.54       93.31        0.02                   0.687857               7
VSS (EV - SAA, $/day): 26.51
EVPI (SAA - oracle, $/day): 123.77
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 75, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights
policy                                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0
ev        28        51.75      82.15         23.21         34.61      244.22        0.02                   0.586602               1
saa       28        47.43      79.15         16.29         36.39      217.08        0.03                        NaN               0
oracle    28        51.96      85.81          0.64          1.50       91.39        0.02                   0.749059               4
VSS (EV - SAA, $/day): 27.14
EVPI (SAA - oracle, $/day): 125.69
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 80, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights
policy                                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0
ev        28        51.82      82.25         23.21         34.68      244.46        0.02                   0.454655               1
saa       28        47.43      79.15         16.29         36.39      217.08        0.03                        NaN               0
oracle    28        52.29      86.35          0.14          0.68       88.28        0.02                   0.766426               3
VSS (EV - SAA, $/day): 27.38
EVPI (SAA - oracle, $/day): 128.8
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 85, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights
policy                                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0
ev        28        52.18      82.53         23.57         34.61      246.03        0.02                   0.329545               1
saa       28        47.43      79.15         16.29         36.39      217.08        0.03                        NaN               0
oracle    28        52.79      86.86          0.00          0.36       87.57        0.02                   0.412210               2
VSS (EV - SAA, $/day): 28.95
EVPI (SAA - oracle, $/day): 129.51
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 90, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights
policy                                                                                                                             
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0
ev        28        52.50      82.90         23.57         35.11      247.40        0.02                        NaN               0
saa       28        47.43      79.15         16.29         36.39      217.08        0.03                        NaN               0
oracle    28        53.14      87.19          0.00          0.14       87.47        0.02                        NaN               0
VSS (EV - SAA, $/day): 30.32
EVPI (SAA - oracle, $/day): 129.61
Saved results/exp_B.csv in 33.33 s
~~~

## Issues requiring human review

- At B=25, SAA costs $13.96/day more than EV. EV out-of-sample cost is nonmonotonic in B: $235.83/day at B=50, below $247.40/day at B≥100. The nightly LP optimizes a surrogate cost, and rolling replay carries over the previous day’s inventory. Original experimental values were preserved.
- At K=40, weekend dates have only 18–25 same-type historical scenarios. November 26 and 27 are modeled as weekdays; the report can state the holiday-classification assumption.
- In SF, three stations retain the default capacity of 19 (1.44%): SF Depot, SF Depot-2 (Minnesota St Outbound), and SF-P26V. Capacities use the December 7 GBFS snapshot; historical capacity changes have not been verified.
- pandas reports a mixed-type warning for the trip_id column in the full events.csv. Checks showed that trip IDs in the test period were integers in both regions, with no mismatched pickup and return ID types within a day. Historical days use only the preprocessed station net-flow bounds.
- The oracle solves a single-night LP with the actual demand bounds for the test day; each policy carries over its own inventory. The oracle and EVPI reported here are based on the rolling replay. The oracle result cannot be established as a mathematical lower bound for the full multi-day problem.

## CODEX_TASKS_2 · New grid, Figures 4/5/7, and Overleaf package · 2026-12-07 15:38:26 PST

~~~sh
cp -p results/exp_B.csv results/exp_B_round1.csv
python3 -u experiments.py --only B
MPLCONFIGDIR=/tmp/ieor240-mpl python3 make_figures.py --round2-only
~~~

**Figure 4 and B sweep.** B = 10, 20, 30, 40, 50, 60, 75, 100, with other parameters at defaults. All four policies cover 28 days. The previous exp_B.csv (the 20–90 sweep) was preserved as exp_B_round1.csv. Added binding_share = nights reaching B−0.5 / 28. The right panel shows only EV and SAA points with nonzero binding shares, and labels the share of nights reaching the capacity threshold. At B = 10, 20, 30, EV shadow prices are $4.08, $2.89, and $2.11 per additional bike; SAA shadow prices are $2.72, $1.74, and $0.94. Both policies reached the limit on 28/28 nights. SAA daily costs were lower than EV at all three points by $16.06, $6.19, and $0.96, respectively. The reversal at B=25 remains in the archived CSV; this grid does not include B=25. At B=75, EV reached the limit on 1/28 nights and SAA on 0/28. At B=100, all four policies reached the limit on 0/28 nights. The conditional mean EV shadow price at B=75 is slightly higher than at B=60 and comes from just one night.

**Figure 5.** Reused the original penalty-sweep CSV. The left panel retains average daily bikes moved for EV and SAA; the right panel is now a VSS bar chart. At p_e = $2, $4, $8, and $16, VSS is $1.04, $30.32, $146.20, and $358.83 per day.

**Figure 7.** Distinguished sending, receiving, and other stations by net overnight moves. Retained all 166 stations and 19 flows, and added a legend with arrow widths for 1, 3, and 6 bikes. Tightened axis bounds and used bbox_inches="tight". Landmarks were matched in station-table order. The keyword `12th St` had three matches; the first, `6th Ave at E 12th St`, was used with its table name. All three keywords matched.

**Overleaf.** Rebuilt report/overleaf_upload.zip with main.tex at its root and all seven referenced PNGs in figures/. ZIP CRC, byte-for-byte equality of the figures with project files, the 200 dpi resolution of all seven figures, and the SHA-256 values of the report text and four other figures passed verification. Existing TODOs were retained. This round verified the ZIP and figure references; LaTeX was not compiled.

~~~text
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 10, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights  binding_share
policy                                                                                                                                            
none      28          0.0       0.00         76.54        157.18      620.50        0.00                        NaN               0            0.0
ev        28         10.0      15.35         60.11        121.82      499.42        0.02                   4.083554              28            1.0
saa       28         10.0      17.71         53.29        126.25      483.36        0.04                   2.721360              28            1.0
oracle    28         10.0      15.52         57.36        123.04      491.02        0.02                   4.083552              28            1.0
VSS (EV - SAA, $/day): 16.06
EVPI (SAA - oracle, $/day): -7.66
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 20, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights  binding_share
policy                                                                                                                                            
none      28          0.0       0.00         76.54        157.18      620.50        0.00                        NaN               0            0.0
ev        28         20.0      36.78         37.96         92.71      374.07        0.02                   2.888577              28            1.0
saa       28         20.0      37.95         36.18         92.61      367.88        0.04                   1.742131              28            1.0
oracle    28         20.0      36.88         32.89         83.00      334.45        0.02                   3.056363              28            1.0
VSS (EV - SAA, $/day): 6.19
EVPI (SAA - oracle, $/day): 33.43
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 30, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights  binding_share
policy                                                                                                                                            
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0       0.000000
ev        28        30.00      55.33         23.64         63.00      275.90        0.02                   2.113578              28       1.000000
saa       28        30.00      55.79         25.14         59.29      274.94        0.04                   0.942181              28       1.000000
oracle    28        29.89      55.09         17.79         40.61      207.45        0.02                   1.949254              27       0.964286
VSS (EV - SAA, $/day): 0.96
EVPI (SAA - oracle, $/day): 67.49
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 40, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights  binding_share
policy                                                                                                                                            
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0       0.000000
ev        28        39.07      68.49         21.14         42.64      238.35        0.02                   1.593238              22       0.785714
saa       28        39.18      68.59         19.57         43.46      233.80        0.03                   0.448437              25       0.892857
oracle    28        38.39      67.74         10.89         23.39      158.10        0.02                   1.681840              23       0.821429
VSS (EV - SAA, $/day): 4.55
EVPI (SAA - oracle, $/day): 75.7
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 50, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights  binding_share
policy                                                                                                                                            
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0       0.000000
ev        28        45.75      76.61         21.29         37.04      235.83        0.02                   0.610162              15       0.535714
saa       28        44.96      76.29         17.00         38.50      221.29        0.03                   0.217940              14       0.500000
oracle    28        45.00      76.74          4.86         11.68      119.52        0.02                   1.316364              18       0.642857
VSS (EV - SAA, $/day): 14.54
EVPI (SAA - oracle, $/day): 101.77
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 60, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights  binding_share
policy                                                                                                                                            
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0       0.000000
ev        28        49.79      80.16         22.32         35.79      241.02        0.02                   0.511789               6       0.214286
saa       28        47.14      78.70         16.50         36.50      217.70        0.03                   0.092199               5       0.178571
oracle    28        49.25      82.31          1.96          6.46      103.09        0.02                   1.256732               9       0.321429
VSS (EV - SAA, $/day): 23.32
EVPI (SAA - oracle, $/day): 114.61
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 75, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights  binding_share
policy                                                                                                                                            
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0       0.000000
ev        28        51.75      82.15         23.21         34.61      244.22        0.02                   0.586602               1       0.035714
saa       28        47.43      79.15         16.29         36.39      217.08        0.03                        NaN               0       0.000000
oracle    28        51.96      85.81          0.64          1.50       91.39        0.02                   0.749059               4       0.142857
VSS (EV - SAA, $/day): 27.14
EVPI (SAA - oracle, $/day): 125.69
Parameters: {'h': 1.0, 'kappa': 0.5, 'p_e': 4.0, 'p_f': 2.0, 'B': 100, 'R_km': 5.0, 'K': 20}
        days  bikes_moved  move_cost  lost_pickups  lost_returns  total_cost  solve_time  crew_shadow_price_binding  binding_nights  binding_share
policy                                                                                                                                            
none      28         0.00       0.00         76.54        157.18      620.50        0.00                        NaN               0            0.0
ev        28        52.50      82.90         23.57         35.11      247.40        0.02                        NaN               0            0.0
saa       28        47.43      79.15         16.29         36.39      217.08        0.03                        NaN               0            0.0
oracle    28        53.14      87.19          0.00          0.14       87.47        0.02                        NaN               0            0.0
VSS (EV - SAA, $/day): 30.32
EVPI (SAA - oracle, $/day): 129.61
Saved results/exp_B.csv in 18.20 s
~~~

~~~text
Map landmark 'Downtown Berkeley BART': Downtown Berkeley BART (1 match(es))
Map landmark 'MacArthur BART': MacArthur BART (1 match(es))
Map landmark '12th St': 6th Ave at E 12th St (3 match(es))
Saved figures 4, 5 and 7 to figures
~~~
