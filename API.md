# 第 40 课内容接口 v1

天狼维护题目和配套测试，Codex 维护课堂、仿真、评分、存档及构建。此接口只处理第 40 课「SDA 测量实训」。本节数值均来自教学模型，未做实板验证。

## 加载方式

唯一自动加载的内容文件是 UTF-8 纯数据 `sirius/content/40.json`。参照[最小示例](polaris/example.json)组织数据。不要在内容中嵌入脚本、导航或存储逻辑。额外的 Markdown 教案供人工评审。

执行 `node build.cjs` 时，[内容加载器](polaris/content.cjs)读取 JSON，调用 [LabPair.validate](polaris/pair.js) 检查后，构建器把数据转义并写入页面的 `#sirius40`。文件缺省时嵌入 `null`，显示「平台试练」。提供有效题包时显示「天狼专项」。无效 JSON 或越界参数会使构建失败，原有预览仍可能存在。需要验证回退时在独立副本中移走该文件并重新构建。

## 内容字段

下表中的字段均必填。所有文本都应非空，长度按 JavaScript 字符串的 `length` 计算。

| 字段 | 约定 |
| --- | --- |
| `api`、`lesson` | 数字 `1`、`40` |
| `id` | 题包标识。以英文字母开头，只用英文字母、数字、下划线和短横线，最长 40 位。更改题意或选项顺序时换新标识，以免旧答案错位。 |
| `title`、`intro`、`solution` | 标题最多 80，导语最多 600，参考解最多 1200。题面与标签避免泄露答案。 |
| `hints` | 1～5 条提示，按由浅入深排列，每条最多 600。 |
| `prediction`、`probe`、`definition`、`evidence` | 四组共用题目，依次考查固定总电容时并联同值上拉的影响、接收端 SDA 相对本地地的测点、同次释放沿的 30%～70% 时间差，以及进一步诊断所需的 SCL、地址与 ACK 证据。 |
| `cases` | 1～24 个工况对象。各含唯一 `id`（同题包标识规则）、`label`（最多 80）、`retest`（布尔值）以及下表中的八个参数。`true` 表示可用于独立换题。 |

每组题目都包含 `prompt`（题干，最多 600）、`choices`（2～6 个互不重复的选项，每项最多 180）、`correct`（正确选项的整数下标，从 0 开始）和 `feedback`（错因反馈，最多 600）。校验器检查格式，题意和答案仍需专项测试与人工复核。

| 工况参数 | 数字取值 |
| --- | --- |
| `rK`、`count` | 每只电阻 1～10 kΩ，并联 1、2 或 3 只相同阻值的电阻 |
| `cPf`、`tolPct` | 总电容为 50～400 pF 的整数，仅计一次。电阻公差为 0 或 5，单位为 % |
| `limitNs`、`vddV`、`volV`、`maxMa` | 时间上限 300 或 1000 ns，供电 3.3 V，低态电压 0.4 V，灌电流上限 3 mA |

同一题包中请避免参数完全相同的工况。[专项页面](polaris/study40.js)会复用同一工况的预设、课堂副本和手动换值记录。

## 六组数值对照

令 `R = rK / count`（kΩ），`p = tolPct / 100`。最慢上升时间取 `ln(7/3) × R × (1 + p) × cPf`（ns）。最大低态灌电流取 `(vddV − volV) / (R × (1 − p))`（mA）。用未舍入的两个值分别与上限比较，等于上限时通过。下表上限为 300 ns 和 3 mA。

| 工况 | 每只 kΩ × 数量 | 总电容 pF | 公差 | 上升时间 ns | 灌电流 mA | 判断 |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| A | 4.7 × 1 | 150 | 0 | 597.34 | 0.617 | 超时 |
| B | 4.7 × 2 | 150 | 0 | 298.67 | 1.234 | 均通过 |
| C | 4.7 × 2 | 150 | ±5% | 313.61 | 1.299 | 超时 |
| D | 3.3 × 2 | 150 | ±5% | 220.19 | 1.850 | 均通过 |
| E | 1.5 × 2 | 150 | 0 | 95.32 | 3.867 | 电流超限 |
| F | 3.3 × 2 | 220 | ±5% | 322.95 | 1.850 | 超时 |

工况 B 在同一次释放中越过 0.99 V 和 2.31 V 的时间约为 125.73 ns 和 424.40 ns，相减得到 298.67 ns。旧工作台记录的 425.94 ns 是从零到窗内峰值 70% 的采样时间。两种读数定义不同，不能互换。

## 平台调用和存档

1. `LabPair.link(c)` 生成临时电路。用 `PairEdge.sample(doc, {fine: true, limitNs: c.limitNs})` 取得同沿交点 `t30`、`t70`、`riseNs` 及旧读数 `legacyNs`。时间单位均为 ns。若初测距限值不超过一个采样步长或两交点相距不足 32 步，[采样器](polaris/edge.js)标记 `uncertain`，需精测后再提交。
2. `LabPair.enter(state, source, pack, caseId, c)` 返回记录。来源为 `polaris`、`sirius` 或 `example`。把四组题的选项下标及 `t30`、`t70`、`rise`、`current`、`timeUnit`、`currentUnit`、`timeOK`、`currentOK` 都作为字符串写入 `row.a`。时间和电流单位填 `ns` 和 `mA`，合格判断填 `"true"` 或 `"false"`。
3. `LabPair.hint(row, pack)` 记录提示，`LabPair.submit(row, pack, wave)` 返回 `pass`、`errors`、`model`、`credit`。读数允许相差 0.01 ns 和 0.001 mA。无提示、无测点误选且首答通过记 `independent`，提示后通过记 `assisted`，其余纠错通过记 `retry`。第一次通过后不重复记功。
4. 平台用 `PulseHub.persist()` 保存到 v6 的可选字段 `book.growth.pair40`。旧档可无此字段。原课堂四题、笔记、实验和工作台槽位独立保留。不同来源或题包的记录互相隔离。

可执行示例见 [example.cjs](sirius/tests/example.cjs)。数值和作答边界分别见[采样测试](tests/edge40.test.cjs)与[记录测试](tests/records40.test.cjs)。交付步骤见[启动说明](START-SIRIUS.md)。
