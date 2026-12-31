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

## 按版本下载和回退

- 在 [Releases](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/releases) 选择正式标签。首个版本发布前请使用页首的主分支离线版。名称以 `-rc.N` 结尾的版本仅供试用。
- 可以直接取附件 `PulseLab.html`，也可以下载 `PulseLab-<标签>.zip`，完整解压后打开同名网页。ZIP 的 `README.txt` 记录版本、源码提交和网页校验值。GitHub 自动生成的源码归档另列。
- 用 `Get-FileHash -Algorithm SHA256 .\PulseLab.html` 或 `sha256sum PulseLab.html` 核对同一 Release 下的 `SHA256SUMS.txt`。对 ZIP 也应核对对应的一行。断网打开网页，进入第 1 课，向元件助手提问“R1 起什么作用”，再切换到第 120 课。
- 回退前先保留当前网页并通过「进度备份」导出 JSON。到上一正式版下载附件，在新目录校验后打开。不同版本的存档兼容性需要单独验证，先保留原备份。首个正式版没有上一版。
- 当前正式附件只有已验收的 120 课，六章目录、试学与工程项目库单独维护。仿真不代表实板验证。

## 维护者发布

在干净工作目录检出已经复验且在 `main` 历史中的提交。先运行 `node tests/run.cjs` 和 `node build.cjs`。如果 `preview.html` 与已提交的 `PulseLab.html` 不一致，停止打标签。按[贡献指南](CONTRIBUTING.md)复验最新版、构建并提交下载版，通过合入检查后再选发布提交。

以下命令仅演练，不创建标签，不读写线上 Release。需要 Node.js 24 和本机 Edge 或 Chrome，首次安装锁定的浏览器驱动需要联网。Windows 默认使用 Edge，Linux 默认使用 Chrome，可通过环境变量 `PULSE_CHANNEL` 选择。

```sh
npm ci --prefix tools/release --ignore-scripts --no-audit --no-fund
node tests/run.cjs
node build.cjs
node tools/release/offline.cjs --rehearse
```

真正发布时，检查 `git status --short` 为空，用 `git rev-parse HEAD` 确认提交。在该提交运行 `git tag -a v1.0.0 -m "PulseLab v1.0.0"`，再用 `git push origin refs/tags/v1.0.0` 只推这一个新标签。示例号须替换为本次未使用的版本。正式标签用 `vX.Y.Z`，预发布用 `vX.Y.Z-rc.N`，N 从 1 开始。普通分支与 PR 不发布。

[发布工作流](.github/workflows/release.yml)先只读运行全量测试并重建网页，在空目录解压、断网验证两个下载入口。只有以上检查通过，才由独立的写入作业从同一提交重新生成附件并核对清单指纹。草稿附件回读一致后才公开。更新日志以最近发布且源码可达的更低正式版本为基线，首次单独说明。

**恢复失败的发布**

1. 从 [Actions](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/actions/workflows/release.yml) 打开对应运行，先看失败步骤。检查失败不会进入发布作业。网络或运行器问题可重新运行原工作流，无需重推标签。
2. 同一标签重跑只补齐本流程生成的匹配草稿中缺少的附件。校验不符、残缺的同名附件、来源不明的草稿或标签变动会使流程停止。维护者应先核实标签与草稿，保留证据，再人工处理损坏的草稿附件。源码需要修改时，用新提交和新版本号，禁止覆盖公开版本或移动标签。
3. 公开后从 Releases 页面和 [公开 API](https://api.github.com/repos/AI-Hardware-Lab/ai-Hardware-Lab/releases) 核对标签、预发布标记及三个附件。下载、校验、解压并断网试用，确认上一版仍可取回。已公开标签重跑仅校验。若公开版本有问题，先回退，再以新版本修正。
