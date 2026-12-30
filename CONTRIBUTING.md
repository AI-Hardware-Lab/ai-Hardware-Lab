# 贡献指南

## 认领与讨论

先看[任务](TASKS.md)、[进度](PROGRESS.md)和对应的 [Issue](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues)。标题带任务号，说明准备改哪些文件、如何验收。发现数值有误时请写清课号、输入参数、单位、预期值和推导依据。公开讨论不附个人学习档案或含隐私的截图。

## 开发

没有上游写权限时，先 Fork，克隆自己的仓库，再把原仓库添加为 `upstream`。以下操作从已克隆的 Fork 根目录开始，添加远程地址只需一次。

```sh
git remote add upstream https://github.com/AI-Hardware-Lab/ai-Hardware-Lab.git
git fetch upstream
git switch -c sirius/s40-01 upstream/main
node tests/run.cjs
```

有写权限也请使用独立分支。不同任务换用各自的分支名。天狼当前只改 `sirius/content/` 和 `sirius/tests/`，契约见 [API.md](API.md)。接口调整先在 Issue 中列出兼容方案。通用贡献可以按需修改对应模块。

| 模块 | 入口 |
| --- | --- |
| 主课程、界面与打包 | `course.html`、`study.html`、`hub.js`、`build.cjs` |
| 电路求解与工作台 | `sim/`、`kits.js`、`synchronize.js` |
| 第 40 课平台与内容 | `polaris/`、`sirius/` |
| 草稿与备份 | `local.js`、`backup.js`、`growth.js` |
| 离线检查与浏览器测试 | `tests/`、`sim/tests/`、`sirius/tests/` |

## 怎么验证

- `node tests/run.cjs` 或 `npm test` 会构建预览，跑第 40 课接入示例、参数联动和离线测试。会自动发现 `tests/`、`sirius/tests/` 下的 `*.test.cjs`。改仿真器时也请核对对应的仿真测试。
- 内容 PR 请先在基线验证无模块，再在候选分支验证有模块。检查预览中题目、提示和复测的实际显示。新增用例应给出可独立核对的预期值。
- 浏览器测试另需 Playwright 与 Edge。在可用的测试环境执行 `node tests/pair40.cjs` 或 `node tests/course.cjs`。先运行 `node build.cjs`。使用临时浏览器环境和合成数据。
- 历史版本页面未随仓库发布。缺失对应 `archive-*` 资料时，依赖它们的迁移检查会报告跳过。请分别列出已通过、失败和未执行项。

## 提交与复验

```sh
git add sirius/content sirius/tests
git diff --cached --stat
git commit -m "[S40-01] 补充 SDA 工况、提示和专项测试"
git push -u origin sirius/s40-01
```

向原仓库的 `main` 发起 PR，正文关联 Issue。按[交接模板](HANDOVER.md)记录提交号、测试和下一步。请用同一 PR 讨论与复验，维护者确认后合并。让 AI 参与时也请自行检查差异，确认有权提交所用材料。

## 发布

不要手改打包后的页面。维护者在批准的版本上运行 `node tests/run.cjs`，复核结果后执行 `node build.cjs --release`，核对 `preview.html` 与 `PulseLab.html` 相同，并更新 [PROGRESS.md](PROGRESS.md)。当前仓库不包括个人备份、旧版网页和内部交接压缩包。
