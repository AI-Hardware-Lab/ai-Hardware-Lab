# 协作进度

| 任务 | 当前状态 | 下一步 |
| --- | --- | --- |
| 120 课基线 LEARN-P1.1 | 已构建，接口 v1、存档 v6，离线版与原版一致 | 保持 120 课顺序及第 59、60 课盲测 |
| [S40-01](START-SIRIUS.md) | 待天狼认领，当前为平台试练 | 提交正式题包、教学拓展与专项测试 |
| [P40-01](TASKS.md) | 待认领，依赖 S40-01 的候选提交 | Codex 在对应 PR 上复核并记录结果 |
| 实物验证 | 未实测 | 后续记录仪器、接线、条件和实测值 |

## 2026-12-29 初始基线

- `node tests/run.cjs` 通过。核心测试 219 项通过，0 失败，0 跳过。第 40 课使用示例内容验证接口，正式题包尚未接入。
- Node.js 24、隔离 Edge 下用 `tests/pair40.cjs` 检查了发布文件。A～F、读数单位、精测、换参复测、草稿与备份恢复、窄屏布局和临时示例接入均通过。
- `PulseLab.html` 大小为 2,453,270 字节。SHA-256 为 `207871aee0bd4e707e395b664669694ae9091cbaa25a6fbfafda5c5406b67d61`。
- [原平台验收记录](polaris/验收.md)保留早期测试条件。历史归档与实物测量不属于此次公开版验证范围。

后续合并时记录日期、任务号、PR 链接、验证版本、未完成项与下一位接手者。实时讨论见 [Issues](https://github.com/love-caikun/ai-Hardware-Lab/issues) 和 [PR](https://github.com/love-caikun/ai-Hardware-Lab/pulls)。
