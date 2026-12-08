# Planning for the Day You Cannot See: Stochastic Overnight Rebalancing for Bay Wheels Bike Share

**Authors:** [TODO: Group member names] · IEOR 240, Fall 2026

**Video:** [TODO: paste Box / Google Drive share link here]

## Abstract

Every night, a bike-share operator decides how many bikes to truck between docking stations so that tomorrow’s riders find a bike at pickup and an open dock at drop-off. We model this decision for the 166 East Bay stations of Bay Wheels using 1.76 million real trips from September to November 2026. A deterministic min-cost flow LP that plans against an average day cuts daily cost from \$620 (no rebalancing) to \$247 in a 28-day out-of-sample replay. A two-stage stochastic program solved by Sample Average Approximation (SAA), which plans against 20 historical days at once, lowers it further to \$217 (12% less) while moving fewer bikes. The gap widens sharply when lost trips are costly: the deterministic plan barely reacts to the penalty, while SAA behaves like a newsvendor and buys more protection exactly where demand is volatile.

## 1. Problem and motivation

Bike-share demand is lopsided. On weekday mornings, commuters drain residential stations in the Berkeley hills and North Oakland and fill stations near BART and downtown; in the evening, the flow reverses. Without intervention, some stations run empty (a rider who wants a bike walks away) and others fill up (a rider who wants to return a bike must find another dock). Operators counter this with overnight *rebalancing*: trucks move bikes from stations expected to have a surplus to stations expected to run short.

The decision has two features that make it an optimization problem rather than a rule of thumb. First, moves compete for a limited budget: each bike moved costs labor and truck distance, so the operator must choose which shortages are worth fixing. Second, tomorrow’s demand is uncertain. A station may run empty by 9 a.m. on half of all weekdays and be fine on the other half. A plan built on the *average* day treats that station as mildly short and under-protects it.

We study the following question: *given where bikes are tonight and what demand looked like on past days, which repositioning plan minimizes moving cost plus lost trips tomorrow?* We answer it with two models: a deterministic min-cost flow LP (our course baseline) and a two-stage stochastic program solved by Sample Average Approximation (SAA), extending beyond the deterministic methods covered in class. We compare them by replaying real trips day by day, so the evaluation measures what each plan would actually have cost.

## 2. Data

All inputs are public Bay Wheels data. We use the monthly trip records for September, October, and November 2026 (1,755,512 trips; each record has start and end time, start and end station ID, and coordinates) and the GBFS station feed for dock capacities. We keep docked stations inside a bounding box around Berkeley, Emeryville, and Oakland and drop stations with fewer than 30 trip events over the three months, leaving $|N| = 166$ stations with a mean capacity of 20.5 docks. All 166 capacities match a GBFS station by its short code. Road distance $d_{ij}$ is the haversine distance times a detour factor of 1.3.

**From trips to two numbers per station-day.** The key modeling step is to compress one day of trips into two integers per station. For station $i$ on day $\omega$, replay that day’s departures ($-1$) and arrivals ($+1$) in time order; the running total is the cumulative net flow $f_i^\omega(t)$. Define

$$
L_i^\omega = \max\Big(0,\, -\min_t f_i^\omega(t)\Big), \qquad U_i^\omega = C_i - \max\Big(0,\, \max_t f_i^\omega(t)\Big), \tag{1}
$$

where $C_i$ is the dock capacity. $L_i^\omega$ is the fewest bikes station $i$ needs at the start of the day never to run empty; $U_i^\omega$ is the most it can hold at the start and never fill up. Treating each station on its own, if the starting inventory $y_i$ is below $L_i^\omega$, then $L_i^\omega - y_i$ pickups fail, and if $y_i$ exceeds $U_i^\omega$, then $y_i - U_i^\omega$ returns find a full dock—exact whenever the station does not hit both empty and full on the same day, and a clean linear surrogate otherwise. This is what makes the lost-trip penalties in our models linear (and why we still evaluate every policy by full trip replay in Section 4). Over the 91 days, the average station needs a mean of $L_i^\omega = 2.6$ bikes at the start of the day, but on 2.1% of station-days it needs more than half its capacity.

## 3. Models

**Notation.** $A \subseteq N \times N$ is the set of allowed moves (pairs $i \neq j$ with $d_{ij} \le R = 5\text{ km}$). Moving one bike from $i$ to $j$ costs $c_{ij} = h + \kappa d_{ij}$ (handling $h = \$1$ plus $\kappa = \$0.50$ per km). Each lost pickup costs $p_e = \$4$ and each lost return $p_f = \$2$ (lower, since e-bikes can be locked to a nearby rack). The crew can move at most $B = 150$ bikes per night, and $s_i$ is the number of bikes at station $i$ tonight. Decisions are $x_{ij} \ge 0$ (bikes moved from $i$ to $j$) and $y_i$ (bikes at $i$ when the day starts). All parameter values are our own assumptions; Section 5 varies the ones that matter.

