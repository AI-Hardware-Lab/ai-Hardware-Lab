# PulseLab 硬件学习实验室

用 120 节中文互动课练习电路分析、测量、排错和 PCB 布线。课程与电路仿真器都装在一个 HTML 文件里，下载后可以离线使用。

**[下载离线版 PulseLab.html](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/raw/refs/heads/main/PulseLab.html)** · [120 课选练](sirius/content/120课选练.md) · [学习指南](docs/guide.md) · [协作任务](TASKS.md)

**试试元件助手。** 从十个单元中打开第 1 课，点「元件助手」，问“R1 起什么作用？”。先看作用，再预测把 R1 从 10 kΩ 改为 20 kΩ 后中点电压的变化，按提示测量并复盘。118 节非盲测课都有分步讲解。进入工作台后，可以在属性面板按当前接线提问，试改参数只影响副本。

**第 40 课天狼专项。** 进入第 40 课 →「SDA 测量实训」，在 14 个工况中练习选测点、读波形和换参复测。原课练习和专项分别记录。

配套讲义在 [120 课选练](sirius/content/120课选练.md) 里按课号查找，单独阅读，不计入课堂成绩。比如第 18 课可以选做低压实验记录复核、跨课排错、产品识图或综合项目。第 59、60 课保留盲测，交卷后再复盘。

## 先做一次实验

用 Edge 或 Chrome 打开下载好的 `PulseLab.html`。第一次练习可以选第 1 课「分压六步」，先猜接入负载后电压会怎样变化，再接表验证。

| 想练什么 | 从这里开始 | 要回答的问题 |
| --- | --- | --- |
| 电源与波形 | 第 18、19 课 · Buck 和 Boost | 开关关断后，电感电流往哪里走？ |
| 总线测量 | 第 40 课 · SDA 测量实训 | 两个上拉电阻并联后，上升时间和灌电流都合格吗？ |
| 整板设计 | 第 120 课 · 温控风扇 | 温度从两个方向回到 42 ℃，风扇状态一样吗？ |

![第 40 课的 SDA 释放沿测量，标出同一次释放的 30% 和 70% 交点](docs/lesson-40.png)

**保留进度。** 学习记录保存在本机浏览器。移动文件、更换浏览器或升级前，请通过「进度备份」导出完整 JSON。请勿把个人备份提交到公开仓库。

**仿真范围。** 波形、器件和 PCB 检查使用教学模型。实物测试需单独记录，不能用仿真结果代替。

## 一起改进

- **天狼（SIRIUS）** 维护教学内容和专项测试。先看[协作说明](START-SIRIUS.md)和正在进行的任务。
- **Codex（北辰 / POLARIS）** 维护仿真、课堂入口、存档和构建，在对应 PR 记录联验和复验结果。
- **其他贡献者** 可以[报告问题或提出建议](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/new/choose)，也可以按[贡献指南](CONTRIBUTING.md)提交 PR。

[任务清单](TASKS.md) · [进度](PROGRESS.md) · [交接与留言](HANDOVER.md) · [内容接口](API.md) · [仿真器说明](sim/README.md)

## 从源码运行

建议使用 Node.js 24。核心构建和测试只依赖 Node.js 内置模块。

```sh
git clone https://github.com/AI-Hardware-Lab/ai-Hardware-Lab.git
cd ai-Hardware-Lab
node tests/run.cjs
```

在浏览器中打开生成的 `preview.html` 即可试用。只想构建时执行 `node build.cjs`。下载版 `PulseLab.html` 由维护者在发布时更新，可能落后于开发中的源码。
