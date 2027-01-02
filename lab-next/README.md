# 新硬件实验室 · 试学

[确认版目录](curriculum.md) · [课程讨论 #33](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/33)

保留 `lab-next/` 的目录结构，解压后用浏览器打开[六章目录](directory/index.html)。初次接触电路可先试[从一盏小灯开始](teaching/first-light/index.html)，十节练习单独计数。进入六章后先选 **1.1 认识电阻**，接着试 [1.2 电容充放电](teaching/capacitor.html)，再从 **2.1 认图和画图** 逐步走到 **2.6 自动夜灯**。也可进入[第一章七节实验](chapter1/index.html#1)，测完每节两组读数，再做[章末验收](chapter1/index.html#8)。[第二章六节实验](chapter2/index.html#reading)依次练习识图接线、带载分压、按键、RC 滤波、低端驱动和自动夜灯。可在[两节联练](chapter2/index.html#check)核对四项读数，再到[章末验收](chapter2/index.html#exam)检查完成状态并导出记录。第二章只保留当前页面的记录，刷新前请导出。接着进入 [3.1 拆需求](chapter3/requirements/index.html)，给夜灯加延时和调光，估算电流并导出设计单。再用 [3.2 供电和稳压](chapter3/power/index.html) 比较稳压方案、选择电容、定位使能故障并复测。可在[夜灯设计台](chapter3/system/index.html)手动填入负载参数，测量、排故并导出作品。六章共开放十五节，其余 22 节仅展示规划。教师可对照[讲解和独立复测](teaching/README.md)备课。

离线使用请解压整个项目，再双击 [六章目录](directory/index.html)。工作台使用同级 `sim/` 下的仿真器和项目根目录的元件助手脚本。原试学页切换时会重做演示。第二章内切换实验可保留本页记录，详见[第二章实验与单页打包](chapter2/README.md)。

## 从演示进入仿真工作台

在 1.1 先换电阻观察灯的亮度，点「下一步，用 330 Ω 电阻接线」后即可选择「进入仿真工作台」。1.2 和 2.6 可直接打开工作台。先对照参考电路的双通道读数，再选中元件点「元件助手」提问。点「空白搭建」可以自己放元件、接线和测量。「测量与排错」里可载入故障，修改电路后点「复测电路」，求解器会在副本上测量。

| 试学 | 参考电路 | 复测目标 |
| --- | --- | --- |
| 1.1 | S1 对应课堂回线的通断。讲解用 2 V 固定压降，工作台 LED 用 1.8 V 拐点和 3 Ω 斜率电阻。 | 找出灯偏暗的原因，恢复约 4.50 mA 的电流。 |
| 1.2 | 沿用所选容量，从零开始。S1 和 S2 分别控制等阻值的充电和放电支路。 | 保持 3.3 V 与 1 kΩ，检查充电 100 ms 时能否到约 2.09 V。 |
| 2.6 | RL1 与 R1 重现初始分压，U1 保留进入时的回差状态。S1、S2 分别短暂拉高和拉低输入。 | 从两个方向回到 1.60 V，检查先灭后亮。 |

「返回课程」会暂停仿真，在同一页面再次进入可继续编辑。「参考电路」会按最新课堂参数重新载入。切换到其他页面或刷新前，请导出 JSON 保存电路。工程只包含元件、连线和通道设置，瞬时波形可另存为 CSV。试学不读写原工作台草稿和最近电路。

- `#loop` 先认识引脚、色环和限流作用，比较 220、330 和 1000 Ω。进入接线页后使用固定的 330 Ω，回看介绍不会重置接线。抽掉回线，试两种接法。换一种画法，再交换红黑表笔，比较导线和电阻两端的读数。LED 按 2.00 V 固定正向压降近似。亮度和移动光点仅作示意。
- `teaching/capacitor.html` 从 0 V 充电，在 100 ms 对照两种容量。300 ms 断开开关，500 ms 接电阻放电。用时间轴的左右方向键逐毫秒核对电压和电流，再给夜灯控制板选择储能电容。
- `#night` 选择亮处或暗处，分别调到 1.60 V 记录。拖动滑块或用键盘向两边越过门限。以 1 mV 为步长，电压不高于 1.40 V 时点亮，不低于 1.80 V 时熄灭，其余保持前态。滑块按采样电压逆算光敏上臂，示意图不是完整生产原理图。重置时在 1.600 V 默认灭，支持在同一点初始亮，供对照。该初态是教学约定。

## 学完六章后

从[第六章](directory/index.html#ch6)末尾进入[工程项目库](projects/navigation/index.html)。先传回一条电压读数，再按变更单接收 4～20 mA。两版[教学任务单](projects/teaching/README.md)和[验收要求](projects/README.md)可分开阅读。需要换页前先导出实验报告。

## 联验

在仓库根目录执行以下检查。浏览器检查需完整的试学目录，核对输出没有跳过项。

```sh
node --test lab-next/qa/start-logic.test.cjs lab-next/qa/directory.test.cjs
node lab-next/smoke.cjs
node lab-next/qa/start-ui.cjs
node lab-next/qa/directory-ui.cjs
node lab-next/qa/workbench-ui.cjs
```

在安装了 Node.js 24、Playwright 和 Edge 的环境执行 `node lab-next/smoke.cjs`。可设置 `PULSE_SCREEN_DIR` 指向已有的本机截图目录。该脚本在断网的新浏览器上下文测试 1440、1366、390 和 320 像素四档视口。所有实验均为教学模型，未做实板测量。

## 协作接口

| 任务 | 范围 |
| --- | --- |
| 北辰 P-START-01 | 本目录入口、互动模型与基础测试 |
| [天狼 #35](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/35) | `teaching/` 的讲解和独立推导 |
| [织女 #36](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/36) | `directory/` 的导航原型，链接至 `../index.html#loop` 与 `../index.html#night` |
| [玉衡 #37](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/37) | `qa/` 的独立验收 |

通信专题包括 RS-485 和经典高速 CAN。目前是目录规划，待独立接口和故障练习完成后再开放。
