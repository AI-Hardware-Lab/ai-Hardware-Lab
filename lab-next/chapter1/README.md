# 第一章　认识元器件

由 [六章目录](../curriculum.md) 和 [#33 的分工](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/33#issuecomment-8254684174) 实现。保留本目录的相对位置，在 Edge 或 Chrome 打开 [index.html](index.html) 即可离线学习七节核心课。访问 `#1` 至 `#7` 可直接定位小节，`#8` 进入验收。此入口与旧版进度、正式下载版、工作台草稿相互独立。

从[六章目录](../directory/index.html#ch1)进入第一章的对照实验。1.1、1.2、1.7 顶部的链接分别打开电阻、电容和 2.6 自动夜灯试学，均可进入仿真工作台。1.3 可跳到二极管专项。关联页在新标签打开，原页的记录与滑块不变。目录版须保留整个项目结构。独立单文件不提供这些跨文件链接。

第一次可先展开「第一次做实验」，再切换「看接线」和「看内部」。慢放会扫描横轴，暂停动画会停下粒子与当前扫描。绿色读左轴，橙色读右轴。先预测，调到 A、B 工况并分别记下读数。猜错可以继续，答完选型题后看依据。两组读数齐全且选型正确才点亮小节。七节和七道复测都通过才算完成。支持重测，重新预测会清除该小节的两次记录。

使用独立的 `PulseLab.chapter1.v1` 浏览器本地键，只存预测、两组标记和选项编号。每次从固定工况重算表格，不写入旧档。浏览器限制本地存储时保留本次页面内进度。关闭前可导出带 BOM 的 UTF-8 CSV。扩展练习与章内计分分开，扩展记录在当前页有效，重载前请单独导出。

| 小节 | 可调实验 | 复核点 |
| --- | --- | --- |
| 1.1 电阻 | 固定电压、固定电流 | 100 Ω 变 200 Ω 时，3 V 下 90 → 45 mW，20 mA 下 40 → 80 mW |
| 1.2 电容 | 充电、放电、掉电保持 | 20 mA 取电 1 ms，40 / 80 µF 的剩余电压为 2.80 / 3.05 V |
| 1.3 二极管 | LED、普通硅管、肖特基 | 3.3 V 串 330 Ω，LED 和肖特基正向分别约 4.50 和 8.93 mA |
| 1.4 三极管 | 改基极电流与集电极负载 | IB = 120 µA，470 Ω 和 1 kΩ 分别限制到约 10.21 和 4.80 mA |
| 1.5 MOS 管 | 栅极充电、栅极放电 | 5 µs 时把高电平从 1.3 V 改到 2.5 V，观察管上损耗变化 |
| 1.6 电感 | 通电储能、关断续流 | 从稳态关断，电感电流由 50 mA 连续衰减，1 ms 约为 13.97 mA |
| 1.7 开关与传感 | 触点消抖、光敏、NTC | 7 ms 后稳定，等待 5 ms，12 ms 才认可按下。两种传感上臂均有半电源参考点 |

## 离线包与测试

在仓库根目录用 Node 24。默认打包只依赖当前文件树。输出用新路径，已有文件不会被覆盖。

```sh
node tests/run.cjs
node lab-next/chapter1/pack.cjs chapter-preview.html
node lab-next/chapter1/browser-check.cjs chapter-preview.html
node lab-next/chapter1/links-ui.cjs
```

本轮的完整体验包另外内嵌 [1.1 回线](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/tree/95d6cc1d483224c15d5f8feb597a59d5435a6f4f/lab-next)、[#52 电容](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/52) 和 [#55 二极管](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/55) 的独立实验。二极管实验使用当前分支的页面。回线与电容扩展使用两个固定的历史版本，生成完整包前请确认本地有对应的 Git 对象。打包器只读取三个 HTML，不切分支、不合并。外部目录链接在打包时移除，专项的本地锚点在所在子页处理。完整包保留 1.1 内的 2.6 延伸入口。工作台需要目录版。运行 `links-ui.cjs` 会用键盘实测七节、验收页和六章目录往返，以及跨页打开三个工作台与二极管专项。

```sh
git cat-file -e 95d6cc1:lab-next/index.html
git cat-file -e c847d5b:lab-next/teaching/capacitor.html
node lab-next/chapter1/pack.cjs chapter-full.html --full
node lab-next/chapter1/browser-check.cjs chapter-full.html --full
```

浏览器测试使用本地 Playwright 与 Edge，在隔离断网环境下测 1366、390、320 像素宽度。`--full` 还会操作三份专项并检查子页导出、跳转和 Esc 返回。图中外形是手绘示意，实际器件以手册的封装视图和极性标记为准。

## 教学模型的边界

- 电阻为理想器件，功率不直接换算成结温。电容用一阶 RC 和恒流放电，ESR 在选型题中另算。二极管沿用原模拟器的分段近似，常规反向截止不含漏电与损坏。
- NPN 按 β = 100 和 VCE 最低 0.20 V 取负载线限幅，临界区是近似。MOS 用 2 nF、500 Ω 的一阶栅压和合成电导 G = 20 × [max(0, VGS − 1.2) / 1.3]² S。忽略米勒平台与温升。模型帮助读图，选型题使用另列的手册条件。
- 电感取线性 100 mH，总串联电阻含绕组与外接电阻，续流二极管用 0.70 V 定压降，电流到零截止。未模拟磁饱和、寄生尖峰和机械延迟。按键使用固定的合成弹跳序列。光敏响应为合成静态曲线，NTC 用固定 B 值。均为虚拟低压教学，无实板数据。

每节手册保留原理参考链接。补充阅读有 [TI 触点消抖](https://www.ti.com/lit/ab/scea094/scea094.pdf)、[Advanced Photonix 光敏电阻](https://www.advancedphotonix.com/media/pages/our-products/light-dependent-resistor-ldr/pdv-p9103/1560a8c26c-1718287434/pdv-p9103.pdf)、[TI MOS 导通损耗](https://www.ti.com/document-viewer/lit/html/SSZTB57/GUID-3B9B977E-6048-4FB6-A8A1-1FF7A7369BBF)。
