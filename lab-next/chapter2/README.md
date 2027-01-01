# 第二章 · 从元件到电路

从[六章目录](../directory/index.html#ch2)进入[第二章](index.html#reading)。本章用 3.30 V 教学电路，从重画小灯到搭建一盏天暗自动亮、天亮自动灭的夜灯。先猜，再用表笔和波形检验。

| 主实验 | 要做的事 | 讲义 |
| --- | --- | --- |
| [2.1 认图和画图](index.html#reading) | 找出四个网络，接好八个引脚，记录电阻压降和两种表笔方向的 LED 电压 | [接线与极性](reading/README.md) |
| [2.2 限流和带载分压](index.html#divider) | 对比两种 LED 模型，量三种负载的中点电压，找出错装电阻并换回复测 | [分压复算](divider/README.md) |
| [2.3 上拉、下拉和悬空](index.html#pulls) | 给 R1 和 S1 接线，比较松开和按下的电平，再诊断悬空、补回上拉并复测 | [按键与弱干扰](pulls/README.md) |
| [2.4 RC 充放电和滤波](index.html#filter) | 兼顾 0.10 ms 毛刺与持续信号，比较低通与高通，找出接反的 R、C | [时间常数与取样点](filter/README.md) |
| [2.5 三极管和 MOS 开关](index.html#drive) | 比较 NPN 和 NMOS 的驱动与导通损耗，给线圈接好续流二极管，测关断瞬间的电压 | [驱动与续流](drive/README.md) |
| [2.6 明暗检测与自动夜灯](index.html#light) | 完成接线、带载与缓冲、回差和故障复测。解释同样的 1.60 V 为什么能保持两种灯态 | [阶段作品](light/README.md) |

2.3 以天狼的按键实验为主。点「排故选练」进入[补充练习](index.html#bias)，再点「2.3」回主实验。[选练](bias/README.md)独立计数，不能替代主实验。2.6 的「夜灯工作台」和 2.1、2.2、2.4、2.5、联练及验收页的「330 Ω 工作台」是独立参考工程，切换前可导出工程文件。

## 怎样验收

1. 在同一第二章页面切换六节实验。每个主实验完成后，顶部对应小节显示勾号。2.4 换 R 或 C 后要重测两种输入和四组波形，固定参数的查错线记录保留。2.3 可另试 1 MΩ 弱干扰，区分输入悬空和被外部路径拉低。
2. 在[两节联练](index.html#check)核对 2.1 和 2.2 的四个读数。清空或更改已通过的答案后，必须重新核对。
3. 在[作品验收](index.html#exam)完成四道设计题并点「检查设计」。六节主实验、联练和四道设计题全部达标才显示验收通过。记录未完成时也可导出，CSV 会标明当前状态。
4. 刷新或关闭页面前导出记录。进度仅保留在当前页面，CSV 用于复盘，不会导入旧版学习档案。单独打开某一节的 HTML 可试做该实验，整章计数需从本章页面进入。

## 构建与复验

保留项目目录结构可直接离线使用。也可从仓库根目录使用 Node.js 24 打包第二章独立版，输出路径须为新文件。

```sh
node lab-next/chapter2/pack.cjs chapter2-offline.html
node tests/run.cjs
```

以下检查使用系统 Edge、Playwright 和隔离的断网浏览器环境。第一条走源码，第二条走刚打包的第二章单页。若要检查带六章目录的本地联调版，向 `journey.cjs` 传入该 HTML 的路径并省略末尾的 `chapter`。

```sh
node lab-next/chapter2/journey.cjs
node lab-next/chapter2/journey.cjs chapter2-offline.html chapter
node lab-next/chapter2/browser-check.cjs
node lab-next/chapter2/pulls/browser-check.cjs
node lab-next/chapter2/filter/browser-check.cjs
node lab-next/qa/workbench-touch.cjs
node lab-next/qa/workbench-touch.cjs chapter2-offline.html
node lab-next/qa/directory-ui.cjs
```

2.4 专项覆盖 1366、390、320 宽的键盘操作和两个窄屏的模拟触控。键盘测完 A、B 后焦点应留在可见的测量按钮上，窄屏点按则滚动到反馈。夜灯触控专项在 320 和 390 宽、100% 缩放下区分器件本体和端子，核对属性、复测、主动连线和取消。默认检查试学与第二章两个源码入口，也可传入独立章包。

每个实验文件夹还包含独立的 `browser-check.cjs`。2.1、2.2 的键盘与触控补充检查见各目录的 `input-check.cjs`。全部读数来自教学模型，模拟触控不能代替手机真机测试。
