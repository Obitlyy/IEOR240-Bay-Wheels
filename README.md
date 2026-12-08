# Bay Wheels 夜间调度优化（IEOR 240 项目代码）

模型与符号见 formulation 文档。代码只依赖 `numpy`、`pandas`、`scipy`（≥ 1.9），用 scipy 自带的 HiGHS 求解 LP，不需要 Gurobi license。

## 1. 下载真实数据

1. 打开 <https://www.lyft.com/bikes/bay-wheels/system-data>，下载**最近 3 个月**的骑行数据（文件名类似 `YYYYMM-baywheels-tripdata.csv.zip`），放进 `raw/` 文件夹（Mac 会自动解压成 .csv，用 `raw/*.csv` 即可；没解压的话用 `raw/*.zip`）。
   - 为什么要 3 个月：每个测试日需要它之前 20 个同类型日（工作日或周末）作为场景，再加 4 周测试期。
2. 下载站点容量：`curl -o raw/station_information.json https://gbfs.lyft.com/gbfs/2.3/bay/en/station_information.json`

## 2. 运行

```bash
# 数据处理：筛选东湾站点、匹配容量、算距离矩阵、算每天每站的 L 和 M
python prep_data.py --trips "raw/*.csv" --region eastbay --capacity-json raw/station_information.json

# 滚动仿真：最近 28 天做测试，对比四种策略
python simulate.py
```

`simulate.py` 会打印每种策略的日均结果，以及 VSS 和 EVPI，并保存：

- `results/daily_base.csv`：每天每种策略的明细
- `results/summary_base.csv`：日均汇总
- `results/sample_night_moves_*.csv`：测试期中间一晚的调度流向（画地图用）

## 3. 实验（改参数即可）

```bash
python simulate.py --K 5  --tag K5            # 场景数
python simulate.py --B 50 --tag B50           # 夜间调度能力
python simulate.py --p_e 8 --tag pe8          # 缺车惩罚
python simulate.py --method highs-ipm --tag ipm   # 内点法 vs 默认的对偶单纯形
python prep_data.py --trips "raw/*.csv" --region sf --capacity-json raw/station_information.json --out data/sf   # 换成更大的旧金山区域
```

## 文件

| 文件 | 作用 |
| --- | --- |
| `config.py` | 区域范围、GBFS 地址、所有模型参数 |
| `prep_data.py` | 原始数据 → 模型输入 |
| `model.py` | LP 建模与求解（确定性 / SAA 共用），对偶价格，取整 |
| `simulate.py` | 滚动仿真与四种策略对比 |
| `tests/make_fake_data.py` | 只用来检查代码能跑通的假数据，**不要用在报告里** |
