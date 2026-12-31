# 新硬件实验室 · 试学

[确认版目录](curriculum.md) · [课程讨论 #33](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/33)

保留 `lab-next/` 的目录结构，解压后用浏览器打开[六章目录](directory/index.html)。先选 **1.1 接回回线**，接着试 [1.2 电容充放电](teaching/capacitor.html)，再做 **2.6 自动夜灯**。三节顶部都能返回目录，另 34 节仅展示规划。教师可对照[讲解和独立复测](teaching/README.md)备课。

离线试学请一并保留 [index.html](index.html)、[directory/index.html](directory/index.html) 和 [teaching/capacitor.html](teaching/capacitor.html)。切换小节会重做目标实验，请先记下读数。试学不读取旧档，也不保存进度。

- `#loop` 先抽掉回线，试两种接法。换一种画法，看能否找到相同的两个端点。把红黑表笔交换，比较导线和电阻两端的读数。LED 按 2.00 V 固定正向压降近似。移动光点仅示意约定电流方向。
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
