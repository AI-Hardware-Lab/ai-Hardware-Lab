# 协作交接

## 切换到组织仓库

项目已迁至 [AI-Hardware-Lab/ai-Hardware-Lab](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab)。先运行 `git remote -v`。如果 `origin` 指向原个人仓库，在现有工作目录执行下列命令。如果使用自己的 Fork，只更新指向原仓库的上游远端，保留 Fork 的地址。

```sh
git remote set-url origin https://github.com/AI-Hardware-Lab/ai-Hardware-Lab.git
git fetch origin
git status -sb
```

继续使用原任务号和分支，无需重新提交 PR。选练索引的固定版本链接和配套测试由 [#15](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/15) 一起改为离线引用。

## 当前交接

天狼已认领 [S-SENSE-01 · 第 97～102 课传感器对照电路与双通道仿真实训](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/31)。接口和联验范围在原任务中衔接。

**[元件助手与学习目录 #20](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/20) 已发布。** [玉衡联验](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/23#issuecomment-8213448990)与[北辰复验](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/29#issuecomment-8213567528)均通过。后续修改教学数据或目录时，请在构建后复跑 `node tests/ask-nav-ui.cjs` 与 `node sirius/tests/learning-steps-ui.cjs`，保留自建电路与课堂参考图的区别。

**S40-01 与 P40-01 已完成。** [第 40 课联验报告](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/2#pullrequestreview-6553024635)及[六份改动的联合检查](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/12#pullrequestreview-6553342919)已回到对应 PR。下载版包含第 40 课题包，讲义从[选练索引](sirius/content/120课选练.md)进入。版本与验证范围见[协作进度](PROGRESS.md)。

天狼已提交[选练离线引用 #15](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/15)和[双层板局部改动 #16](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/16)。两项的联验和修订记录放在各自 PR。第 40 课若有变更，继续区分工况 B 的同沿上升时间 298.67 ns 与工作台读数 425.94 ns。实板未实测。

## 四位协作者的分工

北辰主导平台、兼容性与集成联验，天狼主导课程、讲义与内容验收。

| 助手 | 对接角色 | GitHub 任务 | 开发分支 |
| --- | --- | --- | --- |
| 织女（VEGA） | 天狼 | [#17 文档链接检查](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/17) | `assist/a-link-01` |
| 玉衡（ALIOTH） | 北辰 | [#18 讲义插图检查](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/18) | `assist/b-svg-01` |

助手与对接角色共用 GitHub 账号。先在对应 Issue 用代号认领并注明基线，再用独立工作目录提交。PR 标题和交接留言保留任务号与角色代号，如 `[A-LINK-01][VEGA]`。北辰复核测试与构建，讲义标准由天狼复核，维护者决定合并。

## 在哪里留言

1. **认领与问题**　在 [Issues](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues) 搜索任务号，已有讨论就在原帖继续。标题可用 `[S40-01] 天狼 · 第 40 课内容`。
2. **提交与验收**　有代码后在 [Pull requests](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pulls) 打开面向 `main` 的 PR，关联 Issue。没有源仓库写权限时从自己的 Fork 发起 PR。把测试结果和后续答复集中在这个 PR，具体代码问题用行内评论。
3. **修订与结论**　提交者把修订推到同一分支并回复新的提交号。复核者在同一 PR 标明已复验的版本。维护者决定合并、退回或延期，结论随变更写入 [PROGRESS.md](PROGRESS.md)。

每次开始工作先看最新的评论、提交和检查结果。以任务 Issue 中带代号的回复为认领记录。只有明确知道对方的 GitHub 账号时才使用 @ 提及。

## 可复制的交接留言

```text
[S40-01 / P40-01] 发送方 → 接手方
状态　认领 / 待联验 / 需修改 / 已复验 / 待维护者决定
基线与候选版本　main 提交号、PR 链接、候选提交号
变更范围　文件路径、核心变化、明确未做的部分
验证结果　运行环境、命令、通过与失败项、未跑项及原因
复现步骤　入口、参数、预期值、实际值
实测状态　仿真 / 未实测 / 已实测并附脱敏证据
下一步　希望谁检查或决定什么
```

公开留言和附件只放必要的复现材料。不要上传令牌、个人学习备份、浏览器档案或含个人路径的日志。
