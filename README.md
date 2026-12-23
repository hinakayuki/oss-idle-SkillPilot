<div align="center">

# ✦ SkillPilot

**专为 `oss!idle`（7K Mania 专属）打造的原生黑曜石玫红战术挂机与冲榜控制台**

[![Release](https://img.shields.io/badge/release-v2.14.0-f43f5e?style=flat-square&logo=github)](https://github.com/hinakayuki/oss-idle-SkillPilot/releases/latest)
[![Auto Release CI](https://img.shields.io/github/actions/workflow/status/hinakayuki/oss-idle-SkillPilot/release.yml?branch=main&style=flat-square&label=CI%20%2F%20Release&color=10b981)](https://github.com/hinakayuki/oss-idle-SkillPilot/actions/workflows/release.yml)
[![Rulesets](https://img.shields.io/badge/mode-7K%20Mania%20Exclusive-a855f7?style=flat-square)](#四大分区与九大战术版块)
[![AST Safety](https://img.shields.io/badge/addonRules%20AST-0%20violations-38bdf8?style=flat-square)](#核心底层引擎特性)

[**📦 下载最新完整包 (ZIP)**](https://github.com/hinakayuki/oss-idle-SkillPilot/releases/latest/download/SkillPilot-latest.zip) · [**⚡ 单文件直链 (`addon.js`)**](https://github.com/hinakayuki/oss-idle-SkillPilot/releases/latest/download/addon.js) · [**🖼️ 实机运行截图**](#实机运行预览) · [**🚀 30 秒安装指南**](#快速安装与更新)

</div>

---

## 简介

**SkillPilot (`v2.14.0` · 7K Mania Exclusive)** 是一款深度对齐 `oss!idle` 客户端底层物理机制的 **7K 专属**全栈战术辅助插件。自 `v2.9+` 起全面框定锁定 **`mania7k`**（从 SQLite 主外键层彻底隔离跨模式成绩干扰），`v2.14.0` 融合 **官方 Mindblock 50 局滑动窗曲线、`/me` 在线反解谱面真实热量自学习、24h 跨圈闭环接缝验证、Acc+Focus 防漂移协同排程、长程编排修复与官方 Lv.100+ 经验断崖转生顾问** (Credit: @/OxalicAcid)，并内置 **全站信息分层与视觉减负重构**、**局内 PP 计算器 `rosu-pp` 真实星数反推校准**、**全站歌单热覆盖与 2s `↻` 一键热切换套件** 与 **官方 `xpMultiplier` 实时 XP 区间投影**，**100% 通过官方 `addonRules` AST 安全校验（`0` 违规）**。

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
- **🗄️ 独立 `64MB` `.osu` 谱面物理缓存库**
  后台增量解析本地谱面峰值 NPS、LN 密度与排列压力（支持在 UI 内热调缓存上限），为 **歌单体检**、**PP 冲榜** 与 **新图首测雷达** 提供毫秒级全库物理血条模拟。
- **🛡️ 零违规沙箱安全与可拖拽贴边悬浮球**
  仅做 SQLite 只读分析与 IndexedDB 不重名新歌单冷启动落盘，绝不篡改运行中内存状态；侧边黑曜石玫红菱标胶囊支持自由拖拽贴边、自动半缩进防遮挡与当前曲目剩余时间倒计时。

---

## 四大分区与九大战术版块

### 1. 挂机与歌单
| 版块 | 核心能力 |
| :--- | :--- |
| **Peak 智能编排** | 基于官方 `0–420m` 曲线与 `played.js` 公式编排 `4 / 8 / 12 / 24h` 恒温歌单：接入 **Speed 转生倍速解锁门禁**（自动拦截未解锁倍速并平滑降级至已解锁实测倍速）与 **防冷手且防 Pushing 对称闭环控温**（锁定 `40%–60%` 中心腹地）；专项适配 `Focus`（仅选 `>driftHoldSec` 有效产 XP 区间长曲）与 `Accuracy`（高腹地 `100%` 热身守护 `99.5%` 门槛 + `HR×1.1` 优选）；已纠偏 7K `RT`（`Right Thumb` 布局选项不抗 Mindblock），全程依赖真实 24h `c24` 配额扣减、多图轮换与免疫副产补齐。 |
| **歌单体检预测** | 支持体检 **当前实时播放队列** 及任意已保存歌单；融合自校准血条模拟、序列热身 `fR` 折损、`Focus` 长曲漂移检测与 **`⚠️ 倍速未解锁` 预警**，逐行展示通关百分比、最低血量与风险标签。 |
| **歌单库与分享码** | 内含 `本地歌单库`、`Base64 导入 / 导出`、`历史备份箱` 三大视图；支持单曲重复次数透视、`SPPL1:` 分享码跨玩家互通与一键冷启动克隆还原。 |

### 2. 实力与冲榜
| 版块 | 核心能力 |
| :--- | :--- |
| **技能效率榜** | 基于本地 SQLite 真实结算记录列出各技能效率 Top 10（支持近期中位 XP / 单局峰值 / 每分钟 `XP/m` 排序、热身倾向、24h Mindblock 衰减标记与导出 CSV）。 |
| **技能与基因** | 同步实时等级、转生、Overdrive 与 Warm-up；对任意歌单逐局模拟热身稳态推算转生/升级 ETA；集成 **智能转生顾问**、`Et` 90/110 拐点徽章、**准度瓶颈诊断**、一键 **`冲此技能`**、**基因环只读切树模拟器** 与基因 Climaxx (`λ`) 性价比顾问。 |
| **PP 冲榜推荐** | 汇总 `BP100 / BP200` 加权 PP 与准度；基于纯 NM 自校准模型 + 全库 `.osu` 物理建模 + `Focus` 防漂移歌长权重，输出 3 档 `PP Push`（激进/稳健/极稳）与 3 档 `Acc Push` 置信度榜单，支持联网名次估算与一键建单。 |

### 3. 监控与战报
| 版块 | 核心能力 |
| :--- | :--- |
| **雷达与宝藏挖掘** | 后台轻量巡检 `#maps` 新下载谱面并计算安全首测倍速；新增 **「未打曲库宝藏挖掘」**，直接扫描 `64MB` 本地 `.osu` 物理缓存（LN/纵连/SV/和弦/平滑度 × 5 分钟黄金歌长倍率），按目标技能淘出高产未打粮图并一键生成 Top 10 摸底歌单。 |
| **战报与演进趋势** | 内置纯 SVG **本轮/近 50 局单局 XP 波动柱图**（含 Pass/Fail 着色与末段效率变化 %）、**近 30 天日产 XP × PP/均准度双轨演进时间轴**（自动每日落盘并随 JSON 迁移包同步），以及离线挂机收益结算战报与回放。 |

### 4. 系统与设置
| 版块 | 核心能力 |
| :--- | :--- |
| **设置与悬浮窗** | 独立管理 **JUDGEMENTS**（实时/上局判定分布 + `MA:PA` 黄彩比）、**NOW PLAYING**（进度条 + 倒计时 + 安全 `PASS/FAIL` 角标）、**NEXT LEVEL**（队列热身稳态升级/转生倒计时）与可选 **THERMAL PACE**（热身段 + `Peak until` / `Fatigued from` 时钟预测）四张 HUD 悬浮卡；支持磁性吸附、双击标题栏折叠迷你胶囊、透明度/缩放、编排默认参数、`.osu` 缓存管理与 **全局配置/备份箱 JSON 一键导入导出**。 |

---

## 快速安装与更新

1. 前往 [**Releases 页面**](https://github.com/hinakayuki/oss-idle-SkillPilot/releases/latest) 下载最新版：
   - 推荐完整包：[ **`SkillPilot-latest.zip`** ](https://github.com/hinakayuki/oss-idle-SkillPilot/releases/latest/download/SkillPilot-latest.zip)（解压至游戏目录 `addons/SkillPilot/addon.js`）
   - 或下载单文件：[ **`addon.js`** ](https://github.com/hinakayuki/oss-idle-SkillPilot/releases/latest/download/addon.js)（在游戏内 **Add-ons** 页面直接导入本地文件）
2. 导入成功后，屏幕边缘会出现黑曜石玫红菱标 **`SkillPilot`** 悬浮胶囊：
   - **单击胶囊** 或按快捷键 **`Ctrl + Shift + K`** 呼出/收起控制台（按 **`Esc`** 快速关闭）；
   - **按住拖拽** 可自由调整上下高度与左/右贴边位置，移开鼠标自动半缩进不挡视野；
   - 点击控制台右上角 **`? 帮助`** 可随时查阅内置完整交互指南。
3. **版本更新**：下载新版覆盖 `addons/SkillPilot/addon.js`（或在 Add-ons 页面重新导入）后重启一次游戏，确认侧栏顶部徽标显示 `7K · 2.13`。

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
