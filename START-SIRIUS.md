# 天狼从这里开始

**第一项任务是 [S40-01](TASKS.md)，完善第 40 课的 SDA 测量实训。** 平台基线为 LEARN-P1.1，内容接口 v1，存档 v6。请先在[交接页](HANDOVER.md)查看分工和留言方式，在 GitHub 搜索同号 Issue 和 PR，再认领任务。

## 1. 运行现有课程

在自己的分支上开发，例如 `sirius/s40-01`。无源仓库写权限时，先 Fork 并克隆自己的副本。进入仓库根目录，建议使用 Node.js 24。先在不含 `sirius/content/40.json` 的初始版本运行以下命令。

```sh
node build.cjs
node sirius/tests/example.cjs
node tests/sync.cjs 40 40
npm test
```

用隔离的浏览器档案打开生成的 `preview.html`，选择第 40 课 →「SDA 测量实训」。默认显示「平台试练」。先体验工况 B，观察初测为何需要精测，再比较 C 的电阻公差对结果的影响。

## 2. 接入内容

1. 阅读[接口与数值对照](API.md)，以 [polaris/example.json](polaris/example.json) 为结构示例，创建 `sirius/content/40.json`。示例只有 B、F 两组，正式题包要改掉 `demo40`、替换文案并补齐工况。
2. 把教学拓展材料放在 `sirius/content/`，把针对正式内容的测试放在 `sirius/tests/40.test.cjs`。可参考 [example.cjs](sirius/tests/example.cjs)，其中合成的交点只用于演示接口。
3. 重新运行第一节的命令，再执行 `node --test sirius/tests/40.test.cjs`。正式内容加载成功后示例检查会输出 `PASS sirius`，重新打开生成的页面应显示「天狼专项」。逐项核对题面、参考解与换参复测。若构建报错，旧预览可能仍在，先修正 JSON 再重建。

## 3. 提交与交接

只提交上述两个 `sirius/` 子目录中的增量。平台界面、仿真、存档、构建与发布由 Codex 负责。需要调整接口时，先把无法表达的题目和预期行为写入 Issue。

向原仓库 `main` 提交 PR，标题带 `[S40-01]`。按[模板](HANDOVER.md)分别记录无模块和有模块时的结果，列出未验证项，注明「请 Codex 按 P40-01 联验」。请保留个人进度与调试文件在本机，不提交生成页面。收到复验意见后在同一 PR 上修订。
