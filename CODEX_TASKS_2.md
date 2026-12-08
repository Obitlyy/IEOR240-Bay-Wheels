# CODEX_TASKS_2.md — 第二轮：补实验、改 3 张图

先读 `AGENTS.md`。第一轮结果已经检查过，整体没有问题，这一轮只做下面 3 处改动。完成后照旧追加到 `results/RUN_LOG.md`。

## 1. 调度能力 B 的网格重扫（改 fig4）

第一轮里每晚的搬运量只有 45–55 辆，所以 B ≥ 100 时约束从不起作用，右图只剩两个点。把网格集中到约束起作用的区间：

- `B` ∈ {10, 20, 30, 40, 50, 60, 75, 100}，策略 none, ev, saa, oracle，其他参数默认。
- 覆盖 `results/exp_B.csv`（旧文件改名为 `exp_B_round1.csv` 保留）。
- `exp_B.csv` 再加一列 `binding_share`：搬运量 ≥ B − 0.5 的夜晚占比。

`fig4_crew_capacity.png` 改为：

- 左图：日均总成本 vs B，4 个策略，不变。
- 右图：**ev 和 saa** 的 `crew_shadow_price_binding` vs B，两条线；每个点旁边小字标出 `binding_share`（如 "100%"、"43%"）。`binding_share` 为 0 的点不画。

## 2. 惩罚系数图改成 EV vs SAA 对比（改 fig5）

第一轮数据已经够用，不需要重跑，只改图。这张图要表达的是：EV 的搬运量几乎不随惩罚变化，SAA 会随惩罚调整，所以惩罚越高 VSS 越大。

`fig5_penalty.png` 改为左右两个子图：

- 左图：日均搬运车辆数 vs p_e，ev 和 saa 两条线。
- 右图：VSS（ev 总成本 − saa 总成本，$/day）vs p_e，柱状图，柱顶标数值。

横轴写成 "Lost-pickup penalty p_e ($/trip; p_f = p_e / 2)"。

## 3. 调度地图加参照（改 fig7）

- 去掉右侧大片空白（`bbox_inches="tight"`，并按站点范围收紧坐标轴）。
- 站点灰点按当晚 SAA 结果分三种颜色：调出车的站（surplus）、调入车的站（deficit）、其他（灰）。用 `results/sample_night_moves_saa.csv` 判断。
- 在图上标出 3 个地标的文字（用 `stations.csv` 里名字包含以下关键词的站点坐标）："Downtown Berkeley BART"、"MacArthur BART"、"12th St"（Oakland 市中心，若匹配多个取第一个）。匹配不到就跳过，在 RUN_LOG 里记一句。
- 图例说明箭头线宽 = 搬运车辆数（给出 2–3 个参考宽度）。

## 4. 重新打包 Overleaf 上传包

报告初稿在 `report/main.tex`（`\graphicspath` 会依次找 `figures/` 和 `../figures/`）。3 张图改完后：

```bash
cd report && rm -rf figures && mkdir figures && cp ../figures/*.png figures/ \
  && rm -f overleaf_upload.zip && zip -r overleaf_upload.zip main.tex figures && rm -rf figures
```

不要修改 `main.tex` 的内容。

## 完成标准

- [ ] `exp_B.csv` 新网格，含 `crew_shadow_price_binding` 和 `binding_share`
- [ ] fig4、fig5、fig7 已更新，其他图不动
- [ ] RUN_LOG 记录了新的 B 扫描汇总表和 3 张图的改动
- [ ] `report/overleaf_upload.zip` 已用新图重新打包