### 3.1 Deterministic model: min-cost flow LP

The deterministic (“expected value”, EV) model plans against one forecast $(\bar L_i, \bar U_i)$: the average of $L$ and $U$ over the last $K$ days of the same type (weekday or weekend), rounded to integers.

$$
\begin{aligned}
\min_{x,y,e,g}\quad & \sum_{(i,j)\in A} c_{ij}\,x_{ij} \;+\; \sum_{i\in N}\big(p_e\,e_i + p_f\,g_i\big) \\
\text{s.t.}\quad & y_i + \sum_{j:(i,j)\in A} x_{ij} - \sum_{j:(j,i)\in A} x_{ji} = s_i && \forall i\in N \quad\text{(flow conservation)} \\
& e_i \ge \bar L_i - y_i,\qquad g_i \ge y_i - \bar U_i && \forall i\in N \quad\text{(shortage, overflow)} \\
& \textstyle\sum_{(i,j)\in A} x_{ij} \le B && \text{(crew capacity)} \\
& 0 \le y_i \le \max(C_i, s_i),\quad x_{ij}, e_i, g_i \ge 0. 
\end{aligned} \tag{2}
$$

Each station is a node with supply $s_i$. A bike either travels along a move arc (cost $c_{ij}$) or leaves to a sink through “arc” $y_i$, whose cost $p_e(\bar L_i - y_i)^+ + p_f(y_i - \bar U_i)^+$ is convex and piecewise linear with integer breakpoints. Splitting it into parallel arcs with constant costs gives a standard min-cost flow network plus one side constraint (crew capacity). Whenever the crew limit does not bind—as in our base case—total unimodularity guarantees an integer optimal LP solution with no branch-and-bound needed; when the crew limit does bind, total unimodularity is no longer guaranteed in theory, so we verify integrality after each solve. The upper bound $\max(C_i, s_i)$ lets an overfull station (from bikes locked to nearby racks overnight) stay overfull when moving bikes is not worth it, so $x = 0,\ y = s$ is always feasible. The dual price of the crew constraint is the cost saved by moving one more bike per night.

### 3.2 Stochastic model: two-stage SAA (non-class method)

The flaw of the EV model is that it sees only the average day. The stochastic model separates what is decided tonight from what happens tomorrow. The moves $x$ and starting inventories $y$ are *first-stage* decisions, made before demand is known. Once the day plays out as scenario $\omega$, lost pickups and returns follow as the *second-stage* recourse. The true objective is

$$
\min_{x,y}\; \sum_{(i,j)\in A} c_{ij}x_{ij} + \mathbb{E}_\omega\Big[\sum_{i\in N} p_e\,(L_i^\omega - y_i)^+ + p_f\,(y_i - U_i^\omega)^+\Big]. \tag{3}
$$

The distribution of $(L^\omega, U^\omega)$ is unknown, but we observe past days. Sample Average Approximation \[3\] replaces the expectation by an average over $K$ observed days $\Omega = \{\omega_1, \dots, \omega_K\}$, here the $K$ most recent days of the same type before the day being planned. The result is a single LP (the *extensive form*):

$$
\begin{aligned}
\min\quad & \sum_{(i,j)\in A} c_{ij}\,x_{ij} \;+\; \frac{1}{K}\sum_{\omega\in\Omega}\sum_{i\in N}\big(p_e\,e_i^\omega + p_f\,g_i^\omega\big) \\
\text{s.t.}\quad & \text{flow conservation, crew capacity and bounds on } y \text{ as in (2)}, \\
& e_i^\omega \ge L_i^\omega - y_i,\quad g_i^\omega \ge y_i - U_i^\omega,\quad e_i^\omega, g_i^\omega \ge 0 && \forall i\in N,\ \omega\in\Omega. 
\end{aligned} \tag{4}
$$

The EV model is the special case $K = 1$ with the averaged scenario. SAA preserves the network structure: station $i$’s sink-arc cost becomes an average of $K$ convex piecewise-linear functions with integer breakpoints, which is still convex and piecewise linear with integer breakpoints, so the LP solution remains provably integral whenever the crew constraint does not bind. With $|A| = 13{,}286$ arcs and $K = 20$, the LP has $|A| + |N|(1 + 2K) = 20{,}092$ variables and 6,807 constraints and solves in about 0.03 s.

