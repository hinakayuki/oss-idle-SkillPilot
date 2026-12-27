<div align="center">

# ✦ SkillPilot

**专为 `oss!idle`（7K Mania 专属）打造的原生黑曜石玫红战术挂机与冲榜控制台**

[![Release](https://img.shields.io/badge/release-v3.3.0-f43f5e?style=flat-square&logo=github)](https://github.com/hinakayuki/oss-idle-SkillPilot/releases/latest)
[![Auto Release CI](https://img.shields.io/github/actions/workflow/status/hinakayuki/oss-idle-SkillPilot/release.yml?branch=main&style=flat-square&label=CI%20%2F%20Release&color=10b981)](https://github.com/hinakayuki/oss-idle-SkillPilot/actions/workflows/release.yml)
[![Rulesets](https://img.shields.io/badge/mode-7K%20Mania%20Exclusive-a855f7?style=flat-square)](#四大分区与九大战术版块)
[![AST Safety](https://img.shields.io/badge/addonRules%20AST-0%20violations-38bdf8?style=flat-square)](#核心底层引擎特性)

[**📦 下载最新完整包 (ZIP)**](https://github.com/hinakayuki/oss-idle-SkillPilot/releases/latest/download/SkillPilot-latest.zip) · [**⚡ 单文件直链 (`addon.js`)**](https://github.com/hinakayuki/oss-idle-SkillPilot/releases/latest/download/addon.js) · [**🖼️ 实机运行截图**](#实机运行预览) · [**🚀 30 秒安装指南**](#快速安装与更新)

</div>

---

## 简介

**SkillPilot `v3.3.0`**，一款深度对齐 `oss!idle 1.6.1.0` 客户端底层物理机制的 **7K 专属**全栈战术辅助插件。内嵌 **官方开源 7K 逐音符 Bot 离线模拟器（`LocalMania` · AGPL-3.0）与逐局蒙特卡洛模拟**、**实测冲分 / 极限试打与角色自适应回归**、**Web Worker 可暂停后台全库建模**、**Peak `[43%, 57%]` 硬护栏 + 内部自由波动恒温编排（Memory 冷偏置补偿 + 转生/升级 XP 倍率归因与实力升温衰减看门狗）**、**离线整段 XP 回推与个人热身校准**、**SmartUpgrades 双算法成长预测**，以及 **CHRONO-7 航电控制台、全站歌单热覆盖与一键自动更新器**。

---

## 实机运行预览

> 注：以下均为 `SkillPilot` 挂载真实游玩数据库与角色状态下的实机运行画面（涉及玩家昵称、UID、头像及精确排名等关键账号信息均已做像素打码脱敏）。

### 1. Peak 智能编排 & 技能与基因顾问
| **Peak 智能编排（`0–420m` 恒温防冷手排程 + 智能短板）** | **技能与基因（热身稳态 ETA + `Et` 拐点 + 智能转生顾问）** |
| :---: | :---: |
| ![Peak 智能编排](./docs/screenshots/01-peak-planner.png) | ![技能与基因](./docs/screenshots/02-skills-genes.png) |
| 精准区分慢速/非物理降温图与真实物理升温图，支持 `4/8/12/24h` 恒温排程与全技能（含 `LN`）伴生 XP 核算 | 逐局收敛热身/疲劳周期稳态，直观标注 `0-90陡坡 / 90-110折半 / 110+平缓` 拐点、转生建议与一行式准度瓶颈诊断 |

### 2. 歌单体检预测 & PP / Acc 冲榜推荐
| **歌单体检预测（`.osu` 物理血条模拟 + `Focus` 长曲漂移防线）** | **PP 冲榜推荐（`BP100/200` 纯 NM 自校准 + 3 档 Acc 置信度）** |
| :---: | :---: |
| ![歌单体检预测](./docs/screenshots/03-pass-check.png) | ![PP 冲榜推荐](./docs/screenshots/04-pp-push.png) |
| 结合序列热身 `fR` 发挥系数与 `Focus` 稳态时长（`driftHoldSec`），逐曲预测通关率、最低血量与风险归因 | 剔除 HR 判定干扰，结合全库 `.osu` 物理建模与防漂移歌长权重，提供激进/稳健/极稳 PP Push 与 Acc Push |

---

## 核心底层引擎特性

- **🌡️ 官方 `0–420m` 热身/疲劳物理复刻（`shared/fatigue.ts`）**
  完整接入单状态 `fatigue.minutes ∈ [0, 420]`、疲劳阈值 `300m`、物理技能经验保留率 `xpKept(f) = 1 - 0.95f`（最低跌至 `5%`）、发挥乘区 `fR(playLevel, fatigue, warmth)` 以及四大耐力热身基因（`Stay Warm` / `Quick Warm-up` / `Well Rested` / `Long Sets`），彻底解决慢速图被误判升温引发的莫名冷手与虚高 ETA。
- **📐 `Et` 分段收益标尺与智能转生顾问**
  基于官方 Bot 实力映射曲线 `Et = [[0,0], [90,90], [110,100], [200,120]]`（`0–90` 斜率 `1.0`、`90–110` 折半 `0.5`、`110+` 仅 `0.222`）、Lv.100+ 单级 `10.1M` 经验断崖与转生瞬间 `effectiveLevel` 归零机制，自动识别 **`建议转生` / `非冲榜可转` / `按基因可转`**（冲榜期暂泊 Lv.100 避开掉准阵痛，空档期分批转生靠 Prestige 叠满 110 有效级），并驱动「**智能短板**」一键锁定最高 ROI 技能。
- **🎯 准度瓶颈一行诊断与 `Focus` 长曲漂移模型**
  量化 `Accuracy` 50% 按键强制分支与 `Focus` 稳态维持窗口（`25s → 165s` 三次贝塞尔曲线），在体检页与冲榜页精准预警超出当前 `Focus` 稳态时长的后半程掉准/暴死曲目。
- **🧪 内嵌官方 7K 逐音符离线模拟器（`LocalMania`）与实测冲分 / 极限试打**
  直接基于 `oss!idle` 公开 7K Bot 模拟器（AGPL-3.0，随附 `LICENSE`）在本地跑逐音符蒙特卡洛抽样（4–64 次，给出 95% Wilson 通过率区间、最低血量 `P10`、通关 Acc 中位数与失败时间中位数）；支持 **「逐局模拟 / 按模拟重排」**、**「测相邻倍率 (±0.05×)」**、**「记为打不过」实战限制** 与 **本机历史回放验证**。
- **🗄️ Web Worker 异步 `64MB` `.osu` 谱面物理缓存库与逐列纵连建模**
  优先使用本地 Web Worker 单文件渐进式解析本地 7K 谱面逐键模型（游玩中自动降频、支持在「系统设置」开关「自动全库建模」或随时「暂停建模」），精准计算峰值 NPS、LN 密度、逐列独立时间窗纵连 `laneJacks` 与多押压力。*注：雷达与宝藏仅在已有原始逐键模型时推荐新图，首次使用或换曲库请先执行「立即全库建模」。*
- **🧭 个人热身校准、离线 XP 回推与可选跨库只读历史**
  无需挂着页面逐局观察：下次上线同步即可用两次上线的角色 XP 与成绩反推整段热身偏差，并对无实测图采用 k-NN 相似谱面估算热身负荷；同时支持在 `7k-score-tracker` 已安装时以**只读方式**读取其最近 100 项同角色 7 天内热身记录（可在「系统设置」随时关闭，绝不建空库、绝不上传），并支持导出脱敏校准包 `SkillPilot-calibration.json`。
- **🛡️ 零违规沙箱安全与事务级歌单写入**
  取消旧版 110 条硬截断，新建与覆盖歌单均使用 SQLite `SAVEPOINT` 事务与预编译逐条写入（失败自动回滚），写入前自动核验在线角色合法倍速并在实际队列与保存歌单无交集时主动提醒；顶部与侧边可拖拽磁性贴边 HUD 支持一键折叠与防遮挡。

---

## 四大分区与九大战术版块

### 1. 挂机与歌单
| 版块 | 核心能力 |
| :--- | :--- |
| **Peak 智能编排** | 对齐 `oss!idle 1.6.1.0` `fatigue.ts` 与 `warmupStage.ts` 物理底座（24h 跨轮接缝验证 0 越界、自学习服务器结算延迟、无截断 SQLite 事务写入），并融合实战选曲大脑（`Acc/Focus` 专项亲和、多技能双产 `coYield` 协同、Peak 安全腹地 XP 优先护栏、防连刷轮换、容忍偶发单次 Fail）；支持**「逐局模拟 / 按模拟重排」**与可选**「激进探索」**（Peak 期穿插 ≤15% 预算新图/新合法倍速，72h 冷却）。 |
| **歌单体检预测** | 支持体检 **当前实时播放队列** 及任意已保存歌单；融合自校准血条模拟、序列热身 `fR` 折损、`Focus` 长曲漂移检测与 **`⚠️ 倍速未解锁` 预警**，逐行展示通关百分比、最低血量与风险标签。 |
| **歌单库与分享码** | 内含 `本地歌单库`、`Base64 导入 / 导出`、`历史备份箱` 三大视图；支持单曲重复次数透视、`SPPL1:` 分享码跨玩家互通与一键冷启动克隆还原。 |

### 2. 实力与冲榜
| 版块 | 核心能力 |
| :--- | :--- |
| **技能效率榜** | 基于本地 SQLite 真实结算记录列出各技能效率 Top 10（支持近期中位 XP / 单局峰值 / 每分钟 `XP/m` 排序、热身倾向、24h Mindblock 衰减标记与导出 CSV）。 |
| **技能与基因** | 同步实时等级、转生、Overdrive 与 Warm-up；对任意歌单逐局模拟热身稳态推算转生/升级 ETA；集成 **智能转生顾问**、`Et` 90/110 拐点徽章、**准度瓶颈诊断**、一键 **`冲此技能`**、**基因环只读切树模拟器** 与基因 Climaxx (`λ`) 性价比顾问。 |
| **PP 冲榜推荐** | 汇总 `BP100 / BP200` 加权 PP 与准度（自动剔除 Loved/非 Ranked 图）；新增**「实测冲分 / 极限试打」**（个人自适应特征回归、±0.05× 三档逐音符模拟试算、「记为打不过」实战限制、本机 MAE 回放验证与导出 `SkillPilot-validation.json`），兼顾激进/稳健/熟图提速三大策略。 |

### 3. 监控与战报
| 版块 | 核心能力 |
| :--- | :--- |
| **雷达与宝藏挖掘** | 后台轻量巡检 `#maps` 新下载谱面并计算安全首测倍速；**「未打曲库宝藏挖掘」**基于逐键 `.osu` 模型与逐列纵连检查，支持每批 `10 / 25 / 50 / 100` 首「换一批」、单图**「跳过」**全局排除与 72h 冷却，并支持一键导出脱敏 `SkillPilot-calibration.json`。 |
| **战报与演进趋势** | 内置纯 SVG **本轮/近 50 局单局 XP 波动柱图**（含 Pass/Fail 着色与末段效率变化 %）、**近 30 天日产 XP × PP/均准度双轨演进时间轴**（自动每日落盘并随 JSON 迁移包同步），以及离线挂机收益结算战报与回放。 |

### 4. 系统与设置
| 版块 | 核心能力 |
| :--- | :--- |
| **设置与悬浮窗** | 独立管理 **JUDGEMENTS**（实时/上局判定分布 + `MA:PA` 黄彩比）、**NOW PLAYING**（进度条 + 倒计时 + 安全 `PASS/FAIL` 角标）、**NEXT LEVEL**（队列热身稳态升级/转生倒计时）与可选 **THERMAL PACE**（热身段 + `Peak until` / `Fatigued from` 时钟预测）四张 HUD 悬浮卡；支持磁性吸附、双击标题栏折叠迷你胶囊、透明度/缩放、编排默认参数、`.osu` 缓存管理与 **全局配置/备份箱 JSON 一键导入导出**。 |

---

## 快速安装与更新

### ⚡ 推荐方式：一键安装 / 自动更新（3 秒原地升级，无需手动拖文件）

**方式一 · 一行 PowerShell 命令（零依赖，自动寻址 + SHA-256 校验）：**
```powershell
# 安装 / 更新最新正式版 (Stable)
irm https://raw.githubusercontent.com/hinakayuki/oss-idle-SkillPilot/main/scripts/install.ps1 | iex

# 安装 / 更新抢先体验版 (Pre-release)
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/hinakayuki/oss-idle-SkillPilot/main/scripts/install.ps1))) -Channel prerelease
```

**方式二 · 双击更新器（适合日常挂机玩家）：**
- 从 [**Releases 页面**](https://github.com/hinakayuki/oss-idle-SkillPilot/releases) 下载 **`SkillPilot-Updater.cmd`** 放到桌面或任意位置；
- 以后每次收到插件内 **`⬆ 新版可用`** 提示时，直接双击它选 `1`（正式版）或 `2`（Pre-release），自动探测并记住你的 `oss!idle/addons` 目录，校验哈希后原地覆盖，原有配置/备份/物理缓存全部保留！

### 手动安装方式
1. 前往 [**Releases 页面**](https://github.com/hinakayuki/oss-idle-SkillPilot/releases) 下载：
   - 完整包：[ **`SkillPilot-latest.zip`** ](https://github.com/hinakayuki/oss-idle-SkillPilot/releases/latest/download/SkillPilot-latest.zip)（解压至游戏目录 `addons/SkillPilot/addon.js`）
   - 单文件：[ **`addon.js`** ](https://github.com/hinakayuki/oss-idle-SkillPilot/releases/latest/download/addon.js)（在游戏内 **Add-ons** 页面直接导入本地文件）
2. 导入成功后，屏幕边缘会出现 **`SkillPilot`** 悬浮胶囊：
   - **单击胶囊** 或按快捷键 **`Ctrl + Shift + K`** 呼出/收起控制台（按 **`Esc`** 快速关闭）；
   - **按住拖拽** 可自由调整上下高度与左/右贴边位置，移开鼠标自动半缩进不挡视野；
   - 点击控制台右上角 **`? 帮助`** 可随时查阅内置完整交互指南。

<details>
<summary><b>💡 写入的新歌单如何 100% 稳定加载？（冷启动歌单生效三步曲）</b></summary>

<br/>

由于 `oss!idle` 客户端仅在启动初始化时将 IndexedDB 中的歌单列表（含单曲重复次数、倍速与 Mods）完整水合进内存状态树，插件采用官方最安全的 **不重名冷启动落盘路径**：

1. 在 **「Peak 智能编排」**、**「PP 冲榜推荐」** 或 **「歌单库与分享码」** 点击绿色写入按钮；
2. 看到 **「冷启动已落盘」** 提示后，**重启一次 `oss!idle` 客户端**；
3. 进入选歌界面 → 左上角分组切换为 **`By Playlist`** → 点击对应新建歌单的首曲，即可一次性完整挂载全部曲目、倍速与单曲循环次数。

</details>

---

## 开发同步与自动发布流水线

```powershell
# 静态语法、4 处版本号一致性与安全规则自检
node .\scripts\verify.mjs

# 将仓库最新代码校验后同步至本机 oss!idle 游戏插件目录
.\scripts\sync-game.ps1 -Direction to-game

# 从本机游戏插件目录拉回改动并执行校验
.\scripts\sync-game.ps1 -Direction from-game
```

- **GitHub Actions 自动发版（`.github/workflows/release.yml`）**：
  - 当提交更新了 `addon.js` 的 4 处语义化版本号并推送到 `main` 分支时，流水线会自动运行 `scripts/verify.mjs` 门禁、创建 `vX.Y.Z` 标签并发布 GitHub Release（附 `SkillPilot-vX.Y.Z.zip`、`SkillPilot-latest.zip`、`addon.js` 与 `SHA256SUMS.txt`）。
  - 普通文档/截图润色提交（版本号未变）仅运行 CI 校验，不会重复触发 Release。
  - 亦支持手动推送 `v*.*.*` 标签或在 GitHub **Actions → Release SkillPilot → Run workflow** 指定目标版本号发布。
