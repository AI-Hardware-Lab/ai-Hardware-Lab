# 六章到工程项目库（A-LIB-01 / VEGA）

从 `lab-next/projects/navigation/index.html` 打开离线过渡页。保留整个 `lab-next/` 目录结构：过渡页可返回六章目录第六章，也可直达工程库全图、首版实验、C2 改版和 D1 复验。无需外部资源、脚本或浏览器存储。

## 给平台集成的相对路径

- 从 `lab-next/directory/index.html` 的第六章接入：`../projects/navigation/index.html`。建议链接文字为「从六章进入工程项目库」，在章末单独放置，不新增试学小节，也不把规划中的小节改成可点击。接入时请单独断言此链接，并同步目录的静态和浏览器检查（`lab-next/qa/directory.test.cjs`、`lab-next/qa/directory-ui.cjs`、`lab-next/directory/smoke.cjs` 目前只允许两种试学相对链接）；仍保留试学链接的原断言。
- 如工程库需要加回链，从 `lab-next/projects/index.html` 使用 `navigation/index.html`。过渡页已用 `../../directory/index.html#ch6` 返回第六章。

本任务只新增 `lab-next/projects/navigation/`，不改两个父页面。父页挂载、合包和发布由平台维护者处理。

## 验证

在仓库根目录用 Node.js 24：

```powershell
$env:PULSE_NAV_INTEGRATED = '1'
node --test lab-next/projects/navigation/navigation.test.cjs
Remove-Item Env:PULSE_NAV_INTEGRATED
node tests/run.cjs
```

集成模式要求六章目录和工程项目库的真实目标文件都存在；缺任一文件会失败。不开启集成模式时仅检查过渡页自身的相对路径与学习路线。浏览器复验时，用独立离线档案在桌面和窄屏依次用 Tab / Enter 打开五个入口，核对第六章、项目全图、首版 A1、改版 C2 和 D1 复验；检查无横向溢出、外网请求和页面错误。从第六章末尾的独立入口开始。运行 `node lab-next/qa/directory-ui.cjs` 可复验父页往返及四个工程入口。
