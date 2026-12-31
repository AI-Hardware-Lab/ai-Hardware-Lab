# 1.3 二极管家族

在浏览器打开 [index.html](index.html) 就能做四组实验。只复制这一个 HTML 到空目录也可以。页面本身离线运行，页脚的厂商资料需要联网。对应 [六章计划](../curriculum.md) 与 [天狼的讲义复核任务 #54](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/54)。

## 怎样复测

每组先预测，再改一个条件，点「记下读数」。每组的两个目标都记录后会显示比较结论。自由测量也能记入表格。重置本项会保留记录，撤销记录会重算任务进度。切换实验保留各项参数，刷新页面清空本次记录。

| 实验 | 保持不变 | 只改一项 | 教学模型的核对值 |
|---|---|---|---|
| 方向与限流 | 3.3 V，330 Ω，红色 LED | 正接与反接 | 正接约 4.50 mA。反接电流为零，A 对 K 的电压为 −3.30 V |
| 半波整流 | 50 Hz，正弦峰值 3.3 V，负载 1 kΩ，正接 | 5 ms 时换整流管 | 普通硅管的负载输出约 2.60 V，肖特基约 2.95 V |
| 断电续流 | 5 V，100 mH，绕组电阻 100 Ω | 刚断电时换续流管 | 电感电流均为 50 mA。两种开关节点电压分别为 5.75 V、5.36 V |
| 浪涌钳位 | 5 Ω 源阻抗，脉冲峰值 12 V，后级近似开路 | 在 10 µs 处换保护方案 | 未保护 12 V，候选 A 约 6.44 V，候选 B 约 9.22 V。只有 A 满足本题 7.50 V 的上限 |

前两项可导出 JSON 工程，四项都能导出测量 CSV。用正式版「自由搭建」打开 JSON 前，先用 Ctrl+S 导出原自由草稿，确认保留后再按 Ctrl+O 导入。导入工程会替换自由草稿。导出的半波工程从波形起点重新仿真。

## 教学模型与边界

- 二极管使用与原仿真器一致的分段模型。普通硅管、红色 LED、肖特基的拐点和斜率电阻依次为 0.70 V / 1 Ω、1.80 V / 3 Ω、0.35 V / 0.2 Ω。P、N 区与载流子动画只示意方向和相对变化，未显示肖特基的金属界面。读数没有加入漏电、温漂或普通管反向损坏。
- 续流从通电稳定开始。关断后按串联 RL 与二极管的分段方程积分到电流归零，忽略寄生尖峰和机械延时。屏幕横轴用 ms。
- TVS 教学脉冲在 2 µs 起升，10 µs 达峰，18 µs 恢复。只模拟反向拐点 6 V 或 9 V、动态电阻 0.4 Ω，不判断脉冲额定能量或真实器件是否合格。
- 以上均为仿真，参数不对应具体产品，未做实板验证。可查阅 [东芝 PN 结](https://toshiba.semicon-storage.com/us/semiconductor/knowledge/e-learning/discrete/chap1/chap1-6.html)、[东芝肖特基势垒](https://toshiba.semicon-storage.com/ap-en/semiconductor/knowledge/faq/diode/what-kinds-of-characteristics-does-an-sbd-have.html)、[TI 续流示例](https://www.ti.com/lit/eb/slyy168/slyy168.pdf) 和 [ST TVS 技术说明](https://www.st.com/resource/en/technical_note/tn1517-faq-tvs-stmicroelectronics.pdf)。

## 从仓库根目录测试

```sh
node --test tests/diode-lab.test.cjs
node tests/run.cjs
node lab-next/diode/browser-check.cjs
```

前两项使用 Node.js 24。浏览器验收另需可供 Node 加载的 Playwright 和本机 Edge。可在最后一条命令后附独立 HTML 的路径。该检查创建断网的隔离浏览器上下文，覆盖桌面与两档窄屏。桌面另将三份导出工程导入正式版，回读示波器 CSV。测试不会打开用户个人浏览器档案。
