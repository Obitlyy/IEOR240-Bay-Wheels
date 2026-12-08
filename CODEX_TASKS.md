# CODEX_TASKS.md — 本轮任务：跑通真实数据 + 全部实验 + 报告用图

先读 `AGENTS.md`（项目背景和规则）。按顺序完成下面 6 个任务，每完成一个就在 `results/RUN_LOG.md` 追加一段记录。

---

## 任务 1：环境与站点容量

```bash
cd ~/Desktop/"IEOR240 Project"
pip3 install numpy pandas scipy matplotlib
curl -o raw/station_information.json https://gbfs.lyft.com/gbfs/2.3/bay/en/station_information.json
```

**检查**：`raw/station_information.json` 能被 `json.load` 读取，且 `data.stations` 非空。scipy 版本 ≥ 1.9（需要 `res.ineqlin.marginals`）。

## 任务 2：数据处理

```bash
python3 prep_data.py --trips "raw/*.csv" --region eastbay --capacity-json raw/station_information.json
python3 prep_data.py --trips "raw/*.csv" --region sf --capacity-json raw/station_information.json --out data/sf
```

**检查并写进 RUN_LOG**：

- 站点数、日期范围、事件数（直接抄脚本输出）。
- `capacity sources` 里 `default` 的比例。超过 10% 的话，列出这些站点的 station / name，查一下是不是 GBFS 里改了编号（比如 `BK-D7` 变成 `BK-D7-1`）。可以在 `attach_capacity` 里加一种匹配方式（例如去掉 `-1` 后缀再匹配），但不要改其他逻辑。
- 测试期是数据的最后 28 天（应为 2026-11-03 至 2026-11-30）。注明其中 11-26（感恩节）和 11-27 是节假日，需求模式接近周末，但模型把它们当工作日处理。

## 任务 3：基准仿真

```bash
python3 simulate.py --tag base
```

**检查并写进 RUN_LOG**：

- 打印的汇总表原样贴进去。
- 预期顺序：日均总成本 `none` > `ev` ≥ `saa` ≥ `oracle`。如果不符合，如实记录，并附上每天的明细（`results/daily_base.csv`）中最异常的 3 天，**不要调参数**。
- `Max LP fractionality`：预期为 0（LP 解是整数）。不为 0 就记下最大值。
- 运行用时。

## 任务 4：敏感性实验脚本 `experiments.py`

新建 `experiments.py`，通过 `from simulate import run, summarize` 调用（不要用 subprocess）。每组实验输出一个长表 CSV 到 `results/`，列包括：实验参数列 + `policy` + `summarize()` 里的各项日均指标。

**先做一处小修改**：`simulate.py` 的 `scenario_days()` 里 `min_k=3` 改为 `min_k=min(3, K)`，否则 K=1 时所有测试日都会被跳过。这是唯一允许改的仿真逻辑。

| 实验 | 变化的参数 | 策略 | 其他参数 | 输出文件 |
| --- | --- | --- | --- | --- |
| K 扫描 | `K` ∈ {1, 3, 5, 10, 20, 40} | ev, saa, oracle | 默认 | `results/exp_K.csv` |
| 调度能力 | `B` ∈ {25, 50, 100, 150, 200, 300, 400} | none, ev, saa, oracle | 默认 | `results/exp_B.csv` |
| 惩罚系数 | `p_e` ∈ {2, 4, 8, 16}，且 `p_f = p_e / 2` | none, ev, saa, oracle | 默认 | `results/exp_penalty.csv` |

补充要求：

- `exp_B.csv` 额外加一列 `crew_shadow_price_binding`：只对"当晚搬运量 ≥ B − 0.5"的夜晚，取 `crew_shadow_price` 的平均值（需要从 `run()` 返回的逐日表里算）。
- K 扫描时，周末的同类型历史日可能不足 40 天，脚本会自动用能拿到的所有天。在 RUN_LOG 里记下 K=40 时周末测试日实际用了几个场景。
- 每组实验的总用时写进 RUN_LOG。

## 任务 5：求解器对比脚本 `bench_solvers.py`

