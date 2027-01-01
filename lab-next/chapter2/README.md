# 第二章 · 从元件到电路

用 Edge 或 Chrome 打开[本章入口](index.html#reading)。完整解压项目后可离线使用。单独保存 [2.1](reading/index.html) 或 [2.2](divider/index.html) 也能练习对应内容。联练、跨节切换与仿真工作台需从本章入口进入。

1. [认图和画图](index.html#reading)　找出四个网络，接好八个引脚。红黑表笔交换后，电压数值的符号应改变。
2. [限流和带载分压](index.html#divider)　先对照 330 Ω 时的估算与仿真电流，再用两点电压判断错装的负载并复测。
3. [两节联练](index.html#check)　用两张图复核四项读数。小灯工作台复用 1.1 的参考电路，初始开关闭合。两个实验的接线与参数不会写入这个工作台。若改过参考工程，点「参考电路」恢复。联练记录仅保留在当前页面，不计入整章成绩。
4. [自动夜灯](../index.html#night)　可独立试做。2.3 至 2.5 仍在开发计划中。

## 复验

从仓库根目录运行 `node tests/run.cjs`。目录、2.1 接线组合、2.2 数值模型和联练复算随主回归执行。浏览器检查另需 Playwright 与 Edge。

```sh
node lab-next/chapter2/reading/input-check.cjs
node lab-next/chapter2/reading/browser-check.cjs
node lab-next/chapter2/divider/input-check.cjs
node lab-next/chapter2/divider/browser-check.cjs
node lab-next/chapter2/browser-check.cjs
```

最后一项从六章目录进入，核对 1366、390、320 像素下的切换、工作台复测、错误提示和重置。可传入包含本章入口的联调 HTML 路径复跑。浏览器使用独立上下文并断网，窄屏触摸为模拟输入。所有电路读数均为教学仿真。