**Why SAA should help: a newsvendor view.** Ignore move costs and look at one station. Adding one bike to $y_i$ saves $p_e$ in every scenario where the station would run empty ($L_i^\omega > y_i$) and costs $p_f$ in every scenario where it would overflow ($U_i^\omega < y_i$). SAA therefore stocks station $i$ until $p_e\,\hat P(L_i > y_i) \approx p_f\,\hat P(U_i < y_i)$ under the empirical distribution—a newsvendor critical-fractile rule. Volatile stations get a safety buffer, and the buffer grows with $p_e$. By contrast, the EV model sees a single number $\bar L_i$: it moves bikes until $y_i = \bar L_i$ once the penalty exceeds the move cost and stops there, regardless of how large the penalty becomes. We test this prediction in Section 5.3.

## 4. Evaluation: rolling replay of real trips

We do not judge a plan by its own objective, because the model’s per-station bounds ignore interactions between stations and double-boundary excursions. Instead, we replay real trips. The test period is the last 28 days of data (November 3–30, 2026); scenarios always come from days strictly before the day being planned, so no information leaks from the future. Each test day has three steps:

1. **Night.** The policy sees its current inventory $s$ and the $K$ previous same-type days, solves its LP, and moves bikes (rounded down to whole bikes if needed; in practice, the LP solutions were already integral).
2. **Day.** Real trips are replayed one by one in time order. A departure from an empty station is a lost pickup, and that trip’s arrival is cancelled. An arrival at a full station is a lost return; the bike stays at that station, locked to a nearby rack (so end-of-day inventory can exceed $C_i$).
3. **Carry over.** End-of-day inventory becomes the next night’s $s$. Every policy starts the test period from the same initial state, with all stations half full.

We compare four policies: **no rebalancing**; **EV**, the deterministic model; **SAA** with $K = 20$; and an **oracle** that solves the same LP with the test day’s own $L$ and $U$ (perfect information). In the standard terminology of stochastic programming \[1\], the value of the stochastic solution is $\text{VSS} = \text{cost}(\text{EV}) - \text{cost}(\text{SAA})$, and $\text{EVPI} = \text{cost}(\text{SAA}) - \text{cost}(\text{oracle})$ measures what a perfect forecast would still add. Because the replay is rolling, the one-day oracle is a strong benchmark rather than a proven lower bound.

## 5. Results

### 5.1 SAA beats the deterministic plan by \$30 per day

*Table 1: Average daily outcome over the 28 test days (Nov 3–30, 2026), 166 East Bay stations. $\text{VSS} = \$30.32$/day; $\text{EVPI} = \$129.61$/day.*

| Policy | Bikes moved (per night) | Move cost (\$/day) | Lost pickups (per day) | Lost returns (per day) | Total cost (\$/day) |
|:--|--:|--:|--:|--:|--:|
| No rebalancing | 0.0 | 0.00 | 76.5 | 157.2 | 620.50 |
| Deterministic (EV) | 52.5 | 82.90 | 23.6 | 35.1 | 247.40 |
| SAA ($K=20$) | 47.4 | 79.15 | 16.3 | 36.4 | **217.08** |
| Oracle | 53.1 | 87.19 | 0.0 | 0.1 | 87.47 |

Table 1 and Figure 1 summarize the main comparison. Any rebalancing pays off: the EV plan cuts daily cost by 60%, from \$620.50 to \$247.40, by fixing both empty and full stations. SAA lowers cost by another \$30.32 per day (12.3%) while moving *fewer* bikes (47.4 vs. 52.5 per night). The saving comes almost entirely from lost pickups, which fall by 31% (23.6 to 16.3 per day); lost returns are essentially unchanged. SAA does not simply move more bikes; it sends them to different places—stations where shortages are likely rather than merely expected on average. SAA is cheaper than EV on 21 of the 28 test days (Figure A1 in Appendix B).



*Figure 1: Average daily cost by policy, split into moving cost and penalties for lost pickups ($p_e=\$4$) and lost returns ($p_f=\$2$).*

The oracle shows how much room is left: knowing tomorrow’s demand exactly would cut cost to \$87.47, so EVPI is \$129.61 per day. Most of the remaining loss is therefore a forecasting problem, not an optimization problem.

### 5.2 Five historical days are enough

Figure A2 (Appendix C) varies the number of scenarios $K$. With $K = 1$ (planning against the most recent same-type day), the two models coincide at \$296.59. SAA improves quickly, to \$223.05 at $K = 5$, and then flattens (\$217.08 at $K = 20$, \$215.81 at $K = 40$). EV improves much less, from \$254.75 at $K = 3$ to \$240.60 at $K = 40$, because more history only sharpens its average, not its view of the spread. For weekend test days, $K = 40$ is capped by the available history (18 to 25 same-type days).

