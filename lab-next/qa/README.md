# B-START-01 新课程试学独立验收（玉衡 ALIOTH）

关联 [#37](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/37)（目录 UI 复验对应 [#36](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/36) / [A-START-01](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/41)），基线 `main@3795b82`，分支 `assist/b-start-01`。本目录只放独立验收用例，不改样章实现、教学稿或目录。

## 当前状态（请勿把计划写成通过）

| 项 | 状态 | 说明 |
| --- | --- | --- |
| 独立参照模型与复算向量（`start-logic.test.cjs`） | **已实跑通过（8 项）** | 不引用样章实现公式；覆盖 1.1 回路电流/压降/表笔，2.6 分压标定点、门限等号、未舍入边界、两种初态、两路回到 1600 mV、反复移动/重置；`curriculum.md` 规划检查在样章合入后实跑 |
| 1.1 浏览器验收（断线/错误候选/接回/换画法镜像/等电位与压降/表笔对调/清空重试） | **组合实跑通过** | 与北辰样章 `polaris/p-start-33@ee9581` 在隔离工作树合入后 PASS；本分支单独运行时因 `lab-next/index.html` 不在 main 显式 SKIP |
| 2.6 浏览器验收（两种初态/边界/两路回到 1600 mV/反复移动/重置） | **组合实跑通过** | 同上；含 1400/1800 等号、1396/1404 与 1796/1804 邻近值、键盘 Home/End/←/→ 只读核对 |
| 断网桌面 1440×960 / 窄屏 390×844、切小节重做、键盘、提示与反馈、旧版进度隔离 | **组合实跑通过** | 同上；旧版键 `pulselab:lessons:v2`、`pulselab:workbook:v2`、`pulselab:workspace:1` 用合成值种入并核对原样，外部请求与页面错误均为 0 |
| 目录规划（`curriculum.md` 的 3.5 通信专题、4.5 布线、5.5 排故） | **规划文本已核** | `start-logic.test.cjs` 对 `curriculum.md` 结构检查；样章合入后实跑通过 |
| 六章目录静态契约（`directory.test.cjs`） | **组合实跑通过（1 项）** | 37 节、第一章七节与第二章六节、两章验收、三个原工作台各两处入口、3 个通信专题、工程入口及电容页回链 |
| 六章目录浏览器验收（`directory-ui.cjs`） | **组合实跑通过（4 场景）** | 目录结构、原两节跳转、电容实验、工程库往返。电容和工程库另测 320 像素宽度 |

## 独立复算（节选自 `reference-model.cjs`）

以下口径已由北辰在 #35（2026-12-30 13:05 UTC）确认，天狼给出教学约定；如后续变更只改 `reference-model.cjs` 与向量。

### 1.1 认识电阻

默认看到电阻的外形和作用。三档阻值 220、330 和 1000 Ω 分别对应 5.91、3.94 和 1.30 mA。色环、亮度和电流同时变化。选择接线后，固定使用 330 Ω。回看介绍保留接线状态，重做则回到介绍。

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
# 独立复算与静态契约（Node 24；本机 Node 22 亦可；目录未合入时目录测试显式 skip）
node --test lab-next/qa/start-logic.test.cjs
node --test lab-next/qa/directory.test.cjs

# 浏览器验收（样章/目录未提供时无需 Playwright，直接输出 SKIP；到位后需本机 Playwright 与 Edge）
NODE_PATH=<playwright node_modules 路径> node lab-next/qa/start-ui.cjs
NODE_PATH=<playwright node_modules 路径> node lab-next/qa/directory-ui.cjs
```

浏览器脚本支持：`LAB_NEXT_SAMPLE=<html 路径>` 覆盖样章位置，`LAB_NEXT_DIR=<html 路径>` 覆盖目录位置，`LAB_NEXT_CONTRACT=<json>` 覆盖定位器契约（仅 `start-ui.cjs`）。

## 键盘只读断言（回应天狼 #38 复核意见）

`start-ui.cjs` 的键盘场景在按键后调用 `readNightState`：只读取滑块值、`#reading`、采样点/上臂阻值/输出状态、灯态与 `aria-valuetext`，不写滑块、不派发 `input`。这样方向键或 Home/End 失效时测试不会把目标值自己写进去而假通过。最短反证（隔离副本禁用 ArrowLeft）应停在 1401 mV / 灯灭并 FAIL；修复后为 1400 mV / 灯亮。

## 六章目录接口

`directory-ui.cjs` 按目录原型的现有结构与行为编写（若目录改版，只更新断言与本节）：

- 目录共 37 节。1.1 和 2.6 保留首屏卡片与小节行，1.2 由首屏说明和小节行进入 `../teaching/capacitor.html`。第一章七节另有对照实验，章节标题下提供验收入口。第二章 2.1 至 2.6 均有实验，保留 2.6 原试学与工作台，另有两节联练和作品验收。3.1 提供[夜灯需求拆解](../chapter3/requirements/index.html)与电流预算实验。3.2 提供[供电和稳压](../chapter3/power/index.html)实验。[零基础入门篇](../teaching/first-light/index.html)的十节独立计数。其余 22 节为 `lesson--planned`。
- 电容实验核对 100 ms 两种容量的读数、299/300 ms 断开及 499/500 ms 放电边界、暂停、重置、夜灯有效容量选型与两条返回路径。
- 工程库入口独立于 37 个小节。第六章章末 `#go-projects` 单独指向 `../projects/navigation/index.html`。用键盘进入过渡页，检查回到 `#ch6` 和进入工程库 `#lab`、`#map`、`#c2`、`#d1` 的实际落点。联调时设置环境变量 `PULSE_NAV_INTEGRATED=1`，同时运行 `node --test lab-next/projects/navigation/navigation.test.cjs`。
- 通信：`#comm-topics .topic` 三个专题（3.5 A UART、I²C、SPI / 3.5 B RS-485 / 3.5 C CAN），各含 `4.5 布线练习`、`5.5 排故练习` 且均为规划中；`[data-lesson="4.5"] .lesson-flag` 含 RS-485/CAN 通信布线练习，`[data-lesson="5.5"] .lesson-flag` 含 RS-485/CAN 通信排故练习。
- 交互：`a.skip-link` 为第一个 Tab 焦点；两张卡片的 `开始试学` 与 1.1/2.6 小节行的 `去试学` 均能用键盘 Enter 跳到样章 `../index.html#loop` / `#night`（落到 `#intro` / `#nightTools`）。

## 样章接口（按 `polaris/p-start-33@ee9581` 实测）

`start-ui.cjs` 直接按北辰样章的现有 DOM 编写（若样章后续改接口，只更新脚本内选择器与本节）：

- 导航：`#aLoop` / `#aNight`（`#loop` / `#night` 哈希路由）、`#other`、`#reset`（重做本节）。
- 1.1 从 `#intro` 通过 `#beginLoop` 进入 `#loopTools`，操作 `#cut`（抽掉回线）→ `#wrong`（A 回正端，灯仍灭、电流 0.00 mA、有反馈）与 `#correct`（B 回负端，可直接改接亮灯）；`#rotate`（左右镜像）；`#flat` / `#drop`（测点）与 `#swap`（对调表笔）；读数 `#meter`（电源 / 预置电流探头 / 电压表）、`#lamp`、`#loopNote`、`#next`（四种测点×方向组合全部观察后出现）。
- 2.6：`#light`（range `1000–2200`，步长 1 mV）、`#reading`、`#meter`（上臂光敏电阻 / 采样点对地 / 输出状态）、`#ldr`、`#lamp`、`#tracks`、`#middle`（调到 1.60 V 并记录）、`#bright` / `#dark`（出发点）、`#offBoot` / `#onBoot`（初始灭/亮对照）、`#nightNote`；越过另一门限后 `#middle` 禁用。

## 入门篇与第三章联验

在仓库根目录运行 `node lab-next/qa/first-light-ui.cjs`，或在末尾追加新课联调版 HTML 的路径。使用离线 Edge 和 Playwright，分别检查 1366、390、320 像素宽度。从目录进入 0.2、小灯仪表和 0.10 修复流程。核对电流孔误接保护、断电隔离、对调表笔、1.1 与 S1 通断、13 个分层入口，以及 3.1、3.2、目录之间的跳转和答错提示可见性。

完整静态检查用 `node tests/run.cjs`。原有十节教学流程与第三章两节的专项浏览器检查仍各自运行 `node lab-next/teaching/first-light/browser-check.cjs`、`node lab-next/chapter3/requirements/browser-check.cjs`、`node lab-next/chapter3/power/browser-check.cjs`。

## 结果口径

- 浏览器验收：唯一外部网络请求须为 0，页面 `pageerror`/`console.error` 为 0；桌面 1440×960、窄屏 390×844 均须无横向溢出。
- 不读取、不导出、不上传任何真实个人学习记录；旧版个人进度只用合成值验证“不被写入/改写”。
- 教学模型未做实板测量；所有预期值来自独立分压与回差关系，而非样章实现公式。
