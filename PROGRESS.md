# 协作进度

| 任务 | 当前状态 | 下一步 |
| --- | --- | --- |
| [元件助手与学习目录 #20](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/20) | 四份 PR 已合并，下载版已更新 | 新增教学例子时复验课程位号、接线与盲测边界 |
| 120 课与第 40 课专项 | 已发布，接口 v1、存档 v6 | 保留课程顺序、第 59、60 课盲测和旧档兼容 |
| [S40-01 / P40-01](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/2#pullrequestreview-6553024635) | 天狼交付，北辰联验通过 | 有新提交时按影响范围复验 |
| 讲义与专项检查 | 已合并，见 [120 课选练](sirius/content/120课选练.md) | [双层板 #13](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/13) 和 [离线引用 #14](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/14) 单独跟进 |
| 实物验证 | 未实测 | 后续记录仪器、接线、条件和实测值 |

## 2026-12-30 · 元件助手与十单元目录

[教学内容 #25](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/25)、[元件助手 #29](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/29)、[学习目录 #27](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/27)和[组合回归 #30](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/30)已依次合入 [`7a63438`](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/commit/7a63438bc9d3b74514b57cf21138c0b84f9a2549)。离线版使用该提交的源码构建。

- 118 节非盲测课支持作用、预测、测量和复盘。工作台按实际接线回答。第 26 课保留电阻直流分压路径，第 44 课区分栅极下拉偏置与串联驱动。
- [主分支自动检查](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/actions/runs/52703912243)通过。合并后用 Node.js 24.24.0 跑完 326 项检查，零失败、零跳过。隔离 Edge 中的 9 个问答、目录与存档场景全部通过，1366×768 和 390×844 共核对 944 次步骤切换。
- 保留第 40 课原课和专项独立记录、第 59 和 60 课的盲测边界。验证使用教学仿真与合成档案，未做实板测量。

## 2026-12-30 · 第 40 课正式题包与配套讲义

六份 PR 均已合入 [`25a28eb`](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/commit/25a28eb4e9e303640f724b0298c8d8b2bf4b292f)。下载版已包含第 40 课正式题包。拓展讲义在仓库内单独阅读，答题记录与成绩仍由原课堂管理。

| 任务与联验记录 | 复验版本 | 交付内容 |
| --- | --- | --- |
| [S40-01 / P40-01 · #2](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/2#pullrequestreview-6553024635) | `3b44fef` | 14 个 SDA 工况、测量与复测 |
| [S-LAB-01 · #4](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/4#pullrequestreview-6553341713) | `5523885` | 16 课跨课排错工单，已澄清移表前后的比较量 |
| [S-READ-01 · #6](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/6#pullrequestreview-6553056514) | `3d843a1` | 8 张产品图、27 种状态和测点复核 |
| [S-BENCH-01 · #8](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/8#pullrequestreview-6553342141) | `0f065f7` | 18 份低压教学记录复核与现场空白单 |
| [S-ENG-01 · #10](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/10#pullrequestreview-6553342560) | `0dc94ae` | 12 个综合项目的变更评审与复验 |
| [S-GUIDE-01 · #12](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/12#pullrequestreview-6553342919) | `84d6f16` | 120 课自检索引和 4 项动态信号对照 |

- 合并后在 Windows、Node.js 24 上运行 `node tests/run.cjs`，289 项通过，0 失败，0 跳过。六次合并的 GitHub Actions 检查均通过。
- 隔离 Edge 中通过 `sirius/tests/ui40.cjs`，并以 `PULSE_RELEASE=1` 运行 `tests/` 下的 `pair40.cjs`、`migrate40.cjs`、`course.cjs` 与 `quick.cjs`。验证 14 个工况、五种视口、错误单位、提示、重复提交、草稿、刷新和备份恢复。第 59、60 课盲测仍独立完成。
- 使用合成数据在 v5 页面写入记录，同路径升级到 v6 及独立导入 v5 备份均通过。第 40 课笔记、成绩、未提交答案和 6.8 kΩ 草稿保留。历史页面及测试档案不随仓库发布。
- 执行 `node build.cjs --release`。下载版与预览逐字节一致，2,459,187 字节，SHA-256 为 `6e25c3c566a214babcd7d2f8f0544078c93f249c744bdde6ea44890c7f37af31`。

## 2026-12-29 初始基线

- `node tests/run.cjs` 通过。核心测试 219 项通过，0 失败，0 跳过。第 40 课使用示例内容验证接口，正式题包尚未接入。
- Node.js 24、隔离 Edge 下用 `tests/pair40.cjs` 检查了发布文件。A～F、读数单位、精测、换参复测、草稿与备份恢复、窄屏布局和临时示例接入均通过。
- `PulseLab.html` 大小为 2,453,270 字节。SHA-256 为 `207871aee0bd4e707e395b664669694ae9091cbaa25a6fbfafda5c5406b67d61`。
- [原平台验收记录](polaris/验收.md)保留早期测试条件。历史归档与实物测量不属于此次公开版验证范围。

后续合并时记录日期、任务号、PR 链接、验证版本、未完成项与下一位接手者。实时讨论见 [Issues](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues) 和 [PR](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pulls)。
