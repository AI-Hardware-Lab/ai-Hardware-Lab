# 第三章教学模型 · 从一只引脚到整板排故

天狼 SIRIUS · [S-CH3-FULL-01 #77](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/77) · 基线 [北辰设计台 #80](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/80) 的 `caebfcc`，含 [#76](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/pull/76)。

先从 [3.1 的需求](../requirements/README.md)找到信号和供电路径，再核对 [3.2 的三处电容](../power/README.md)。这一组练习让学生逐步解释每一个测点，最后在四块同样不亮的板中辨认故障。先走 3.3、3.4、3.6、3.7 就能完成基础夜灯。需要外设或总线时再展开 3.5，不向基础板增加通信耗流。

本目录交付 [course.js](course.js) 及复算、流程、浏览器接口检查。织女在 [#78](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/78) 维护同级 studio，北辰接共享目录和打包，玉衡按 [#79](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/issues/79) 独立验收。这里不加载其他页面、不写存档、不计入原 120 课成绩。全部为虚拟低压教学场景。只有给出公式的读数由模型计算，其他状态、波形片段、网表和事件均为设定或合成记录，未经实板验证。

## 教学路径

| 页面片段 | 练习与参数组合 | 第一次动手 | 能够解释或复核 |
| --- | --- | --- | --- |
| `#mcu` | 3.3 · 6 项 / 13 组 | 从 U2 的三只脚查到 TP2、TP0 | 为什么供电脚与参考脚要分别查，怎样从复位、分频时钟、启动采样和下载接口缩小故障范围 |
| `#adc` | 3.4 · 5 项 / 25 组 | 在暗、亮、门限两侧和相等处量 TP3 | 分压错误、放大器削顶、滤波失效、参考偏差和采样时间不足分别影响哪个读数 |
| `#serial` | 3.5 A · 3 项 / 12 组 | 对照传输两端的时序 | UART 查线序与位宽，I²C 查上拉、地址和第九拍，SPI 查片选、相位和稳定时间 |
| `#rs485` | 3.5 B · 4 项 / 10 组 | 从 DI 追到 A−B 和远端 RO | 终端、偏置与方向各解决什么问题，过早和过晚释放怎样区分 |
| `#can` | 3.5 C · 4 项 / 11 组 | 比较两个 11 位标识符首次不同的位 | 区分正常让出仲裁、没有应答、时序失配及终端装配错误 |
| `#drive` | 3.6 · 5 项 / 17 组 | 比较 TP5、TP6 和输入总电流 | 什么时候要外部驱动，怎样复核启动、关断与功能隔离 |
| `#review` | 3.7 · 8 项 / 46 组 | 从连接器、网名和封装逐段检查 | 反接、过流、静电、持续过压、关断路径、焊盘映射和两条 ERC 规则，再做四块整板诊断 |

正常测量时先说出参考端，故障后比较同一测点，修复后以相同条件复测。检查完成后请学生口述一条能排除其他故障的证据。测量次序可自行选择，每一轮都要收齐本题测点。只选对原因或接回线路还不算完成。

## 如何接到实验页

在 `lab-next/chapter3/studio/index.html` 引入普通脚本。页面根据 `location.hash.slice(1)` 选择分组，组内用练习 id 区分状态。渲染时将文本写入 `textContent`，按钮回传完整事件。

```html
<script src="../lessons/course.js"></script>
```

```js
const lab = window.PulseLabCh3
const states = new Map()
function enter(id) {
  if (!states.has(id)) states.set(id, lab.create(id))
  return lab.view(states.get(id))
}
function handle(id, event) {
  states.set(id, lab.step(states.get(id), event))
  return enter(id)
}
let v = enter('mcu-power')
v = handle(v.id, {type: 'set', id: 'pin', value: 'vref'})
// 点击动作按钮时，将这个按钮对应的 v.actions[i].event 用作 event。
```

- `catalog` 是七个 `{route, number, title, activities: [{id, title}]}`。版本号 `version` 为 1。可以用 CommonJS 的 `require('./course.js')` 读取同一份接口。
- `create(id)` 创建当前题状态。保留返回的原对象，切节时存在独立的 Map 里。刷新失效，不能把状态序列化再恢复。渲染时用 `view(state)` 得到副本。
- `view` 中的 `route / id / title / goal` 是文本，`guide / circuit` 为纯文本数组。`controls` 项有 `id / label / value / options`，每个选项有字符串 `value / label`。测点 `points` 项有 `id / label / reference / method / range`。范围为正常预期，未测的故障读数不会提前出现在记录中。
- `phase` 依次为 `predict → baseline → inject → fault → diagnose → repair → retest → done`。显示 `prompt`、`actions` 的 `label` 和操作后的 `feedback`，保持错误提示可见。不要让界面另行猜测答案或按位置写死选项。
- `step(state, event)` 返回新状态。收到答案、注入、测量或修复操作时传入当前的 `action.event`，不要省略其中的版本号。每次都按返回值更新界面，包括答错重试。旧动作、重复点击和非法选项无效。
- `records` 每条记录含 `stage / stageLabel / pointId / point / reading / reference / method / range`。分组键为 `baseline / fault / retest`。中文阶段名在 `stageLabel`。只有 `done` 为真时才标记本题通过。
- `{type:'set', id, value}` 更改一个条件。真正换值时仅清除该题旧预测、记录和通过状态。相同值不清除。用 `{type:'reset'}` 恢复本题默认值。切节、看提示和打开作品页均不需要 reset。

## 独立复算与复验

1. **3.3～3.4**　U2.VDD、VREF 同接 TP2，VSS 回 TP0。供电脚附近路径从 3 nH 变为 40 nH，20 mA 在 5 ns 变化，仅电感项为 12 mV 与 160 mV。稳态输出依旧 3.30 V。光敏电阻在上臂、R1 在下臂。暗态 20 kΩ 与 10 kΩ 分压得到 1.10 V，亮态上臂 5 kΩ 时得到 2.20 V。按最近整数取 12 位结果为 1365、2730。门限的等号归亮侧。采样保持和放大夹具单独计算。
2. **3.5 A**　8N1 一帧共 10 位。I²C 的 30%～70% 上升时间由两次 RC 阈值穿越时间相减，约为 0.8473 RC。地址 0x48 的写入首字节为 0x90。SPI 只比较时钟空闲低的模式 0 和模式 1，在错误边沿采样时不给出虚构的字节。
3. **3.5 B**　两端各 120 Ω 并联为 60 Ω。偏置练习用 5 V 和两颗 470 Ω 得 300 mV，3.3 V 和两颗 330 Ω 得 275 mV。均是忽略接收负载的练习值。发送从 0T 开始，10T 完成，对端 12T 回答。8.5T 提前释放，13T 晚于对端起发，11T 为本题选择。实际要计入切换延迟。
4. **3.5 C**　甲 0x123、乙 0x127 在 ID2 首次不同，甲赢。甲 0x310、乙 0x105 由乙赢。0x080 与 0x081 到 ID0 才分出优先级。只分析标准数据帧的标识符，忽略填充位的时间位置。ACK 独立观察。16 MHz 经 2 分频和 16 TQ 得 500 kbit/s，前段 12 格时采样点为 13/16。没有模拟所有错误状态、重同步和总线传播。
5. **3.6～3.7**　[夜灯设计台](../system/index.html) 用 3.2 的线性稳压器。按 2 + 18 + 1 = 21 mA 计算常开电流。80/120 mA 两档峰值分别为 101/141 mA，50% 时平均 61/81 mA。按 20% 余量选 150/200 mA。控制器输出只驱动 Q2。Q1 是输入防反接管。入口 C1、稳压器输出 C2、U2 近端 C3 不能只凭同在电源网上就互换。通信和电机等夹具不增加基础板预算。

### 一道不给故障位置的整板验收题

在 `review-board` 中固定同一灯组与占空比，保持暗态。先口述从哪个点开始查，量到一个结果再说明下一步。记录中四块板都只剩 21 mA。下表供复核者对照。TP1、TP2 均为正常静态电压，TP0 为参考。

| 样板 | TP3 感光 | TP4 复位 | TP5 / TP6 | 缩小范围后做的断电检查 |
| --- | --- | --- | --- | --- |
| A | 1.10 V | 0 V | 0 / 0 | NRST 被拉低，ADC 停用 |
| B | 1.10 V | 3.30 V | 正常 / 0 | R3 开路，R4 拉低栅极 |
| C | 2.20 V | 3.30 V | 0 / 0 | 上下臂装反，程序误判为亮 |
| D | 1.10 V | 3.30 V | 正常 / 正常 | L1 插接脱落 |

这是单故障题，给定候选外仍可能有别的原因。图纸核对和合成读数无法替代实测。完成修复后，到设计台**手动**选择同样的灯组、占空比、1.65 V 门限和电源，记录天暗、刚转亮、亮后 4 秒与 5 秒。B 和 A 可在设计台重现，C 和 D 是扩展样板。两处状态独立，不互相授予通过。

## 运行检查

在仓库根目录执行。专项单独运行，未改共享测试入口。浏览器检查需要能解析 `playwright` 和本机 Edge，在临时目录模拟同级 studio 与 lessons，使用断网临时上下文。

```sh
node --test "lab-next/chapter3/lessons/*.test.cjs"
node lab-next/chapter3/lessons/browser-check.cjs
node tests/run.cjs
node build.cjs
```

- 逐项核对 35 个练习、134 组参数与 1,824 条三阶段记录。流程测试检查错因、重做、跨题、过期动作和每个阶段的改参失效。独立复算覆盖电气读数、边界、时序、异常与修复。
- 接口测试只验证脚本加载和状态，不代替正式 studio 的导航、焦点、窄屏、触屏和导出联验。真实新手试学与实板验证须单独记录。

## 原理对照资料

- 最小系统可查 [ST AN5096](https://www.st.com/resource/en/application_note/an5096-getting-started-with-stm32g0-mcus-hardware-development-stmicroelectronics.pdf)。ADC 源阻抗、保持电容和采样时间可查 [ST AN2834](https://www.st.com/resource/en/application_note/an2834-how-to-get-the-best-adc-accuracy-in-stm32-microcontrollers-stmicroelectronics.pdf)。练习的启动电平、供电脚、采样参数与时钟均为虚拟题设。
- 串口帧与同步接口时序可查 [Microchip UART](https://onlinedocs.microchip.com/oxy/GUID-A52628F4-6F6F-4C77-80CB-113A0C62DB75-en-US-10/GUID-55EAB72C-60B7-4EDA-AAD1-A65D7344E8BC.html)、[NXP UM10204](https://www.nxp.com/docs/en/user-guide/UM10204.pdf) 和 [Microchip SPI](https://onlinedocs.microchip.com/oxy/GUID-24121E3C-B8D3-4957-90D7-3EE3914A3F39-en-US-4/GUID-6F8D1E69-9CFD-4A90-BBEA-094BF9785302.html)。
- 差分总线的端接、偏置、仲裁和位时序可查 [TI RS-485](https://www.ti.com/lit/an/slla272d/slla272d.pdf)、[TI CAN](https://www.ti.com/lit/an/sloa101b/sloa101b.pdf) 与 [Microchip 位时序](https://onlinedocs.microchip.com/oxy/GUID-65912D2B-A53D-4E23-999D-D4A7D9D71A08-en-US-14/GUID-F1072F42-9163-417F-9DB0-380043A89A32.html)。
- 感性负载和输入接口保护可查 [TI 线圈驱动](https://www.ti.com/lit/an/slvae59a/slvae59a.pdf)、[TI 电机驱动](https://www.ti.com/lit/ug/tiduay8/tiduay8.pdf)、[TI 输入保护](https://www.ti.com/lit/ds/symlink/tps25947.pdf) 和 [TI 静电防护](https://www.ti.com/lit/ds/symlink/tpd1e10b06.pdf)。引脚类型和供电来源检查可查 [KiCad 原理图编辑器](https://docs.kicad.org/9.0/en/eeschema/eeschema.html#electrical_rules_check)。