### 5.3 The deterministic plan ignores the cost of a lost trip

The newsvendor view predicts that EV should be insensitive to the lost-trip penalty while SAA should respond to it. Figure 2 confirms this. As $p_e$ rises from \$4 to \$16 (with $p_f = p_e/2$), EV keeps moving about 52 bikes per night: once the penalty exceeds the cost of a move, its plan covers the average shortage and stops. SAA moves 47, 67, and then 85 bikes, buying more protection against bad days. As a result, VSS grows from \$1.04 per day at $p_e = \$2$ to \$30.32, \$146.20, and \$358.83 at $p_e = \$4, \$8, \$16$. At $p_e = \$2$, SAA moves only 22 bikes against EV’s 39 at almost the same total cost: when lost trips are cheap, many of EV’s moves do not pay for themselves. For an operator who values a lost rider at more than a few dollars, the stochastic model is worth the most.



*Figure 2: Effect of the lost-pickup penalty $p_e$ (with $p_f=p_e/2$). Left: bikes moved per night. EV stops changing once $p_e$ exceeds the typical move cost; SAA keeps adding protection. Right: VSS, the daily saving of SAA over EV.*

### 5.4 Crew capacity and its shadow price

Without a binding limit, both policies move 45 to 55 bikes per night, so the crew constraint never binds for $B \ge 100$. Figure 3 varies $B$ from 10 to 100. Crew capacity is valuable, with sharply diminishing returns. The shadow price of the crew constraint (averaged over nights where it binds) falls from \$4.08 per extra bike at $B = 10$ to \$1.59 at $B = 40$ for EV, and from \$2.72 to \$0.45 for SAA. SAA’s shadow price is lower because it values a bike by the probability that its destination runs short, whereas EV treats every forecast shortage as certain.

The realized value of capacity is higher than these shadow prices. Raising $B$ from 10 to 20 lowers SAA’s replayed cost by \$115.48 per day, about \$11.55 per extra bike, and raising it from 20 to 30 saves \$9.29 per bike. A moved bike keeps helping on later days because inventory carries over, which the one-night LP does not see; its shadow price is a conservative, myopic estimate of what extra crew time is worth.

SAA is cheaper than EV at every capacity on this grid, but the gap is small when capacity is tight (\$16.06 per day at $B = 10$, \$6.19 at $B = 20$, \$0.96 at $B = 30$) and widens once the limit stops binding (\$14.54 at $B = 50$, \$23.32 at $B = 60$). With very few moves, both models send bikes to the same chronically short stations; SAA’s advantage—choosing where to hold a buffer—requires spare capacity. The ranking can even flip: in a separate run at $B = 25$, SAA cost \$13.96 per day more than EV, so we do not claim SAA dominates under tight capacity.

Two subtler patterns stand out on this grid. First, EV is actually cheapest at $B = 50$ (\$235.83 vs. \$247.40 with no limit): capping the deterministic plan trims moves that its average-day forecast mistakenly treats as necessary. Second, at $B = 10$ the oracle is \$7.66 per day worse than SAA, a concrete reminder that a myopic one-day oracle is not a lower bound for a multi-day rolling replay.



*Figure 3: Left: average daily cost as crew capacity $B$ varies. Right: average shadow price of the crew constraint on nights where it binds (cost saved per extra bike moved); labels give the share of nights at capacity.*

### 5.5 What the plan looks like, and how fast it solves

Figure A3 (Appendix C) shows the SAA plan for the night before November 17. The plan moves 33 bikes, 82% of them less than 2 km. The largest flows leave Downtown Berkeley BART and West Berkeley, where evening riders leave bikes behind, for stations on the south side of the UC Berkeley campus (Haste St, Channing Way, College Ave), where morning demand drains the docks. A few short moves stay near Lake Merritt in Oakland.

Every LP solved in the base replay had an integral optimal solution, consistent with the uncapacitated network structure. As a second non-class comparison, we solved the same LPs with the HiGHS dual simplex method \[2\] and its interior-point method. Both reach identical objective values, but dual simplex is 3 to 22 times faster: for East Bay with $K = 40$ (26,732 variables) it takes 0.04 s against 0.85 s, and for a larger San Francisco instance with 54,111 variables it takes 0.32 s against 2.16 s (Figure A4 in Appendix D). The constraint matrix is very sparse with network structure, which favors simplex; interior-point methods tend to pay off on denser or much larger LPs. Either way, a full night’s plan takes well under a second, so the method is practical for daily use.

