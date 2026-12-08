# AGENTS.md — IEOR 240 课程项目：Bay Wheels 夜间调度优化

## 项目是什么

用 Bay Wheels（湾区共享单车）的真实骑行数据，研究东湾（Berkeley / Emeryville / Oakland）站点的夜间调度：每晚决定把多少辆车从哪个站搬到哪个站，使搬运成本 + 第二天的丢失订单（借不到车、还不了车）最小。

- **确定性模型（课内方法）**：min cost flow LP，只用一个需求预测（过去 K 天的平均）。
- **SAA 模型（课外方法）**：两阶段随机规划，把过去 K 个同类型日（工作日/周末）都当作场景。
- **评估**：滚动仿真，用真实骑行记录逐笔回放最近 28 天，对比 4 种策略：`none`（不调度）、`ev`（确定性）、`saa`、`oracle`（已知当天需求，作下界）。

模型的数学形式和符号以 formulation 文档为准，代码里 `model.py` 顶部注释有同样的式子。

## 文件结构

| 路径 | 内容 |
| --- | --- |
| `raw/` | 原始数据：3 个月骑行 CSV + `station_information.json`（站点容量）。**只读，永远不要修改或删除** |
| `config.py` | 区域范围、所有模型参数 |
| `prep_data.py` | raw → `data/processed/`（stations.csv, dist_km.npy, events.csv, bounds.csv） |
| `model.py` | LP 建模与求解（scipy HiGHS），对偶价格，取整 |
| `simulate.py` | 滚动仿真，`run()` 可被其他脚本 import |
| `results/` | 仿真输出 CSV + `RUN_LOG.md` |
| `figures/` | 报告用图（PNG） |
| `tests/make_fake_data.py` | 只用于检查代码能否跑通的假数据，**结果绝不能进 results/ 或 figures/** |

## 规则

1. **不要改模型和仿真规则**：`model.py` 里的目标函数、约束，以及 `simulate.py` 里 `simulate_day` 的借还规则，都和报告里的 formulation 一一对应。发现 bug 或觉得需要改，先在 `results/RUN_LOG.md` 里写清楚问题和建议，不要自己改。
2. 可以改的：新增脚本、新增命令行参数、性能优化（不改变结果）、画图代码、修明显的工程问题（路径、编码、依赖）。
3. 结果出现"不符合预期"的情况（比如 SAA 比 EV 差），**如实记录，不要通过调参数让它看起来更好**。
4. 所有实验的命令、参数和打印出的汇总表，都追加到 `results/RUN_LOG.md`（带时间戳）。
5. 依赖只用 `numpy`、`pandas`、`scipy`、`matplotlib`。Python ≥ 3.10。
6. 图：matplotlib，200 dpi PNG，英文标签（报告是英文），坐标轴写单位，不加图标题（标题写在报告的图注里）。
