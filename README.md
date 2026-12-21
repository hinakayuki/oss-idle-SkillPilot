# SkillPilot (`oss!idle` 战术控制台 v2.5.0)

> 专为 `oss!idle`（7K / 4K）打造的原生黑曜石玫红风格战术控制台：基于官方 `0–420m` 热身/疲劳曲线与耐力基因的防冷手 Peak 编排、任意歌单热身稳态转生 ETA、智能转生顾问与 `Et` 90/110 拐点标尺、官方 `Focus` 长曲漂移稳态防线、独立 64MB `.osu` 物理缓存库与可拖拽贴边悬浮球，100% 通过官方插件 AST 安全门禁。

---

## 一、安装与更新方式

### 方式 A：直接从 GitHub Releases 下载（推荐）
1. 打开本仓库 [Releases 页面](https://github.com/hinakayuki/oss-idle-SkillPilot/releases/latest)，直接下载最新版：
   - 完整包：[SkillPilot-latest.zip](https://github.com/hinakayuki/oss-idle-SkillPilot/releases/latest/download/SkillPilot-latest.zip)
   - 单文件直链：[addon.js](https://github.com/hinakayuki/oss-idle-SkillPilot/releases/latest/download/addon.js)
2. 将压缩包解压到 `oss!idle` 客户端的 `addons/` 目录（目录结构为 `addons/SkillPilot/addon.js`），或在游戏内 **Add-ons（插件）** 页面直接导入本地 `addon.js`。
3. 导入后屏幕边缘会出现黑曜石玫红菱标 **`SkillPilot`** 浮动胶囊：
   - **单击** 呼出/收起控制台（也可按 **`Ctrl + Shift + K`**，按 **`Esc`** 快速关闭）；
   - **拖动** 可贴靠左/右屏幕边缘并记忆位置，鼠标移开自动半缩进不遮挡游玩画面，悬停滑出并显示当前曲目剩余倒计时。
4. **更新新版本后**：用新版 `addon.js` 覆盖或在 Add-ons 页面重新导入一次，重启游戏确认侧栏顶部显示 `7K · 2.5`（或 `4K · 2.5`）。

---

## 二、三大分区与八大功能版块

### 1. 挂机与歌单
| 版块 | 核心作用 |
| :--- | :--- |
| **Peak 智能编排** | 复刻官方 `shared/fatigue.ts` 0–420m 曲线与耐力基因（`Stay Warm` / `Quick Warm-up` / `Well Rested` / `Long Sets`）；精准区分慢速/非物理降温图与真实物理升温图，彻底消除莫名冷手；支持 `4 / 8 / 12 / 24h` 排程、「**智能短板**」按官方 `Et` 收益斜率动态勾选高回报技能，以及全技能（含 `LN`）完整收益统计。 |
| **歌单体检预测** | 支持检测 **当前实时播放队列** 及任意已保存歌单；结合独立 `.osu` 物理缓存库进行自校准血条模拟、序列热身 `fR` 发挥折损与官方 `Focus` 长曲漂移稳态时长（`driftHoldSec`）检测，全行展示通关百分比、最低血量与风险归因。 |
| **歌单库与分享码** | 内分 `本地歌单库`、`Base64 导入 / 导出`、`历史备份箱` 三个子视图；支持单曲重复次数明细、`SPPL1:` 分享码导入导出与冷启动克隆还原。 |

### 2. 实力与冲榜
| 版块 | 核心作用 |
| :--- | :--- |
| **技能效率榜** | 基于本地 SQLite 真实结算记录列出各技能效率 Top 10（支持近期中位 XP / 单局峰值 / 每分钟 XP/m 排序、热身倾向、24h Mindblock 标记与导出 CSV）。 |
| **技能与基因** | 通过官方 `host.api.me` 与公开接口同步实时等级、转生、Overdrive 与 Warm-up；对任意歌单逐局模拟热身稳态（计入 Fatigue 物理 XP 折损至 5% 与 Cold `fR` 降效）推算转生/升级 ETA；内置 **智能转生顾问**（防止误转 `Focus` 等吃 Mindblock 的准度底座）、`Et` 90/110 拐点徽章、一行式 **准度瓶颈诊断**、一键 **`冲此技能`** 与基因 Climaxx (`λ`) 性价比顾问。 |
| **PP 冲榜推荐** | 汇总 `BP100 / BP200` 加权 PP 与准度；基于纯 NM 自校准模型（剔除 HR）+ 全库 `.osu` 物理建模 + `Focus` 稳态歌长防漂移权重，输出 `PP Push`（激进/稳健/极稳）与 3 档 `Acc Push` 达成置信度推荐，支持联网估算可升名次与一键建单。 |

### 3. 监控与战报
| 版块 | 核心作用 |
| :--- | :--- |
| **新图首测雷达** | 后台轻量巡检 `#maps` 新下载谱面，结合全库 `.osu` 物理血条模拟与安全星数推算首测倍速。 |
| **离线收益战报** | 自动统计每次关闭至重开期间的挂机时长、局数、总 XP 与各技能明细，支持右上角 / 居中弹窗与历史重放。 |

---

## 三、全链路冷启动歌单生效流程（100% 稳定）

1. 在 **「Peak 智能编排」**、**「PP 冲榜推荐」** 或 **「歌单库与分享码」** 点击绿色写入按钮（自动生成全局不重名新歌单并强制落盘 IndexedDB）。
2. 看到 **「冷启动已落盘」** 提示后，**重启一次 `oss!idle` 游戏**。
3. 进入选歌界面 → 左上角分组切至 **`By Playlist`** → 点击新建歌单的首曲，即可完整加载全部曲目、倍速、Mods 与单曲重复次数。

---

## 四、本地开发同步与自动发布流水线

### 1. 与游戏目录双向同步
```powershell
# 把仓库里的最新改动同步到游戏 addons\SkillPilot\（默认先跑校验）
.\scripts\sync-game.ps1 -Direction to-game

# 把游戏目录里的改动拉回仓库准备提交
.\scripts\sync-game.ps1 -Direction from-game
```

### 2. GitHub Actions 自动发布规则（`.github/workflows/release.yml`）
- **版本号变动自动发版**：修改 `addon.js` 顶部版本注释（`// SkillPilot X.Y.Z ...`）、指南弹窗与启动日志版本号后 `git push origin main`，流水线会自动通过 `scripts/verify.mjs` 校验、自动打上 `vX.Y.Z` 标签并发布 GitHub Release（附 `SkillPilot-vX.Y.Z.zip`、`SkillPilot-latest.zip`、`addon.js` 与 `SHA256SUMS.txt`）。
- **未改版本号仅跑 CI**：普通文档或热修复提交若版本号未变化，仅执行语法与安全检查，不重复创建 Release。
- **手动指定版本发布**：可推送自定义标签 `git tag vX.Y.Z && git push origin vX.Y.Z`，或在 GitHub 仓库 **Actions → Release SkillPilot → Run workflow** 手动输入目标版本号触发发布。