对比 HiGHS 对偶单纯形（`highs-ds`）和内点法（`highs-ipm`）在不同规模 LP 上的求解时间。不做仿真，只解单晚的 LP：

- 数据：`data/processed`（东湾）和 `data/sf`（旧金山）。
- 单晚 LP 的构造：`s = round(C/2)`；场景 = 测试期第一天之前最近的 K 个同类型日；参数用默认值。
- 网格：区域 ∈ {eastbay, sf} × K ∈ {1, 5, 10, 20, 40} × 方法 ∈ {highs-ds, highs-ipm}，每个组合重复 3 次，取中位数时间。
- 输出 `results/bench_solvers.csv`，列：`region, K, method, n_vars, n_cons, solve_time_median, objective`。
- **检查**：同一 (region, K) 下两种方法的目标值相对误差 < 1e-6，不满足就在 RUN_LOG 里标出来。

## 任务 6：报告用图 `make_figures.py`

读取 `results/` 里的 CSV，生成以下图到 `figures/`。每张图都是 200 dpi PNG，英文标签，不加标题，美元单位写 `$/day`。4 个策略在所有图里用同一套颜色和名称：`No rebalancing`、`Deterministic (EV)`、`SAA`、`Oracle`。

| 文件 | 内容 | 画法 |
| --- | --- | --- |
| `fig1_policy_cost.png` | 4 个策略的日均总成本构成（`daily_base.csv`） | 每个策略一根堆叠柱：搬运成本、缺车惩罚（p_e × lost_pickups）、满桩惩罚（p_f × lost_returns），三段加起来 = 总成本；柱顶标总额 |
| `fig2_daily_cost.png` | 测试期每天的总成本 | 横轴日期，每个策略一条线；把 11-26、11-27 用浅灰色背景标出 |
| `fig3_K_sweep.png` | 场景数 K 对样本外成本的影响（`exp_K.csv`） | 横轴 K（对数刻度），纵轴日均总成本；ev 和 saa 各一条带点的线，oracle 画成水平虚线 |
| `fig4_crew_capacity.png` | 调度能力 B 的价值（`exp_B.csv`） | 左右两个子图：左边是日均总成本 vs B（4 个策略）；右边是 SAA 的 `crew_shadow_price_binding` vs B |
| `fig5_penalty.png` | 惩罚系数的影响（`exp_penalty.csv`，只画 saa） | 左右两个子图：左边是日均搬运车辆数 vs p_e，右边是日均丢失订单（lost_pickups + lost_returns）vs p_e |
| `fig6_solver_time.png` | 求解器对比（`bench_solvers.csv`） | 横轴变量数，纵轴求解时间，双对数坐标；颜色区分方法，点形状区分区域 |
| `fig7_moves_map.png` | 测试期中间一晚的 SAA 调度方案（`results/sample_night_moves_saa.csv` + `data/processed/stations.csv`） | 所有站点画成灰点（点大小 ∝ capacity）；每条调度画成从起点到终点的箭头，线宽 ∝ 车辆数；横纵轴是经纬度，纵横比按 cos(纬度) 校正；不需要底图 |

另外输出 `results/table_policy_summary.csv`：4 个策略的日均 bikes_moved、move_cost、lost_pickups、lost_returns、total_cost，外加 VSS 和 EVPI 两行，保留 2 位小数（报告里直接用）。

---

## 完成标准

- [ ] `results/RUN_LOG.md` 记录了任务 1–6 的命令、输出和检查结果
- [ ] `results/` 里有：`daily_base.csv`、`summary_base.csv`、`exp_K.csv`、`exp_B.csv`、`exp_penalty.csv`、`bench_solvers.csv`、`table_policy_summary.csv`、`sample_night_moves_*.csv`
- [ ] `figures/` 里有 7 张图
- [ ] 没有修改 `raw/` 里的任何文件；没有修改模型约束和借还规则（`min_k` 那一处除外）
- [ ] RUN_LOG 最后有一段"需要人工确认的问题"，列出所有异常和你没有自己决定的事
