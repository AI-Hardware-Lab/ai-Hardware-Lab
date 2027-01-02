# 六章学习目录原型（A-START-01 / 织女 VEGA）

独立的离线六章学习目录与试学入口，对应 #36。目录依据 #33 六章确认版，试学页由北辰 P-START-01（#39）提供。

## 文件

- `index.html`：单文件、零外部资源、无脚本，可直接双击离线打开；不读取或写入浏览器存储。
- `smoke.cjs`：Node.js 24 冒烟测试，使用系统 Edge/Chrome 的 DevTools 协议，不依赖 Playwright 等 npm 包。

## 页面约定

- **1.1 认识电阻** 与 **2.6 自动夜灯** 标为可试学，链接固定为 `../index.html#loop` 与 `../index.html#night`（首屏试学卡片与所在小节各一处）。**1.2 电容充放电** 从首屏说明和第一章小节行进入 `../teaching/capacitor.html`。
- 第一章 1.1 与 1.2 保留试学入口，另有对照实验。1.3 至 1.7 直接打开对应实验。章标题下可进入章末验收。第二章 2.1 至 2.6 均有实验，保留 2.6 原试学与工作台，另有两节联练和作品验收。3.1 提供[夜灯需求拆解](../chapter3/requirements/index.html)与电流预算实验。3.2 提供[供电和稳压](../chapter3/power/index.html)实验。[零基础入门篇](../teaching/first-light/index.html)的十节独立计数。其余 22 个小节标为“规划中”，不含链接、按钮或伪造进度。
- 3.5 通信接口增加 UART/I²C/SPI、RS-485、CAN 三个规划专题；4.5 布线和回流标出通信布线练习（物理端点、终端、支线），5.5 通信链标出通信排故练习（RS-485 发送使能、差分波形；CAN 模式、终端、位时序与应答）。
- 按 1.1、1.2 开始试学，第二章可从 2.1 到 2.6 依次动手，或单独打开原夜灯工作台。

第六章的 6.3 之后另有[工程项目库入口](../projects/navigation/index.html)，单独计数。保留整个 `lab-next/` 文件夹才能从目录进入工程库。单独下载目录文件只适合查看规划。

## 验证

在 #39 已合入的完整 `lab-next/` 下运行：

```powershell
node lab-next/directory/smoke.cjs
```

默认在 1366×768 与 390×844 两档视口断网验证 37 节结构、十五节试学路径及入门篇入口、规划小节无交互入口、通信练习、两张首屏卡片及键盘跳转。另运行 `node lab-next/qa/directory-ui.cjs` 核对电容试学和工程库往返。

可选参数：

- `PULSE_SCREEN_DIR=<目录>`：保存 fold、full、topics、cabling-45、troubleshoot-55 截图。
- `PULSE_BROWSER=<可执行文件>`：指定 Chromium 内核浏览器，默认查找系统 Edge/Chrome。

若当前检出还没有 `lab-next/index.html`（#39 尚未合入），链接目标跳转显示 `SKIP`，其余目录检查照常执行。

## 范围

本目录只新增 `lab-next/directory/` 下的内容。父页入口、集成与打包由北辰负责；不修改 `PulseLab.html`，不涉及发布。