## 6. Discussion and next steps

**Practicality.** The model needs only data the operator already has (trip logs and dock counts), solves in a fraction of a second, and produces integer plans directly. Its main recommendation is concrete: plan against a sample of recent days rather than their average, and let the plan’s aggressiveness scale with the true cost of a lost rider.

**Limitations.** (1) *Censored demand*: trip logs record trips that happened, not riders who found an empty station and left, so $L_i^\omega$ understates true demand at chronically empty stations. (2) *Per-bike moving cost*: we price moves per bike-km and ignore truck routes and truck capacity. (3) *One rebalancing per night*: real operators also rebalance during the day. (4) *Station independence in the model*: the $L/U$ bounds treat each station separately and approximate days that hit both empty and full; the replay captures these effects, which is why we evaluate by replay. (5) *Holidays*: November 26–27 (Thanksgiving and the day after, shaded in Figure A1) are treated as regular weekdays.

**Next steps.** The large EVPI (\$130/day) says better forecasts are worth more than further optimization. First, we would add weather and holiday features to choose *which* past days enter the scenario set—avoiding mismatches like treating Thanksgiving as an ordinary weekday—rather than taking the most recent ones blindly. Second, we would add a vehicle routing layer, following Schuijbroek et al. \[5\] and Raviv et al. \[4\], so the plan respects truck capacity and route length. Third, a censored-demand model would correct $L$ at stations that are often empty.

## References

1. J. R. Birge and F. Louveaux. *Introduction to Stochastic Programming*, 2nd ed. Springer, 2011.
2. Q. Huangfu and J. A. J. Hall. Parallelizing the dual revised simplex method. *Mathematical Programming Computation*, 10(1):119–142, 2018.
3. A. J. Kleywegt, A. Shapiro, and T. Homem-de-Mello. The sample average approximation method for stochastic discrete optimization. *SIAM Journal on Optimization*, 12(2):479–502, 2002.
4. T. Raviv, M. Tzur, and I. A. Forma. Static repositioning in a bike-sharing system: models and solution approaches. *EURO Journal on Transportation and Logistics*, 2(3):187–229, 2013.
5. J. Schuijbroek, R. C. Hampshire, and W.-J. van Hoeve. Inventory rebalancing and vehicle routing in bike sharing systems. *European Journal of Operational Research*, 257(3):992–1004, 2017.
6. Bay Wheels. System data. <https://www.lyft.com/bikes/bay-wheels/system-data>, accessed December 2026.

## Appendix

### A. Parameters

| Parameter | Default | Rationale |
|:---|:---|:---|
| $h$ | \$1.00 per bike | Loading and unloading labor |
| $\kappa$ | \$0.50 per bike-km | Truck cost shared across bikes on board |
| $p_e$ | \$4.00 per lost pickup | Lost ride revenue plus goodwill; varied \$2–\$16 |
| $p_f$ | \$2.00 per lost return | $p_e/2$: e-bikes can lock to racks |
| $B$ | 150 bikes per night | Not binding at this level; varied in Fig. 3 |
| $R$ | 5 km | Maximum move distance; keeps the arc set small |
| $K$ | 20 same-type days | Varied 1–40 |
| Detour factor | 1.3 | Road distance $\approx 1.3\times$ straight-line distance |

### B. Daily results



*Figure A1: Total cost on each test day. Shading marks Thanksgiving and the day after.*

### C. Number of scenarios and a sample plan



*Figure A2: Out-of-sample average daily cost as the number of historical same-type days $K$ grows. The oracle does not use history.*



*Figure A3: SAA rebalancing plan for the night before Nov 17, 2026. Red triangles send bikes and blue squares receive them; arrow width is proportional to the number of bikes moved.*

### D. Solver comparison



*Figure A4: Median solve time (3 runs) of HiGHS dual simplex and interior-point methods on single-night SAA LPs, for East Bay (166 stations) and San Francisco (209 stations) with $K \in \{1, 5, 10, 20, 40\}$. Objective values agree to machine precision.*

### E. Code

All code is in Python (NumPy, pandas, SciPy’s HiGHS interface, Matplotlib). `prep_data.py` builds stations, distances, and the daily $L$/$U$ bounds from raw trip files; `model.py` builds and solves LP (4) with sparse matrices and returns moves, dual prices, and an integrality check; `simulate.py` runs the rolling replay; `experiments.py`, `bench_solvers.py`, and `make_figures.py` produce the sensitivity results and figures. [TODO: add a GitHub link or attach the code.]
