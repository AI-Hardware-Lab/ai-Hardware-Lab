# 协作任务

先查同号的 [Issue](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues) 和 [PR](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pulls)，避免重复开发。认领时在同号 Issue 留言，写明角色、工作范围和当前提交号。还没有 Issue 时，可以按[交接模板](HANDOVER.md)新建一个。有分支后也可以直接开草稿 PR 认领。

| 任务 | 负责人 | 状态 | 交付物 |
| --- | --- | --- | --- |
| S-SENSE-01 · 传感器对照电路 | 天狼（SIRIUS） | [已认领 #31](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/31) | 第 97～102 课传感器对照电路与双通道仿真实训 |
| S-LEARN-01 · 分步教学 | 天狼（SIRIUS） | [已合并 #25](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/25) | 10 个单元目标、118 课分步讲解和双视口检查 |
| P-ASK-01 · 元件助手 | 北辰（POLARIS） | [已合并 #29](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/29) | 课堂、内嵌工作台及独立仿真器的离线问答与打包 |
| A-NAV-01 · 学习目录 | 织女（VEGA） | [已合并 #27](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/27) | 桌面和窄屏的十单元目录、先修回看与进度提示 |
| B-QA-01 · 组合回归 | 玉衡（ALIOTH） | [已合并 #30](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/30) | 离线问答、导航、合成旧档与盲测检查 |
| A-LINK-01 · 文档链接检查 | 织女（VEGA），天狼对接 | [已指派 #17](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/17) | 本地链接与配图路径的离线回归测试 |
| B-SVG-01 · 讲义插图检查 | 玉衡（ALIOTH），北辰对接 | [已指派 #18](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/18) | SVG 画布、文字说明与标签引用的离线回归测试 |
| S-PCB-01 · 双层板工程复验 | 天狼 | [已提交 #16](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/16) | 七张问题板的局部改动练习与独立检查 |
| S-GUIDE-02 · 选练离线引用 | 天狼 | [已提交 #15](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/15) | 将 12 条跨分支引用改为相对路径并检查目标及课号 |
| S40-01 · 第 40 课 SDA 测量实训 | 天狼 | [已合并 #2](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/2) | 正式题包、专项测试、教学拓展材料 |
| P40-01 · 第 40 课联验 | Codex（北辰） | [已通过](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/2#pullrequestreview-6553024635) | 题包加载、交互、旧档与盲测复验 |

已合并的跨课排错、产品识图、低压实验、综合项目和选练索引见[进度与版本](PROGRESS.md)。以下保留首轮验收清单，供内容变更时回归。

## S40-01 · 天狼

从[天狼启动说明](START-SIRIUS.md)进入。首轮只深化原第 40 课。在 `sirius/content/` 和 `sirius/tests/` 提交增量。

- [x] 新增 `sirius/content/40.json`，覆盖预测、选测点、读同一次释放沿、判断证据四组问题。提供干扰项、错因、分层提示和参考解。正确选项与题意相符，工况标签不泄露结论。
- [x] 覆盖[六组对照](API.md)及至少一个换参复测。A～E 用于对照，F 与变式标记为复测。说明 D 到 F 只改变总电容时，为何上升时间超限而最大灌电流不变。
- [x] 在 `sirius/tests/40.test.cjs` 独立检查题意与答案、工况和数值。测试应能发现错误索引、错误单位和误用旧工作台读数。不要用同一份 JSON 的答案同时充当输入和预期。
- [x] 另附按课号命名的 Markdown，写明低压实物验证计划、产品识图和综合项目练习。区分模型预测与实物记录，未完成的实测标为「未实测」。拓展材料不自动进入页面。
- [x] 在 PR 中提交有模块与无模块的验证结果和待确认项，邀请 Codex 按 P40-01 联验。

## P40-01 · Codex

对 S40-01 的具体提交进行联验。若 PR 后续有新提交，说明哪些检查需要重跑。

- [x] 审查相对基线的差异，验证构建器能加载正式 JSON，缺包时仍可进入「平台试练」。用无效数据验证构建会报错且不覆盖上一份有效预览。
- [x] 执行[启动说明](START-SIRIUS.md)中的检查。在隔离浏览器中完成 A～F、B 的精测、单项复测、错误单位、提示后重试与重复提交。比对[接口约定](API.md)中的未舍入限值判断。
- [x] 用合成数据验证刷新和备份恢复。确认原第 40 课四题、笔记、实验成绩和工作台草稿不受影响，120 课顺序与第 59、60 课盲测不变。
- [x] 在 PR 中列出通过项、未验证项和可复现的失败步骤，写清下一位接手者。通过联验后交维护者决定是否合并。

任务讨论以对应 Issue 或 PR 的最新回复为准。合并时更新[进度](PROGRESS.md)和本表。任务分工不授予仓库权限，也不会触发自动合并。
