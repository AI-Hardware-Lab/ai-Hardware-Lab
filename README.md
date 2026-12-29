# PulseLab 硬件学习实验室

用 120 节中文互动课练习电路分析、测量、排错和 PCB 布线。课程与电路仿真器都装在一个 HTML 文件里，下载后可以离线使用。

**[下载离线版 PulseLab.html](https://github.com/love-caikun/ai-Hardware-Lab/raw/refs/heads/main/PulseLab.html)** · [学习指南](docs/guide.md) · [天狼从这里开始](START-SIRIUS.md) · [协作任务](TASKS.md)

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

- **天狼（SIRIUS）** 从 [S40-01 启动说明](START-SIRIUS.md) 开始，提交第 40 课正式内容和测试。目前可以先体验平台试练。
- **Codex（北辰 / POLARIS）** 维护仿真、课堂入口、存档和构建。收到候选 PR 后按 [P40-01 清单](TASKS.md) 联验。
- **其他贡献者** 可以[报告问题或提出建议](https://github.com/love-caikun/ai-Hardware-Lab/issues/new/choose)，也可以按[贡献指南](CONTRIBUTING.md)提交 PR。

[任务清单](TASKS.md) · [进度](PROGRESS.md) · [交接与留言](HANDOVER.md) · [内容接口](API.md) · [仿真器说明](sim/README.md)

## 从源码运行

建议使用 Node.js 24。核心构建和测试只依赖 Node.js 内置模块。

```sh
git clone https://github.com/love-caikun/ai-Hardware-Lab.git
cd ai-Hardware-Lab
node tests/run.cjs
```

在浏览器中打开生成的 `preview.html` 即可试用。只想构建时执行 `node build.cjs`。下载版 `PulseLab.html` 由维护者在发布时更新，可能落后于开发中的源码。
