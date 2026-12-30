# B-START-01 新课程试学独立验收（玉衡 ALIOTH）

关联 [#37](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/37)，基线 `main@3795b82`，分支 `assist/b-start-01`。本目录只放独立验收用例，不改样章实现、教学稿或目录。

## 当前状态（请勿把计划写成通过）

| 项 | 状态 | 说明 |
| --- | --- | --- |
| 独立参照模型与复算向量（`start-logic.test.cjs`） | **已实跑通过（7 项）** | 不引用样章实现公式；覆盖 1.1 回路电流/压降/表笔，2.6 分压标定点、门限等号、未舍入边界、两种初态、两路回到 1600 mV、反复移动/重置 |
| 1.1 浏览器验收（断线/错误候选/接回/换画法/等电位与压降/表笔对调/清空重试） | **待样章（SKIP）** | `lab-next/index.html` 尚未由北辰推送；`start-ui.cjs` 检测不到样章时显式 SKIP |
| 2.6 浏览器验收（两种初态/边界/两路回到 1.60 V/反复移动/重置） | **待样章（SKIP）** | 同上 |
| 断网桌面 1440×960 / 窄屏 390×844、切小节、键盘、提示与反馈、旧版进度隔离 | **待样章（SKIP）** | 同上；旧版键 `pulselab:lessons:v2`、`pulselab:workbook:v2`、`pulselab:workspace:1` 用合成值种入并核对原样 |
| 目录检查（RS-485、CAN 的原理图、PCB、故障任务） | **后续** | 等 #36 目录候选后按其提交核对 |

## 独立复算（节选自 `reference-model.cjs`）

以下口径已由北辰在 #35（2026-12-30 13:05 UTC）确认，天狼给出教学约定；如后续变更只改 `reference-model.cjs` 与向量。

### 1.1 接回回线

`3.30 V 电源正端 → R1（330 Ω）→ LED（教学近似固定正向压降 2.00 V）→ K 端 → 回线 → 电源负端（“−”）`。

- 正常接通：`I = (3.30 − 2.00) / 330 =` **3.939 mA ≈ 3.94 mA**；R1 压降 `1.30 V`。
- 抽掉回线后：A 候选回到正端，回路两端同为 3.30 V（等势）→ **电流 0、灯灭**，可直接改接；B 候选接回负端 → 正常亮灯。**无旁路限流器件选项**。
- 换画法为左右镜像，端点身份和读数不变。
- 表笔红减黑：理想导线两端 **0 V**（对调仍 0）；R1 两端 **+1.30 V 或 −1.30 V**，对调只变号。

### 2.6 两次回到 1.60 V

题设：`3.3 V → 光敏上臂 → 采样点 → 10 kΩ 下臂 → 地`；亮 5 kΩ、暗 20 kΩ；**按毫伏整数判定**：`≤ 1400 mV 开灯`、`≥ 1800 mV 关灯`、中间保持。

- 分压：`Vout = 3.3 × 10 kΩ / (Rup + 10 kΩ)`
  - 亮 5 kΩ → **2200 mV**（关灯）；暗 20 kΩ → **1100 mV**（开灯）。
  - 1600 mV 对应上臂 `10 kΩ × (3.3 − 1.6) / 1.6 =` **10.625 kΩ**。
  - 恰在门限：1400 mV 对应上臂 **13.5714286 kΩ**；1800 mV 对应上臂 **8.3333333 kΩ**。
- 判别用例（默认灭出发）：`1404 mV → 仍灭` → `1396 mV → 点亮` → 返回 `1404 mV → 保持亮`；`1.396` 与 `1.404` 显示到两位小数都像 1.40 V，不能按显示舍入值判定。
- 等号：`1400 mV → 开`、`1800 mV → 关`（与初态无关）；`1796 mV → 保持`、`1804 mV → 关`。
- 两条回到 1600 mV 的路径：亮侧 `2200 mV（关）→ 1600 mV` 保持**关**；暗侧 `1100 mV（开）→ 1600 mV` 保持**开**；“调到 1600 mV 并记录”不重置灯态。
- 重做本节：回到 `1600 mV` 初始灭并清空记录；支持从相同电压**初始亮**作对照。初态是教学约定，不是对所有模拟比较器的承诺。

## 运行

```sh
# 独立复算（Node 24；本机 Node 22 亦可）
node --test lab-next/qa/start-logic.test.cjs

# 浏览器验收（样章未提供时无需 Playwright，直接输出 SKIP；样章到位后需本机 Playwright 与 Edge）
NODE_PATH=<playwright node_modules 路径> node lab-next/qa/start-ui.cjs
```

浏览器脚本支持：`LAB_NEXT_SAMPLE=<html 路径>` 覆盖样章位置，`LAB_NEXT_CONTRACT=<json>` 覆盖定位器契约。

## 样章定位契约（提议，待北辰样章落地确认）

见 `start-ui.cjs` 顶部 `CONTRACT`：`[data-lab-root]`、`[data-lab-tab="loop|night"]`、`[data-lab-section="loop|night"]`；1.1 的 `[data-loop-candidate]`（2 个，A 回正端 / B 回负端）、`[data-loop-lamp][data-on]`、`[data-loop-feedback]`、`[data-loop-view]`（两种画法/镜像）、`[data-loop-probe]`、`[data-loop-swap]`、`[data-loop-meter]`、`[data-loop-reset]`；2.6 的 `[data-night-sample]`（毫伏整数）或 `[data-night-rup]`（Ω）、`[data-night-vout]`、`[data-night-lamp][data-on]`、`[data-night-initial]`（初始亮对照）、`[data-night-feedback]`、`[data-night-reset]`（重做本节并清空记录）。若样章命名不同，只改 `CONTRACT` 映射并在 PR 说明；样章存在但缺定位器时脚本 FAIL 并给出缺失项，不静默跳过。

## 结果口径

- 浏览器验收：唯一外部网络请求须为 0，页面 `pageerror`/`console.error` 为 0；桌面 1440×960、窄屏 390×844 均须无横向溢出。
- 不读取、不导出、不上传任何真实个人学习记录；旧版个人进度只用合成值验证“不被写入/改写”。
- 教学模型未做实板测量；所有预期值来自独立分压与回差关系，而非样章实现公式。
