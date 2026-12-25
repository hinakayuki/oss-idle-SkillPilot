// SkillPilot 3.0.0 (7K Mania Exclusive · CHRONO-7 Flight Deck UI/UX Overhaul)
// Upgrades:
//  - Scheme-B UI De-Clutter: single-line metric bars (folds banners into compact hover chips), de-pillified tabular skill cells, 8->7 col slimming, short-verb buttons & airy row spacing
//  - Exact Live PP Calibration: eliminates fake HR/EZ SR distortion in live PP & back-solves exact rosu-pp Star Rating per (bid, rate, mods) from SQLite history
//  - Full Hot-Overwrite Suite: extends one-click "热覆盖当前歌单 (2s ↻)" + live p{id} queue-binding indicator to Peak Planner, ShareCode Library/Backups, PP Push Top15 & Gem Finder Top10
//  - Native Client Settings & Fast BP Index: reads real localStorage autopilotDelay / queuePlayOnce directly into Planner gapSec & uses SQLite score_best_pp index for faster BP200 builds
//  - Live XP Multiplier & Range Projection (Scheme A + B) + Real-time Speed Upgrade Sync + Anti-Pushing Peak Engine
//  - Speed Prestige Rate-Unlock Gate: aligns with official playManager Ak(upgrades, prestige) = upgrades + prestige (±0.05x/step, [0.50x, 1.50x]) across Planner, Gem Finder, New Maps, PP Push & PassCheck
//  - Calibrated Anti-Pushing & Anti-Cold Peak Controller: tightens eqShare/heat slope, centers targetMin at ~50% Peak with symmetric driftCool guardrail & lookahead cap below 60% Pushing
//  - RT (Right Thumb) Truth Correction: removes false "RT reduces Mindblock" logic/auto-injection (verified RT is purely 7K center-lane Layout), relying on true 24h c24 quota, diversity & immune co-farm padding
//  - Retains Zero-Stutter Gem Cache, Targeted Acc/Focus Peak Engine, Sentinel, HUD Pro & 0 addonRules AST violations.

const OVERLAY_ID = "addon-skillpilot";
const HOTKEY = { key: "k", code: "KeyK", ctrl: true, shift: true };
const CACHE_KEY = "skillpilot:meta-cache:v7";
const CHART_CACHE_KEY = "skillpilot:chart-physics:v2";
const CHART_IDB_NAME = "SkillPilotChartCacheDB";
const CHART_IDB_STORE = "charts";
const LAUNCHER_POS_KEY = "skillpilot:launcher-pos:v1";
const HUD_POS_KEY = "skillpilot:hud-pos:v1";
const HUD_COLLAPSED_KEY = "skillpilot:hud-collapsed:v1";
const HUD_CARD_IDS = ["judgements", "nowPlaying", "nextLevel", "thermalPace"];
const GUIDE_SEEN_KEY = "skillpilot:guide-seen:v1";
const KNOWN_MAPS_KEY = "skillpilot:known-maps:v1";
const SESSION_CLOCK_KEY = "skillpilot:session-clock:v1";
const OFFLINE_HISTORY_KEY = "skillpilot:offline-history:v1";
const PL_BACKUPS_KEY = "skillpilot:pl-backups:v1";
const SENTINEL_SEEN_KEY = "skillpilot:sentinel-seen:v1";
const PROGRESS_SNAP_KEY = "skillpilot:progress-snap:v1";
const PREFS_KEY = "skillpilot:prefs:v1";
const SHARE_PREFIX = "SPPL1:";
const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_OFFLINE_GAP_MS = 60 * 1000; // >= 60s closed counts as an offline session
const HUD_JUDGEMENTS = ["DIVINE", "MARVELOUS", "PERFECT", "GREAT", "GOOD", "BAD", "MISS"];
const HUD_JUDGE_COLORS = {
	DIVINE: "#a8f0ff",
	MARVELOUS: "#ffe88a",
	PERFECT: "#ffd24a",
	GREAT: "#6fe07a",
	GOOD: "#4aa6ff",
	BAD: "#c084fc",
	MISS: "#ff5a72",
};

const SKILLS_7K = [
	"accuracy", "speed", "stamina", "jacks", "independence",
	"ln", "technical", "focus", "sv", "memory",
];
const SKILLS_4K = [
	"accuracy", "speed", "stamina", "jackspeed", "coordination",
	"release", "reading", "consistency", "concentration", "speedjam", "memory",
];
const ONLY_7K_KEYS = new Set(["jacks", "independence", "ln", "technical", "focus", "sv"]);
const ONLY_4K_KEYS = new Set(["jackspeed", "coordination", "release", "reading", "consistency", "concentration", "speedjam"]);

const SKILL_SHORT = {
	accuracy: ["Accuracy", "准度"],
	speed: ["Speed", "速度"],
	stamina: ["Stamina", "耐力"],
	jacks: ["Jacks", "纵连"],
	jackspeed: ["JackSpd", "纵连"],
	independence: ["Indep.", "独立"],
	coordination: ["Coord.", "协调"],
	ln: ["LN", "长条"],
	release: ["Release", "松手"],
	technical: ["Tech", "技术"],
	reading: ["Reading", "读谱"],
	focus: ["Focus", "专注"],
	consistency: ["Consist.", "稳定"],
	concentration: ["Concent.", "集中"],
	sv: ["SV", "变速"],
	speedjam: ["SpdJam", "变速"],
	memory: ["Memory", "记忆"],
};

const SKILL_LABELS = {
	accuracy: "Accuracy 准度",
	speed: "Speed 速度",
	stamina: "Stamina 耐力",
	jacks: "Jacks 纵连",
	jackspeed: "Jack Speed 纵连",
	independence: "Independence 独立",
	coordination: "Coordination 协调",
	ln: "LN 长条",
	release: "Release 松手",
	technical: "Technical 技术",
	reading: "Reading 读谱",
	focus: "Focus 专注",
	consistency: "Consistency 稳定",
	concentration: "Concentration 集中",
	sv: "SV 变速",
	speedjam: "Speedjam 变速",
	memory: "Memory 记忆",
};

const MINDBLOCK_IMMUNE_7K = new Set(["speed", "stamina", "jacks", "ln", "memory"]);
const MINDBLOCK_IMMUNE_4K = new Set(["speed", "stamina", "jackspeed", "memory"]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ─── Formatters & Math ──────────────────────────────────────────────────────
function fmtXP(v) {
	const n = Number(v) || 0;
	if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
	if (n >= 1e4) return `${(n / 1e3).toFixed(1)}k`;
	if (n >= 1e3) return `${(n / 1e3).toFixed(2)}k`;
	return String(Math.round(n));
}

function fmtTime(sec) {
	const s = Math.max(0, Math.round(Number(sec) || 0));
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	const r = s % 60;
	if (h > 0) return `${h}h ${m < 10 ? "0" : ""}${m}m`;
	return `${m}:${r < 10 ? "0" : ""}${r}`;
}

function fmtAgo(ts) {
	if (!ts) return "-";
	const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
	if (diff < 60) return `${diff}s前`;
	if (diff < 3600) return `${Math.floor(diff / 60)}m前`;
	if (diff < 86400) return `${Math.floor(diff / 3600)}h前`;
	return `${Math.floor(diff / 86400)}d前`;
}

function fmtDateTime(ts) {
	if (!ts) return "-";
	const d = new Date(ts);
	const mm = String(d.getMonth() + 1).padStart(2, "0");
	const dd = String(d.getDate()).padStart(2, "0");
	const hh = String(d.getHours()).padStart(2, "0");
	const mi = String(d.getMinutes()).padStart(2, "0");
	return `${mm}-${dd} ${hh}:${mi}`;
}

function fmtDurationLong(sec) {
	const s = Math.max(0, Math.round(Number(sec) || 0));
	const d = Math.floor(s / 86400);
	const h = Math.floor((s % 86400) / 3600);
	const m = Math.floor((s % 3600) / 60);
	if (d > 0) return `${d}d ${h}h ${m}m`;
	if (h > 0) return `${h}h ${m}m`;
	if (m > 0) return `${m}m ${s % 60}s`;
	return `${s}s`;
}

// ─── Offline Session Clock & History Storage ────────────────────────────────
function readSessionClock() {
	try {
		const raw = localStorage.getItem(SESSION_CLOCK_KEY);
		if (!raw) return null;
		const obj = JSON.parse(raw);
		if (obj && typeof obj.lastSeenAt === "number" && obj.lastSeenAt > 0) return obj;
	} catch {
		// ignore
	}
	return null;
}

function writeSessionClock(ts, extra = {}) {
	try {
		const prev = readSessionClock() || {};
		localStorage.setItem(SESSION_CLOCK_KEY, JSON.stringify({
			...prev,
			...extra,
			lastSeenAt: Number(ts) || Date.now(),
		}));
	} catch {
		// ignore
	}
}

function loadOfflineHistory() {
	try {
		const raw = localStorage.getItem(OFFLINE_HISTORY_KEY);
		if (!raw) return [];
		const arr = JSON.parse(raw);
		return Array.isArray(arr) ? arr : [];
	} catch {
		return [];
	}
}

function saveOfflineHistory(list) {
	try {
		localStorage.setItem(OFFLINE_HISTORY_KEY, JSON.stringify((list || []).slice(0, 80)));
	} catch {
		// ignore
	}
}

function upsertOfflineHistory(record) {
	if (!record || !record.id) return loadOfflineHistory();
	const list = loadOfflineHistory();
	const idx = list.findIndex((x) => x.id === record.id);
	if (idx >= 0) {
		list[idx] = record;
	} else {
		list.unshift(record);
	}
	list.sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0));
	const trimmed = list.slice(0, 80);
	saveOfflineHistory(trimmed);
	return trimmed;
}

const DEFAULT_PREFS = {
	onPlayEnd: true,
	watchMaps: true,
	intervalSec: 0,
	offlinePopup: true,
	popupPos: "top-right", // "top-right" | "center"
	cacheCapMb: 64, // Default 64MB dedicated .osu physics cache (restart-effective)
	showLauncher: true,
	// 4 independent floating HUD overlay cards (Thermal Pace optional, default OFF)
	hudMasterHide: false,
	hudJudgements: true,
	hudNowPlaying: true,
	hudNextLevel: true,
	hudThermalPace: false,
	hudSnap: true,
	hudOpacity: 92, // 55..100 (%)
	hudScale: 100, // 85 | 95 | 100 | 110 (%)
	hudLocked: false,
	hudHideInPanel: true,
	hudShowMapa: true,
	hudShowPassBadge: true,
	hudNextMode: "next", // "next" | "prestige"
	hudNextCount: 3, // 3 | 4 | 5
	// Default Peak Planner parameters
	defaultPlanHours: 12, // 4 | 8 | 12 | 24
	defaultKeepPeak: true,
	defaultMaxNonImm: 6, // 3 | 6 | 8
	defaultMaxImm: 10, // 5 | 10 | 15 | 20
	// Idle Sentinel Alerts (low-noise milestone & fatigue monitor)
	sentinelEnabled: true,
	sentinelFatigue: true,
	sentinelFailStreak: true,
	sentinelPrestige: false,
	sentinelGene: false,
};

function normalizePrefs(parsed) {
	if (!parsed || typeof parsed !== "object") return { ...DEFAULT_PREFS };
	const cap = clamp(Number(parsed.cacheCapMb || 64), 16, 256);
	const hudOpacity = clamp(Number(parsed.hudOpacity ?? 92), 55, 100);
	const hudScale = [85, 95, 100, 110].includes(Number(parsed.hudScale)) ? Number(parsed.hudScale) : 100;
	const hudNextCount = [3, 4, 5].includes(Number(parsed.hudNextCount)) ? Number(parsed.hudNextCount) : 3;
	const hudNextMode = parsed.hudNextMode === "prestige" ? "prestige" : "next";
	const defaultPlanHours = [4, 8, 12, 24].includes(Number(parsed.defaultPlanHours)) ? Number(parsed.defaultPlanHours) : 12;
	const defaultMaxNonImm = [3, 6, 8].includes(Number(parsed.defaultMaxNonImm)) ? Number(parsed.defaultMaxNonImm) : 6;
	const defaultMaxImm = [5, 10, 15, 20].includes(Number(parsed.defaultMaxImm)) ? Number(parsed.defaultMaxImm) : 10;
	const intervalSec = [0, 60, 300, 900].includes(Number(parsed.intervalSec)) ? Number(parsed.intervalSec) : 0;
	const popupPos = parsed.popupPos === "center" ? "center" : "top-right";
	return {
		...DEFAULT_PREFS,
		onPlayEnd: parsed.onPlayEnd !== false,
		watchMaps: parsed.watchMaps !== false,
		intervalSec,
		offlinePopup: parsed.offlinePopup !== false,
		popupPos,
		cacheCapMb: cap,
		showLauncher: parsed.showLauncher !== false,
		hudMasterHide: Boolean(parsed.hudMasterHide),
		hudJudgements: parsed.hudJudgements !== false,
		hudNowPlaying: parsed.hudNowPlaying !== false,
		hudNextLevel: parsed.hudNextLevel !== false,
		hudThermalPace: Boolean(parsed.hudThermalPace),
		hudSnap: parsed.hudSnap !== false,
		hudOpacity,
		hudScale,
		hudLocked: Boolean(parsed.hudLocked),
		hudHideInPanel: parsed.hudHideInPanel !== false,
		hudShowMapa: parsed.hudShowMapa !== false,
		hudShowPassBadge: parsed.hudShowPassBadge !== false,
		hudNextMode,
		hudNextCount,
		defaultPlanHours,
		defaultKeepPeak: parsed.defaultKeepPeak !== false,
		defaultMaxNonImm,
		defaultMaxImm,
		sentinelEnabled: parsed.sentinelEnabled !== false,
		sentinelFatigue: parsed.sentinelFatigue !== false,
		sentinelFailStreak: parsed.sentinelFailStreak !== false,
		sentinelPrestige: Boolean(parsed.sentinelPrestige),
		sentinelGene: Boolean(parsed.sentinelGene),
	};
}

function loadPrefs() {
	try {
		const raw = localStorage.getItem(PREFS_KEY);
		if (raw) return normalizePrefs(JSON.parse(raw));
	} catch {
		// ignore
	}
	return { ...DEFAULT_PREFS };
}

function savePrefs(prefs) {
	try {
		localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
	} catch {
		// ignore
	}
}

function defaultHudPositions() {
	const w = typeof window !== "undefined" ? (window.innerWidth || 1280) : 1280;
	const x = Math.max(14, w - 254);
	return {
		judgements: { x, y: 54 },
		nowPlaying: { x, y: 336 },
		nextLevel: { x, y: 452 },
		thermalPace: { x, y: 568 },
	};
}

function loadHudPositions() {
	const defs = defaultHudPositions();
	try {
		const raw = localStorage.getItem(HUD_POS_KEY);
		if (!raw) return defs;
		const parsed = JSON.parse(raw);
		const out = { ...defs };
		for (const k of HUD_CARD_IDS) {
			if (parsed?.[k] && Number.isFinite(Number(parsed[k].x)) && Number.isFinite(Number(parsed[k].y))) {
				out[k] = { x: clamp(Math.round(Number(parsed[k].x)), -100, 10000), y: clamp(Math.round(Number(parsed[k].y)), -100, 10000) };
			}
		}
		return out;
	} catch {
		return defs;
	}
}

function saveHudPositions(posMap) {
	try {
		localStorage.setItem(HUD_POS_KEY, JSON.stringify(posMap));
	} catch {
		// ignore
	}
}

function loadHudCollapsed() {
	const out = { judgements: false, nowPlaying: false, nextLevel: false, thermalPace: false };
	try {
		const raw = localStorage.getItem(HUD_COLLAPSED_KEY);
		if (!raw) return out;
		const parsed = JSON.parse(raw);
		for (const k of HUD_CARD_IDS) {
			out[k] = Boolean(parsed?.[k]);
		}
	} catch {
		// ignore
	}
	return out;
}

function saveHudCollapsed(map) {
	try {
		const out = {};
		for (const k of HUD_CARD_IDS) out[k] = Boolean(map?.[k]);
		localStorage.setItem(HUD_COLLAPSED_KEY, JSON.stringify(out));
	} catch {
		// ignore
	}
}

function resetHudPositionsStorage() {
	try {
		localStorage.removeItem(HUD_POS_KEY);
		localStorage.removeItem(HUD_COLLAPSED_KEY);
	} catch {
		// ignore
	}
	return defaultHudPositions();
}

function snapHudPosition(id, rawX, rawY, allPositions = {}, cardMetrics = {}, winW = 1280, winH = 720, scale = 1, threshold = 10) {
	const sc = clamp(Number(scale || 1), 0.75, 1.3);
	const myMetric = cardMetrics?.[id] || {};
	const myW = Math.max(140, Math.round(Number(myMetric.w || 236 * sc)));
	const myH = Math.max(28, Math.round(Number(myMetric.h || 100 * sc)));
	const maxX = Math.max(6, winW - myW - 6);
	const maxY = Math.max(6, winH - Math.min(myH, 56));
	let x = clamp(Math.round(rawX), 6, maxX);
	let y = clamp(Math.round(rawY), 6, maxY);
	const margin = 12;
	const gap = 8;

	const xTargets = [margin, Math.max(6, winW - myW - margin)];
	const yTargets = [margin, Math.max(6, winH - myH - margin)];

	for (const otherId of HUD_CARD_IDS) {
		if (otherId === id) continue;
		const om = cardMetrics?.[otherId];
		if (!om || !om.visible) continue;
		const op = allPositions?.[otherId];
		if (!op || !Number.isFinite(Number(op.x)) || !Number.isFinite(Number(op.y))) continue;
		const ox = Math.round(Number(op.x));
		const oy = Math.round(Number(op.y));
		const ow = Math.max(140, Math.round(Number(om.w || 236 * sc)));
		const oh = Math.max(28, Math.round(Number(om.h || 100 * sc)));
		xTargets.push(ox, ox + ow - myW, ox + ow + gap, ox - myW - gap);
		yTargets.push(oy, oy + oh - myH, oy + oh + gap, oy - myH - gap);
	}

	let bestDx = threshold + 1;
	let snappedX = false;
	for (const tx of xTargets) {
		const clampedTx = clamp(Math.round(tx), 6, maxX);
		const d = Math.abs(x - clampedTx);
		if (d <= threshold && d < bestDx) {
			bestDx = d;
			x = clampedTx;
			snappedX = true;
		}
	}

	let bestDy = threshold + 1;
	let snappedY = false;
	for (const ty of yTargets) {
		const clampedTy = clamp(Math.round(ty), 6, maxY);
		const d = Math.abs(y - clampedTy);
		if (d <= threshold && d < bestDy) {
			bestDy = d;
			y = clampedTy;
			snappedY = true;
		}
	}

	return { x, y, snappedX, snappedY };
}

function loadSentinelSeen() {
	try {
		const raw = localStorage.getItem(SENTINEL_SEEN_KEY);
		if (!raw) return {};
		const obj = JSON.parse(raw);
		return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
	} catch {
		return {};
	}
}

function saveSentinelSeen(map) {
	try {
		const now = Date.now();
		const clean = {};
		for (const [k, v] of Object.entries(map || {})) {
			const ts = Number(v || 0);
			if (ts > 0 && now - ts < 7 * DAY_MS) clean[k] = ts;
		}
		localStorage.setItem(SENTINEL_SEEN_KEY, JSON.stringify(clean));
	} catch {
		// ignore
	}
}

function loadProgressSnapshots() {
	try {
		const raw = localStorage.getItem(PROGRESS_SNAP_KEY);
		if (!raw) return [];
		const arr = JSON.parse(raw);
		return Array.isArray(arr) ? arr : [];
	} catch {
		return [];
	}
}

function saveProgressSnapshots(list) {
	try {
		localStorage.setItem(PROGRESS_SNAP_KEY, JSON.stringify((list || []).slice(-180)));
	} catch {
		// ignore
	}
}

function fmtLocalDayKey(ts = Date.now()) {
	const d = new Date(ts);
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, "0");
	const day = String(d.getDate()).padStart(2, "0");
	return `${y}-${m}-${day}`;
}

function upsertProgressSnapshot(entry) {
	if (!entry || !entry.date || !entry.ruleset) return loadProgressSnapshots();
	const list = loadProgressSnapshots();
	const idx = list.findIndex((x) => x.date === entry.date && x.ruleset === entry.ruleset);
	const merged = idx >= 0
		? {
				...list[idx],
				...entry,
				pp: Number(entry.pp || 0) > 0 ? Number(entry.pp) : Number(list[idx].pp || 0),
				rank: Number(entry.rank || 0) > 0 ? Number(entry.rank) : Number(list[idx].rank || 0),
				avgAcc: Number(entry.avgAcc || 0) > 0 ? Number(entry.avgAcc) : Number(list[idx].avgAcc || 0),
				updatedAt: Date.now(),
			}
		: { ...entry, updatedAt: Date.now() };
	if (idx >= 0) list[idx] = merged;
	else list.push(merged);
	list.sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.ruleset).localeCompare(String(b.ruleset)));
	const trimmed = list.slice(-180);
	saveProgressSnapshots(trimmed);
	return trimmed;
}

function exportSkillPilotBundle() {
	return {
		format: "SkillPilotConfigBundle",
		version: 1,
		appVersion: "2.8.0",
		exportedAt: Date.now(),
		data: {
			prefs: loadPrefs(),
			hudPositions: loadHudPositions(),
			hudCollapsed: loadHudCollapsed(),
			launcherPos: loadLauncherPos(),
			playlistBackups: loadPlaylistBackups(),
			offlineHistory: loadOfflineHistory(),
			progressSnapshots: loadProgressSnapshots(),
		},
	};
}

function validateAndImportSkillPilotBundle(rawInput) {
	let obj = rawInput;
	if (typeof rawInput === "string") {
		const trimmed = rawInput.trim();
		if (!trimmed) return { ok: false, error: "导入内容为空，请粘贴 JSON 或选择导出文件。" };
		try {
			obj = JSON.parse(trimmed);
		} catch (e) {
			return { ok: false, error: `JSON 语法无效：${e?.message || "解析失败"}` };
		}
	}
	if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
		return { ok: false, error: "无效的迁移包结构：根节点必须是 JSON 对象。" };
	}
	if (obj.format !== "SkillPilotConfigBundle" || !obj.data || typeof obj.data !== "object" || Array.isArray(obj.data)) {
		return { ok: false, error: "非 SkillPilot 配置迁移包（缺少 format: SkillPilotConfigBundle 或 data 字段）。" };
	}
	const src = obj.data;
	const hasAnyKnown = ["prefs", "hudPositions", "hudCollapsed", "launcherPos", "playlistBackups", "offlineHistory", "progressSnapshots"].some((k) => src[k] !== undefined);
	if (!hasAnyKnown) {
		return { ok: false, error: "迁移包内不包含任何可识别的配置或备份字段。" };
	}

	const applied = {};
	if (src.prefs && typeof src.prefs === "object" && !Array.isArray(src.prefs)) {
		const nextPrefs = normalizePrefs(src.prefs);
		savePrefs(nextPrefs);
		applied.prefs = nextPrefs;
	}
	if (src.hudPositions && typeof src.hudPositions === "object" && !Array.isArray(src.hudPositions)) {
		const curPos = loadHudPositions();
		const nextPos = { ...curPos };
		let cnt = 0;
		for (const k of HUD_CARD_IDS) {
			const p = src.hudPositions[k];
			if (p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y))) {
				nextPos[k] = { x: clamp(Math.round(Number(p.x)), -100, 10000), y: clamp(Math.round(Number(p.y)), -100, 10000) };
				cnt++;
			}
		}
		if (cnt > 0) {
			saveHudPositions(nextPos);
			applied.hudPositions = nextPos;
		}
	}
	if (src.hudCollapsed && typeof src.hudCollapsed === "object" && !Array.isArray(src.hudCollapsed)) {
		const nextCol = loadHudCollapsed();
		for (const k of HUD_CARD_IDS) {
			if (k in src.hudCollapsed) nextCol[k] = Boolean(src.hudCollapsed[k]);
		}
		saveHudCollapsed(nextCol);
		applied.hudCollapsed = nextCol;
	}
	if (src.launcherPos && typeof src.launcherPos === "object" && !Array.isArray(src.launcherPos)) {
		const nextLp = {
			side: src.launcherPos.side === "right" ? "right" : "left",
			topPct: clamp(Number(src.launcherPos.topPct ?? 0.78), 0.06, 0.90),
		};
		saveLauncherPos(nextLp);
		applied.launcherPos = nextLp;
	}
	if (Array.isArray(src.playlistBackups)) {
		const validBackups = src.playlistBackups
			.filter((b) => b && typeof b === "object" && typeof b.code === "string" && b.code.trim().length >= 8)
			.slice(0, 20)
			.map((b, i) => ({
				id: String(b.id || `imp-${Date.now()}-${i}`),
				savedAt: Number.isFinite(Number(b.savedAt)) ? Number(b.savedAt) : Date.now(),
				name: String(b.name || "Imported Backup").slice(0, 80),
				ruleset: String(b.ruleset || "mania7k"),
				count: Math.max(0, Math.round(Number(b.count || 0))),
				reason: String(b.reason || "JSON 迁移包导入").slice(0, 80),
				code: b.code.trim(),
			}));
		savePlaylistBackups(validBackups);
		applied.backupsCount = validBackups.length;
	}
	if (Array.isArray(src.offlineHistory)) {
		const validHist = src.offlineHistory
			.filter((r) => r && typeof r === "object" && typeof r.id === "string" && Number.isFinite(Number(r.openedAt)))
			.slice(0, 80);
		saveOfflineHistory(validHist);
		applied.historyCount = validHist.length;
	}
	if (Array.isArray(src.progressSnapshots)) {
		const validSnaps = src.progressSnapshots
			.filter((s) => s && typeof s === "object" && typeof s.date === "string" && typeof s.ruleset === "string")
			.slice(-180);
		saveProgressSnapshots(validSnaps);
		applied.snapshotsCount = validSnaps.length;
	}
	return { ok: true, applied };
}

function downloadJsonFile(filename, text) {
	const blob = new Blob([text], { type: "application/json;charset=utf-8;" });
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function resetLauncherPosStorage() {
	try {
		localStorage.removeItem(LAUNCHER_POS_KEY);
	} catch {
		// ignore
	}
	return { side: "left", topPct: 0.78 };
}

function loadLauncherPos() {
	try {
		const raw = localStorage.getItem(LAUNCHER_POS_KEY);
		if (raw) {
			const obj = JSON.parse(raw);
			const side = obj?.side === "right" ? "right" : "left";
			const topPct = clamp(Number(obj?.topPct ?? 0.78), 0.06, 0.90);
			return { side, topPct };
		}
	} catch {
		// ignore
	}
	return { side: "left", topPct: 0.78 };
}

function saveLauncherPos(pos) {
	try {
		localStorage.setItem(LAUNCHER_POS_KEY, JSON.stringify({
			side: pos?.side === "right" ? "right" : "left",
			topPct: clamp(Number(pos?.topPct ?? 0.78), 0.06, 0.90),
		}));
	} catch {
		// ignore
	}
}

// ─── Base64 Playlist Share Code & Auto-Backup Helpers ───────────────────────
function utf8ToBase64(str) {
	const bytes = new TextEncoder().encode(str);
	let bin = "";
	for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
	return btoa(bin);
}

function base64ToUtf8(b64) {
	const bin = atob(b64);
	const bytes = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
	return new TextDecoder().decode(bytes);
}

function encodePlaylistCode({ name, ruleset, entries }) {
	const compact = (entries || []).map((e) => [
		Number(e.bid || e.beatmapId || 0),
		Math.round(Number(e.rate || 1) * 100) / 100,
		normalizeMods(e.mods || "", false),
		Math.max(1, Math.round(Number(e.repeat || 1))),
	]).filter((t) => t[0] > 0);
	const payload = {
		v: 1,
		n: String(name || "Shared Playlist").slice(0, 80),
		r: String(ruleset || "mania7k"),
		t: Date.now(),
		e: compact,
	};
	return SHARE_PREFIX + utf8ToBase64(JSON.stringify(payload));
}

function decodePlaylistCode(raw) {
	const s = String(raw || "").trim();
	if (!s) throw new Error("请先粘贴 Base64 歌单分享码。");
	const b64 = s.startsWith(SHARE_PREFIX) ? s.slice(SHARE_PREFIX.length).trim() : s;
	let obj;
	try {
		obj = JSON.parse(base64ToUtf8(b64));
	} catch {
		throw new Error("Base64 分享码格式无效或已损坏，请检查是否完整复制。");
	}
	if (!obj || !Array.isArray(obj.e) || !obj.e.length) {
		throw new Error("分享码中不包含有效曲目列表。");
	}
	const entries = [];
	for (const row of obj.e) {
		if (!Array.isArray(row) || row.length < 1) continue;
		const bid = Number(row[0] || 0);
		if (!Number.isFinite(bid) || bid <= 0) continue;
		const rate = clamp(Math.round(Number(row[1] || 1) * 100) / 100, 0.5, 2.0);
		const mods = normalizeMods(row[2] || "", false);
		const repeat = clamp(Math.round(Number(row[3] || 1)), 1, 99);
		entries.push({ bid, rate, mods, repeat });
	}
	if (!entries.length) throw new Error("解析后有效曲目为 0 条。");
	return {
		name: String(obj.n || "Imported Playlist").slice(0, 80),
		ruleset: String(obj.r || "mania7k"),
		createdAt: Number(obj.t || Date.now()),
		entries,
	};
}

function loadPlaylistBackups() {
	try {
		const raw = localStorage.getItem(PL_BACKUPS_KEY);
		if (!raw) return [];
		const arr = JSON.parse(raw);
		return Array.isArray(arr) ? arr : [];
	} catch {
		return [];
	}
}

function savePlaylistBackups(list) {
	try {
		localStorage.setItem(PL_BACKUPS_KEY, JSON.stringify((list || []).slice(0, 20)));
	} catch {
		// ignore
	}
}

function addPlaylistBackup({ name, ruleset, entries, reason }) {
	const code = encodePlaylistCode({ name, ruleset, entries });
	const rec = {
		id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
		savedAt: Date.now(),
		name: String(name || "Backup"),
		ruleset: String(ruleset || "mania7k"),
		count: entries.length,
		reason: reason || "覆盖前自动备份",
		code,
	};
	const next = [rec, ...loadPlaylistBackups()].slice(0, 20);
	savePlaylistBackups(next);
	return rec;
}

async function copyText(text) {
	try {
		if (navigator.clipboard?.writeText) {
			await navigator.clipboard.writeText(text);
			return true;
		}
	} catch {
		// fallback below
	}
	try {
		const ta = document.createElement("textarea");
		ta.value = text;
		ta.style.cssText = "position:fixed;opacity:0;pointer-events:none;";
		document.body.appendChild(ta);
		ta.select();
		const ok = document.execCommand("copy");
		ta.remove();
		return ok;
	} catch {
		return false;
	}
}

function summarizeOfflineWindow(rows, { closedAt, openedAt, ruleset }) {
	const startTs = Number(closedAt) || 0;
	const endTs = Number(openedAt) || Date.now();
	const graceEnd = endTs + 15000;
	const bySkill = {};
	const byMap = new Map();
	let plays = 0;
	let totalXp = 0;

	for (const r of rows) {
		const playedAt = Number(r.playedAt || 0);
		if (playedAt <= startTs || playedAt > graceEnd) continue;
		const bid = Number(r.beatmapId);
		let gains = null;
		try {
			gains = typeof r.gains === "string" ? JSON.parse(r.gains) : r.gains;
		} catch {
			continue;
		}
		if (!gains || typeof gains !== "object") continue;
		if (!rowMatchesRuleset(ruleset, bid, gains)) continue;

		plays++;
		let playXp = 0;
		for (const [sk, rawV] of Object.entries(gains)) {
			const v = Number(rawV || 0);
			if (v > 0) {
				bySkill[sk] = (bySkill[sk] || 0) + v;
				playXp += v;
				totalXp += v;
			}
		}
		const prevMap = byMap.get(bid) || { bid, plays: 0, xp: 0 };
		prevMap.plays += 1;
		prevMap.xp += playXp;
		byMap.set(bid, prevMap);
	}

	const topMaps = [...byMap.values()]
		.sort((a, b) => b.xp - a.xp)
		.slice(0, 3)
		.map((m) => {
			const meta = metaCache.get(m.bid);
			return {
				bid: m.bid,
				title: meta?.title || `Beatmap #${m.bid}`,
				plays: m.plays,
				xp: Math.round(m.xp),
			};
		});

	const sortedSkills = Object.fromEntries(
		Object.entries(bySkill)
			.sort((a, b) => b[1] - a[1])
			.map(([k, v]) => [k, Math.round(v)]),
	);

	return {
		id: `${startTs}-${endTs}`,
		closedAt: startTs,
		openedAt: endTs,
		durationSec: Math.max(0, Math.round((endTs - startTs) / 1000)),
		plays,
		totalXp: Math.round(totalXp),
		bySkill: sortedSkills,
		topMaps,
		ruleset,
	};
}

function median(arr) {
	if (!arr.length) return 0;
	const sorted = [...arr].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function clamp(v, lo, hi) {
	return v < lo ? lo : v > hi ? hi : v;
}

// Critical fix: desktop library total_length is in milliseconds (e.g. 210000ms = 210s)!
function normalizeDurSec(raw) {
	let d = Number(raw || 0);
	if (!Number.isFinite(d) || d <= 0) return 0;
	if (d > 3600) d = d / 1000; // convert ms -> sec
	return d > 0 ? d : 0;
}

function csvCell(v) {
	const s = String(v ?? "");
	return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function normalizeMods(modsStr) {
	const list = String(modsStr || "")
		.split(",")
		.map((s) => s.trim().toUpperCase())
		.filter((s) => /^[A-Z]{2}$/.test(s));
	const set = new Set(list);
	const order = ["EZ", "NF", "HR", "SD", "PF", "JT", "HD", "FL", "RT"];
	const out = order.filter((m) => set.has(m));
	for (const m of set) {
		if (!out.includes(m)) out.push(m);
	}
	return out.join(",");
}

// Official oss!idle Speed rate-unlock formula from playManager-BCFneF_3.js:
// Ak(upgrades, prestige) = upgrades + prestige; Vs = 0.05; minRate = max(0.50, 1 - steps*0.05); maxRate = min(1.50, 1 + steps*0.05)
function spReadLiveStateSkillsMap(host = null) {
	const out = new Map();
	try {
		const raw = (host?.state?.current?.() || globalThis.ossIdle?.state?.current?.())?.skills;
		if (Array.isArray(raw)) {
			for (const item of raw) {
				const k = String(item?.skill || item?.name || "").toLowerCase();
				if (k) out.set(k, item);
			}
		} else if (raw && typeof raw === "object") {
			for (const [k, v] of Object.entries(raw)) {
				if (v && typeof v === "object") out.set(String(k).toLowerCase(), v);
			}
		}
	} catch { /* ignore */ }
	return out;
}

function spUnlockedRateBounds(data, host = null) {
	const liveStSp = spReadLiveStateSkillsMap(host).get("speed") || null;
	const apiSp = data?.liveProfile?.skills?.speed;
	const dbSp = data?.skillDetails?.speed;
	const hasLive = Boolean(liveStSp && (typeof liveStSp.upgrades === "number" || typeof liveStSp.prestige === "number" || liveStSp.level > 0));
	const hasApi = Boolean(apiSp && (apiSp.level > 0 || apiSp.prestige > 0 || apiSp.upgrades > 0));
	const hasDb = Boolean(dbSp && (dbSp.level > 0 || dbSp.prestige > 0 || dbSp.upgrades > 0));
	if (!hasLive && !hasApi && !hasDb) {
		return { minRate: 0.50, maxRate: 1.50, steps: 10, upgrades: 0, prestige: 0, restricted: false, known: false };
	}
	let upgrades = 0;
	let prestige = 0;
	if (hasLive) {
		prestige = Number(liveStSp.prestige ?? apiSp?.prestige ?? dbSp?.prestige ?? 0);
		upgrades = Number(liveStSp.upgrades ?? apiSp?.upgrades ?? dbSp?.upgrades ?? 0);
	} else if (hasApi && hasDb) {
		const apiP = Number(apiSp.prestige ?? 0);
		const dbP = Number(dbSp.prestige ?? 0);
		if (dbP > apiP) {
			prestige = dbP;
			upgrades = Number(dbSp.upgrades ?? 0);
		} else if (apiP > dbP) {
			prestige = apiP;
			upgrades = Number(apiSp.upgrades ?? 0);
		} else {
			prestige = apiP;
			upgrades = Math.max(Number(apiSp.upgrades ?? 0), Number(dbSp.upgrades ?? 0));
		}
	} else if (hasApi) {
		prestige = Number(apiSp.prestige ?? 0);
		upgrades = Number(apiSp.upgrades ?? 0);
	} else {
		prestige = Number(dbSp?.prestige ?? 0);
		upgrades = Number(dbSp?.upgrades ?? 0);
	}
	const steps = Math.max(0, Math.round(upgrades) + Math.round(prestige));
	const minRate = Math.round(Math.max(0.50, 1 - steps * 0.05) * 100) / 100;
	const maxRate = Math.round(Math.min(1.50, 1 + steps * 0.05) * 100) / 100;
	return {
		minRate,
		maxRate,
		steps,
		upgrades: Math.round(upgrades),
		prestige: Math.round(prestige),
		restricted: minRate > 0.501 || maxRate < 1.499,
		known: true,
	};
}

function spIsRateUnlocked(rate, bounds) {
	if (!bounds || !bounds.restricted) return true;
	const r = Number(rate || 1);
	return r >= bounds.minRate - 0.001 && r <= bounds.maxRate + 0.001;
}

// ─── Exact oss!idle Skill XP Multiplier & Live Range Projector (Scheme A + B) ─
// Official playManager-BCFneF_3.js formula:
// s3(od) = max(1, min(od, 2.5 * od^log10(2))), i3(u, od) = 1 + 0.1 * u * s3(od), o3(p) = 1.1^p, c3 = i3 * o3
const SP_OD_LOG10_2 = Math.log10(2);
const SP_XP_MULT_LEDGER_KEY = "sp_xp_mult_ledger_v1";

function spSkillXpMultiplier(upgrades = 0, overdrive = 0, prestige = 0) {
	const up = Math.max(0, Number(upgrades) || 0);
	const od = Math.max(0, Number(overdrive) || 0);
	const pr = Math.max(0, Number(prestige) || 0);
	const s3 = od > 0 ? Math.max(1, Math.min(od, 2.5 * Math.pow(od, SP_OD_LOG10_2))) : 1;
	const i3 = 1 + 0.1 * up * s3;
	const o3 = Math.pow(1.1, pr);
	return i3 * o3;
}

function spQuantileSorted(sortedArr, q) {
	if (!sortedArr || !sortedArr.length) return 0;
	if (sortedArr.length === 1) return sortedArr[0];
	const pos = clamp(q, 0, 1) * (sortedArr.length - 1);
	const lo = Math.floor(pos);
	const hi = Math.min(sortedArr.length - 1, lo + 1);
	const frac = pos - lo;
	return sortedArr[lo] + (sortedArr[hi] - sortedArr[lo]) * frac;
}

function spLoadXpMultLedger(charKey) {
	const empty = { epochs: {}, timeline: [], scoreMults: {} };
	try {
		const raw = localStorage.getItem(SP_XP_MULT_LEDGER_KEY);
		if (!raw) return empty;
		const parsed = JSON.parse(raw);
		const entry = parsed?.[charKey];
		if (!entry || typeof entry !== "object") return empty;
		return {
			epochs: entry.epochs && typeof entry.epochs === "object" ? entry.epochs : {},
			timeline: Array.isArray(entry.timeline) ? entry.timeline : [],
			scoreMults: entry.scoreMults && typeof entry.scoreMults === "object" ? entry.scoreMults : {},
		};
	} catch {
		return empty;
	}
}

function spSaveXpMultLedger(charKey, ledger) {
	try {
		const raw = localStorage.getItem(SP_XP_MULT_LEDGER_KEY);
		const root = raw ? JSON.parse(raw) : {};
		if (root && typeof root === "object") {
			root[charKey] = ledger;
			const keys = Object.keys(root);
			if (keys.length > 4) {
				for (const k of keys.slice(0, keys.length - 4)) delete root[k];
			}
			localStorage.setItem(SP_XP_MULT_LEDGER_KEY, JSON.stringify(root));
		}
	} catch {
		// ignore quota errors
	}
}

function spBuildLiveXpProjector(characterId, skillDetails, skills, rows, now) {
	const charKey = characterId ? `c_${characterId}` : "c_default";
	const ledger = spLoadXpMultLedger(charKey);
	let dirty = false;

	const curMults = {};
	const curStates = {};
	let hasAnyKnownSkill = false;
	for (const sk of skills) {
		const s = skillDetails?.[sk];
		const up = Number(s?.upgrades || 0);
		const od = Number(s?.overdrive || 0);
		const pr = Number(s?.prestige || 0);
		const lv = Number(s?.level || 0);
		if (lv > 0 || pr > 0 || up > 0 || od > 0) hasAnyKnownSkill = true;
		const mult = spSkillXpMultiplier(up, od, pr);
		curMults[sk] = +mult.toFixed(4);
		curStates[sk] = { upgrades: up, overdrive: od, prestige: pr, level: lv, mult: curMults[sk] };

		const ep = ledger.epochs[sk];
		if (!ep) {
			if (hasAnyKnownSkill) {
				ledger.epochs[sk] = { prestige: pr, changedAt: 0, peakMult: curMults[sk], prevPeakMult: 0, lastMult: curMults[sk] };
				dirty = true;
			}
		} else if (pr > Number(ep.prestige || 0)) {
			// Official Prestige detected! Record exact epoch boundary and pre-Prestige peak multiplier
			const prevPeak = Math.max(Number(ep.peakMult || 1), Number(ep.lastMult || 1));
			ledger.epochs[sk] = {
				prestige: pr,
				changedAt: now,
				peakMult: curMults[sk],
				prevPeakMult: +prevPeak.toFixed(4),
				lastMult: curMults[sk],
			};
			dirty = true;
		} else if (pr === Number(ep.prestige || 0)) {
			const nextPeak = Math.max(Number(ep.peakMult || curMults[sk]), curMults[sk]);
			if (Math.abs(nextPeak - Number(ep.peakMult || 0)) > 0.005 || Math.abs(curMults[sk] - Number(ep.lastMult || 0)) > 0.005) {
				ep.peakMult = +nextPeak.toFixed(4);
				ep.lastMult = curMults[sk];
				dirty = true;
			}
		}
	}

	// Append timeline snapshot only when any skill multiplier shifted by >= 1.5% (zero churn on idle refresh!)
	if (hasAnyKnownSkill) {
		const lastSnap = ledger.timeline.length ? ledger.timeline[ledger.timeline.length - 1] : null;
		let multShifted = !lastSnap;
		if (lastSnap && lastSnap.m) {
			for (const sk of skills) {
				const prevM = Number(lastSnap.m[sk] || 1);
				if (Math.abs(curMults[sk] - prevM) / Math.max(0.1, prevM) >= 0.015) {
					multShifted = true;
					break;
				}
			}
		}
		if (multShifted) {
			ledger.timeline.push({ t: now, m: { ...curMults } });
			if (ledger.timeline.length > 240) ledger.timeline = ledger.timeline.slice(-240);
			dirty = true;
		}
	}

	const tl = ledger.timeline;
	const firstTlTs = tl.length ? tl[0].t : Infinity;

	const lookupTimelineMult = (playedAt, sk) => {
		if (!tl.length || playedAt < firstTlTs - 120000) return null;
		let lo = 0;
		let hi = tl.length - 1;
		let best = 0;
		while (lo <= hi) {
			const mid = (lo + hi) >> 1;
			if (tl[mid].t <= playedAt + 5000) {
				best = mid;
				lo = mid + 1;
			} else {
				hi = mid - 1;
			}
		}
		const m = Number(tl[best]?.m?.[sk] || 0);
		return m > 0 ? m : null;
	};

	// Tag newly arrived scores with exact play-time multipliers (bounded to latest 800 scoreIds)
	if (hasAnyKnownSkill && Array.isArray(rows) && rows.length) {
		let taggedNew = 0;
		for (let i = Math.max(0, rows.length - 80); i < rows.length; i++) {
			const r = rows[i];
			const sid = Number(r?.id || 0);
			const ts = Number(r?.playedAt || 0);
			if (!(sid > 0) || ledger.scoreMults[sid]) continue;
			if (ts >= firstTlTs - 120000 || Math.abs(now - ts) <= 180000) {
				const snap = {};
				for (const sk of skills) {
					snap[sk] = lookupTimelineMult(ts, sk) || curMults[sk];
				}
				ledger.scoreMults[sid] = snap;
				taggedNew++;
			}
		}
		if (taggedNew > 0) {
			const sKeys = Object.keys(ledger.scoreMults);
			if (sKeys.length > 800) {
				sKeys.sort((a, b) => Number(a) - Number(b));
				for (const k of sKeys.slice(0, sKeys.length - 800)) delete ledger.scoreMults[k];
			}
			dirty = true;
		}
	}

	if (dirty) spSaveXpMultLedger(charKey, ledger);

	const getMultAtPlay = (scoreId, playedAt, sk) => {
		if (scoreId > 0 && ledger.scoreMults[scoreId]?.[sk] > 0) {
			return { mult: Number(ledger.scoreMults[scoreId][sk]), exact: true };
		}
		const tlM = lookupTimelineMult(playedAt, sk);
		if (tlM && tlM > 0) return { mult: tlM, exact: true };
		return { mult: null, exact: false };
	};

	// Scheme B: Pre-compute per-skill legacy calibration (Anchor plays vs Prestige Epoch ratio)
	const calibBySkill = {};
	const comboBuckets = new Map();
	if (Array.isArray(rows)) {
		for (const r of rows) {
			const sid = Number(r?.id || 0);
			const bid = Number(r?.beatmapId || 0);
			const rate = Math.round(Number(r?.rate || 1) * 100) / 100;
			const mods = normalizeMods(r?.mods || "");
			const ts = Number(r?.playedAt || 0);
			let gains = r?.gains;
			if (typeof gains === "string") {
				try { gains = JSON.parse(gains); } catch { continue; }
			}
			if (!gains || typeof gains !== "object") continue;
			const ck = `${bid}|${rate}|${mods}`;
			let b = comboBuckets.get(ck);
			if (!b) { b = []; comboBuckets.set(ck, b); }
			b.push({ sid, ts, gains });
		}
	}

	for (const sk of skills) {
		const curM = curMults[sk] || 1;
		const ep = ledger.epochs[sk] || { prestige: curStates[sk].prestige, changedAt: 0, peakMult: curM, prevPeakMult: 0 };
		const anchorRatios = [];
		let exactPlayCount = 0;

		for (const plays of comboBuckets.values()) {
			const liveVals = [];
			const legacyVals = [];
			for (const p of plays) {
				const v = Number(p.gains[sk] || 0);
				if (!(v > 0)) continue;
				const info = getMultAtPlay(p.sid, p.ts, sk);
				if (info.exact && info.mult > 0) {
					exactPlayCount++;
					liveVals.push((v / info.mult) * curM);
				} else if (ep.changedAt > 0 && p.ts >= ep.changedAt) {
					liveVals.push(v);
				} else {
					legacyVals.push(v);
				}
			}
			if (liveVals.length && legacyVals.length) {
				const lMed = median(liveVals.slice(-5));
				const hMed = median(legacyVals.slice(-5));
				if (lMed > 0 && hMed > 0) {
					anchorRatios.push(clamp(lMed / hMed, 0.04, 15.0));
				}
			}
		}

		let legacyScale = 1.0;
		let mode = exactPlayCount > 0 ? "live-exact" : "hist";
		if (anchorRatios.length > 0) {
			legacyScale = clamp(median(anchorRatios), 0.04, 15.0);
			mode = "anchor";
		} else if (ep.prevPeakMult > curM * 1.12) {
			legacyScale = clamp(curM / ep.prevPeakMult, 0.05, 1.0);
			mode = "epoch-est";
		}

		calibBySkill[sk] = {
			curMult: curM,
			upgrades: curStates[sk].upgrades,
			overdrive: curStates[sk].overdrive,
			prestige: curStates[sk].prestige,
			changedAt: ep.changedAt || 0,
			prevPeakMult: ep.prevPeakMult || 0,
			legacyScale: +legacyScale.toFixed(4),
			anchorCount: anchorRatios.length,
			exactPlayCount,
			mode,
		};
	}

	const projectPlay = (scoreId, playedAt, sk, rawVal) => {
		const v = Number(rawVal || 0);
		if (!(v > 0)) return { xp: 0, exact: false, mode: "zero" };
		const cal = calibBySkill[sk];
		if (!cal) return { xp: v, exact: false, mode: "hist" };
		const info = getMultAtPlay(scoreId, playedAt, sk);
		if (info.exact && info.mult > 0) {
			return { xp: (v / info.mult) * cal.curMult, exact: true, mode: "live-exact" };
		}
		if (cal.changedAt > 0 && playedAt >= cal.changedAt) {
			return { xp: v, exact: true, mode: "epoch-live" };
		}
		return { xp: v * cal.legacyScale, exact: false, mode: cal.mode };
	};

	const summary = {
		bySkill: calibBySkill,
		hasPrestigeDrop: skills.some((sk) => {
			const c = calibBySkill[sk];
			return c && (c.mode === "epoch-est" || (c.mode === "anchor" && c.legacyScale < 0.85));
		}),
	};

	return { projectPlay, calibBySkill, curMults, summary };
}

// ─── Exact oss!idle Warm-up / Fatigue Engine (shared/fatigue.ts) ────────────
const SP_STRAIN_CAP = 420;
const SP_FATIGUE_FROM = 300;
const SP_WARM_MINUTES = 90;
const SP_WARM_EARLY = 30;
const SP_GEAR_LADDER = 10;
const SP_GEAR_SPEED = 0.1;
const SP_GEAR_HOLD = 3;
const SP_GEAR_DECAY = 0.7;
const SP_HALF_WARM = 300;
const SP_COLD_MINUTES = 360;
const SP_SWEET_SPOT = 0.9;
const SP_BAR_ZONES = [0.4, 0.6, 0.8];
const SP_PHYSICAL_SKILLS = {
	mania7k: ["speed", "stamina", "jacks", "ln"],
	mania4k: ["speed", "stamina", "jackspeed", "coordination"],
};
const SP_CORE_PHYSICAL_SKILLS = {
	mania7k: ["speed", "stamina", "jacks"],
	mania4k: ["speed", "stamina", "jackspeed", "coordination"],
};

function spCubicBezier(x1, y1, x2, y2) {
	const sampleX = (t) => ((3 * x1 - 3 * x2 + 1) * t + (3 * x2 - 6 * x1)) * t * t + 3 * x1 * t;
	const sampleY = (t) => ((3 * y1 - 3 * y2 + 1) * t + (3 * y2 - 6 * y1)) * t * t + 3 * y1 * t;
	return (x) => {
		const cx = clamp(Number(x) || 0, 0, 1);
		if (cx <= 0) return 0;
		if (cx >= 1) return 1;
		let lo = 0;
		let hi = 1;
		for (let i = 0; i < 22; i++) {
			const mid = (lo + hi) * 0.5;
			if (sampleX(mid) < cx) lo = mid;
			else hi = mid;
		}
		return sampleY((lo + hi) * 0.5);
	};
}

const SP_STRAIN_EASE = spCubicBezier(0.4, 0, 0.6, 1);

function spStrainEase(minutes, from, to) {
	return to > from ? SP_STRAIN_EASE((minutes - from) / (to - from)) : Number(minutes >= to);
}

const SP_XP_FLOOR = 0.05; // official oss!idle physical XP kept at 100% fatigue (420m)

function spFatigueOf(minutes) {
	return spStrainEase(minutes, SP_FATIGUE_FROM, SP_STRAIN_CAP);
}

function spXpKept(fatigue) {
	const f = clamp(Number(fatigue) || 0, 0, 1);
	return 1 - (1 - SP_XP_FLOOR) * f;
}

function spIsPhysicalSkill(ruleset, skill) {
	const list = SP_PHYSICAL_SKILLS[ruleset] || SP_PHYSICAL_SKILLS.mania7k;
	return list.includes(skill);
}

// Official oss!idle play-strength multiplier fR(playLevel, fatigue, warmth) from main-Dot8i9tF.js & played-BDxC3pV0.js:
// Scales physical skills' effective XP during gameplay (cold down to 50% at Lv.100; fatigued down to 25% * coldFloor = 12.5%).
function spPlayStrengthMult(playLevel = 100, fatigue = 0, warmth = 1) {
	const f = clamp(Number(fatigue) || 0, 0, 1);
	const w = clamp(warmth == null ? 1 : Number(warmth), 0, 1);
	const lvRatio = clamp(Math.max(0, Number(playLevel) || 0) / 100, 0, 1);
	const coldFloor = 1 - 0.5 * lvRatio; // 1.0 at Lv.0 -> 0.50 at Lv>=100
	const fatMult = 1 - 0.75 * f; // 1.0 -> 0.25
	const warmMult = coldFloor + (1 - coldFloor) * w;
	return clamp(fatMult * warmMult, 0.125, 1.0);
}

// ─── Official Et Compression Curve, Focus Drift Model & Prestige Advisor (played.js) ──
const SP_ET_POINTS = [[0, 0], [90, 90], [110, 100], [200, 120]];
const SP_DRIFT_FOCUS_FN = spCubicBezier(0.3, 0.4, 0.6, 0.8);
const SP_DRIFT_HOLD_FN = spCubicBezier(0.4, 0.3, 0.6, 0.7);
const SP_ACC_FOUNDATION_SKILLS = {
	mania7k: new Set(["focus", "technical", "accuracy"]),
	mania4k: new Set(["concentration", "consistency", "reading", "accuracy"]),
};

function spEtMappedLevel(effLv) {
	const lv = Number(effLv) || 0;
	if (lv <= 0) return 0;
	for (let i = 1; i < SP_ET_POINTS.length; i++) {
		const [x0, y0] = SP_ET_POINTS[i - 1];
		const [x1, y1] = SP_ET_POINTS[i];
		if (lv <= x1 || i === SP_ET_POINTS.length - 1) {
			return y0 + ((lv - x0) * (y1 - y0)) / (x1 - x0);
		}
	}
	return lv;
}

function spEtTierInfo(effLv) {
	const lv = Math.max(0, Number(effLv) || 0);
	const mapped = spEtMappedLevel(lv);
	if (lv < 90) {
		return {
			tierId: "steep",
			slope: 1.0,
			mapped,
			shortLabel: "0-90陡坡",
			cls: "pill-pass",
			tip: `有效级 ${lv.toFixed(1)}（映射 ${mapped.toFixed(1)}）：处于 0–90 级 100% 满斜率高收益区，每升 1 级提升最明显`,
		};
	}
	if (lv < 110) {
		const left = Math.max(0, 110 - lv);
		return {
			tierId: "half",
			slope: 0.5,
			mapped,
			shortLabel: "90-110折半",
			cls: "pill-xp",
			tip: `有效级 ${lv.toFixed(1)}（映射 ${mapped.toFixed(1)}）：处于 90–110 级折半斜率区（50%），再升约 ${left.toFixed(0)} 级触及 110 拐点`,
		};
	}
	return {
		tierId: "flat",
		slope: 0.222,
		mapped,
		shortLabel: "110+平缓",
		cls: "pill-unk",
		tip: `有效级 ${lv.toFixed(1)}（映射 ${mapped.toFixed(1)}）：已过 110 级大拐点，后续每级仅折算 0.22 映射级（斜率 22%），边际收益极低`,
	};
}

function spEffectiveLevelOf(skillObj) {
	const lv = Number(skillObj?.level || 0);
	const pr = Number(skillObj?.prestige || 0);
	const prog = typeof spLevelProgress === "function" ? spLevelProgress(lv, Number(skillObj?.xp || 0)) : 0;
	return lv + prog + pr;
}

// Official Focus (7K) / Concentration (4K) long-song drift model from played-BDxC3pV0.js `class y`:
// driftHoldMs = 25s + 140s * bezier(0.4,0.3,0.6,0.7)(min(1, mapped/100)) -> caps at 165s & driftFocus = 0 at effLv >= 110!
function spFocusDriftModel(effLv) {
	const lv = Math.max(0, Number(effLv) || 0);
	const mapped = spEtMappedLevel(lv);
	const r = clamp(mapped / 100, 0, 1);
	const driftFocus = Math.max(0, 1 - SP_DRIFT_FOCUS_FN(r));
	const driftHoldSec = (25000 + 140000 * SP_DRIFT_HOLD_FN(r)) / 1000;
	const evalDuration = (effDurSec) => {
		const d = Number(effDurSec || 0);
		if (!(driftFocus > 0.05) || !(d > driftHoldSec + 10)) {
			return { hasRisk: false, accDrop: 0, passDropPct: 0, excessSec: 0 };
		}
		const excessSec = Math.round(d - driftHoldSec);
		const excessRatio = clamp(excessSec / 80, 0, 1.35);
		const accDrop = clamp(driftFocus * excessRatio * 1.45, 0, 2.2);
		const passDropPct = clamp(Math.round(driftFocus * excessRatio * 11), 0, 14);
		return { hasRisk: accDrop >= 0.22, accDrop, passDropPct, excessSec };
	};
	return { effLv: lv, mapped, driftFocus, driftHoldSec, evalDuration };
}

function spGetFocusEffLevel(ruleset, skillDetails) {
	const focusKey = ruleset === "mania4k" ? "concentration" : "focus";
	const obj = skillDetails?.[focusKey];
	if (!obj || !(Number(obj.level || 0) > 0 || Number(obj.prestige || 0) > 0)) return null;
	return spEffectiveLevelOf(obj);
}

function spGetGeneStrength(genetics, skill) {
	if (!genetics || !skill) return 0;
	const rawPicks = Array.isArray(genetics.picks) ? genetics.picks : [];
	const picks = rawPicks.map((p) => (typeof p === "string" ? p : p?.skill)).filter(Boolean);
	if (!picks.length) return 0;
	if (Array.isArray(genetics.skills) && genetics.skills.length) {
		const ring = genetics.skills.map((x) => (typeof x === "string" ? x : x?.skill)).filter(Boolean);
		const at = ring.indexOf(skill);
		if (at >= 0) {
			const beside = [ring[(at + 1) % ring.length], ring[(at + ring.length - 1) % ring.length]];
			return picks.reduce((sum, p) => sum + (p === skill ? 1 : beside.includes(p) ? 0.5 : 0), 0);
		}
	}
	return picks.includes(skill) ? 1 : 0;
}

// Smart Prestige Advisor based on official effectiveLevel reset, Mindblock immunity, Et 110 inflection & Genetics ring picks
function spPrestigeAdvice(skill, skillObj, { ruleset = "mania7k", immuneSet = MINDBLOCK_IMMUNE_7K, genetics = null } = {}) {
	const lv = Number(skillObj?.level || 0);
	const pr = Number(skillObj?.prestige || 0);
	const reqLv = spPrestigeReqLevel(pr);
	const canPrest = lv >= reqLv;
	const nearPrest = lv >= Math.max(92, reqLv - 6);
	if (!canPrest && !nearPrest) return null;

	const effLv = spEffectiveLevelOf(skillObj);
	const isImm = Boolean(immuneSet?.has(skill));
	const isAccFound = Boolean((SP_ACC_FOUNDATION_SKILLS[ruleset] || SP_ACC_FOUNDATION_SKILLS.mania7k).has(skill));
	const geneStr = spGetGeneStrength(genetics, skill);

	if (isImm) {
		if (skill === "stamina" && Number(skillObj?.upgrades || 0) > 0 && canPrest) {
			return {
				tag: "重算热身",
				cls: "pill-risk",
				tip: "Stamina 转生会清零耐力升级并改变官方 Peak 热身区间！转生划算但转完后请立刻重新生成 Peak 歌单以免冷手或撞 Pushing。",
			};
		}
		return canPrest
			? { tag: "建议转生", cls: "pill-pass", tip: "免疫 Mindblock 回满速度极快，转生叠加经验倍率并收割 Overdrive 换基因非常划算。" }
			: { tag: "满级可转", cls: "pill-pass", tip: `距转生门槛 Lv.${reqLv} 很近，免疫 Mindblock 达标后建议直接转生。` };
	}
	if (isAccFound) {
		if (geneStr >= 0.5) {
			return {
				tag: "按基因可转",
				cls: "pill-xp",
				tip: `当前基因环已覆盖此树（强度 ${geneStr}），转生可收割 Overdrive 并永久 +1 有效级/升级上限；注意转生后局内 effectiveLevel 会短暂归零，冲榜期建议避开。`,
			};
		}
		if (effLv < 110) {
			return canPrest
				? {
						tag: "非冲榜可转",
						cls: "pill-risk",
						tip: `该技能吃 Mindblock 且直接决定局内准度/防漂移；但官方 Lv.100 起存在 10.1M 经验断崖（100→109 需 16.51 亿 XP），不转生硬憋无法触及有效级 110。冲榜期建议暂泊 Lv.${reqLv} 避开掉准阵痛；空档期应分批转生，靠 Prestige 永久叠加有效级与 ×1.1 倍率。`,
				  }
				: {
						tag: "临近转生",
						cls: "pill-unk",
						tip: `距转生门槛 Lv.${reqLv} 很近（当前有效级 ${effLv.toFixed(1)}）；满级后若正冲榜可暂泊 Lv.${reqLv}，非冲榜空档期再转生叠 Prestige 冲击 110 有效级拐点。`,
				  };
		}
		return {
			tag: "可暂不转",
			cls: "pill-unk",
			tip: "已过有效级 110 拐点且基因环未选此树；除非准备切基因树拿 Overdrive，否则保留高有效级稳住局内准度更舒服。",
		};
	}
	return {
		tag: geneStr >= 0.5 ? "按基因可转" : "按需转生",
		cls: geneStr >= 0.5 ? "pill-xp" : "pill",
		tip: "该技能受 Mindblock 衰减影响、重爬较慢；若当前不冲对应图型榜单或需要基因树 Overdrive 再转生。",
	};
}

// Dynamic "短板攻坚" ROI skill selector: evaluates live effectiveLevel x Et slope x accuracy impact weight
function spComputeWeakSkillPreset(data) {
	const skills = data?.skills || SKILLS_7K;
	const ruleset = data?.ruleset || "mania7k";
	const details = data?.skillDetails || {};
	const focusKey = ruleset === "mania4k" ? "concentration" : "focus";
	const knownLvs = skills
		.map((sk) => spEffectiveLevelOf(details[sk]))
		.filter((v) => v > 0);
	if (knownLvs.length < 3) {
		return (ruleset === "mania4k" ? ["concentration", "consistency", "reading", "accuracy"] : ["focus", "sv", "memory", "technical"])
			.filter((s) => skills.includes(s));
	}
	const medLv = median(knownLvs);
	const scored = [];
	for (const sk of skills) {
		const validCnt = (data?.rankings?.[sk] || []).filter((it) => it.plays >= 1 && !it.outdated && it.medXp > 0).length;
		if (validCnt <= 0) continue;
		const hasDetail = details[sk] && typeof details[sk].level === "number";
		const effLv = hasDetail ? spEffectiveLevelOf(details[sk]) : medLv;
		const et = spEtTierInfo(effLv);
		let w = 1.0;
		if (sk === focusKey) w = ruleset === "mania7k" ? 1.55 : 1.30;
		else if (sk === "technical" || sk === "reading" || sk === "consistency") w = 1.25;
		else if (sk === "sv" || sk === "speedjam") w = 1.12;
		else if (sk === "accuracy") w = effLv < 90 ? 1.18 : 0.42;
		else if (sk === "memory") w = 0.92;
		const gapBoost = 1 + clamp((medLv - effLv) / 28, -0.25, 1.45);
		const roi = et.slope * w * gapBoost;
		scored.push({ sk, roi, effLv });
	}
	scored.sort((a, b) => b.roi - a.roi);
	const picked = scored.slice(0, 4).map((x) => x.sk);
	return picked.length ? picked : skills.slice(0, 4);
}

// Concise 1-line real-time Accuracy Bottleneck Diagnosis for Skills & BP Push tabs
function spDiagnoseAccBottleneck({ ruleset = "mania7k", skills = SKILLS_7K, mergedSkills = {}, warmup = null, warmProfile = null }) {
	const focusKey = ruleset === "mania4k" ? "concentration" : "focus";
	const techKey = ruleset === "mania4k" ? "reading" : "technical";
	const svKey = ruleset === "mania4k" ? "speedjam" : "sv";
	const physKeys = SP_PHYSICAL_SKILLS[ruleset] || SP_PHYSICAL_SKILLS.mania7k;
	const physLvs = physKeys.map((k) => spEffectiveLevelOf(mergedSkills[k])).filter((v) => v > 0);
	const physMed = physLvs.length ? median(physLvs) : 0;

	const focusObj = mergedSkills[focusKey];
	const focusEff = focusObj && (focusObj.level > 0 || focusObj.prestige > 0) ? spEffectiveLevelOf(focusObj) : null;
	const focusDrift = focusEff != null ? spFocusDriftModel(focusEff) : null;
	const accObj = mergedSkills.accuracy;
	const accEff = accObj && (accObj.level > 0 || accObj.prestige > 0) ? spEffectiveLevelOf(accObj) : null;
	const techObj = mergedSkills[techKey];
	const techEff = techObj && (techObj.level > 0 || techObj.prestige > 0) ? spEffectiveLevelOf(techObj) : null;
	const svObj = mergedSkills[svKey];
	const svEff = svObj && (svObj.level > 0 || svObj.prestige > 0) ? spEffectiveLevelOf(svObj) : null;

	const shape = warmProfile?.shape || spWarmShape(Number(mergedSkills?.stamina?.upgrades || 0), warmProfile?.warmGenes || {});
	const hasBar = Boolean(warmup?.live) && typeof warmup?.bar === "number" && Number.isFinite(warmup.bar);
	const wuBar = hasBar ? clamp(warmup.bar, 0, 1) : null;
	const wuLive = Boolean(warmup?.live) && (Number.isFinite(warmup?.minutes) || hasBar);
	const wuMin = Number.isFinite(warmup?.minutes) && warmup.minutes > 0
		? Number(warmup.minutes)
		: (wuBar != null ? shape.minutesAtBar(wuBar) : null);
	const wuFat = wuBar != null && wuBar < 0.78
		? 0
		: (wuMin != null ? spFatigueOf(wuMin) : 0);
	// Respect server warmup.bar (which includes live momentum gear): bar >= 0.40 is Peak (100% warmed up, never "冷手"!)
	const rawWarmth = wuMin != null ? spWarmthAt(wuMin, shape.curve) : 1;
	const wuWarmth = wuBar != null
		? (wuBar >= 0.40 ? 1.0 : Math.max(rawWarmth, clamp(wuBar / 0.40, 0, 1)))
		: rawWarmth;
	const wuStr = wuLive ? spPlayStrengthMult(100, wuFat, wuWarmth) : 1;

	const issues = [];
	let severity = "ok";
	if (wuFat > 0.02 || (wuBar != null && wuBar >= 0.80)) {
		severity = "warn";
		issues.push(`疲劳 ${wuMin != null ? `${Math.round(wuMin)}m` : `${Math.round((wuBar || 0.85) * 100)}%`}（物理发挥≈${Math.round(wuStr * 100)}%/XP×${Math.round(spXpKept(wuFat) * 100)}%）`);
	} else if (wuLive && (wuBar != null ? wuBar < 0.38 : wuWarmth < 0.88)) {
		severity = "warn";
		issues.push(`未热身 ${Math.round((wuBar ?? 0.25) * 100)}%（物理发挥≈${Math.round(wuStr * 100)}%）`);
	}
	if (focusEff != null && focusEff < 90 && (physMed === 0 || focusEff <= physMed - 8)) {
		if (severity !== "warn") severity = "warn";
		issues.push(`${SKILL_SHORT[focusKey]?.[0] || focusKey} 有效级 ${Math.floor(focusEff)}（>${fmtTime(focusDrift.driftHoldSec)} 长曲易漂移/Choke，优先拉到 90+）`);
	}
	if (techEff != null && techEff < 92 && physMed > 0 && techEff <= physMed - 10) {
		issues.push(`${SKILL_SHORT[techKey]?.[0] || techKey} 有效级 ${Math.floor(techEff)}（复杂读谱易掉准）`);
	}
	if (svEff != null && svEff < 80 && physMed > 0 && svEff <= physMed - 20) {
		issues.push(`${SKILL_SHORT[svKey]?.[0] || svKey} 有效级 ${Math.floor(svEff)}（变速图掉准明显）`);
	}

	let tail = "";
	if (accEff != null && accEff >= 90 && issues.length > 0) {
		tail = ` ｜ Accuracy 已达 Lv.${Math.floor(accEff)}（过 90 级高收益区），先解上述短板比硬肝 Acc 提准快得多`;
	} else if (accEff != null && accEff < 85 && !issues.length) {
		severity = "info";
		issues.push(`Accuracy 有效级 ${Math.floor(accEff)}（仍在 0–90 陡坡区，补准度收益高）`);
	}

	const text = issues.length
		? `准度瓶颈诊断：${issues.map((s, i) => `①②③④`[i] ? `${"①②③④"[i]} ${s}` : s).join(" · ")}${tail}`
		: (focusEff != null
			? `准度底座健康：热身与核心底座均无明显断层（${SKILL_SHORT[focusKey]?.[0] || focusKey} 无漂移歌长 ${focusDrift.driftFocus <= 0.05 ? "全曲免疫" : `≤${fmtTime(focusDrift.driftHoldSec)}`}）`
			: "");

	return { severity, text, focusDrift, wuFat, wuWarmth, wuStr };
}

// Combined thermal XP multiplier for a single play at `minutes`:
// 1. Direct server Fatigue XP cut (`spXpKept`: 100% -> 5%) on physical skills when minutes > 300.
// 2. Bounded Cold / Fatigue play-strength (`fR`) fail/accuracy yield penalty on demanding physical maps.
function spEffectiveThermalXpMult({
	ruleset = "mania7k",
	skill = "",
	minutes = 100,
	shape = null,
	strainShare = 0.5,
	srRatio = 0.85,
	playLevel = 100,
}) {
	const m = clamp(Number(minutes) || 0, 0, SP_STRAIN_CAP);
	const sh = shape || spWarmShape(0, {});
	const fatigue = spFatigueOf(m);
	const warmth = spWarmthAt(m, sh.curve);
	const isPhys = spIsPhysicalSkill(ruleset, skill);
	const fatXpMult = isPhys ? spXpKept(fatigue) : 1.0;
	const strengthMult = spPlayStrengthMult(playLevel, fatigue, warmth);

	let perfYieldMult = 1.0;
	if (strengthMult < 0.92 && (srRatio >= 0.76 || strainShare >= 0.44)) {
		const deficit = clamp((0.92 - strengthMult) / 0.80, 0, 1);
		const intensity = clamp((Math.max(srRatio, strainShare + 0.28) - 0.74) / 0.36, 0, 1);
		// Physical skills feel both miss/fail loss & acc loss; non-physical skills on hard maps feel fail risk if physical skills collapse
		const scale = isPhys ? 0.42 : 0.22;
		perfYieldMult = clamp(1 - deficit * intensity * scale, 0.35, 1.0);
	}
	return {
		xpMult: fatXpMult * perfYieldMult,
		fatXpMult,
		perfYieldMult,
		strengthMult,
		fatigue,
		warmth,
		isPhys,
	};
}

// Resolve a map entry's strain model using xpPace recent multi-skill gains + metaCache SR
function resolveEntryStrainForSim(bid, rate, mods, effSec, xpPace, thermalCtx) {
	const r = Math.round(Number(rate || 1) * 100) / 100;
	const m = normalizeMods(mods || "", false);
	const meta = metaCache.get(bid);
	const effSr = meta?.sr > 0 ? meta.sr * Math.pow(r, 0.85) : 0;
	const safeSr = Number(thermalCtx?.safeSr || 0);
	const ruleset = thermalCtx?.ruleset || "mania7k";
	const ck = `${bid}|${r}|${m}`;
	const recObj = xpPace?.comboXp?.get(ck)?.recent || xpPace?.mapXpFallback?.get(bid)?.recent || null;
	let medGains = null;
	if (recObj) {
		medGains = {};
		for (const [k, arr] of Object.entries(recObj)) {
			if (Array.isArray(arr) && arr.length) {
				const mv = median(arr);
				if (mv > 0) medGains[k] = mv;
			}
		}
	}
	const sm = estimateMapStrainModel({
		ruleset,
		rate: r,
		effSr,
		safeSr,
		avgPp: 0,
		avgMiss: 10,
		effDur: effSec,
		medGains,
	});
	const srRatio = (effSr > 0 && safeSr > 0) ? (effSr / safeSr) : clamp(sm.strainShare + 0.35, 0.45, 1.05);
	return { strainShare: sm.strainShare, srRatio, heatTag: sm.heatTag };
}

// Trace warm-up/fatigue evolution across one full pass of a playlist (used by PassCheckTab & SkillsTab)
function simulatePlaylistThermalTrace(entries, thermalCtx, delaySec = 3) {
	if (!entries?.length || !thermalCtx?.shape) return null;
	const shape = thermalCtx.shape;
	const warmGenes = thermalCtx.warmGenes || {};
	const gapMin = Math.max(0.05, Number(delaySec || 3) / 60);
	const avgPhysLv = Number(thermalCtx.avgPhysLv || 100);
	let simMin = Number.isFinite(thermalCtx.startMin) ? clamp(thermalCtx.startMin, 0, SP_STRAIN_CAP) : shape.minutesAtBar(0.5);
	const startMin = simMin;
	const startBar = shape.barAt(simMin);
	let minBar = startBar;
	let maxBar = startBar;
	let coldRuns = 0;
	let fatRuns = 0;
	let totalRuns = 0;
	const perEntry = [];

	for (const e of entries) {
		const bid = Number(e.bid || e.beatmapId || 0);
		const rate = Math.round(Number(e.rate || 1) * 100) / 100;
		const mods = normalizeMods(e.mods || "", false);
		const rep = Math.max(1, Number(e.repeat || 1));
		const meta = metaCache.get(bid);
		const effSec = Number(e.effSec || 0) || Math.max(20, (normalizeDurSec(meta?.dur || 0) || 150) / Math.max(0.5, rate));
		const durMin = Math.max(0.25, effSec / 60);
		const { strainShare, srRatio, heatTag } = resolveEntryStrainForSim(bid, rate, mods, effSec, thermalCtx.xpPace, thermalCtx);
		const entryStartMin = simMin;
		let strengthSum = 0;
		let fatXpSum = 0;
		for (let r = 0; r < rep; r++) {
			const fatigue = spFatigueOf(simMin);
			const warmth = spWarmthAt(simMin, shape.curve);
			strengthSum += spPlayStrengthMult(avgPhysLv, fatigue, warmth);
			fatXpSum += spXpKept(fatigue);
			if (simMin < shape.peakFrom) coldRuns++;
			else if (simMin > SP_FATIGUE_FROM) fatRuns++;
			totalRuns++;
			simMin = stepWarmupMinutes(simMin, strainShare, durMin, gapMin, shape, warmGenes).nextMin;
			const b = shape.barAt(simMin);
			if (b < minBar) minBar = b;
			if (b > maxBar) maxBar = b;
		}
		perEntry.push({
			startMin: entryStartMin,
			endMin: simMin,
			endBar: shape.barAt(simMin),
			avgStrength: strengthSum / rep,
			avgFatXpKept: fatXpSum / rep,
			strainShare,
			srRatio,
			heatTag,
		});
	}
	return {
		startMin,
		endMin: simMin,
		startBar,
		endBar: shape.barAt(simMin),
		minBar,
		maxBar,
		coldRuns,
		fatRuns,
		totalRuns,
		endStage: warmupStageOf(shape.barAt(simMin)),
		perEntry,
	};
}

function spExtractWarmGenes(genetics) {
	if (!genetics || typeof genetics !== "object") return {};
	let ring = [];
	if (Array.isArray(genetics.skills)) {
		ring = genetics.skills.map((e) => (typeof e === "string" ? e : e?.skill)).filter(Boolean);
	}
	const rawPicks = Array.isArray(genetics.picks) ? genetics.picks : [];
	const picks = rawPicks.map((p) => (typeof p === "string" ? p : p?.skill)).filter(Boolean);
	const strength = (skill) => {
		if (!ring.length) return picks.filter((p) => p === skill).length || (picks.length ? 0.5 : 0);
		const at = ring.indexOf(skill);
		if (at < 0) return 0;
		const beside = [ring[(at + 1) % ring.length], ring[(at + ring.length - 1) % ring.length]];
		return picks.reduce((sum, pk) => sum + (pk === skill ? 1 : beside.includes(pk) ? 0.5 : 0), 0);
	};
	const findTier = (id) => {
		if (Array.isArray(genetics.genes)) {
			const g = genetics.genes.find((e) => e?.id === id);
			return g && Number.isFinite(g.tier) ? { tier: g.tier, skill: g.skill || "stamina" } : null;
		}
		if (genetics.genes && typeof genetics.genes === "object" && Number.isFinite(Number(genetics.genes[id]))) {
			return { tier: Number(genetics.genes[id]), skill: "stamina" };
		}
		return null;
	};
	const effect = (id, per) => {
		const hit = findTier(id);
		if (!hit || hit.tier <= 0) return 0;
		if (!ring.length && !picks.length) return per * hit.tier;
		const str = strength(hit.skill);
		return per * hit.tier * str;
	};
	return {
		warmHold: effect("stayWarm", 10),
		warmRate: effect("quickWarmup", 0.1),
		restRate: effect("wellRested", 0.1),
		strainRate: effect("longSets", 0.05),
	};
}

function spWarmCurve(upgrades = 0, genes = {}) {
	const up = Math.max(0, Number(upgrades) || 0);
	const tiers = Math.max(0, up - SP_GEAR_LADDER);
	const gear = Math.min(up, SP_GEAR_LADDER) + (1 - Math.pow(SP_GEAR_DECAY, tiers)) / (1 - SP_GEAR_DECAY);
	const hold = gear * SP_GEAR_HOLD + (Number(genes?.warmHold) || 0);
	const cold = Math.min(SP_COLD_MINUTES + hold, SP_STRAIN_CAP);
	const half = Math.min(SP_HALF_WARM + hold, cold);
	const peakEnd = Math.min(SP_WARM_MINUTES + hold, half);
	const warm = Math.min(
		Math.max(2, (SP_WARM_MINUTES / (1 + gear * SP_GEAR_SPEED) - SP_WARM_EARLY)) / (1 + (Number(genes?.warmRate) || 0)),
		peakEnd,
	);
	return { warm, peakEnd, half, cold };
}

function spWarmthAt(minutes, curve) {
	if (minutes < curve.warm) return spStrainEase(minutes, 0, curve.warm);
	if (minutes < curve.half) return 1 - 0.5 * spStrainEase(minutes, curve.peakEnd, curve.half);
	return 0.5 - 0.5 * spStrainEase(minutes, curve.half, curve.cold);
}

function spWarmShape(upgrades = 0, genes = {}) {
	const curve = spWarmCurve(upgrades, genes);
	const cross = (turned, low, high) => {
		let lo = low;
		let hi = high;
		for (let i = 0; i < 28; i++) {
			const mid = (lo + hi) * 0.5;
			if (turned(mid)) hi = mid;
			else lo = mid;
		}
		return hi;
	};
	const peakFrom = cross((m) => spWarmthAt(m, curve) >= SP_SWEET_SPOT, 0, curve.warm);
	const sweetEnd = cross((m) => spWarmthAt(m, curve) < SP_SWEET_SPOT, curve.peakEnd, curve.cold);
	const peakTo = Math.min(sweetEnd, SP_FATIGUE_FROM);
	const knots = [0, peakFrom, peakTo, SP_FATIGUE_FROM, SP_STRAIN_CAP];
	const at = [0, ...SP_BAR_ZONES, 1];
	const barAt = (minutes) => {
		const m = clamp(Number(minutes) || 0, 0, SP_STRAIN_CAP);
		let i = 1;
		while (i < knots.length - 1 && m > knots[i]) i++;
		const span = knots[i] - knots[i - 1];
		const t = span > 0 ? (m - knots[i - 1]) / span : 1;
		return at[i - 1] + (at[i] - at[i - 1]) * clamp(t, 0, 1);
	};
	const minutesAtBar = (bar) => {
		const b = clamp(Number(bar) || 0, 0, 1);
		let i = 1;
		while (i < at.length - 1 && b > at[i]) i++;
		const span = at[i] - at[i - 1];
		const t = span > 0 ? (b - at[i - 1]) / span : 0;
		return knots[i - 1] + (knots[i] - knots[i - 1]) * clamp(t, 0, 1);
	};
	return { curve, knots, peakFrom, peakTo, barAt, minutesAtBar };
}

// Official Mindblock cubic-bezier curve (Credit: @/OxalicAcid): 50-play / 24h rolling window
const SP_LEAD_SEC = 2;
const SP_MIND_EASE = spCubicBezier(0.6, 0, 0.6, 1);
function spMindFactor(count) {
	return 1 - 0.75 * SP_MIND_EASE(clamp((Number(count) || 0) / 25, 0, 1));
}

function spRestMinutes(minutes, elapsedMin, shape, genes = {}) {
	const m = clamp(Number(minutes) || 0, 0, SP_STRAIN_CAP);
	const dt = Math.max(0, Number(elapsedMin) || 0);
	if (dt <= 0) return m;
	const rate = Number(genes?.restRate || 0);
	if (!rate) return Math.max(0, m - dt);
	const peakEnd = shape?.curve?.peakEnd ?? 120;
	if (m <= peakEnd) return Math.max(0, m - dt);
	const fastSpan = (m - peakEnd) / (1 + rate);
	return dt <= fastSpan ? m - dt * (1 + rate) : Math.max(0, peakEnd - (dt - fastSpan));
}

function spHeatRatePerMin(strainShare, genes = {}) {
	const span = 4 - 3 * clamp(Number(genes?.strainRate || 0), 0, 0.8);
	return -1 + span * spStrainEase(clamp(Number(strainShare) || 0, 0, 1), 0.2, 1);
}

// Online chart strain self-learning from real /me warmup deltas (Credit: @/OxalicAcid)
function spStrainStoreKey(charId) {
	return `skillpilot:strain:7k:v1:${charId}`;
}
function spPhysicalBandKey(skills) {
	return SP_PHYSICAL_SKILLS.mania7k
		.map((k) => `${Math.floor(spEffectiveLevelOf(skills?.[k]) / 5)}.${Number(skills?.[k]?.prestige || 0)}.${Number(skills?.[k]?.upgrades || 0)}`)
		.join("/");
}
function spReadStrainSamples(charId) {
	if (!charId || charId <= 0) return [];
	try {
		const rows = JSON.parse(localStorage.getItem(spStrainStoreKey(charId)) || "[]");
		const cutoff = Date.now() - 7 * 86400000;
		return Array.isArray(rows)
			? rows.filter((x) => x && typeof x.key === "string" && x.at > cutoff && Number.isFinite(x.share) && x.share >= 0 && x.share <= 1).slice(-600)
			: [];
	} catch {
		return [];
	}
}
function spReadLearnedStrainMap(charId, skills) {
	const grouped = new Map();
	const result = new Map();
	const band = spPhysicalBandKey(skills);
	for (const x of spReadStrainSamples(charId)) {
		if (x.band !== band) continue;
		const arr = grouped.get(x.key) || [];
		arr.push(x.share);
		grouped.set(x.key, arr);
	}
	for (const [k, arr] of grouped) result.set(k, median(arr.slice(-5)));
	return result;
}
function spInferStrainShare(startMin, settledMin, seconds, shape, genes = {}) {
	if (!(settledMin > 0.02 && settledMin < SP_STRAIN_CAP - 0.02 && seconds >= 15)) return null;
	const rate = ((settledMin - spRestMinutes(startMin, SP_LEAD_SEC / 60, shape, genes)) * 60) / seconds;
	const span = 4 - 3 * clamp(Number(genes?.strainRate || 0), 0, 0.8);
	if (Math.abs(span) < 0.05) return null;
	const eased = (rate + 1) / span;
	if (!(eased >= -0.025 && eased <= 1.025)) return null;
	let lo = 0.2;
	let hi = 1.0;
	for (let i = 0; i < 28; i++) {
		const mid = (lo + hi) * 0.5;
		if (spStrainEase(mid, 0.2, 1) < eased) lo = mid;
		else hi = mid;
	}
	return (lo + hi) * 0.5;
}
function spLearnLivePlayStrain(record, liveWarmup, charId, skills, shape, genes) {
	const play = record?.play;
	if (!play || !liveWarmup?.live || !charId || charId <= 0 || record.charId !== charId) return false;
	if (record.band !== spPhysicalBandKey(skills)) return false;
	if (normalizeMods(play.mods).includes("NF")) return false;
	const sec = (Number(play.endsAt || 0) - Number(play.startedAt || 0)) / 1000 - SP_LEAD_SEC;
	const settled = Number(liveWarmup.minutes);
	if (!Number.isFinite(settled) || settled <= 0 || !(sec >= 15)) return false;
	const share = spInferStrainShare(record.startMin, settled, sec, shape, genes);
	if (share == null) return false;
	const rateNum = Math.round(Number(play.rate || 1) * 100) / 100;
	const key = `${Number(play.beatmapId || 0)}|${rateNum}|${normalizeMods(play.mods)}`;
	const rows = spReadStrainSamples(charId);
	const at = Number(play.endsAt || Date.now());
	if (rows.some((x) => Math.abs(x.at - at) < 3000)) return false;
	rows.push({ at, key, share, band: record.band });
	try {
		localStorage.setItem(spStrainStoreKey(charId), JSON.stringify(rows.slice(-600)));
		return true;
	} catch {
		return false;
	}
}

// Step strained minutes (0..420) across one map play + autopilot gap, modeling lead-in rest, longSets & wellRested genes.
// Returns both settledMin (mid-play peak before gap rest) and nextMin (after post-play autopilot delay).
function stepWarmupMinutes(curMin, strainShare, durMin, gapMin, shape, genes = {}) {
	const eqShare = 0.44;
	const s = clamp(Number(strainShare) || 0, 0.02, 0.98);
	const d = Math.max(0.2, Number(durMin) || 2);
	const g = Math.max(0, Number(gapMin) || 0.1);
	const leadMin = spRestMinutes(curMin, SP_LEAD_SEC / 60, shape, genes);
	const strainMult = clamp(1 - (Number(genes?.strainRate) || 0), 0.45, 1.0);
	const peakEnd = shape?.curve?.peakEnd ?? 120;
	const restMult = leadMin > peakEnd ? (1 + (Number(genes?.restRate) || 0)) : 1.0;
	let netPerMin;
	if (s >= eqShare) {
		netPerMin = ((s - eqShare) / (1 - eqShare)) * 1.05 * strainMult;
	} else {
		netPerMin = -((eqShare - s) / eqShare) * 0.78 * restMult;
	}
	const settledMin = clamp(leadMin + netPerMin * d, 0, SP_STRAIN_CAP);
	const nextMin = spRestMinutes(settledMin, g, shape, genes);
	const deltaMin = nextMin - curMin;
	return { settledMin, nextMin, deltaMin, netPerMin };
}

// Physics-grounded per-map physical strain share (0..1) & strained-minute delta estimator.
// Accounts for: physical skills (speed/stamina/jacks/ln in 7k) vs non-physical skills (acc/focus/sv/mem/tech/indep),
// slowed-rate cooling (e.g. 0.7x LN farm maps cool hard), and effective SR relative to the player's safeSr ceiling.
function estimateMapStrainModel({
	ruleset = "mania7k",
	rate = 1,
	effSr = 0,
	safeSr = 0,
	avgPp = 0,
	avgMiss = 0,
	effDur = 120,
	medGains = null,
	primarySkill = "",
}) {
	const r = clamp(Number(rate || 1), 0.5, 2.0);
	const durMin = Math.max(0.25, Number(effDur || 120) / 60);
	const physList = SP_PHYSICAL_SKILLS[ruleset] || SP_PHYSICAL_SKILLS.mania7k;
	const coreList = SP_CORE_PHYSICAL_SKILLS[ruleset] || SP_CORE_PHYSICAL_SKILLS.mania7k;

	let totalXp = 0;
	let physXp = 0;
	let coreXp = 0;
	if (medGains && typeof medGains === "object") {
		for (const [k, rawV] of Object.entries(medGains)) {
			const v = Number(rawV || 0);
			if (!(v > 0)) continue;
			totalXp += v;
			if (physList.includes(k)) physXp += v;
			if (coreList.includes(k)) coreXp += v;
		}
	}
	const physRatio = totalXp > 0
		? physXp / totalXp
		: (physList.includes(primarySkill) ? 0.72 : 0.14);
	const coreRatio = totalXp > 0
		? coreXp / totalXp
		: (coreList.includes(primarySkill) ? 0.72 : 0.08);
	const lnOnlyRatio = Math.max(0, physRatio - coreRatio);

	const srRatio = (effSr > 0 && safeSr > 0)
		? (effSr / safeSr)
		: clamp(0.45 + (Number(avgPp || 0) / 460), 0.35, 1.12);

	// Slowing down (<1.0x) cuts physical wrist/finger strain; mid-high SR maps (>=0.46 safeSr) contribute real warmth
	const rateFactor = r < 1.0 ? Math.pow(r, 1.45) : (1 + (r - 1.0) * 0.38);
	const srLoad = clamp((srRatio - 0.46) / 0.56, 0, 1.18);

	// Core physical skills (speed/jacks/stamina) heat strongly; LN-only heats modestly only at full/fast speed;
	// pure non-physical maps (accuracy/focus/sv/memory/technical/independence) barely strain physical muscles.
	const lnFactor = r >= 0.95 ? 0.68 : 0.25 * rateFactor;
	const effPhysWeight = clamp(coreRatio * 1.05 + lnOnlyRatio * lnFactor + (1 - physRatio) * 0.16, 0.10, 1.05);

	// Execution/miss stress only adds physical strain on maps near the player's speed/SR band
	const stressBonus = (srRatio >= 0.72 && r >= 0.90) ? clamp(Number(avgMiss || 0) / 120, 0, 0.14) : 0;
	const strainShare = clamp(srLoad * rateFactor * (0.34 + 0.66 * effPhysWeight) + stressBonus, 0.04, 0.96);

	const sim = stepWarmupMinutes(100, strainShare, durMin, 0.1, null, {});
	const heatTag = sim.netPerMin <= -0.35
		? "强降温"
		: sim.netPerMin <= -0.10
			? "降温"
			: sim.netPerMin >= 0.30
				? "强升温"
				: sim.netPerMin >= 0.08
					? "升温"
					: "微稳态";
	// Legacy bar-scale proxy kept for backwards compatibility in CSV/summary columns
	const heatDelta = clamp(sim.deltaMin / 45, -0.16, 0.16);
	return {
		strainShare,
		strainPerMin: sim.netPerMin,
		strainDeltaMin: sim.deltaMin,
		heatDelta,
		heatTag,
	};
}

// Warm-up stage helper matching game's warmupStage.js (CC = [0.4, 0.6, 0.8])
function warmupStageOf(bar) {
	if (bar == null || !Number.isFinite(bar)) return { id: "peak", label: "Peak", cls: "wu-peak" };
	if (bar < 0.2) return { id: "cold", label: "Cold (过冷)", cls: "wu-cold" };
	if (bar < 0.4) return { id: "warming", label: "Warming (热身中)", cls: "wu-warm" };
	if (bar < 0.6) return { id: "peak", label: "Peak (巅峰)", cls: "wu-peak" };
	if (bar < 0.8) return { id: "pushing", label: "Pushing (偏热)", cls: "wu-push" };
	return { id: "fatigued", label: "Fatigued (疲劳)", cls: "wu-fat" };
}

function estimateHeatDelta(item) {
	return estimateMapStrainModel(item || {}).heatDelta;
}

// ─── Game SQLite Reader & Writer ────────────────────────────────────────────
async function dbReady(timeout = 20000) {
	const end = Date.now() + timeout;
	while (!(window.db && window.db.read)) {
		if (Date.now() > end) throw new Error("游戏数据库尚未就绪，请稍后再试。");
		await sleep(150);
	}
	return window.db;
}

function rowsOf(result) {
	const table = result?.[0];
	if (!table) return [];
	return table.values.map((v) => Object.fromEntries(table.columns.map((c, i) => [c, v[i]])));
}

async function selectSql(sql, params = []) {
	const db = await dbReady();
	return rowsOf(await db.read((d) => d.exec(sql, params)));
}

async function getPlaylistSchema() {
	const cols = async (table) =>
		new Set((await selectSql(`SELECT name FROM pragma_table_info('${table}')`)).map((r) => r.name));
	const [list, entry] = await Promise.all([cols("playlist"), cols("playlist_entry")]);
	if (!list.has("name") || !entry.has("beatmapId") || !entry.has("position")) {
		throw new Error("当前游戏版本的 playlist 表结构与插件不兼容。");
	}
	return {
		hasChar: list.has("characterId"),
		hasRuleset: list.has("ruleset"),
		hasRepeat: entry.has("repeat"),
		hasMods: entry.has("mods"),
	};
}

async function saveNativePlaylist({ name, entries, characterId, ruleset, overwrite }) {
	if (!entries.length) throw new Error("歌单为空，无法写入。");
	const db = await dbReady();
	if (!db.write) throw new Error("当前数据库不支持写入操作。");
	const sc = await getPlaylistSchema();
	const cleanName = String(name || "[SkillPilot] 12h Optimal").trim().slice(0, 80);
	const now = Date.now();

	const whereParts = ["name = ?"];
	const whereVals = [cleanName];
	if (sc.hasChar) { whereParts.push("characterId = ?"); whereVals.push(characterId); }
	if (sc.hasRuleset) { whereParts.push("ruleset = ?"); whereVals.push(ruleset); }
	const existing = await selectSql(`SELECT id FROM playlist WHERE ${whereParts.join(" AND ")} ORDER BY id DESC`, whereVals);

	let finalName = cleanName;
	let targetId = null;

	if (existing.length && overwrite) {
		targetId = Number(existing[0].id);
	} else if (!overwrite) {
		// Always guarantee a globally unique non-colliding playlist name across the entire playlist table
		const allNames = new Set((await selectSql("SELECT name FROM playlist")).map((r) => String(r.name || "").trim()));
		if (allNames.has(finalName)) {
			const pad = (n) => String(n).padStart(2, "0");
			const dNow = new Date();
			const tag = ` (${pad(dNow.getHours())}:${pad(dNow.getMinutes())})`;
			let cand = finalName.slice(0, 80 - tag.length) + tag;
			let seq = 2;
			while (allNames.has(cand) && seq < 50) {
				const tag2 = ` (${pad(dNow.getHours())}:${pad(dNow.getMinutes())}#${seq++})`;
				cand = finalName.slice(0, 80 - tag2.length) + tag2;
			}
			finalName = cand;
		}
	}

	const safeEntries = entries.slice(0, 110); // stay safely under game's native 120-entry limit
	const entryCols = ["playlistId", "beatmapId", "rate", "position"];
	if (sc.hasRepeat) entryCols.push('"repeat"');
	if (sc.hasMods) entryCols.push("mods");
	const placeholders = entryCols.map(() => "?").join(", ");
	const insertSql = `INSERT INTO playlist_entry (${entryCols.join(", ")}) VALUES (${placeholders})`;
	let writtenId = targetId;

	await db.write((d) => {
		const run = typeof d.run === "function" ? (s, p) => d.run(s, p) : (s, p) => d.exec(s, p);
		if (targetId != null) {
			run("DELETE FROM playlist_entry WHERE playlistId = ?", [targetId]);
			const setParts = ["createdAt = ?"];
			const setVals = [now];
			if (sc.hasChar && characterId) { setParts.push("characterId = ?"); setVals.push(characterId); }
			if (sc.hasRuleset && ruleset) { setParts.push("ruleset = ?"); setVals.push(ruleset); }
			run(`UPDATE playlist SET ${setParts.join(", ")} WHERE id = ?`, [...setVals, targetId]);
			writtenId = targetId;
		} else {
			const listCols = ["name", "createdAt"];
			const listVals = [finalName, now];
			if (sc.hasChar) { listCols.push("characterId"); listVals.push(characterId); }
			if (sc.hasRuleset) { listCols.push("ruleset"); listVals.push(ruleset); }
			run(
				`INSERT INTO playlist (${listCols.join(", ")}) VALUES (${listCols.map(() => "?").join(", ")})`,
				listVals,
			);
			const idRes = d.exec("SELECT last_insert_rowid() AS id");
			writtenId = Number(idRes?.[0]?.values?.[0]?.[0] || 0);
			if (!writtenId) {
				const fb = d.exec("SELECT id FROM playlist ORDER BY id DESC LIMIT 1");
				writtenId = Number(fb?.[0]?.values?.[0]?.[0] || 0);
			}
		}
		if (!writtenId) throw new Error("创建 playlist 主记录后未能取得新 ID。");
		safeEntries.forEach((e, idx) => {
			const vals = [writtenId, Number(e.bid), Number(e.rate || 1), idx + 1];
			if (sc.hasRepeat) vals.push(Math.max(1, Math.round(Number(e.repeat || 1))));
			if (sc.hasMods) vals.push(normalizeMods(e.mods || "", false));
			run(insertSql, vals);
		});
	});

	// Force immediate IndexedDB persistence so refreshing/reopening the game never loses writes!
	if (typeof db.saved === "function") {
		try { await db.saved(); } catch { /* ignore */ }
	}

	const vRows = await selectSql("SELECT COUNT(*) AS n FROM playlist_entry WHERE playlistId = ?", [writtenId]);
	const savedCount = Number(vRows?.[0]?.n ?? 0);
	if (savedCount === 0) {
		throw new Error("写入后回读校验为 0 条，请重试或检查数据库状态。");
	}

	return { id: writtenId, name: finalName, count: savedCount, updated: targetId != null, characterId, ruleset };
}

async function loadNativePlaylists(characterId, ruleset, host, recentBids = []) {
	const sc = await getPlaylistSchema();
	const extraCols = [
		sc.hasChar ? "characterId" : "0 AS characterId",
		sc.hasRuleset ? "ruleset" : "'' AS ruleset",
	].join(", ");
	// Fetch ALL playlists in SQLite (do NOT exclude characterId=0 or legacy ruleset='' playlists!)
	const lists = await selectSql(
		`SELECT id, name, createdAt, ${extraCols} FROM playlist ORDER BY createdAt DESC, id DESC`,
		[],
	);
	if (!lists.length) return { playlists: [], activeId: null };

	const ids = lists.map((l) => Number(l.id));
	const inPh = ids.map(() => "?").join(", ");
	const entryRows = await selectSql(
		`SELECT playlistId, beatmapId, rate, position${sc.hasRepeat ? ', "repeat"' : ""}${sc.hasMods ? ", mods" : ""}
		 FROM playlist_entry WHERE playlistId IN (${inPh}) ORDER BY playlistId ASC, position ASC, rowid ASC`,
		ids,
	);

	const byPl = new Map(ids.map((id) => [id, []]));
	for (const r of entryRows) {
		const pid = Number(r.playlistId);
		const arr = byPl.get(pid);
		if (!arr) continue;
		const bid = Number(r.beatmapId);
		const rawRate = Number(r.rate || 0);
		const rate = rawRate > 0 ? Math.round(rawRate * 100) / 100 : 1.0;
		const mods = normalizeMods(r.mods || "", false);
		const repeat = Math.max(1, Number(r.repeat || 1));
		arr.push({ bid, rate, mods, repeat, position: Number(r.position || arr.length + 1) });
	}

	const playlists = lists
		.map((l) => {
			const cid = Number(l.characterId || 0);
			const rs = String(l.ruleset || "");
			const rsMatch = !rs || rs === ruleset;
			const charMatch = !characterId || cid === 0 || cid === characterId;
			const entries = byPl.get(Number(l.id)) || [];
			const totalRuns = entries.reduce((sum, e) => sum + Math.max(1, Number(e.repeat || 1)), 0);
			const maxRepeat = entries.reduce((mx, e) => Math.max(mx, Math.max(1, Number(e.repeat || 1))), 1);
			return {
				id: Number(l.id),
				name: String(l.name || `Playlist #${l.id}`),
				createdAt: Number(l.createdAt || 0),
				characterId: cid,
				ruleset: rs || ruleset,
				rsMatch,
				charMatch,
				entries,
				totalRuns,
				maxRepeat,
			};
		})
		// Prioritize current ruleset + current/global character playlists at the top, keep all others accessible
		.sort((a, b) => {
			const sa = (a.rsMatch ? 2 : 0) + (a.charMatch ? 1 : 0);
			const sb = (b.rsMatch ? 2 : 0) + (b.charMatch ? 1 : 0);
			if (sb !== sa) return sb - sa;
			return (b.createdAt || 0) - (a.createdAt || 0) || b.id - a.id;
		});

	// Detect currently active playlist from live dock queue (groupKey "p{id}") first, then host state or recent play sequence
	let activeId = null;
	let activeSource = "none";
	try {
		const liveQ = readLiveQueueReadOnly(ruleset);
		const st = host?.state?.current?.();
		const liveQId = Number(liveQ?.playlistId || 0);
		const stateId = Number(st?.queue?.playlistId ?? st?.playlistId ?? st?.playlist?.id ?? 0);
		if (liveQId && playlists.some((p) => p.id === liveQId)) {
			activeId = liveQId;
			activeSource = "live-queue";
		} else if (stateId && playlists.some((p) => p.id === stateId)) {
			activeId = stateId;
			activeSource = "state";
		} else {
			const playBid = Number(st?.play?.beatmapId || 0);
			const probeBids = playBid ? [playBid, ...recentBids] : recentBids;
			if (probeBids.length) {
				let bestScore = 0;
				for (const pl of playlists) {
					if (!pl.entries.length) continue;
					const bidSet = new Set(pl.entries.map((e) => e.bid));
					let scVal = 0;
					if (playBid && bidSet.has(playBid)) scVal += 5;
					probeBids.slice(0, 8).forEach((b, idx) => {
						if (bidSet.has(b)) scVal += Math.max(1, 4 - idx * 0.4);
					});
					if (scVal > bestScore) {
						bestScore = scVal;
						activeId = pl.id;
						activeSource = "recent";
					}
				}
			}
		}
	} catch {
		// no active playlist detected
	}
	return { playlists, activeId, activeSource };
}

async function overwritePlaylistById({ playlistId, entries, characterId, ruleset, backupReason }) {
	if (!entries.length) throw new Error("歌单为空，无法覆盖写入。");
	const db = await dbReady();
	if (!db.write) throw new Error("当前数据库不支持写入操作。");
	const sc = await getPlaylistSchema();

	const plRows = await selectSql("SELECT id, name FROM playlist WHERE id = ? LIMIT 1", [playlistId]);
	if (!plRows.length) throw new Error("找不到目标原生歌单，请先刷新后重试。");
	const origName = String(plRows[0].name || `Playlist #${playlistId}`);

	const origEntries = await selectSql(
		`SELECT beatmapId, rate${sc.hasRepeat ? ', "repeat"' : ""}${sc.hasMods ? ", mods" : ""}
		 FROM playlist_entry WHERE playlistId = ? ORDER BY position ASC, rowid ASC`,
		[playlistId],
	);
	const backupEntries = origEntries.map((r) => ({
		bid: Number(r.beatmapId),
		rate: Number(r.rate || 0) > 0 ? Math.round(Number(r.rate) * 100) / 100 : 1.0,
		mods: normalizeMods(r.mods || "", false),
		repeat: Math.max(1, Number(r.repeat || 1)),
	}));

	let backupRec = null;
	if (backupEntries.length) {
		backupRec = addPlaylistBackup({
			name: origName,
			ruleset,
			entries: backupEntries,
			reason: backupReason || "覆盖前自动备份",
		});
	}

	const safeEntries = entries.slice(0, 110);
	const entryCols = ["playlistId", "beatmapId", "rate", "position"];
	if (sc.hasRepeat) entryCols.push('"repeat"');
	if (sc.hasMods) entryCols.push("mods");
	const placeholders = entryCols.map(() => "?").join(", ");
	const now = Date.now();

	await db.write((d) => {
		const run = typeof d.run === "function" ? (s, p) => d.run(s, p) : (s, p) => d.exec(s, p);
		run("DELETE FROM playlist_entry WHERE playlistId = ?", [playlistId]);
		const setParts = ["createdAt = ?"];
		const setVals = [now];
		if (sc.hasChar && characterId) { setParts.push("characterId = ?"); setVals.push(characterId); }
		if (sc.hasRuleset && ruleset) { setParts.push("ruleset = ?"); setVals.push(ruleset); }
		run(`UPDATE playlist SET ${setParts.join(", ")} WHERE id = ?`, [...setVals, playlistId]);
		safeEntries.forEach((e, idx) => {
			const vals = [playlistId, Number(e.bid), Number(e.rate || 1), idx + 1];
			if (sc.hasRepeat) vals.push(Math.max(1, Math.round(Number(e.repeat || 1))));
			if (sc.hasMods) vals.push(normalizeMods(e.mods || "", false));
			run(`INSERT INTO playlist_entry (${entryCols.join(", ")}) VALUES (${placeholders})`, vals);
		});
	});

	if (typeof db.saved === "function") {
		try { await db.saved(); } catch { /* ignore */ }
	}

	const vRows = await selectSql("SELECT COUNT(*) AS n FROM playlist_entry WHERE playlistId = ?", [playlistId]);
	const savedCount = Number(vRows?.[0]?.n ?? 0);
	if (savedCount === 0) throw new Error("覆盖写入后回读校验为 0 条，请重试。");

	return { id: playlistId, name: origName, count: savedCount, backupRec, characterId, ruleset };
}

function resolveLiveHotTarget(data) {
	const list = data?.nativePlaylists || [];
	const src = data?.activePlaylistSource || "";
	if ((src !== "live-queue" && src !== "state") || data?.activePlaylistId == null) return null;
	return list.find((p) => p.id === data.activePlaylistId) || null;
}

// ─── Beatmap Metadata Resolver, Dedicated IndexedDB .osu Physics Cache & #maps Scanner ───
const metaCache = new Map();
const estDurCache = new Map();
const chartCache = new Map();
const chartMetaIdx = new Map(); // bid -> { bytes, ts }
let chartCacheBytes = 0;
let ACTIVE_CACHE_CAP_MB = 64;
let chartIdbPromise = null;
let chartBuildRunning = false;
let chartBuildAborted = false;
let chartCacheVersion = 0;
let knownLibraryIds = null;
let newlyDetectedMaps = [];

function estimateObjBytes(obj) {
	try {
		return JSON.stringify(obj).length + 48;
	} catch {
		return 1024;
	}
}

function openChartIdb() {
	if (chartIdbPromise) return chartIdbPromise;
	if (typeof globalThis.indexedDB === "undefined") return Promise.resolve(null);
	chartIdbPromise = new Promise((resolve) => {
		try {
			const req = globalThis.indexedDB.open(CHART_IDB_NAME, 1);
			req.onupgradeneeded = () => {
				const db = req.result;
				if (!db.objectStoreNames.contains(CHART_IDB_STORE)) {
					db.createObjectStore(CHART_IDB_STORE, { keyPath: "bid" });
				}
			};
			req.onsuccess = () => {
				const db = req.result;
				db.onclose = () => { chartIdbPromise = null; };
				db.onversionchange = () => { try { db.close(); } catch { /* ignore */ } chartIdbPromise = null; };
				resolve(db);
			};
			req.onerror = () => { chartIdbPromise = null; resolve(null); };
		} catch {
			chartIdbPromise = null;
			resolve(null);
		}
	});
	return chartIdbPromise;
}

function getChartCacheStats(targetKeys = 7) {
	let totalLocal = 0;
	let modeledLocal = 0;
	for (const [bid, m] of metaCache.entries()) {
		if (!m || !m.folder || !m.osuFile) continue;
		if (m.keys && m.keys !== targetKeys) continue;
		totalLocal++;
		if (chartCache.has(bid)) modeledLocal++;
	}
	return {
		count: chartCache.size,
		modeledLocal,
		totalLocal,
		bytes: chartCacheBytes,
		mb: chartCacheBytes / (1024 * 1024),
		capMb: ACTIVE_CACHE_CAP_MB,
		building: chartBuildRunning,
		version: chartCacheVersion,
	};
}

function putChartInMemory(bid, parsed, bytesHint = 0, tsHint = 0) {
	const id = Number(bid);
	if (!id || !parsed) return 0;
	const bytes = bytesHint > 0 ? bytesHint : estimateObjBytes(parsed);
	const ts = tsHint > 0 ? tsHint : Date.now();
	const prev = chartMetaIdx.get(id);
	if (prev) chartCacheBytes = Math.max(0, chartCacheBytes - prev.bytes);
	chartCache.set(id, parsed);
	chartMetaIdx.set(id, { bytes, ts });
	chartCacheBytes += bytes;
	return bytes;
}

async function enforceChartCacheCap() {
	const capBytes = Math.max(16, ACTIVE_CACHE_CAP_MB) * 1024 * 1024;
	if (chartCacheBytes <= capBytes) return 0;
	const entries = [...chartMetaIdx.entries()].sort((a, b) => a[1].ts - b[1].ts);
	const evicted = [];
	for (const [bid, info] of entries) {
		if (chartCacheBytes <= capBytes * 0.92) break;
		chartCache.delete(bid);
		chartMetaIdx.delete(bid);
		chartCacheBytes = Math.max(0, chartCacheBytes - info.bytes);
		evicted.push(bid);
	}
	if (evicted.length) {
		try {
			const db = await openChartIdb();
			if (db) {
				await new Promise((resolve) => {
					const tx = db.transaction(CHART_IDB_STORE, "readwrite");
					const store = tx.objectStore(CHART_IDB_STORE);
					for (const bid of evicted) store.delete(bid);
					tx.oncomplete = () => resolve();
					tx.onerror = () => resolve();
				});
			}
		} catch {
			// ignore
		}
	}
	return evicted.length;
}

async function saveChartsToIdb(records) {
	if (!records || !records.length) return;
	await enforceChartCacheCap();
	try {
		const db = await openChartIdb();
		if (!db) return;
		await new Promise((resolve) => {
			const tx = db.transaction(CHART_IDB_STORE, "readwrite");
			const store = tx.objectStore(CHART_IDB_STORE);
			for (const rec of records) {
				if (chartCache.has(rec.bid)) store.put(rec);
			}
			tx.oncomplete = () => resolve();
			tx.onerror = () => resolve();
		});
	} catch {
		// ignore quota/idb error
	}
}

async function clearChartCacheIdb() {
	chartCache.clear();
	chartMetaIdx.clear();
	gemMapEvalCache.clear();
	chartCacheBytes = 0;
	chartCacheVersion++;
	try { localStorage.removeItem(CHART_CACHE_KEY); } catch { /* ignore */ }
	try {
		const db = await openChartIdb();
		if (db) {
			await new Promise((resolve) => {
				const tx = db.transaction(CHART_IDB_STORE, "readwrite");
				tx.objectStore(CHART_IDB_STORE).clear();
				tx.oncomplete = () => resolve();
				tx.onerror = () => resolve();
			});
		}
	} catch {
		// ignore
	}
}

function loadChartCache() {
	// Migrate legacy localStorage cache synchronously if present, then hydrate dedicated IndexedDB async
	try {
		const raw = localStorage.getItem(CHART_CACHE_KEY);
		if (raw) {
			const obj = JSON.parse(raw);
			const migrated = [];
			for (const [k, v] of Object.entries(obj)) {
				if (v && typeof v === "object" && Array.isArray(v.slices)) {
					const bid = Number(k);
					const bytes = putChartInMemory(bid, v);
					migrated.push({ bid, bytes, ts: Date.now(), data: v });
				}
			}
			if (migrated.length) saveChartsToIdb(migrated);
			localStorage.removeItem(CHART_CACHE_KEY);
		}
	} catch {
		// ignore
	}
}

async function loadChartCacheFromIdb() {
	try {
		const db = await openChartIdb();
		if (!db) return 0;
		const rows = await new Promise((resolve) => {
			const tx = db.transaction(CHART_IDB_STORE, "readonly");
			const req = tx.objectStore(CHART_IDB_STORE).getAll();
			req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
			req.onerror = () => resolve([]);
		});
		let loaded = 0;
		for (const rec of rows) {
			if (rec && rec.bid && rec.data && Array.isArray(rec.data.slices)) {
				putChartInMemory(rec.bid, rec.data, Number(rec.bytes || 0), Number(rec.ts || 0));
				loaded++;
			}
		}
		await enforceChartCacheCap();
		if (loaded > 0) chartCacheVersion++;
		return loaded;
	} catch {
		return 0;
	}
}

function saveChartCache() {
	// No-op legacy shim (writes now stream directly to dedicated IndexedDB via saveChartsToIdb)
}

function parseOsuChartPhysics(osuText) {
	if (!osuText || typeof osuText !== "string") return null;
	let hp = 8, od = 8, keys = 7;
	let section = "";
	const objs = [];
	const svPoints = [];
	const lines = osuText.split(/\r?\n/);
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i].trim();
		if (!line || line.startsWith("//")) continue;
		if (line.startsWith("[")) { section = line; continue; }
		if (section === "[Difficulty]") {
			const idx = line.indexOf(":");
			if (idx < 0) continue;
			const k = line.slice(0, idx).trim();
			const v = Number(line.slice(idx + 1).trim());
			if (k === "HPDrainRate" && Number.isFinite(v)) hp = v;
			else if (k === "OverallDifficulty" && Number.isFinite(v)) od = v;
			else if (k === "CircleSize" && Number.isFinite(v)) keys = Math.max(1, Math.round(v));
		} else if (section === "[TimingPoints]") {
			const p = line.split(",");
			if (p.length >= 2) {
				const t = Number(p[0]);
				const bl = Number(p[1]);
				const uninh = p.length >= 7 ? Number(p[6]) : (bl > 0 ? 1 : 0);
				if (uninh === 0 && bl < 0) {
					svPoints.push({ t, sv: clamp(-100 / bl, 0.1, 10) });
				}
			}
		} else if (section === "[HitObjects]") {
			const p = line.split(",");
			if (p.length >= 5) {
				const x = Number(p[0]);
				const t = Number(p[2]);
				const type = Number(p[3]);
				const col = clamp(Math.floor((x * keys) / 512), 0, keys - 1);
				const isHold = (type & 128) !== 0;
				let endT = t;
				if (isHold && p[5]) {
					const et = Number(p[5].split(":")[0]);
					if (et > t) endT = et;
				}
				objs.push({ col, t, endT, isHold });
			}
		}
	}
	if (!objs.length) return null;
	objs.sort((a, b) => a.t - b.t || a.col - b.col);
	const startMs = objs[0].t;
	let endMs = startMs;
	for (const o of objs) if (o.endT > endMs) endMs = o.endT;
	const durSec = Math.max(1, (endMs - startMs) / 1000);

	const binCount = Math.max(1, Math.ceil((endMs - startMs) / 500) + 1);
	const binNotes = new Uint16Array(binCount);
	const binJacks = new Uint16Array(binCount);
	const binHolds = new Uint8Array(binCount);
	const binColMax = new Uint16Array(binCount);
	const binColTmp = new Map();
	const lastColT = new Float64Array(keys).fill(-1e9);

	let jackCount = 0, lnCount = 0, chord3Plus = 0, chord4Plus = 0;
	const chordMap = new Map();
	const holdEvents = []; // Exact sweep-line events for true simultaneous LN holds (<= keys!)

	for (const o of objs) {
		const b = clamp(Math.floor((o.t - startMs) / 500), 0, binCount - 1);
		binNotes[b]++;
		const ck = `${b}:${o.col}`;
		const cv = (binColTmp.get(ck) || 0) + 1;
		binColTmp.set(ck, cv);
		if (cv > binColMax[b]) binColMax[b] = cv;

		if (o.isHold) {
			lnCount++;
			holdEvents.push([o.t, 1]);
			holdEvents.push([o.endT, -1]);
		}
		const dt = o.t - lastColT[o.col];
		if (dt > 15 && dt <= 185) {
			jackCount++;
			binJacks[b]++;
		}
		lastColT[o.col] = o.t;

		const b20 = Math.round(o.t / 20);
		chordMap.set(b20, (chordMap.get(b20) || 0) + 1);
	}
	// Exact millisecond sweep-line for true concurrent LN holds (physically bounded by <= keys)
	holdEvents.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	let curHold = 0;
	for (const [evT, delta] of holdEvents) {
		curHold = clamp(curHold + delta, 0, keys);
		if (curHold > 0) {
			const hb = clamp(Math.floor((evT - startMs) / 500), 0, binCount - 1);
			if (curHold > binHolds[hb]) binHolds[hb] = curHold;
		}
	}
	for (const cnt of chordMap.values()) {
		if (cnt >= 3) chord3Plus += cnt;
		if (cnt >= 4) chord4Plus += cnt;
	}

	const nps1s = [];
	let peakNps1s = 0, peakNpsAtSec = 0, peakJack1s = 0, peakColNps = 0, maxSimulHold = 0;
	for (let i = 0; i < binCount; i++) {
		const n1 = binNotes[i] + (i + 1 < binCount ? binNotes[i + 1] : 0);
		const j1 = binJacks[i] + (i + 1 < binCount ? binJacks[i + 1] : 0);
		const c1 = binColMax[i] + (i + 1 < binCount ? binColMax[i + 1] : 0);
		nps1s.push(n1);
		if (n1 > peakNps1s) { peakNps1s = n1; peakNpsAtSec = Math.round((startMs + i * 500) / 1000); }
		if (j1 > peakJack1s) peakJack1s = j1;
		if (c1 > peakColNps) peakColNps = c1;
		if (binHolds[i] > maxSimulHold) maxSimulHold = binHolds[i];
	}
	nps1s.sort((a, b) => a - b);
	const p95Nps = nps1s[Math.min(nps1s.length - 1, Math.floor(nps1s.length * 0.95))] || 0;

	// Compact 2-second time slices: [notesIn2s, jacksIn2s, maxConcurrentHoldsIn2s, maxSingleColIn2s]
	const sliceCnt = Math.max(1, Math.ceil((endMs - startMs) / 2000));
	const slices = [];
	for (let s = 0; s < sliceCnt; s++) {
		const b0 = s * 4;
		let n = 0, jk = 0, hd = 0, cm = 0;
		for (let k = 0; k < 4 && b0 + k < binCount; k++) {
			n += binNotes[b0 + k];
			jk += binJacks[b0 + k];
			if (binHolds[b0 + k] > hd) hd = binHolds[b0 + k];
			cm += binColMax[b0 + k];
		}
		slices.push([n, jk, hd, cm]);
	}

	let svJumps = 0;
	for (let i = 1; i < svPoints.length; i++) {
		const ratio = Math.max(svPoints[i].sv / svPoints[i - 1].sv, svPoints[i - 1].sv / svPoints[i].sv);
		if (ratio >= 1.5) svJumps++;
	}

	return {
		hp: +hp.toFixed(1),
		od: +od.toFixed(1),
		keys,
		totalObjs: objs.length,
		durSec: Math.round(durSec),
		avgNps: +(objs.length / durSec).toFixed(1),
		p95Nps,
		peakNps1s,
		peakNpsAtSec,
		peakColNps,
		jackRatio: +(jackCount / objs.length).toFixed(3),
		peakJack1s,
		chord3Pct: +(chord3Plus / objs.length).toFixed(2),
		chord4Pct: +(chord4Plus / objs.length).toFixed(2),
		lnRatio: +(lnCount / objs.length).toFixed(2),
		maxSimulHold,
		svJumps,
		slices,
	};
}

async function ensureChartsLoaded(bids) {
	const lib = globalThis.ossIdleDesktop?.library;
	if (typeof lib?.read !== "function") return 0;
	const unique = [...new Set((bids || []).map(Number))].filter((id) => id > 0 && !chartCache.has(id));
	if (!unique.length) return 0;
	const dec = new TextDecoder("utf-8");
	const toSave = [];
	let loaded = 0;
	for (const bid of unique.slice(0, 80)) {
		const m = metaCache.get(bid);
		if (!m?.folder || !m?.osuFile) continue;
		try {
			const buf = await lib.read("maps", m.folder, m.osuFile);
			if (!buf) continue;
			const txt = typeof buf === "string" ? buf : dec.decode(buf instanceof Uint8Array ? buf : new Uint8Array(buf));
			const parsed = parseOsuChartPhysics(txt);
			if (parsed) {
				const bytes = putChartInMemory(bid, parsed);
				toSave.push({ bid, bytes, ts: Date.now(), data: parsed });
				loaded++;
			}
		} catch {
			// skip unreadable file
		}
	}
	if (toSave.length) {
		await saveChartsToIdb(toSave);
		chartCacheVersion++;
	}
	return loaded;
}

// Non-blocking chunked background .osu physics builder for the entire local library (respects ACTIVE_CACHE_CAP_MB!)
async function runBackgroundChartBuild(targetKeys = 7, { onBatch, onDone } = {}) {
	if (chartBuildRunning) return 0;
	const lib = globalThis.ossIdleDesktop?.library;
	if (typeof lib?.read !== "function") return 0;
	const todo = [];
	for (const [bid, m] of metaCache.entries()) {
		if (!m || !m.folder || !m.osuFile) continue;
		if (m.keys && m.keys !== targetKeys) continue;
		if (!chartCache.has(bid)) todo.push(bid);
	}
	if (!todo.length) {
		onDone?.(0);
		return 0;
	}
	chartBuildRunning = true;
	chartBuildAborted = false;
	const dec = new TextDecoder("utf-8");
	const capBytes = Math.max(16, ACTIVE_CACHE_CAP_MB) * 1024 * 1024;
	let totalParsed = 0;
	const BATCH = 10;
	try {
		for (let i = 0; i < todo.length; i += BATCH) {
			if (chartBuildAborted) break;
			if (typeof document !== "undefined" && document.hidden) {
				await sleep(1200);
				i -= BATCH;
				continue;
			}
			if (chartCacheBytes >= capBytes * 0.96) break;
			const slice = todo.slice(i, i + BATCH);
			const batchRecs = [];
			for (const bid of slice) {
				const m = metaCache.get(bid);
				if (!m?.folder || !m?.osuFile || chartCache.has(bid)) continue;
				try {
					const buf = await lib.read("maps", m.folder, m.osuFile);
					if (!buf) continue;
					const txt = typeof buf === "string" ? buf : dec.decode(buf instanceof Uint8Array ? buf : new Uint8Array(buf));
					const parsed = parseOsuChartPhysics(txt);
					if (parsed) {
						const bytes = putChartInMemory(bid, parsed);
						batchRecs.push({ bid, bytes, ts: Date.now(), data: parsed });
						totalParsed++;
					}
				} catch {
					// skip corrupt file
				}
			}
			if (batchRecs.length) {
				await saveChartsToIdb(batchRecs);
				chartCacheVersion++;
				onBatch?.(totalParsed, todo.length);
			}
			await sleep(140);
		}
	} finally {
		chartBuildRunning = false;
		onDone?.(totalParsed);
	}
	return totalParsed;
}

// Self-calibrate physical speed/jack/col ceilings from the player's own cleanly-passed .osu charts!
function calibratePhysicalCaps(passStats) {
	const pNps = [], pJack = [], pCol = [];
	const comboMap = passStats?.comboPassStats;
	if (comboMap) {
		for (const [ck, st] of comboMap.entries()) {
			if (st.count < 2 || st.pass / st.count < 0.85) continue;
			const avgAcc = st.accSum / st.count;
			if (avgAcc < 93) continue;
			const [bidStr, rateStr] = ck.split("|");
			const ch = chartCache.get(Number(bidStr));
			if (!ch) continue;
			const r = Number(rateStr) || 1;
			pNps.push(ch.peakNps1s * r);
			pJack.push(ch.peakJack1s * r);
			pCol.push(ch.peakColNps * r);
		}
	}
	const pct = (arr, q) => {
		if (arr.length < 4) return 0;
		arr.sort((a, b) => a - b);
		return arr[Math.min(arr.length - 1, Math.floor(arr.length * q))];
	};
	return {
		empPeakNps: pct(pNps, 0.90),
		empPeakJack: pct(pJack, 0.90),
		empPeakCol: pct(pCol, 0.90),
	};
}

// Calibrated Time-Series HP-Bar & Pattern-Strain Simulator (exact sweep-line LN holds + self-calibrated ceilings + scoring-CF1ndKTv HP)
function simulateChartPass(chart, rate, modsStr, charSkills, empCaps = null, trialCount = 15) {
	if (!chart || !Array.isArray(chart.slices) || !chart.slices.length) return null;
	const r = clamp(Number(rate || 1), 0.5, 2.0);
	const m = String(modsStr || "").toUpperCase();
	const isHR = m.includes("HR");
	const isEZ = m.includes("EZ");
	const isNF = m.includes("NF");
	const effHP = isHR ? Math.min(10, chart.hp * 1.4) : isEZ ? chart.hp * 0.5 : chart.hp;
	const effOD = isHR ? Math.min(10, chart.od * 1.4) : isEZ ? chart.od * 0.5 : chart.od;

	const sk = charSkills || {};
	const lvl = (k, fb = 65) => Math.max(1, Number(sk[k] ?? fb));
	const sSpeed = lvl("speed", 70);
	const sStam = lvl("stamina", 70);
	const sJack = lvl("jacks", lvl("jackspeed", 65));
	const sLn = lvl("ln", lvl("release", 65));
	const sIndep = lvl("independence", lvl("coordination", 65));
	const sTech = lvl("technical", lvl("reading", 65));
	const sAcc = lvl("accuracy", 75);
	const sSv = lvl("sv", lvl("speedjam", 60));

	// Formula ceilings (fallback) overridden by empirical self-calibration when >=4 cleanly-passed .osu charts exist!
	const keyScale = chart.keys >= 7 ? 1.38 : 1.0;
	const fSpeedCap = (4.5 + 25 * Math.min(1, sSpeed / 100) + Math.max(0, sSpeed - 100) * 1.6) * keyScale;
	const fStamColCap = 1.8 + 6.4 * Math.min(1, sStam / 100) + Math.max(0, sStam - 100) * 0.45;
	// Realistic 7K single-column jack cap (~12.3/s at Lv.100 7K) — prevents 11-15/s jack walls from hiding behind low SR!
	const fJackCap = (2.8 + 8.2 * Math.min(1, sJack / 100) + Math.max(0, sJack - 100) * 0.45) * (chart.keys >= 7 ? 1.12 : 1.0);
	const speedCapNps = empCaps?.empPeakNps > 0 ? empCaps.empPeakNps * 1.02 : fSpeedCap;
	const stamCapColNps = empCaps?.empPeakCol > 0 ? empCaps.empPeakCol * 1.04 : fStamColCap;
	const jackCapPerSec = empCaps?.empPeakJack > 0 ? Math.min(empCaps.empPeakJack * 1.02, fJackCap * 1.32) : fJackCap;

	// True simultaneous hold capacity + LN-density compound ceiling (LN + Independence + Tech)
	const holdCap = Math.min(chart.keys, 2.4 + 3.4 * Math.min(1, (sLn * 0.55 + sIndep * 0.45) / 100));
	const lnEffSkill = sLn * 0.55 + sIndep * 0.30 + sTech * 0.15;
	const lnNpsCap = (5.2 + 12.8 * Math.min(1, lnEffSkill / 100) + Math.max(0, lnEffSkill - 100) * 0.50) * (chart.keys >= 7 ? 1.16 : 1.0);
	const lnRatioAmp = chart.lnRatio >= 0.22 ? clamp((chart.lnRatio - 0.18) / 0.30, 0, 1.35) : 0;
	const chordCap = 0.50 + 0.30 * Math.min(1, sTech / 100);
	const svPenalty = chart.svJumps > 4 ? Math.max(0, (Math.min(30, chart.svJumps) / 30) * (1 - Math.min(1, sSv / 120)) * 0.12) : 0;
	const burstJackEff = Number(chart.peakJack1s || 0) * r;
	const burstJackExcess = Math.max(0, (burstJackEff - jackCapPerSec * 0.80) / Math.max(2.5, jackCapPerSec * 0.32));
	const effDurSec = (chart.slices.length * 2) / r;
	const marathonFactor = effDurSec > 210 ? clamp((effDurSec - 210) / 180, 0, 1.0) * clamp(1.18 - sStam / 115, 0.12, 1.0) : 0;

	// Calibrated HP formula matching scoring-CF1ndKTv.js
	const missHpLoss = (effHP + 1) * 0.75;
	const baseHitHeal = Math.max(0.06, 0.52 - effHP * 0.05);
	const hpMult = clamp(1.02 + (chart.avgNps * r) * 0.012, 1.02, 1.45);
	const hitHpGain = baseHitHeal * hpMult;
	const odFactor = clamp((effOD - 8.0) * 0.035, -0.10, 0.16) + (r < 0.72 ? (0.72 - r) * 0.06 : 0);

	const sliceDurSec = 2 / r;
	const nSlices = chart.slices.length;

	const TRIALS = Math.max(3, Number(trialCount) || 15);
	const midTrial = Math.floor(TRIALS / 2);
	let passTrials = 0;
	let minHpSum = 0;
	let worstSliceIdx = 0;
	let worstHpEver = 100;
	let totalMissMean = 0;
	let peakStressType = "全段平稳";
	let peakStressVal = 0;

	for (let tr = 0; tr < TRIALS; tr++) {
		// Stochastic run variance: 0.78x (lucky/flow run) .. 1.24x (choke/bad-RNG run)
		const rngMult = 0.78 + (tr / Math.max(1, TRIALS - 1)) * 0.46;
		let hp = 100;
		let minHp = 100;
		let staminaFatigue = 0;
		let failed = false;
		let trialMisses = 0;

		for (let i = 0; i < nSlices; i++) {
			const [n2, jk2, hd, cm2] = chart.slices[i];
			const sliceNps = (n2 / 2) * r;
			const sliceJack = (jk2 / 2) * r;
			const sliceColNps = (cm2 / 2) * r;

			// 1. Speed burst overload (only kicks in above 88% of calibrated cap)
			const spOver = Math.max(0, (sliceNps - speedCapNps * 0.88) / Math.max(6, speedCapNps * 0.35));
			// 2. Stamina cumulative fatigue (sustained per-column density + marathon slow-recovery drain on 4:00+ maps)
			const stamThresh = stamCapColNps * (marathonFactor > 0.25 ? 0.78 : 0.92);
			const stOver = Math.max(0, (sliceColNps - stamThresh) / Math.max(1.8, stamCapColNps * 0.35));
			const recovRate = 0.15 * (1 - marathonFactor * 0.45);
			staminaFatigue = stOver > 0
				? clamp(staminaFatigue + stOver * (0.12 + marathonFactor * 0.06) * sliceDurSec, 0, 1.65)
				: Math.max(marathonFactor * (i / Math.max(1, nSlices)) * 0.22, staminaFatigue - recovRate * sliceDurSec);
			// 3. Jack overload (2s sustained jack + 1s burst jack floor so 11-15/s jack walls are never diluted away!)
			const jkSustained = Math.max(0, (sliceJack - jackCapPerSec * 0.72) / Math.max(2.5, jackCapPerSec * 0.34));
			const jkBurst = (burstJackExcess > 0 && sliceJack >= jackCapPerSec * 0.48) ? burstJackExcess * 0.65 : 0;
			const jkOver = Math.max(jkSustained, jkBurst);
			// 4. LN overload: simultaneous holds + high-LN% density compound + LN-shield jack clash
			const lnHoldOver = hd >= 3 ? Math.max(0, (hd - holdCap * 0.84) / Math.max(1.2, holdCap * 0.40)) * (0.45 + chart.lnRatio * 0.65) : 0;
			const lnDenseOver = lnRatioAmp > 0
				? Math.max(0, (sliceNps * (1 + lnRatioAmp * 0.42) - lnNpsCap * 0.76) / Math.max(4.0, lnNpsCap * 0.30)) * (0.55 + lnRatioAmp * 0.55)
				: 0;
			const lnJackClash = (lnRatioAmp > 0.15 && (sliceJack >= 4.2 || burstJackEff >= 9.0))
				? lnRatioAmp * Math.max(0, (Math.max(sliceJack, burstJackEff * 0.68) - jackCapPerSec * 0.50) / Math.max(2.4, jackCapPerSec * 0.32)) * 0.78
				: 0;
			const lnOver = lnHoldOver + lnDenseOver + lnJackClash;
			// 5. Dense multi-key chord overload
			const chOver = chart.chord3Pct > chordCap ? (chart.chord3Pct - chordCap) * (sliceNps / Math.max(14, speedCapNps)) * 0.75 : 0;

			if (tr === midTrial) {
				const candidates = [
					[spOver, `峰值 ${(chart.peakNps1s * r).toFixed(1)} NPS 爆发`],
					[staminaFatigue * 0.85, marathonFactor > 0.25 ? `长曲耐力持续过载 (${fmtTime(Math.round(effDurSec))})` : `耐力持续过载`],
					[jkOver, `高密度纵连 (${burstJackEff.toFixed(0)}/s)`],
					[lnOver, lnJackClash > 0.25 ? `LN+纵连复合 (${Math.round(chart.lnRatio * 100)}% LN)` : lnDenseOver > lnHoldOver ? `高密LN物量 (${Math.round(chart.lnRatio * 100)}% LN)` : `同时多押LN (${chart.maxSimulHold}押)`],
					[chOver, `多键叠键 (3K+ ${Math.round(chart.chord3Pct * 100)}%)`],
				];
				for (const [val, lbl] of candidates) {
					if (val > peakStressVal) { peakStressVal = val; peakStressType = lbl; }
				}
			}

			const stress = (spOver * 0.95 + staminaFatigue * 0.62 + jkOver * 0.94 + lnOver * 0.86 + chOver * 0.55 + svPenalty) * rngMult;
			let missProb = 0.002 + Math.max(0, 1.05 - sAcc / 105) * 0.006;
			if (stress > 0.30) {
				missProb += Math.pow(stress - 0.30, 1.85) * (0.042 + Math.max(0, odFactor) * 0.10);
			}
			missProb = clamp(missProb, 0, 0.55);

			const expMiss = n2 * missProb;
			const expHits = Math.max(0, n2 - expMiss);
			trialMisses += expMiss;

			hp = clamp(hp - expMiss * missHpLoss + expHits * hitHpGain, 0, 100);
			if (hp < minHp) {
				minHp = hp;
				if (tr === midTrial && hp < worstHpEver) {
					worstHpEver = hp;
					worstSliceIdx = i;
				}
			}
			if (hp <= 0.1 && !isNF) {
				failed = true;
				minHp = 0;
				break;
			}
		}
		if (!failed) passTrials++;
		minHpSum += minHp;
		totalMissMean += trialMisses;
	}

	const avgMinHp = Math.round(minHpSum / TRIALS);
	const avgMiss = totalMissMean / TRIALS;
	const dangerSec = Math.round((worstSliceIdx * 2) / r);
	let passPct = isNF ? 100 : Math.round((passTrials / TRIALS) * 100);
	if (!isNF && passTrials === TRIALS) {
		passPct = avgMinHp >= 72 ? 98 : avgMinHp >= 48 ? 93 : avgMinHp >= 25 ? 86 : 76;
	}
	if (m.includes("JT")) passPct = 5;
	else if (m.includes("PF")) passPct = avgMiss < 0.2 ? 35 : 8;
	else if (m.includes("SD")) passPct = clamp(Math.round(Math.exp(-avgMiss) * 100), 5, 92);

	const status = passPct >= 88 ? "pass" : passPct >= 65 ? "risk" : passPct >= 35 ? "fluke" : "fail";
	const verdict = isNF
		? "NF 保底必过"
		: status === "pass"
			? "物理稳过"
			: status === "risk"
				? "偏危/不稳定"
				: status === "fluke"
					? "偶发混过 (多数难过)"
					: "高危易炸";

	const peakEffNps = (chart.peakNps1s * r).toFixed(1);
	const reason = avgMinHp < 95
		? `最低血 ${avgMinHp}% @ ${fmtTime(dangerSec)} · 峰${peakEffNps}NPS · HP${effHP.toFixed(1)} · ${peakStressVal > 0.28 ? peakStressType : "轻度掉血"}`
		: `全程满血 (${avgMinHp}%) · 峰${peakEffNps}NPS · 纵连${Math.round(chart.jackRatio * 100)}% · 3K+${Math.round(chart.chord3Pct * 100)}% · HP${effHP.toFixed(1)}`;

	return {
		status,
		verdict,
		passRatePct: passPct,
		minHp: avgMinHp,
		dangerSec,
		avgMiss: +avgMiss.toFixed(1),
		peakEffNps: Number(peakEffNps),
		effHP: +effHP.toFixed(1),
		effOD: +effOD.toFixed(1),
		bottleneck: peakStressVal > 0.28 ? peakStressType : "无明显短板",
		reason,
	};
}

function loadLocalMetaCache() {
	try {
		const raw = localStorage.getItem(CACHE_KEY);
		if (raw) {
			const obj = JSON.parse(raw);
			for (const [k, v] of Object.entries(obj)) {
				if (v && typeof v === "object") metaCache.set(Number(k), v);
			}
		}
	} catch {
		// ignore
	}
	try {
		const kRaw = localStorage.getItem(KNOWN_MAPS_KEY);
		if (kRaw) knownLibraryIds = new Set(JSON.parse(kRaw).map(Number));
	} catch {
		// ignore
	}
}

function saveLocalMetaCache() {
	try {
		const obj = {};
		let count = 0;
		for (const [k, v] of metaCache.entries()) {
			obj[k] = v;
			if (++count >= 4000) break;
		}
		localStorage.setItem(CACHE_KEY, JSON.stringify(obj));
	} catch {
		// ignore
	}
}

function saveKnownIds() {
	if (!knownLibraryIds) return;
	try {
		localStorage.setItem(KNOWN_MAPS_KEY, JSON.stringify([...knownLibraryIds]));
	} catch {
		// ignore
	}
}

// ─── Unified 6D Physics-Aware Passability & Final Accuracy Engine ───────────
function calcEffSr(sr, rate = 1, mods = "") {
	const base = Number(sr || 0);
	if (base <= 0) return 0;
	const r = clamp(Number(rate || 1), 0.5, 2.0);
	const m = String(mods || "").toUpperCase();
	const modMult = m.includes("HR") ? 1.08 : m.includes("EZ") ? 0.82 : 1.0;
	return base * Math.pow(r, 0.85) * modMult;
}

function buildFeatureVec({ sr, dur, bpm, objects, lnRatio, rate, mods }) {
	const r = clamp(Number(rate || 1), 0.5, 2.0);
	const m = String(mods || "").toUpperCase();
	const d = Math.max(15, normalizeDurSec(dur) || 150);
	const objs = Number(objects || 0);
	const effSr = calcEffSr(sr, r, m);
	const effNps = objs > 0 ? (objs / d) * r : (effSr > 0 ? effSr * 2.1 : 0);
	const effBpm = clamp(Number(bpm || 160) * r, 40, 420);
	const effDur = clamp(d / r, 15, 600);
	const hr = m.includes("HR") ? 1 : m.includes("EZ") ? -1 : 0;
	return { effSr, effNps, lnRatio: clamp(Number(lnRatio || 0), 0, 1), effBpm, effDur, hr };
}

function accToGrade(acc) {
	if (acc == null || !Number.isFinite(acc)) return "";
	if (acc >= 100) return "SS";
	if (acc >= 95) return "S";
	if (acc >= 90) return "A";
	if (acc >= 80) return "B";
	if (acc >= 70) return "C";
	return "D";
}

function predictPassAndAcc6D(feat, modsStr, passStats) {
	const { effSr } = feat;
	const m = String(modsStr || "").toUpperCase();
	if (!effSr || effSr <= 0) {
		return { status: "unknown", verdict: "暂无星数", reason: "未获取到谱面物理特征", passRatePct: null, predAcc: null, accStd: null };
	}

	const { featureSamples = [], safeSr = 0, limitSr = 0 } = passStats || {};
	let passProb = null;
	let predAcc = null;
	let accStd = null;
	let estMiss = null;
	let matchNote = "";

	if (featureSamples.length >= 6) {
		// Zero-sort O(N) bounded top-16 neighbor tracker (avoids allocating & sorting 1,500 objects per rate!)
		const top = [];
		let minW = 1e-4;
		for (let idx = 0; idx < featureSamples.length; idx++) {
			const s = featureSamples[idx];
			const dSr = (s.effSr - feat.effSr) / 0.65;
			if (dSr > 3.2 || dSr < -3.2) continue; // exp(-2.4 * 10.24 / 2) < 5e-6
			const dNps = (s.effNps - feat.effNps) / 2.8;
			const dLn = (s.lnRatio - feat.lnRatio) / 0.22;
			const dBpm = (s.effBpm - feat.effBpm) / 55;
			const dDur = (s.effDur - feat.effDur) / 140;
			const dHr = (s.hr - feat.hr) / 0.7;
			const d2 = dSr * dSr * 2.4 + dNps * dNps * 1.8 + dLn * dLn * 1.8 + dBpm * dBpm * 0.5 + dDur * dDur * 0.4 + dHr * dHr * 1.4;
			const w = Math.exp(-d2 / 2) * (s.recencyWeight || 1);
			if (w <= minW) continue;
			let pos = top.length;
			if (pos < 16) {
				top.push(null);
			} else {
				pos = 15;
			}
			while (pos > 0 && top[pos - 1].w < w) {
				top[pos] = top[pos - 1];
				pos--;
			}
			top[pos] = { s, w, d2 };
			if (top.length === 16) minW = top[15].w;
		}
		const wSum = top.reduce((a, x) => a + x.w, 0);
		const closeCnt = top.filter((x) => x.d2 <= 6.5).length;

		if (wSum > 0.08 && closeCnt >= 3) {
			passProb = top.reduce((a, x) => a + x.w * (x.s.passed ? 1 : 0), 0) / wSum;
			const accItems = top.filter((x) => x.s.acc > 0);
			const awSum = accItems.reduce((a, x) => a + x.w, 0);
			if (awSum > 0) {
				predAcc = accItems.reduce((a, x) => a + x.w * x.s.acc, 0) / awSum;
				const variance = accItems.reduce((a, x) => a + x.w * Math.pow(x.s.acc - predAcc, 2), 0) / awSum;
				accStd = clamp(Math.sqrt(variance), 0.3, 4.5);
				estMiss = accItems.reduce((a, x) => a + x.w * (x.s.miss || 0), 0) / awSum;
			}
			const passedNear = top.filter((x) => x.s.passed).length;
			matchNote = `6D物理匹配 ${passedNear}/${top.length} 过 · ${feat.effNps.toFixed(1)} NPS · LN ${Math.round(feat.lnRatio * 100)}%`;
		}
	}

	// Fallback if target is far outside all historical feature neighborhoods
	if (passProb === null) {
		const sLine = safeSr > 0 ? safeSr : 4.5;
		const lLine = Math.max(limitSr, sLine * 1.12);
		if (effSr <= sLine) {
			const margin = (sLine - effSr) / Math.max(1, sLine);
			passProb = clamp(0.86 + margin * 0.13, 0.86, 0.99);
			predAcc = clamp(94.5 + margin * 4.5 - (feat.hr > 0 ? 1.0 : 0), 88, 99.2);
			accStd = 1.6;
			matchNote = `等效 ★${effSr.toFixed(2)} ≤ 稳过线 ★${sLine.toFixed(2)}`;
		} else if (effSr <= lLine) {
			const ratio = (effSr - sLine) / Math.max(0.1, lLine - sLine);
			passProb = clamp(0.80 - ratio * 0.30, 0.50, 0.80);
			predAcc = clamp(93.5 - ratio * 4.5 - (feat.hr > 0 ? 1.2 : 0), 82, 95);
			accStd = 2.2;
			matchNote = `等效 ★${effSr.toFixed(2)} 处于边界 (★${sLine.toFixed(2)}~★${lLine.toFixed(2)})`;
		} else {
			const over = (effSr - lLine) / Math.max(0.5, lLine);
			passProb = clamp(0.40 - over * 0.55, 0.05, 0.40);
			predAcc = clamp(88.0 - over * 14.0, 62, 88);
			accStd = 3.0;
			matchNote = `等效 ★${effSr.toFixed(2)} > 上限 ★${lLine.toFixed(2)}`;
		}
	}

	// Strict mod rules matching game's scoring-CF1ndKTv.js (worstAllowed: SD=BAD, PF=PERFECT, JT=MARVELOUS)
	if (m.includes("NF")) {
		return { status: "pass", verdict: "NF 保底必过", reason: `No Fail · ${matchNote}`, passRatePct: 100, predAcc, accStd };
	}
	if (m.includes("JT") && (predAcc == null || predAcc < 99.95)) {
		return { status: "fail", verdict: "JT 极易 Fail", reason: `Just Timing 容错极低 · ${matchNote}`, passRatePct: 5, predAcc, accStd };
	}
	if (m.includes("PF") && (predAcc == null || predAcc < 99.6)) {
		return { status: "fail", verdict: "PF 极易 Fail", reason: `Perfect 任何 200 即炸 · ${matchNote}`, passRatePct: 8, predAcc, accStd };
	}
	if (m.includes("SD") && estMiss != null && estMiss >= 0.8) {
		const sdProb = clamp(Math.round(Math.exp(-estMiss) * 100), 5, 65);
		return {
			status: sdProb >= 55 ? "risk" : "fail",
			verdict: sdProb >= 55 ? "SD 有断连风险" : "SD 高危易 Fail",
			reason: `Sudden Death (预计 ~${estMiss.toFixed(1)} miss) · ${matchNote}`,
			passRatePct: sdProb,
			predAcc,
			accStd,
		};
	}

	const pct = Math.round(passProb * 100);
	if (passProb >= 0.85) {
		return { status: "pass", verdict: "推算稳过", reason: matchNote, passRatePct: pct, predAcc, accStd };
	}
	if (passProb >= 0.55) {
		return { status: "risk", verdict: "临界风险", reason: matchNote, passRatePct: pct, predAcc, accStd };
	}
	return { status: "fail", verdict: "推算易 Fail", reason: matchNote, passRatePct: pct, predAcc, accStd };
}

function lengthMultiplier(effSec) {
	if (effSec <= 120) return 1.0;
	if (effSec >= 300) return 3.0;
	return +(1 + 2 * Math.pow((effSec - 120) / 180, 1.8)).toFixed(2);
}

// Skill-aware safe initial rate recommender for brand-new 7K maps (respects unlocked Speed rateBounds & fast=true 5-rate probe!)
function recommendNewMapRate(mapInfo, passStats, { fast = false, rateBounds = null } = {}) {
	const d = normalizeDurSec(mapInfo.dur) || 150;
	const baseSr = Number(mapInfo.sr || 0);
	const chart = mapInfo.bid ? chartCache.get(Number(mapInfo.bid)) : null;
	const lnRatio = Number(chart?.lnRatio ?? mapInfo.lnRatio ?? 0);
	const isLnHeavy = lnRatio >= 0.35;
	const charSkills = passStats?.charSkills || null;
	const empCaps = passStats?.empCaps || null;
	const safeAnchor = Number(passStats?.safeSr || 0);
	const minR = rateBounds?.restricted ? rateBounds.minRate : 0.50;
	const maxR = rateBounds?.restricted ? rateBounds.maxRate : 1.50;
	let rates;
	if (fast) {
		const rCenter = (safeAnchor > 0 && baseSr > 0)
			? clamp(Math.round(Math.pow((safeAnchor * 0.90) / baseSr, 1 / 0.85) * 20) / 20, minR, maxR)
			: clamp(1.0, minR, maxR);
		const rSet = new Set();
		for (const cand of [rCenter - 0.15, rCenter - 0.05, rCenter, rCenter + 0.05, rCenter + 0.15, 1.0]) {
			rSet.add(Math.round(clamp(cand, minR, maxR) * 20) / 20);
		}
		rates = [...rSet].sort((a, b) => a - b);
	} else {
		rates = [];
		for (let r = minR; r <= maxR + 0.001; r += 0.05) rates.push(Math.round(r * 100) / 100);
		if (!rates.length) rates.push(1.0);
	}
	const simTrials = fast ? 5 : 15;

	let best = null;
	let bestScore = -1e9;

	for (const rate of rates) {
		const effSec = Math.round(d / rate);
		const lenMult = lengthMultiplier(effSec);
		const feat = buildFeatureVec({
			sr: baseSr,
			dur: d,
			bpm: mapInfo.bpm,
			objects: chart?.totalObjs || mapInfo.objects,
			lnRatio,
			rate,
			mods: "",
		});
		let pred = baseSr > 0
			? predictPassAndAcc6D(feat, "", passStats)
			: { status: "unknown", verdict: "暂无星数", reason: "缺少星数", passRatePct: 80, predAcc: null, accStd: null };

		// Upgrade with real .osu HP-bar & pattern-strain simulation when cached in SkillPilotChartCacheDB!
		let physSim = null;
		if (chart) {
			physSim = simulateChartPass(chart, rate, "", charSkills, empCaps, simTrials);
			if (physSim) {
				const simP = Number.isFinite(Number(physSim.passProb))
					? Number(physSim.passProb)
					: Number.isFinite(Number(physSim.passRatePct))
						? Number(physSim.passRatePct)
						: Number.isFinite(Number(physSim.minHp))
							? clamp(Math.round(Number(physSim.minHp) * 0.85 + (physSim.status === "pass" ? 18 : physSim.status === "risk" ? 4 : -18)), 8, 98)
							: (physSim.status === "pass" ? 90 : physSim.status === "risk" ? 64 : 26);
				const baseP = Number.isFinite(Number(pred.passRatePct)) ? Number(pred.passRatePct) : 75;
				// Physical reality ceiling: low-SR trap maps with extreme LN/Jack/Stamina demand can NEVER hide behind low SR!
				const blendedP = simP < baseP
					? clamp(Math.min(Math.round(baseP * 0.25 + simP * 0.75), Math.round(simP + 6)), 5, 99)
					: clamp(Math.round(baseP * 0.52 + simP * 0.48), 5, 99);
				const status = (physSim.status === "fail" || blendedP < 48)
					? "fail"
					: (physSim.status === "fluke" || blendedP < 65)
						? "fluke"
						: (physSim.status === "risk" || blendedP < 82)
							? "risk"
							: "pass";
				const verdict = status === "pass" ? "物理稳过" : status === "risk" ? "物理偏危" : status === "fluke" ? "偶发混过" : "物理高危";
				pred = {
					...pred,
					status,
					verdict,
					passRatePct: blendedP,
					reason: `${physSim.reason || pred.reason || ""} (Peak ${Math.round(chart.peakNps1s * rate)} NPS · HP${chart.hp})`.trim(),
				};
			}
		}

		const pProb = pred.passRatePct != null ? pred.passRatePct / 100 : 0.8;
		const accBonus = pred.predAcc != null ? clamp((pred.predAcc - 90) / 10, -0.5, 1.0) * 3 : 0;
		const safetyScore = pred.status === "pass" ? 100 : pred.status === "unknown" ? 60 : pred.status === "risk" ? 15 : -80;
		const overLongPenalty = effSec > 340 ? (effSec - 340) / 160 : 0;
		const extremeSpeedPenalty = rate > 1.25 ? (rate - 1.25) * 2.5 : 0;
		// Prevent absurd 0.50x slowdown recommendations on maps well within the player's safeSr comfort zone!
		const targetComfortSr = safeAnchor > 0 ? safeAnchor * 0.90 : 0;
		const underSrPenalty = (targetComfortSr > 0 && feat.effSr < targetComfortSr)
			? Math.pow(targetComfortSr - feat.effSr, 1.35) * 8.5
			: (safeAnchor <= 0 && rate < 0.85 ? (0.85 - rate) * 28 : 0);
		const overSlowPenalty = (rate < 0.80 && (safeAnchor <= 0 || baseSr <= safeAnchor * 1.05)) ? (0.80 - rate) * 32 : 0;
		const totalScore = safetyScore + lenMult * 10 * pProb + accBonus - overLongPenalty * 4 - extremeSpeedPenalty - underSrPenalty - overSlowPenalty;

		if (totalScore > bestScore) {
			bestScore = totalScore;
			best = { rate, effSec, lenMult, effSr: feat.effSr, pred, physSim };
		}
	}

	const picked = best || { rate: 1.0, effSec: Math.round(d), lenMult: lengthMultiplier(d), effSr: baseSr, pred: { status: "unknown", verdict: "待测", reason: "", passRatePct: null, predAcc: null, accStd: null }, physSim: null };
	const physicsTag = chart
		? `Peak ${Math.round(chart.peakNps1s * picked.rate)} NPS · 纵连 ${Math.round(chart.jackRatio * 100)}% · LN ${Math.round(chart.lnRatio * 100)}% · HP${chart.hp}`
		: "";
	const hint = picked.pred.status === "fail"
		? "超当前实力 (建议先提技或开 NF)"
		: chart && chart.svJumps >= 6
			? "SV 变速向首测"
			: chart && chart.jackRatio >= 0.22
				? "Jacks 纵连向首测"
				: isLnHeavy
					? "LN 长条向首测"
					: picked.effSr >= 6.0
						? "高星物理/技术首测"
						: picked.effSr >= 4.2
							? "中星全能首测"
							: "低星 Acc/Focus 降温首测";

	return {
		idealRate: picked.rate,
		effSec: picked.effSec,
		lenMult: picked.lenMult,
		effSr: picked.effSr,
		pred: picked.pred,
		physicsTag,
		physModeled: Boolean(chart),
		hint,
	};
}

const gemMapEvalCache = new Map();

function buildUnplayedGemPool(data, maxPlayCap = 5) {
	if (!data) return { rawEntries: [], candidates: [], maxPlayCap };
	const ruleset = "mania7k";
	const targetKeys = 7;
	const skills = SKILLS_7K;
	const playedCounts = data.playedBidCounts || {};
	const focusEff = spGetFocusEffLevel(ruleset, data.skillDetails);
	const focusDrift = focusEff != null ? spFocusDriftModel(focusEff) : null;
	const safeSr = Number(data.passStats?.safeSr || 0);
	const rateBounds = spUnlockedRateBounds(data);
	const safeKey = Math.round(safeSr * 50);
	const capKey = Math.round(Number(data.passStats?.empCaps?.empPeakNps || 0) * 5);
	const rateKey = `${rateBounds.minRate}|${rateBounds.maxRate}`;

	const rawEntries = [];
	const candidates = [];

	for (const [bid, meta] of metaCache.entries()) {
		if (!meta || !meta.folder || !meta.osuFile) continue;
		if (meta.keys && meta.keys !== targetKeys) continue;
		const playCnt = Number(playedCounts[bid] || 0);
		const chart = chartCache.get(bid);
		rawEntries.push({ bid, playCnt, hasChart: Boolean(chart) });
		if (!chart || playCnt > maxPlayCap) continue;

		const dur = normalizeDurSec(meta.dur || chart.durSec || 150) || 150;
		const sr = Number(meta.sr || 0);
		let rec;
		const hit = gemMapEvalCache.get(bid);
		if (hit && hit.chart === chart && hit.sr === sr && hit.dur === dur && hit.safeKey === safeKey && hit.capKey === capKey && hit.rateKey === rateKey) {
			rec = hit.rec;
		} else {
			rec = recommendNewMapRate({
				bid,
				dur,
				sr,
				lnRatio: Number(chart.lnRatio ?? meta.lnRatio ?? 0),
				objects: Number(chart.totalObjs ?? meta.objects ?? 0),
				bpm: Number(meta.bpm || 0),
			}, data.passStats, { fast: true, rateBounds });
			if (gemMapEvalCache.size > 4500) gemMapEvalCache.clear();
			gemMapEvalCache.set(bid, { chart, sr, dur, safeKey, capKey, rateKey, rec });
		}

		const passRatePct = Number(rec.pred?.passRatePct ?? 0);
		if (rec.pred?.status === "fail") continue;

		const r = Number(rec.idealRate || 1);
		const effSec = Number(rec.effSec || dur);
		const lenMult = Number(rec.lenMult || 1);
		const p95 = Number(chart.p95Nps || 0) * r;
		const avgNps = Number(chart.avgNps || 0) * r;
		const peakNps = Number(chart.peakNps1s || 0) * r;
		const peakJack = Number(chart.peakJack1s || 0) * r;
		const peakCol = Number(chart.peakColNps || 0) * r;
		const lnRatio = Number(chart.lnRatio || 0);
		const maxHold = Number(chart.maxSimulHold || 0);
		const svJumps = Number(chart.svJumps || 0);
		const spikeRatio = peakNps / Math.max(1, p95);
		const smoothness = 1 / (1 + Math.max(0, spikeRatio - 1.22));
		const predAcc = Number(rec.pred?.predAcc ?? 94);
		const driftFit = focusDrift
			? (effSec <= focusDrift.driftHoldSec * 1.15 ? 16 : -clamp((effSec - focusDrift.driftHoldSec) / 14, 0, 18))
			: 6;

		const scores = {};
		const scoreSkill = (sk) => {
			if (sk === "ln" || sk === "release") {
				return lnRatio * 58 + Math.min(24, maxHold * 4.2) + (lenMult - 1) * 11 + (lnRatio >= 0.35 ? 10 : -18);
			}
			if (sk === "jacks" || sk === "jackspeed") {
				return Math.min(42, Number(chart.jackRatio || 0) * 185) + Math.min(34, peakJack * 2.5) + Math.min(20, peakCol * 1.35) - lnRatio * 20;
			}
			if (sk === "speed" || sk === "stamina") {
				const base = Math.min(44, p95 * 1.65) + Math.min(34, avgNps * 2.15) + (sk === "stamina" ? (lenMult - 1) * 14 : 0);
				return base * (1 - lnRatio * 0.65);
			}
			if (sk === "sv" || sk === "speedjam") {
				return svJumps >= 3 ? (Math.min(72, svJumps * 4.0) + 16 + (lenMult - 1) * 5) : 0;
			}
			if (sk === "technical" || sk === "reading" || sk === "independence" || sk === "coordination") {
				return Math.min(38, Number(chart.chord3Pct || 0) * 78) + Math.min(28, Number(chart.chord4Pct || 0) * 125) + Math.min(20, Math.max(0, spikeRatio - 1.05) * 28) + Math.min(12, lnRatio * 25);
			}
			if (sk === "accuracy" || sk === "focus" || sk === "consistency" || sk === "concentration") {
				return smoothness * 44 + clamp((predAcc - 91) * 4.2, -10, 26) + driftFit + (lenMult - 1) * 8;
			}
			if (sk === "memory") {
				return (lenMult - 1) * 28 + Math.min(34, Number(chart.totalObjs || 0) / 55) + (passRatePct >= 92 ? 14 : 0);
			}
			return 20;
		};

		let bestSkill = skills[0];
		let bestRaw = -1;
		for (const sk of skills) {
			const sc = Math.max(0, scoreSkill(sk));
			scores[sk] = sc;
			if (sc > bestRaw) {
				bestRaw = sc;
				bestSkill = sk;
			}
		}

		const srBonus = safeSr > 0 && rec.effSr > 0
			? clamp(1 - Math.abs(rec.effSr / safeSr - 0.88) * 0.45, 0.72, 1.08)
			: 0.92;
		const multFactor = (0.64 + 0.36 * clamp(lenMult / 3, 0.33, 1)) * clamp((passRatePct - 62) / 36, 0.45, 1.06) * srBonus;

		const tags = [];
		if (lnRatio >= 0.35) tags.push(`LN ${Math.round(lnRatio * 100)}%`);
		if (svJumps >= 5) tags.push(`SV ${svJumps}跳`);
		if (peakJack >= 7) tags.push(`纵连 ${peakJack.toFixed(0)}/s`);
		if (p95 >= 16 && lnRatio < 0.35) tags.push(`P95 ${p95.toFixed(0)} NPS`);
		if (lenMult >= 2.2) tags.push(`${lenMult}x黄金长曲`);
		if (!tags.length) tags.push(rec.physicsTag || `均速 ${avgNps.toFixed(1)} NPS`);

		candidates.push({
			bid,
			title: meta.title || `Beatmap #${bid}`,
			version: meta.version || "",
			sr,
			dur,
			playCnt,
			idealRate: r,
			effSr: rec.effSr,
			effSec,
			lenMult,
			pred: rec.pred,
			passRatePct,
			scores,
			bestSkill,
			multFactor,
			reasonTag: tags.slice(0, 3).join(" · "),
			physicsTag: rec.physicsTag,
		});
	}
	return { rawEntries, candidates, maxPlayCap };
}

function mineUnplayedGems({ data, pool = null, targetSkill = "all", maxPlays = 0, minPassPct = 85, limit = 40 } = {}) {
	if (!data) return { items: [], totalUnplayed: 0, totalModeled: 0 };
	const skills = SKILLS_7K;
	const cap = Math.max(5, Number(maxPlays || 0));
	const activePool = (pool && pool.maxPlayCap >= maxPlays) ? pool : buildUnplayedGemPool(data, cap);

	let totalUnplayed = 0;
	let totalModeled = 0;
	for (const e of activePool.rawEntries) {
		if (e.playCnt <= maxPlays) {
			totalUnplayed++;
			if (e.hasChart) totalModeled++;
		}
	}

	const items = [];
	for (const c of activePool.candidates) {
		if (c.playCnt > maxPlays || c.passRatePct < minPassPct) continue;
		const pickedSkill = targetSkill !== "all" && skills.includes(targetSkill) ? targetSkill : c.bestSkill;
		const aff = c.scores[pickedSkill] || 0;
		if (targetSkill !== "all" && aff < 28) continue;
		const gemScore = Math.round(clamp(aff * c.multFactor, 1, 99));
		items.push({
			bid: c.bid,
			title: c.title,
			version: c.version,
			sr: c.sr,
			dur: c.dur,
			playCnt: c.playCnt,
			idealRate: c.idealRate,
			effSr: c.effSr,
			effSec: c.effSec,
			lenMult: c.lenMult,
			pred: c.pred,
			passRatePct: c.passRatePct,
			bestSkill: pickedSkill,
			gemScore,
			reasonTag: c.reasonTag,
			physicsTag: c.physicsTag,
		});
	}

	items.sort((a, b) => (b.gemScore - a.gemScore) || (b.passRatePct - a.passRatePct) || (b.lenMult - a.lenMult));
	return {
		items: items.slice(0, clamp(Number(limit || 40), 10, 120)),
		totalUnplayed,
		totalModeled,
	};
}

function buildSessionChartData(recentPlayLog = [], scope = "session", launchAt = SP_LAUNCH_AT, now = Date.now()) {
	const arr = Array.isArray(recentPlayLog) ? recentPlayLog : [];
	let filtered;
	if (scope === "session") {
		filtered = arr.filter((p) => Number(p.playedAt || 0) >= launchAt);
	} else if (scope === "h24") {
		filtered = arr.filter((p) => Number(p.playedAt || 0) >= now - DAY_MS);
	} else {
		filtered = arr.slice(-50);
	}
	const bars = filtered.slice(-60);
	let plays = filtered.length;
	let fails = 0;
	let totalXp = 0;
	let bestXp = 0;
	let accSum = 0;
	let accCnt = 0;
	const positiveXps = [];
	for (const p of filtered) {
		const xp = Math.max(0, Number(p.totalXp || 0));
		totalXp += xp;
		if (xp > bestXp) bestXp = xp;
		if (!p.passed) fails++;
		if (xp > 0) positiveXps.push(xp);
		if (Number(p.acc || 0) > 0) {
			accSum += Number(p.acc);
			accCnt++;
		}
	}
	let latestVsFirstPct = null;
	if (positiveXps.length >= 6) {
		const firstAvg = (positiveXps[0] + positiveXps[1] + positiveXps[2]) / 3;
		const lastAvg = (positiveXps[positiveXps.length - 1] + positiveXps[positiveXps.length - 2] + positiveXps[positiveXps.length - 3]) / 3;
		if (firstAvg > 0) latestVsFirstPct = Math.round(((lastAvg - firstAvg) / firstAvg) * 100);
	} else if (positiveXps.length >= 2 && positiveXps[0] > 0) {
		latestVsFirstPct = Math.round(((positiveXps[positiveXps.length - 1] - positiveXps[0]) / positiveXps[0]) * 100);
	}
	return {
		bars,
		plays,
		fails,
		totalXp,
		avgXp: plays > 0 ? totalXp / plays : 0,
		bestXp,
		avgAcc: accCnt > 0 ? accSum / accCnt : 0,
		latestVsFirstPct,
	};
}

function evaluateSentinelAlerts({ data, host, liveWarmup, prefs, seenMap = {}, now = Date.now(), cooldownMs = 4 * 3600 * 1000 } = {}) {
	if (!data || !prefs?.sentinelEnabled) return { alerts: [], nextSeen: seenMap };
	const ruleset = data.ruleset || "mania7k";
	const alerts = [];
	const isCooling = (fp) => {
		const prev = Number(seenMap?.[fp] || 0);
		return prev > 0 && (now - prev) < cooldownMs;
	};

	// 1. Consecutive Fail Streak (>= 3 trailing fails)
	if (prefs.sentinelFailStreak) {
		const log = Array.isArray(data.recentPlayLog) ? data.recentPlayLog : [];
		let streak = 0;
		for (let i = log.length - 1; i >= 0; i--) {
			if (!log[i].passed) streak++;
			else break;
		}
		if (streak >= 3) {
			const last = log[log.length - 1];
			const fp = `fail:${ruleset}:${last?.bid || 0}:${Math.floor(streak / 3)}`;
			if (!isCooling(fp)) {
				alerts.push({
					id: fp,
					kind: "failStreak",
					severity: "danger",
					badge: "连败熔断",
					title: `已连续 ${streak} 局未能通关`,
					detail: `最近翻车曲：${last?.title || "未知曲目"} (${Number(last?.rate || 1).toFixed(2)}x) · 建议立即体检当前歌单或下调倍速`,
					jumpTab: "passcheck",
					cta: "前往歌单体检",
				});
			}
		}
	}

	// 2. Fatigue Overheat Warning (>= 285m or bar >= 76%)
	if (prefs.sentinelFatigue) {
		const wu = liveWarmup?.live ? liveWarmup : data.warmup;
		const bar = Number(wu?.bar ?? 0);
		const mins = Number(wu?.minutes ?? 0);
		if (wu?.live && (mins >= 285 || bar >= 0.76)) {
			const fp = `fatigue:${ruleset}`;
			if (!isCooling(fp)) {
				const xpKept = Math.round(spXpKept(spFatigueOf(mins || 300)) * 100);
				alerts.push({
					id: fp,
					kind: "fatigue",
					severity: "warn",
					badge: "热身过热预警",
					title: mins >= SP_FATIGUE_FROM ? `已进入 Fatigue 疲劳区 (${Math.round(bar * 100)}%)` : `热身逼近疲劳红线 (${Math.round(mins)}m / 300m)`,
					detail: `当前物理技能 XP 保留率 ${xpKept}% · 建议穿插慢速或非物理降温图，将热身压回 40%–60% 黄金 Peak`,
					jumpTab: "planner",
					cta: "打开 Peak 编排",
				});
			}
		}
	}

	// 3. Smart Prestige Ready (only for skills recommended to prestige — never nags Acc/Focus/Tech "非冲榜可转"!)
	if (prefs.sentinelPrestige) {
		const genetics = (() => { try { return host?.state?.current?.()?.genetics || data.liveProfile?.genetics || null; } catch { return null; } })();
		for (const sk of data.skills || []) {
			const a = data.skillDetails?.[sk] || {};
			const b = data.liveProfile?.skills?.[sk] || {};
			const obj = {
				level: typeof b.level === "number" && (b.level > 0 || b.prestige > 0 || !a.level) ? b.level : Number(a.level || 0),
				prestige: Number(b.prestige ?? a.prestige ?? 0),
				lifetimeXp: Number(b.lifetimeXp ?? a.lifetimeXp ?? 0),
			};
			if (obj.level < spPrestigeReqLevel(obj.prestige)) continue;
			const adv = spPrestigeAdvice(sk, obj, { ruleset, immuneSet: data.immuneSet, genetics });
			if (adv && (adv.tag === "建议转生" || adv.tag === "按基因可转")) {
				const fp = `prestige:${ruleset}:${sk}:${obj.prestige}`;
				if (!isCooling(fp)) {
					const en = SKILL_SHORT[sk]?.[0] || sk;
					alerts.push({
						id: fp,
						kind: "prestige",
						severity: "ok",
						badge: "转生就绪",
						title: `${en} 已达 Lv.${obj.level}（${adv.tag}）`,
						detail: adv.tip,
						jumpTab: "skills",
						cta: "查看技能与基因",
					});
					break;
				}
			}
		}
	}

	// 4. Affordable High-ROI Gene
	if (prefs.sentinelGene) {
		const st = (() => { try { return host?.state?.current?.() || null; } catch { return null; } })();
		const genes = Array.isArray(st?.genes) ? st.genes : [];
		if (genes.length && st?.genetics) {
			const ranked = genes
				.map((g) => ({ g, gain: spCalcGeneGain(st.genetics, g) }))
				.filter((x) => x.gain)
				.sort((a, b) => b.gain.perClimaxx - a.gain.perClimaxx);
			const top = ranked[0];
			if (top) {
				const fp = `gene:${ruleset}:${top.g.id}:${top.g.tier}`;
				if (!isCooling(fp)) {
					alerts.push({
						id: fp,
						kind: "gene",
						severity: "ok",
						badge: "高 ROI 基因可购",
						title: `${top.g.name || top.g.id} T${top.g.tier} (${top.g.price} λ)`,
						detail: `预计提升 +${top.gain.xpPct.toFixed(2)}% XP（每 100λ +${(top.gain.perClimaxx * 10000).toFixed(2)}%）· 所属树 ${SKILL_LABELS[top.g.skill] || top.g.skill}`,
						jumpTab: "skills",
						cta: "查看基因顾问",
					});
				}
			}
		}
	}

	return { alerts, nextSeen: seenMap };
}

function estimateNewMapPreview(dur, sr) {
	const d = normalizeDurSec(dur) || 150;
	const idealRate = clamp(Math.round((d / 280) * 20) / 20, 0.5, 1.2);
	const effSec = Math.round(d / idealRate);
	const lenMult = lengthMultiplier(effSec);
	const hint = sr > 6.5 ? "高星物理/技术试打" : sr > 4.2 ? "中星 LN/全能试打" : "低星 Acc/Focus 降温试打";
	return { idealRate, effSec, lenMult, hint };
}

let lastLibScanAt = 0;

async function scanDesktopLibrary(targetKeys = 7, force = false) {
	const lib = globalThis.ossIdleDesktop?.library;
	if (!lib?.list) return { added: [], totalMatching: 0 };
	if (!force && lastLibScanAt > 0 && metaCache.size > 0 && Date.now() - lastLibScanAt < 60000) {
		return { added: [], totalMatching: metaCache.size, cached: true };
	}
	try {
		const entries = await lib.list("maps");
		if (!Array.isArray(entries)) return { added: [], totalMatching: 0 };
		lastLibScanAt = Date.now();
		const isFirstInit = knownLibraryIds === null;
		if (isFirstInit) knownLibraryIds = new Set();

		const addedNow = [];
		let totalMatching = 0;
		let metaChanged = false;

		for (const entry of entries) {
			const info = entry?.info;
			if (!info || !Array.isArray(info.versions)) continue;
			const artist = info.artist || "";
			const title = info.title || "";
			const fullTitle = artist ? `${artist} - ${title}` : title;
			for (const ver of info.versions) {
				const id = Number(ver.id);
				if (!id) continue;
				const dur = normalizeDurSec(ver.total_length ?? ver.hit_length ?? ver.length ?? ver.duration ?? info.total_length ?? 0);
				const keys = Math.round(Number(ver.keys ?? ver.cs ?? ver.circleSize ?? info.keys ?? 0));
				const sr = Number(ver.difficulty ?? ver.difficulty_rating ?? ver.stars ?? ver.sr ?? 0);
				const objs = Number(ver.objects || 0);
				const lnCnt = Number(ver.ln || 0);
				const lnRatio = objs > 0 ? clamp(lnCnt / objs, 0, 1) : 0;
				const bpm = Number(ver.bpm || 0);
				const rawStatus = String(ver.status ?? info.status ?? "").toLowerCase();
				const isLoved = Boolean(info.loved || ver.loved || rawStatus === "loved");
				const rec = {
					title: fullTitle || `Beatmap #${id}`,
					version: ver.version || "",
					dur: dur > 0 ? dur : 0,
					keys: keys > 0 ? keys : 0,
					sr: sr > 0 ? sr : 0,
					objects: objs > 0 ? objs : 0,
					bpm: bpm > 0 ? bpm : 0,
					lnRatio,
					loved: isLoved,
					status: rawStatus || (isLoved ? "loved" : ""),
					folder: entry.name || "",
					osuFile: ver.file || "",
				};
				const prev = metaCache.get(id);
				if (!prev || prev.sr !== rec.sr || prev.dur !== rec.dur || prev.objects !== rec.objects || prev.osuFile !== rec.osuFile || Boolean(prev.loved) !== rec.loved || (prev.status || "") !== rec.status) {
					metaCache.set(id, rec);
					metaChanged = true;
				}

				const matchesKey = rec.keys === targetKeys || (rec.keys === 0 && targetKeys === 7);
				if (matchesKey) totalMatching++;

				if (!knownLibraryIds.has(id)) {
					knownLibraryIds.add(id);
					metaChanged = true;
					if (!isFirstInit && matchesKey) {
						const preview = estimateNewMapPreview(rec.dur || 150, rec.sr);
						addedNow.push({
							bid: id,
							title: rec.title,
							version: rec.version,
							dur: rec.dur || 150,
							sr: rec.sr,
							objects: rec.objects,
							bpm: rec.bpm,
							lnRatio: rec.lnRatio,
							detectedAt: Date.now(),
							...preview,
						});
					}
				}
			}
		}

		if (metaChanged || isFirstInit) {
			saveLocalMetaCache();
			saveKnownIds();
		}
		if (addedNow.length) {
			const existingBids = new Set(newlyDetectedMaps.map((x) => x.bid));
			for (const m of addedNow) {
				if (!existingBids.has(m.bid)) newlyDetectedMaps.unshift(m);
			}
			newlyDetectedMaps = newlyDetectedMaps.slice(0, 30);
		}
		return { added: addedNow, totalMatching };
	} catch {
		return { added: [], totalMatching: 0 };
	}
}

async function fetchMissingMeta(host, beatmapIds) {
	const get = host?.api?.getBeatmap ?? host?.api?.beatmap;
	if (typeof get !== "function") return false;
	const missing = beatmapIds.filter((id) => !metaCache.has(id)).slice(0, 15);
	if (!missing.length) return false;
	let changed = false;
	for (const id of missing) {
		try {
			const bm = await get.call(host.api, id);
			if (bm) {
				const artist = bm.beatmapset?.artist || "";
				const title = bm.beatmapset?.title || "";
				const dur = normalizeDurSec(bm.total_length ?? bm.hit_length ?? 0);
				const keys = Math.round(Number(bm.cs ?? bm.keys ?? 0));
				const rawSt = String(bm.status ?? bm.beatmapset?.status ?? "").toLowerCase();
				const isLoved = Boolean(bm.loved || bm.beatmapset?.loved || rawSt === "loved");
				metaCache.set(id, {
					title: artist ? `${artist} - ${title}` : (title || `Beatmap #${id}`),
					version: bm.version || "",
					dur: dur > 0 ? dur : 0,
					keys: keys > 0 ? keys : 0,
					sr: Number(bm.difficulty_rating ?? 0),
					loved: isLoved,
					status: rawSt || (isLoved ? "loved" : ""),
				});
				changed = true;
			}
		} catch {
			// skip
		}
	}
	if (changed) saveLocalMetaCache();
	return changed;
}

// ─── Core Analyzer (7K Mania Exclusive · Live DB + Warm-up Snapshot + 24h Mindblock) ───
function detectRuleset() {
	return "mania7k";
}

function readLiveWarmup(host, liveProfile = null) {
	// Priority 1: Live authenticated host.api.me({ ruleset }) warmup.bar + fatigue.minutes
	const pw = liveProfile?.warmup || charApiCache.payload?.warmup;
	if (pw && typeof pw.bar === "number" && Number.isFinite(pw.bar)) {
		return {
			bar: clamp(pw.bar, 0, 1),
			fatigue: Number(pw.fatigue) || 0,
			minutes: Number(pw.minutes) || 0,
			level: Number(pw.level ?? 0),
			trend: 0,
			live: true,
		};
	}
	// Priority 2: host.state.current() fallback (in case exposed)
	try {
		const st = host?.state?.current?.();
		const play = st?.play;
		const res = st?.result;
		const bar = st?.warmup?.bar ?? play?.warmupBar ?? res?.warmupBar ?? (res?.warmup?.after !== undefined ? res.warmup.after : null);
		const fatigue = st?.fatigue?.level ?? play?.fatigue ?? res?.fatigue ?? 0;
		const minutes = st?.fatigue?.minutes ?? 0;
		const trend = play?.warmupTrend ?? res?.warmup?.trend ?? 0;
		if (typeof bar === "number" && Number.isFinite(bar)) {
			return { bar: clamp(bar, 0, 1), fatigue: Number(fatigue) || 0, minutes: Number(minutes) || 0, trend: Number(trend) || 0, live: true };
		}
	} catch {
		// fallback
	}
	return { bar: 0.50, fatigue: 0, minutes: 0, trend: 0, live: false };
}

// Safe read-only Live Pass/Fail Predictor using server-assigned startedAt & endsAt in host.state.current().play
function predictLivePlay(host) {
	try {
		const play = host?.state?.current?.()?.play;
		if (!play || !play.beatmapId || typeof play.startedAt !== "number" || typeof play.endsAt !== "number") {
			return null;
		}
		const bid = Number(play.beatmapId);
		const rate = Number(play.rate || 1);
		const plannedSec = Math.max(0, (play.endsAt - play.startedAt) / 1000);
		const meta = metaCache.get(bid);
		const origDur = normalizeDurSec(meta?.dur || 0) || Number(estDurCache.get(bid) || 0);
		const fullSec = origDur > 0 ? origDur / rate : 0;
		const title = meta?.title || play.title || `Beatmap #${bid}`;
		const version = meta?.version || "";
		if (fullSec <= 15) {
			return {
				bid, title, version, rate, mods: Array.isArray(play.mods) ? play.mods.join(",") : String(play.mods || ""),
				plannedSec, fullSec: 0, status: "unknown", pct: 100,
				label: `进行中 (${fmtTime(plannedSec)})`,
			};
		}
		// Server sets endsAt to exact fail timestamp if the pre-simulated run fails early (normally ~2-4s buffer on pass)
		const willFail = plannedSec < fullSec - 5.5;
		const pct = clamp(Math.round((plannedSec / fullSec) * 100), 1, 100);
		return {
			bid, title, version, rate, mods: Array.isArray(play.mods) ? play.mods.join(",") : String(play.mods || ""),
			plannedSec, fullSec,
			status: willFail ? "fail" : "pass",
			pct,
			label: willFail ? `预计 FAIL @ ${fmtTime(plannedSec)} (${pct}%)` : `预计 PASS (${fmtTime(plannedSec)})`,
		};
	} catch {
		return null;
	}
}

function rowMatchesRuleset(ruleset, bid, gains) {
	const meta = metaCache.get(bid);
	if (meta?.keys === 4 || meta?.keys === 7) {
		if (ruleset === "mania7k" && meta.keys !== 7) return false;
		if (ruleset === "mania4k" && meta.keys !== 4) return false;
	}
	const keys = Object.keys(gains || {});
	if (ruleset === "mania7k" && keys.some((k) => ONLY_4K_KEYS.has(k))) return false;
	if (ruleset === "mania4k" && keys.some((k) => ONLY_7K_KEYS.has(k))) return false;
	return true;
}

async function analyzeDatabase(host, offlineWindow = null, { forceProfile = false } = {}) {
	const ruleset = "mania7k";
	const targetKeys = 7;
	await scanDesktopLibrary(targetKeys);

	let characterId = 0;
	let characterName = "";
	const charSkills = {};
	const skillDetails = {};
	try {
		// Online accounts have positive characterId (guest local accounts use negative id & current=1)!
		const latestPos = await selectSql("SELECT characterId FROM score WHERE characterId > 0 ORDER BY playedAt DESC LIMIT 1").catch(() => []);
		if (latestPos.length) characterId = Number(latestPos[0].characterId) || 0;
		if (!characterId) {
			const plPos = await selectSql("SELECT characterId FROM playlist WHERE characterId > 0 ORDER BY id DESC LIMIT 1").catch(() => []);
			if (plPos.length) characterId = Number(plPos[0].characterId) || 0;
		}
		if (!characterId) {
			const latestAny = await selectSql("SELECT characterId FROM score ORDER BY playedAt DESC LIMIT 1").catch(() => []);
			if (latestAny.length) characterId = Number(latestAny[0].characterId) || 0;
		}
		const chars = await selectSql("SELECT id, name, overallLevel FROM character").catch(() => []);
		const found = chars.find((c) => Number(c.id) === characterId)
			|| chars.find((c) => Number(c.id) > 0)
			|| chars[0];
		if (found) {
			if (!characterId) characterId = Number(found.id) || 0;
			characterName = found.name || `Character #${characterId}`;
		}
		// Read real character skill levels, XP, prestige, upgrades & overdrive for both .osu simulation and Skills/Genes ETA tab!
		if (characterId) {
			const skRows = await selectSql("SELECT * FROM character_mania7k WHERE characterId = ? LIMIT 1", [characterId]).catch(() => []);
			if (skRows.length) {
				const row = skRows[0];
				for (const sk of SKILLS_7K) {
					const baseL = Number(row[`${sk}Level`] ?? row[sk] ?? 0);
					const prest = Number(row[`${sk}Prestige`] || 0);
					const xpCur = Number(row[`${sk}Xp`] || 0);
					const totXp = Number(row[`${sk}TotalXp`] || 0);
					const lifeXp = Number(row[`${sk}LifetimeXp`] || totXp || 0);
					const upg = Number(row[`${sk}Upgrades`] || 0);
					const ovd = Number(row[`${sk}Overdrive`] || 0);
					if (baseL > 0) charSkills[sk] = baseL + prest * 10;
					skillDetails[sk] = {
						skill: sk,
						level: baseL,
						xp: xpCur,
						totalXp: totXp,
						lifetimeXp: lifeXp,
						upgrades: upg,
						prestige: prest,
						overdrive: ovd,
					};
				}
			}
		}
	} catch {
		// ignore
	}

	const whereChar = characterId ? "WHERE s.characterId = ?" : "";
	const params = characterId ? [characterId] : [];
	const rows = await selectSql(
		`SELECT s.id, s.beatmapId, s.rate, s.mods, s.accuracy, s.MISS, s.pp, s.playedAt, x.gains
		 FROM score s
		 INNER JOIN score_xp x ON x.scoreId = s.id
		 ${whereChar}
		 ORDER BY s.playedAt ASC`,
		params,
	);

	// Also read all score rows (including Failed grade='F' runs) with primary key s.id for exact score_xp foreign-key join & 7K isolation
	const allScoreRows = await selectSql(
		`SELECT s.id, s.beatmapId, s.rate, s.mods, s.grade, s.accuracy, s.MISS, s.pp, s.playedAt
		 FROM score s
		 ${whereChar}
		 ORDER BY s.playedAt ASC`,
		params,
	);
	const comboPassStats = new Map();
	const mapRateHistory = new Map();
	const playedBidCounts = {};
	const passedEffSrs = [];
	const rawFeatureRows = [];
	const recentBids = [];

	// Index 7K score_xp gains by scoreId (s.id) and quarantine any 4K / non-7K scoreIds & beatmapIds
	const xpRowById = new Map();
	const xpRowByKey = new Map();
	const foreignScoreIds = new Set();
	const foreignBids = new Set();
	const verified7kBids = new Set();
	for (const xr of rows) {
		const xId = Number(xr.id || 0);
		const xBid = Number(xr.beatmapId);
		const xMeta = metaCache.get(xBid);
		if (xMeta?.keys && xMeta.keys !== 7) {
			if (xId > 0) foreignScoreIds.add(xId);
			foreignBids.add(xBid);
			continue;
		}
		let gains = null;
		try {
			gains = typeof xr.gains === "string" ? JSON.parse(xr.gains) : xr.gains;
		} catch {
			continue;
		}
		if (!gains || typeof gains !== "object") continue;
		let has4kOnly = false;
		for (const [gk, gv] of Object.entries(gains)) {
			if (Number(gv || 0) > 0 && ONLY_4K_KEYS.has(gk)) {
				has4kOnly = true;
				break;
			}
		}
		if (has4kOnly || !rowMatchesRuleset("mania7k", xBid, gains)) {
			if (xId > 0) foreignScoreIds.add(xId);
			if (has4kOnly) foreignBids.add(xBid);
			continue;
		}
		verified7kBids.add(xBid);
		let tot = 0;
		let topSk = "";
		let topV = 0;
		for (const [k, v] of Object.entries(gains)) {
			const nv = Number(v || 0);
			if (nv > 0) {
				tot += nv;
				if (nv > topV) { topV = nv; topSk = k; }
			}
		}
		const xpSummary = { totalXp: tot, topSkill: topSk, topSkillXp: topV };
		if (xId > 0) xpRowById.set(xId, xpSummary);
		xpRowByKey.set(`${Number(xr.playedAt || 0)}|${xBid}`, xpSummary);
	}
	const recentPlayBuf = [];
	const dailyAggMap = new Map();
	const cutoff30d = Date.now() - 30 * DAY_MS;
	const valid7kRecentBids = [];

	for (const r of allScoreRows) {
		const scoreId = Number(r.id || 0);
		const bid = Number(r.beatmapId);
		const meta = metaCache.get(bid);
		if ((scoreId > 0 && foreignScoreIds.has(scoreId)) || foreignBids.has(bid) || (meta?.keys && meta.keys !== 7)) {
			continue;
		}
		const rate = Math.round(Number(r.rate || 1) * 100) / 100;
		const mods = normalizeMods(r.mods || "", false);
		const grade = String(r.grade || "").toUpperCase();
		const passed = grade !== "F" && grade !== "FAIL";
		const acc = Number(r.accuracy || 0) * 100;
		const miss = Number(r.MISS || 0);
		const ppVal = Number(r.pp || 0);
		const playedAt = Number(r.playedAt || 0);
		const xpHit = (scoreId > 0 ? xpRowById.get(scoreId) : undefined) || xpRowByKey.get(`${playedAt}|${bid}`);
		const isVerified7k = meta?.keys === 7 || verified7kBids.has(bid) || Boolean(xpHit);
		if (!isVerified7k && passed) continue;

		valid7kRecentBids.push(bid);
		const ck = `${bid}|${rate}|${mods}`;

		let st = comboPassStats.get(ck);
		if (!st) {
			st = { pass: 0, fail: 0, recent: [], recentAccs: [], accSum: 0, missSum: 0, count: 0 };
			comboPassStats.set(ck, st);
		}
		if (passed) st.pass++; else st.fail++;
		st.count++;
		st.accSum += acc;
		st.missSum += miss;
		st.recent.push(passed);
		if (acc > 0) st.recentAccs.push(acc);
		if (st.recent.length > 6) st.recent.shift();
		if (st.recentAccs.length > 8) st.recentAccs.shift();

		let mh = mapRateHistory.get(bid);
		if (!mh) { mh = []; mapRateHistory.set(bid, mh); }
		mh.push({ rate, mods, passed, acc });

		playedBidCounts[bid] = (playedBidCounts[bid] || 0) + 1;
		if (playedAt >= cutoff30d) {
			const dk = fmtLocalDayKey(playedAt);
			let da = dailyAggMap.get(dk);
			if (!da) {
				da = { date: dk, plays: 0, fails: 0, totalXp: 0, accSum: 0, accCnt: 0, bestPp: 0 };
				dailyAggMap.set(dk, da);
			}
			da.plays++;
			if (!passed) da.fails++;
			if (xpHit?.totalXp > 0) da.totalXp += xpHit.totalXp;
			if (acc > 0) { da.accSum += acc; da.accCnt++; }
			if (passed && ppVal > da.bestPp) da.bestPp = ppVal;
		}
		recentPlayBuf.push({
			playedAt,
			bid,
			title: meta?.title || `Beatmap #${bid}`,
			rate,
			mods: mods || "NM",
			acc,
			pp: ppVal,
			passed,
			totalXp: xpHit?.totalXp || 0,
			topSkill: xpHit?.topSkill || "",
			topSkillXp: xpHit?.topSkillXp || 0,
		});
		if (recentPlayBuf.length > 140) recentPlayBuf.shift();

		if (meta?.sr > 0 && !mods.includes("NF")) {
			const feat = buildFeatureVec({
				sr: meta.sr,
				dur: meta.dur,
				bpm: meta.bpm,
				objects: meta.objects,
				lnRatio: meta.lnRatio,
				rate,
				mods,
			});
			rawFeatureRows.push({ ...feat, bid, passed, acc, miss, playedAt });
			if (passed) passedEffSrs.push(feat.effSr);
		}
	}
	// Keep up to 1500 most recent plays, collapsed per (bid, rate, mods) with recency weights so 6D k-NN reflects CURRENT skill era!
	const recentEra = rawFeatureRows.slice(-1500);
	const maxEraTs = recentEra.length ? recentEra[recentEra.length - 1].playedAt : Date.now();
	const featureSamples = recentEra.map((x, idx) => {
		const ageDays = Math.max(0, (maxEraTs - x.playedAt) / DAY_MS);
		const recencyWeight = Math.max(0.25, Math.exp(-ageDays / 10)) * (0.6 + 0.4 * (idx / Math.max(1, recentEra.length)));
		return { ...x, recencyWeight };
	});
	for (let i = valid7kRecentBids.length - 1; i >= Math.max(0, valid7kRecentBids.length - 12); i--) {
		recentBids.push(valid7kRecentBids[i]);
	}
	passedEffSrs.sort((a, b) => a - b);
	const safeSr = passedEffSrs.length
		? passedEffSrs[Math.min(passedEffSrs.length - 1, Math.floor(passedEffSrs.length * 0.88))]
		: 0;
	const limitSr = passedEffSrs.length
		? passedEffSrs[Math.min(passedEffSrs.length - 1, Math.floor(passedEffSrs.length * 0.97))]
		: 0;
	const maxSafeSr = safeSr;

	const { playlists: nativePlaylists, activeId: activePlaylistId, activeSource: activePlaylistSource } = await loadNativePlaylists(
		characterId, "mania7k", host, recentBids,
	);

	const skills = SKILLS_7K;
	const immuneSet = MINDBLOCK_IMMUNE_7K;
	const now = Date.now();
	const cutoff24h = now - DAY_MS;

	// Hydrate live authenticated host.api.me({ ruleset }) + public /v1/ profile BEFORE rankings/xpPace so live xpMultiplier(U, OD, P) is exact!
	const liveProfile = await fetchCharacterFullSnapshot(host, characterId, ruleset, forceProfile).catch(() => null);
	if (liveProfile?.skills) {
		for (const sk of skills) {
			const ls = liveProfile.skills[sk];
			if (!ls) continue;
			if (typeof ls.level === "number" && (ls.level > 0 || ls.prestige > 0 || ls.xp > 0 || !skillDetails[sk]?.level)) {
				skillDetails[sk] = { ...skillDetails[sk], ...ls };
			}
			if (ls.level > 0 || ls.prestige > 0) charSkills[sk] = ls.level + (ls.prestige || 0) * 10;
		}
	}
	// Overlay live reactive host.state.current().skills LAST (handles both Array & Object shapes) so freshly bought upgrades/prestiges take effect immediately!
	const liveStMap = spReadLiveStateSkillsMap(host);
	if (liveStMap.size > 0) {
		for (const sk of skills) {
			const ss = liveStMap.get(sk);
			if (!ss) continue;
			const prev = skillDetails[sk] || { skill: sk, level: 0, xp: 0, lifetimeXp: 0, prestige: 0, upgrades: 0, overdrive: 0 };
			const next = { ...prev };
			if (typeof ss.level === "number") next.level = ss.level;
			if (typeof ss.xp === "number") next.xp = ss.xp;
			if (typeof ss.lifetimeXp === "number") next.lifetimeXp = ss.lifetimeXp;
			if (typeof ss.prestige === "number") next.prestige = ss.prestige;
			if (typeof ss.upgrades === "number") next.upgrades = ss.upgrades;
			if (typeof ss.overdrive === "number") next.overdrive = ss.overdrive;
			skillDetails[sk] = next;
			if (next.level > 0 || next.prestige > 0) charSkills[sk] = next.level + (next.prestige || 0) * 10;
		}
	}
	if (!characterId && liveProfile?.characterId > 0) characterId = liveProfile.characterId;
	if ((!characterName || characterName.startsWith("Character #")) && liveProfile?.name) characterName = liveProfile.name;

	// Build Scheme A+B Real-Time XP Multiplier & Prestige Epoch Projector (O(N) once per DB refresh, zero render lag!)
	const xpProj = spBuildLiveXpProjector(characterId, skillDetails, skills, rows, now);

	const estDurMap = new Map();
	for (let i = 1; i < rows.length; i++) {
		const prev = rows[i - 1];
		const curr = rows[i];
		const dt = (Number(curr.playedAt) - Number(prev.playedAt)) / 1000;
		if (dt >= 25 && dt <= 900 && Number(curr.beatmapId) === Number(prev.beatmapId) && Math.abs(Number(curr.rate) - Number(prev.rate)) < 0.01) {
			const estOrig = Math.max(15, (dt - 4) * Number(curr.rate || 1));
			const arr = estDurMap.get(Number(curr.beatmapId)) || [];
			arr.push(estOrig);
			estDurMap.set(Number(curr.beatmapId), arr);
		}
	}

	for (const [bid, arr] of estDurMap.entries()) {
		if (arr.length) estDurCache.set(bid, median(arr));
	}

	const plays24hByMap = new Map();
	let todayCount = 0;
	let matchedPlays = 0;
	const uniqueMaps = new Set();
	const comboAllPlays = new Map();
	let latestPlay = null;

	for (const r of rows) {
		const scoreId = Number(r.id || 0);
		const bid = Number(r.beatmapId);
		const rate = Math.round(Number(r.rate || 1) * 100) / 100;
		const mods = normalizeMods(r.mods || "");
		const acc = Number(r.accuracy || 0) * 100;
		const miss = Number(r.MISS || 0);
		const pp = Number(r.pp || 0);
		const playedAt = Number(r.playedAt || 0);

		let gains = null;
		try {
			gains = typeof r.gains === "string" ? JSON.parse(r.gains) : r.gains;
		} catch {
			continue;
		}
		if (!gains || typeof gains !== "object") continue;
		if (!rowMatchesRuleset(ruleset, bid, gains)) continue;

		matchedPlays++;
		uniqueMaps.add(bid);
		if (playedAt >= cutoff24h) {
			todayCount++;
			plays24hByMap.set(bid, (plays24hByMap.get(bid) || 0) + 1);
		}

		latestPlay = { scoreId, bid, rate, mods, acc, miss, pp, playedAt, gains };

		const comboKey = `${bid}|${rate}|${mods}`;
		let arr = comboAllPlays.get(comboKey);
		if (!arr) {
			arr = [];
			comboAllPlays.set(comboKey, arr);
		}
		arr.push({ scoreId, bid, rate, mods, acc, miss, pp, playedAt, gains });
	}

	const rankings = {};
	const allTopBids = new Set();
	if (latestPlay) allTopBids.add(latestPlay.bid);

	for (const sk of skills) {
		const isImmune = immuneSet.has(sk);
		const skCal = xpProj.calibBySkill[sk] || { curMult: 1, mode: "hist", legacyScale: 1 };
		const list = [];

		for (const plays of comboAllPlays.values()) {
			let histPeakXp = 0;
			let peakXp = 0;
			let peakGains = null;
			let posCount = 0;
			for (const p of plays) {
				const rawV = Number(p.gains[sk] || 0);
				if (rawV > 0) {
					posCount++;
					if (rawV >= histPeakXp) {
						histPeakXp = rawV;
						peakGains = p.gains;
					}
					const pv = xpProj.projectPlay(p.scoreId, p.playedAt, sk, rawV).xp;
					if (pv >= peakXp) peakXp = pv;
				}
			}
			if (posCount === 0) continue;

			const sample = plays[plays.length - 1];
			const bid = sample.bid;
			const rate = sample.rate;
			const mods = sample.mods;

			const recentPlays = plays.slice(-10);
			let exactRecentCnt = 0;
			const recentXps = recentPlays.map((p) => {
				const pr = xpProj.projectPlay(p.scoreId, p.playedAt, sk, p.gains[sk]);
				if (pr.exact && pr.xp > 0) exactRecentCnt++;
				return pr.xp;
			});
			const last3 = recentXps.slice(-3);
			const last2 = recentXps.slice(-2);
			// Quarantine maps that already hit the level-up 0-XP floor cliff (last 3 <= 0, or >=3 plays with last 2 already 0)
			const outdated = (last3.length >= 3 && last3.every((v) => v <= 0))
				|| (plays.length >= 3 && last2.length >= 2 && last2.every((v) => v <= 0));

			const rawMedXp = median(recentXps);
			const tailMeanXp = last3.length ? (last3.reduce((a, b) => a + Math.max(0, b), 0) / last3.length) : rawMedXp;
			const tailDecaying = !outdated && recentXps.length >= 4 && rawMedXp > 0 && tailMeanXp < rawMedXp * 0.58;
			const medXp = tailDecaying ? Math.max(1, Math.round(tailMeanXp * 0.7 + rawMedXp * 0.3)) : Math.round(rawMedXp);
			const posRecent = recentXps.filter((v) => v > 0).sort((a, b) => a - b);
			const itemCalibMode = exactRecentCnt > 0 ? "live-exact" : skCal.mode;
			let liveXpLo = medXp;
			let liveXpHi = medXp;
			if (posRecent.length >= 3) {
				const q25 = spQuantileSorted(posRecent, 0.25);
				const q75 = spQuantileSorted(posRecent, 0.75);
				const pad = itemCalibMode === "epoch-est" ? 0.14 : 0.04;
				liveXpLo = Math.max(1, Math.round(Math.min(q25, medXp) * (1 - pad)));
				liveXpHi = Math.max(liveXpLo, Math.round(Math.max(q75, medXp) * (1 + pad)));
			} else if (medXp > 0) {
				const spread = itemCalibMode === "epoch-est" ? 0.18 : 0.10;
				liveXpLo = Math.max(1, Math.round(medXp * (1 - spread)));
				liveXpHi = Math.max(liveXpLo, Math.round(medXp * (1 + spread)));
			}
			const avgAcc = recentPlays.reduce((a, p) => a + p.acc, 0) / recentPlays.length;
			const avgMiss = recentPlays.reduce((a, p) => a + p.miss, 0) / recentPlays.length;
			const avgPp = recentPlays.reduce((a, p) => a + p.pp, 0) / recentPlays.length;

			const meta = metaCache.get(bid);
			const estDurs = estDurMap.get(bid);
			const metaDur = normalizeDurSec(meta?.dur || 0);
			const origDur = metaDur > 0 ? metaDur : (estDurs ? median(estDurs) : 180);
			const effDur = Math.max(15, origDur / (rate || 1));

			const medXpm = medXp / (effDur / 60);
			const peakXpm = peakXp / (effDur / 60);

			const c24 = plays24hByMap.get(bid) || 0;
			let mbLevel = "fresh";
			let mbLabel = isImmune ? "免疫" : `${c24}次/24h`;
			if (isImmune) {
				mbLevel = "immune";
			} else if (c24 >= 6) {
				mbLevel = "hot";
				mbLabel = `衰减高 (${c24}次)`;
			} else if (c24 >= 3) {
				mbLevel = "warm";
				mbLabel = `轻衰减 (${c24}次)`;
			} else {
				mbLevel = "fresh";
				mbLabel = c24 > 0 ? `健康 (${c24}次)` : "满状态 (0次)";
			}

			const cliffWarn = !outdated && recentXps.length >= 3 && medXp > 0 && peakXp > medXp * 2.2;
			// Compute real-time projected per-skill median gains across recentPlays so Planner & ETA reflect live Prestige/Upgrade multipliers!
			const medGains = {};
			for (const sKey of skills) {
				const arrS = recentPlays.map((p) => xpProj.projectPlay(p.scoreId, p.playedAt, sKey, p.gains?.[sKey]).xp);
				const mVal = median(arrS);
				if (mVal > 0) medGains[sKey] = Math.round(mVal);
			}
			const effSr = meta?.sr > 0 ? meta.sr * Math.pow(rate || 1, 0.85) : 0;
			const strainModel = estimateMapStrainModel({
				ruleset,
				rate,
				effSr,
				safeSr,
				avgPp,
				avgMiss,
				effDur,
				medGains,
				primarySkill: sk,
			});
			const heatDelta = strainModel.heatDelta;
			const heatTag = strainModel.heatTag;

			const others = Object.entries(medGains)
				.filter(([k, v]) => k !== sk && Number(v) > 0)
				.sort((a, b) => Number(b[1]) - Number(a[1]))
				.slice(0, 2)
				.map(([k, v]) => `${k}:${fmtXP(v)}`)
				.join(" · ");

			list.push({
				bid,
				title: meta?.title || `Beatmap #${bid}`,
				version: meta?.version || "",
				rate,
				mods: mods || "NM",
				rawMods: mods,
				plays: plays.length,
				medXp,
				liveXpLo,
				liveXpHi,
				peakXp: Math.round(peakXp),
				histPeakXp: Math.round(histPeakXp),
				xpCalibMode: itemCalibMode,
				curMult: skCal.curMult,
				medXpm,
				peakXpm,
				effDur,
				origDur,
				effSr,
				avgAcc,
				avgMiss,
				avgPp,
				strainShare: strainModel.strainShare,
				strainPerMin: strainModel.strainPerMin,
				strainDeltaMin: strainModel.strainDeltaMin,
				heatDelta,
				heatTag,
				c24,
				mbLevel,
				mbLabel,
				cliffWarn: cliffWarn || tailDecaying,
				tailDecaying,
				outdated,
				others: others || "-",
				medGains,
				peakGains: peakGains || {},
				lastAt: sample.playedAt,
			});
		}

		// Keep up to top 40 unique maps per skill for rich playlist diversity
		const byMed = [...list].sort((a, b) => b.medXp - a.medXp).slice(0, 40);
		const byPeak = [...list].sort((a, b) => b.peakXp - a.peakXp).slice(0, 35);
		const byXpm = [...list].sort((a, b) => b.medXpm - a.medXpm).slice(0, 40);
		const merged = new Map();
		for (const item of [...byMed, ...byXpm, ...byPeak]) {
			const k = `${item.bid}|${item.rate}|${item.mods}`;
			if (!merged.has(k)) {
				merged.set(k, item);
				allTopBids.add(item.bid);
			}
		}
		rankings[sk] = [...merged.values()];
	}

	if (latestPlay) {
		const m = metaCache.get(latestPlay.bid);
		latestPlay.title = m?.title || `Beatmap #${latestPlay.bid}`;
		latestPlay.version = m?.version || "";
	}

	let offlineSummary = null;
	if (offlineWindow && offlineWindow.closedAt > 0) {
		offlineSummary = summarizeOfflineWindow(rows, {
			closedAt: offlineWindow.closedAt,
			openedAt: offlineWindow.openedAt,
			ruleset,
		});
	}

	// Fast-path BP200 query via native SQLite score_best_pp index (falls back seamlessly to allScoreRows if unavailable)
	let bestPpRows = null;
	try {
		const bpRes = await selectSql(
			`SELECT s.id, s.beatmapId, s.rate, s.mods, s.grade, s.accuracy, s.MISS, s.pp, s.playedAt
			 FROM score_best_pp b
			 INNER JOIN score s ON s.id = b.scoreId
			 ${characterId ? "WHERE b.characterId = ?" : ""}
			 ORDER BY s.pp DESC`,
			params,
		);
		if (bpRes && bpRes.length > 0) bestPpRows = bpRes;
	} catch { /* fallback to allScoreRows */ }

	// Build BP100 / BP200 & Self-Calibrated Mania PP Model (uses score_best_pp fast-path + exact rosu-pp SR back-solver)
	const ppData = buildBpAndPpModel(allScoreRows, ruleset, targetKeys, bestPpRows);

	// Calibrate physical ceilings from cached .osu charts for PP Push & New Maps Radar
	const empCaps = calibratePhysicalCaps({ comboPassStats });

	// Compute real-time multiplier-projected XP/h windows & per-(bid,rate,mods) XP lookup for Skills/Prestige/Genes ETA & HUD NEXT LEVEL
	const xpPace = buildSkillXpPace(rows, ruleset, skills, now, xpProj);

	// Exact player warm-up curve (stamina upgrades + live/v1 warm genes) for Peak playlist generator
	const liveGenetics = host?.state?.current?.()?.genetics || liveProfile?.genetics || null;
	const warmGenes = spExtractWarmGenes(liveGenetics);
	const staminaUpgrades = Number(skillDetails?.stamina?.upgrades ?? liveProfile?.skills?.stamina?.upgrades ?? 0);
	const warmShape = spWarmShape(staminaUpgrades, warmGenes);
	const warmupState = readLiveWarmup(host, liveProfile);
	if (warmupState.live && !(warmupState.minutes > 0) && warmupState.bar > 0) {
		warmupState.minutes = warmShape.minutesAtBar(warmupState.bar);
	}

	// Latest score full breakdown (filtered to current ruleset; requires real non-MISS hit columns for hasCounts)
	let latestScoreDetail = null;
	try {
		const latestFullRows = await selectSql(
			`SELECT s.*, x.gains AS __xpGains
			 FROM score s
			 LEFT JOIN score_xp x ON x.scoreId = s.id
			 ${whereChar ? "WHERE s.characterId = ?" : ""}
			 ORDER BY s.playedAt DESC LIMIT 15`,
			params,
		);
		const lr = latestFullRows.find((cand) => {
			const bid = Number(cand.beatmapId || 0);
			let g = null;
			try { g = cand.__xpGains ? JSON.parse(cand.__xpGains) : null; } catch { /* ignore */ }
			if (g && typeof g === "object") return rowMatchesRuleset(ruleset, bid, g);
			const m = metaCache.get(bid);
			return !m?.keys || m.keys === targetKeys;
		}) || null;
		if (lr) {
			const bid = Number(lr.beatmapId || 0);
			const meta = metaCache.get(bid);
			const pickCount = (...keys) => {
				for (const k of keys) {
					const v = lr[k];
					if (v != null && Number.isFinite(Number(v))) return Math.max(0, Math.round(Number(v)));
				}
				return 0;
			};
			const counts = {
				DIVINE: pickCount("DIVINE", "divine"),
				MARVELOUS: pickCount("MARVELOUS", "marvelous", "MAX", "max", "nGeki"),
				PERFECT: pickCount("PERFECT", "perfect", "300", "n300"),
				GREAT: pickCount("GREAT", "great", "200", "nKatu", "n200"),
				GOOD: pickCount("GOOD", "good", "100", "n100"),
				BAD: pickCount("BAD", "bad", "50", "n50"),
				MISS: pickCount("MISS", "miss", "nMiss"),
			};
			const nonMissJudged = counts.DIVINE + counts.MARVELOUS + counts.PERFECT + counts.GREAT + counts.GOOD + counts.BAD;
			const hasHitCols = ("MARVELOUS" in lr) || ("PERFECT" in lr) || ("MAX" in lr) || ("marvelous" in lr);
			const rawAcc = Number(lr.accuracy || 0);
			latestScoreDetail = {
				bid,
				title: meta?.title || `Beatmap #${bid}`,
				version: meta?.version || "",
				rate: Math.round(Number(lr.rate || 1) * 100) / 100,
				mods: normalizeMods(lr.mods || "", false),
				grade: String(lr.grade || "").toUpperCase(),
				accuracy: rawAcc > 1.01 ? rawAcc : rawAcc * 100,
				maxCombo: pickCount("maxCombo", "max_combo", "combo"),
				pp: Number(lr.pp || 0),
				playedAt: Number(lr.playedAt || 0),
				counts,
				hasCounts: hasHitCols && nonMissJudged > 0,
			};
		}
	} catch {
		// ignore optional detail query
	}

	const dailyXpSeries = [...dailyAggMap.values()]
		.sort((a, b) => a.date.localeCompare(b.date))
		.map((d) => ({
			date: d.date,
			plays: d.plays,
			fails: d.fails,
			totalXp: Math.round(d.totalXp),
			avgAcc: d.accCnt > 0 ? +(d.accSum / d.accCnt).toFixed(2) : 0,
			bestPp: Math.round(d.bestPp),
		}));

	const todayKey = fmtLocalDayKey(now);
	const todayAgg = dailyAggMap.get(todayKey);
	const snapPp = Number(liveProfile?.pp || ppData?.estTotalPp || 0);
	const snapRank = Number(liveProfile?.rank || 0);
	const rawLiveAcc = Number(liveProfile?.accuracy || 0);
	const normLiveAcc = rawLiveAcc > 0 && rawLiveAcc <= 1.01 ? rawLiveAcc * 100 : rawLiveAcc;
	const snapAcc = Number(normLiveAcc || ppData?.wacc100 || (todayAgg?.accCnt ? todayAgg.accSum / todayAgg.accCnt : 0));
	const snapPrestigeSum = skills.reduce((s, sk) => s + Number(liveProfile?.skills?.[sk]?.prestige ?? skillDetails?.[sk]?.prestige ?? 0), 0);
	const progressSnapshots = upsertProgressSnapshot({
		date: todayKey,
		ruleset: "mania7k",
		pp: snapPp > 0 ? +snapPp.toFixed(1) : 0,
		rank: snapRank > 0 ? Math.round(snapRank) : 0,
		avgAcc: snapAcc > 0 ? +snapAcc.toFixed(2) : 0,
		plays: todayAgg?.plays || 0,
		totalXp: Math.round(todayAgg?.totalXp || 0),
		totalPrestige: snapPrestigeSum,
	});

	return {
		ruleset: "mania7k",
		skills,
		immuneSet,
		characterId,
		characterName,
		totalPlays: matchedPlays,
		uniqueMaps: uniqueMaps.size,
		todayCount,
		latestPlay,
		latestScoreDetail,
		playedBidCounts,
		recentPlayLog: recentPlayBuf,
		dailyXpSeries,
		progressSnapshots,
		livePred: predictLivePlay(host),
		warmup: warmupState,
		warmProfile: { staminaUpgrades, warmGenes, shape: warmShape },
		strainByKey: spReadLearnedStrainMap(characterId, skillDetails),
		liveProfile,
		newMaps: [...newlyDetectedMaps],
		nativePlaylists,
		activePlaylistId,
		activePlaylistSource,
		clientSettings: spReadClientGameSettings("mania7k"),
		passStats: { comboPassStats, mapRateHistory, maxSafeSr, safeSr, limitSr, featureSamples, charSkills, empCaps },
		ppData,
		skillDetails,
		xpMultState: xpProj.summary,
		xpPace,
		offlineSummary,
		recentPreview: summarizeOfflineWindow(rows, {
			closedAt: now - 2 * 3600 * 1000,
			openedAt: now,
			ruleset,
		}),
		rankings,
		allTopBids: [...allTopBids],
		updatedAt: Date.now(),
	};
}

// ─── BP100 / BP200 Engine, Calibrated Mania PP Estimator & Push Recommender ──
function calcManiaBasePp(sr, rate, acc01, objects) {
	if (!(sr > 0) || !(acc01 > 0.8)) return 0;
	const effSr = sr * Math.pow(Math.max(0.5, Number(rate || 1)), 0.90);
	const accFactor = Math.max(0, 5 * acc01 - 4);
	const lenMul = 1 + 0.1 * Math.min(1, Math.max(0, Number(objects || 1000)) / 1500);
	return 8.0 * Math.pow(Math.max(effSr - 0.15, 0.05), 2.2) * accFactor * lenMul;
}

function spReadClientGameSettings(ruleset = "mania7k") {
	const readKey = (name, fallback) => {
		const keys = ruleset && ruleset !== "mania4k" ? [`${name}:${ruleset}`, name] : [name];
		for (const k of keys) {
			try {
				const raw = localStorage.getItem(k);
				if (raw !== null) return JSON.parse(raw);
			} catch { /* ignore */ }
		}
		return fallback;
	};
	const rawDelay = Number(readKey("autopilotDelay", 3));
	const autopilotDelay = Number.isFinite(rawDelay) && rawDelay >= 0 && rawDelay <= 60 ? rawDelay : 3;
	const queuePlayOnce = readKey("queuePlayOnce", false) === true;
	const rate = Number(readKey("rate", 1)) || 1;
	const rawMods = readKey("mods", []);
	const mods = Array.isArray(rawMods) ? normalizeMods(rawMods.join(","), false) : normalizeMods(String(rawMods || ""), false);
	return { autopilotDelay, queuePlayOnce, rate, mods };
}

function buildBpAndPpModel(allScoreRows, ruleset, targetKeys, bestPpRows = null) {
	const bestByBid = new Map();
	const bestComboByBid = new Map();
	const exactSrByCombo = new Map(); // "bid|rate|mods" -> exact rosu-pp back-solved Star Rating!
	const lovedBids = new Set(); // Passed high-acc plays with 0 PP -> guaranteed Loved/Unranked!
	const kNmArr = [];
	const kHrArr = [];
	const kEzArr = [];

	// Fast-path: seed PB map directly from native SQLite score_best_pp index when available
	const bpSource = (Array.isArray(bestPpRows) && bestPpRows.length > 0) ? bestPpRows : (allScoreRows || []);
	for (const r of bpSource) {
		const bid = Number(r.beatmapId);
		const grade = String(r.grade || "").toUpperCase();
		if (grade === "F" || grade === "FAIL") continue;
		const pp = Number(r.pp || 0);
		if (!(pp > 0)) continue;
		const meta = metaCache.get(bid);
		if (meta?.keys && meta.keys !== targetKeys) continue;

		const rate = Math.round(Number(r.rate || 1) * 100) / 100;
		const mods = normalizeMods(r.mods || "", false);
		const acc01 = Number(r.accuracy || 0);
		const acc = acc01 * 100;
		const miss = Number(r.MISS || 0);
		const playedAt = Number(r.playedAt || 0);

		const cur = bestByBid.get(bid);
		if (!cur || pp > cur.pp) {
			bestByBid.set(bid, {
				bid,
				title: meta?.title || `Beatmap #${bid}`,
				version: meta?.version || "",
				sr: Number(meta?.sr || 0),
				objects: Number(meta?.objects || 0),
				lnRatio: Number(meta?.lnRatio || 0),
				dur: normalizeDurSec(meta?.dur || 0),
				rate,
				mods,
				acc,
				acc01,
				miss,
				pp,
				playedAt,
			});
		}
		const prevC = bestComboByBid.get(bid);
		if (!prevC || (pp > prevC.pp)) {
			bestComboByBid.set(bid, { bid, rate, mods, acc01, pp });
		}
	}

	// Back-solve exact rosu-pp Star Rating per (bid, rate, mods) & calibrate NM/HR/EZ ratios from passed scores
	for (const r of allScoreRows || []) {
		const bid = Number(r.beatmapId);
		const grade = String(r.grade || "").toUpperCase();
		if (grade === "F" || grade === "FAIL") continue;
		const pp = Number(r.pp || 0);
		const acc01 = Number(r.accuracy || 0);
		const mods = normalizeMods(r.mods || "", false);
		if (pp === 0 && acc01 >= 0.86 && !mods.includes("NF") && !mods.includes("EZ")) {
			lovedBids.add(bid);
			continue;
		}
		if (!(pp >= 10)) continue;
		const meta = metaCache.get(bid);
		if (meta?.keys && meta.keys !== targetKeys) continue;

		const rate = Math.round(Number(r.rate || 1) * 100) / 100;
		if (acc01 > 0.815) {
			// Convert oss!idle score.accuracy (PERF=1.0) -> rosu-pp Mania custom_accuracy (PERF=300/320) to avoid systematic SR underestimation!
			const estMaRatio = clamp(0.50 + (acc01 - 0.88) * 3.4, 0.42, 0.93);
			const rosuAcc01 = clamp(acc01 - (1 - estMaRatio) * 0.0625 * acc01, 0.805, 1.0);
			const mul = 8 * (mods.includes("NF") ? 0.75 : 1) * (mods.includes("EZ") ? 0.5 : 1);
			const chart = chartCache.get(bid);
			const notes = Number(chart?.totalObjs || meta?.objects || 1500);
			const lenMul = 1 + 0.1 * Math.min(1, Math.max(1, notes) / 1500);
			const denom = mul * Math.max(0.01, 5 * rosuAcc01 - 4) * lenMul;
			const ratio = pp / denom;
			if (ratio > 0.01 && Number.isFinite(ratio)) {
				const solvedSr = Math.pow(ratio, 1 / 2.2) + 0.15;
				if (solvedSr > 0.3 && solvedSr < 25) {
					exactSrByCombo.set(`${bid}|${rate}|${mods}`, solvedSr);
				}
			}
		}

		// Calibrate NM/HR/EZ multipliers against player's real rosu-pp outputs
		if (pp >= 40 && acc01 >= 0.85 && meta && meta.sr > 0) {
			const base = calcManiaBasePp(meta.sr, rate, acc01, meta.objects);
			if (base > 10) {
				const k = pp / base;
				if (k > 0.25 && k < 2.5) {
					if (mods.includes("EZ")) kEzArr.push(k);
					else if (mods.includes("HR")) kHrArr.push(k);
					else if (!mods.includes("NF")) kNmArr.push(k);
				}
			}
		}
	}

	const bpList = [...bestByBid.values()].sort((a, b) => b.pp - a.pp);
	const calcWeighted = (list, limit) => {
		const slice = list.slice(0, limit);
		let wpp = 0;
		let waccNum = 0;
		let waccDen = 0;
		for (let i = 0; i < slice.length; i++) {
			const w = Math.pow(0.95, i);
			wpp += slice[i].pp * w;
			waccNum += slice[i].acc * w;
			waccDen += w;
		}
		return {
			wpp,
			wacc: waccDen > 0 ? waccNum / waccDen : 0,
			floorPp: slice.length >= limit ? slice[limit - 1].pp : 0,
		};
	};

	const s100 = calcWeighted(bpList, 100);
	const s200 = calcWeighted(bpList, 200);
	const bonusPp = 416.6667 * (1 - Math.pow(0.995, Math.min(1000, bpList.length)));

	const kNM = kNmArr.length >= 5 ? median(kNmArr) : 0.89;
	const kHR = kHrArr.length >= 5 ? median(kHrArr) : kNM * 1.15;
	const kEZ = kEzArr.length >= 3 ? median(kEzArr) : kNM * 0.50;

	return {
		ruleset,
		totalUniqueMaps: bpList.length,
		bpList,
		bestByBid,
		bestComboByBid,
		exactSrByCombo,
		lovedBids,
		usedBestPpIndex: Boolean(Array.isArray(bestPpRows) && bestPpRows.length > 0),
		wpp100: s100.wpp,
		wpp200: s200.wpp,
		bonusPp,
		estTotalPp: s200.wpp + bonusPp,
		wacc100: s100.wacc,
		wacc200: s200.wacc,
		bp100Floor: s100.floorPp,
		bp200Floor: s200.floorPp,
		calib: { kNM, kHR, kEZ, samples: kNmArr.length + kHrArr.length },
	};
}

function estimateSinglePlayPp({ bid, sr, objects, rate, mods, acc01, ppData }) {
	const cleanMods = normalizeMods(mods || "", false);
	const calib = ppData?.calib || { kNM: 0.89, kHR: 1.03, kEZ: 0.45 };
	const mul = cleanMods.includes("EZ")
		? calib.kEZ
		: cleanMods.includes("HR")
			? calib.kHR
			: cleanMods.includes("NF")
				? calib.kNM * 0.75
				: calib.kNM;

	const baseEst = mul * calcManiaBasePp(sr, rate, acc01, objects);

	// Anchor to real recorded score on the exact same beatmap when available for much tighter precision
	const ref = ppData?.bestComboByBid?.get(bid);
	if (ref && ref.pp > 20 && ref.acc01 > 0.82) {
		const refHR = ref.mods.includes("HR");
		const curHR = cleanMods.includes("HR");
		const refEZ = ref.mods.includes("EZ");
		const curEZ = cleanMods.includes("EZ");
		if (refEZ === curEZ) {
			const modRatio = refHR === curHR ? 1.0 : curHR ? (calib.kHR / Math.max(0.1, calib.kNM)) : (calib.kNM / Math.max(0.1, calib.kHR));
			const rateRatio = Math.pow(Math.max(0.5, rate) / Math.max(0.5, ref.rate), 0.90 * 2.2);
			const accRatio = Math.max(0.01, 5 * acc01 - 4) / Math.max(0.01, 5 * ref.acc01 - 4);
			const anchored = ref.pp * modRatio * rateRatio * accRatio;
			// Exact same rate+mods: trust 90% anchored; different rate: blend 65% anchored + 35% global model
			const sameCombo = Math.abs(ref.rate - rate) < 0.015 && refHR === curHR;
			if (baseEst > 0) {
				return sameCombo ? anchored * 0.90 + baseEst * 0.10 : anchored * 0.65 + baseEst * 0.35;
			}
			return anchored;
		}
	}
	return baseEst;
}

function simulateBpUpdate(bpList, bid, newPp, newAccPct, limit = 100) {
	const arr = bpList.slice(0, Math.max(limit + 25, 220)).map((x) => ({ bid: x.bid, pp: x.pp, acc: x.acc }));
	const calc = (list) => {
		const sl = list.slice(0, limit);
		let wpp = 0, waccN = 0, waccD = 0;
		for (let i = 0; i < sl.length; i++) {
			const w = Math.pow(0.95, i);
			wpp += sl[i].pp * w;
			waccN += sl[i].acc * w;
			waccD += w;
		}
		return { wpp, wacc: waccD > 0 ? waccN / waccD : 0 };
	};
	const before = calc(arr);
	const idx = arr.findIndex((x) => x.bid === bid);
	let changed = false;
	if (idx >= 0) {
		if (newPp > arr[idx].pp) {
			arr[idx] = { bid, pp: newPp, acc: newAccPct };
			changed = true;
		}
	} else {
		arr.push({ bid, pp: newPp, acc: newAccPct });
		changed = true;
	}
	if (!changed) return { deltaPp: 0, deltaAcc: 0, newRankInBp: idx >= 0 ? idx + 1 : 999, newWpp: before.wpp };
	arr.sort((a, b) => b.pp - a.pp);
	const after = calc(arr);
	const newRankInBp = arr.findIndex((x) => x.bid === bid) + 1;
	return {
		deltaPp: Math.max(0, after.wpp - before.wpp),
		deltaAcc: after.wacc - before.wacc,
		newRankInBp,
		newWpp: after.wpp,
	};
}

function buildSortedNmSamples(featureSamples) {
	if (!Array.isArray(featureSamples) || !featureSamples.length) return [];
	// Pre-sort compact samples by effSr once for O(log N + K) zero-allocation SR window lookup
	const arr = [];
	for (let i = 0; i < featureSamples.length; i++) {
		const s = featureSamples[i];
		if (!s || !(s.effSr > 0) || !(s.acc > 0)) continue;
		arr.push({
			effSr: s.effSr,
			lnRatio: s.lnRatio || 0,
			rate: s.rate || 1,
			isHR: s.isHR ? 1 : 0,
			logDur: Math.log(Math.max(30, s.dur || 150)),
			acc: s.acc,
			rw: s.recencyWeight || 1,
		});
	}
	arr.sort((a, b) => a.effSr - b.effSr);
	return arr;
}

// Skill / Prestige / Genetics-aware Bot Performance Profile for PP & Acc Push modeling
function spBuildBotSkillProfile(data) {
	const effSkills = {};
	const geneStrength = {};
	const genetics = data?.liveProfile?.genetics || null;
	for (const sk of SKILLS_7K) {
		const a = data?.skillDetails?.[sk] || {};
		const b = data?.liveProfile?.skills?.[sk] || {};
		const merged = {
			level: typeof b.level === "number" && (b.level > 0 || b.prestige > 0 || !a.level) ? b.level : Number(a.level || 0),
			xp: typeof b.xp === "number" && (b.xp > 0 || b.level > 0) ? b.xp : Number(a.xp || 0),
			prestige: Number(b.prestige ?? a.prestige ?? 0),
			lifetimeXp: Number(b.lifetimeXp || a.lifetimeXp || a.totalXp || 0),
		};
		const effLv = spEffectiveLevelOf(merged);
		const gStr = genetics ? spGetGeneStrength(genetics, sk) : 0;
		geneStrength[sk] = gStr;
		// Active gene ring provides tangible play-strength lift (up to ~+3.5 effective levels at 1.5x ring)
		effSkills[sk] = Math.max(1, effLv + gStr * 2.4);
	}
	const accLv = effSkills.accuracy || 75;
	const focusLv = effSkills.focus || 75;
	// Bot's theoretical accuracy ceiling scales smoothly with effective Accuracy + Focus + Gene strength
	const botAccCap = clamp(93.8 + Math.min(1, accLv / 100) * 4.0 + Math.max(0, accLv - 100) * 0.08 + (geneStrength.accuracy || 0) * 0.35, 92.5, 99.4);
	return { effSkills, geneStrength, accLv, focusLv, botAccCap };
}

function predictPushAccAndPass({ bid, sr, lnRatio, durSec, rate, mods, passStats, sortedSamples, botProfile = null }) {
	const effSr = sr * Math.pow(rate, 0.90);
	const isHR = String(mods || "").includes("HR");
	const hrEff = isHR ? effSr * 1.07 : effSr;
	const safeSr = Math.max(3.0, Number(passStats?.safeSr || 6.5));
	const limitSr = Math.max(safeSr + 0.5, Number(passStats?.limitSr || safeSr * 1.18));
	const chart = bid ? chartCache.get(Number(bid)) : null;
	const effLnRatio = chart ? chart.lnRatio : lnRatio;

	// O(log N + K) zero-allocation Gaussian kernel regression for both expected Acc AND local Acc dispersion (accStd)
	let predAcc = clamp(96.8 - Math.max(0, hrEff - safeSr * 0.78) * 1.65 - (isHR ? 0.55 : 0), 86.0, 99.1);
	let accStd = 1.35;
	const samples = sortedSamples || [];
	if (samples.length >= 8) {
		const loSr = effSr - 1.25;
		const hiSr = effSr + 1.25;
		let lo = 0, hi = samples.length;
		while (lo < hi) {
			const mid = (lo + hi) >>> 1;
			if (samples[mid].effSr < loSr) lo = mid + 1;
			else hi = mid;
		}
		const logDur = Math.log(Math.max(30, durSec || 150));
		const hrVal = isHR ? 1 : 0;
		let num = 0, num2 = 0, den = 0;
		for (let i = lo; i < samples.length; i++) {
			const s = samples[i];
			if (s.effSr > hiSr) break;
			if (s.isHR !== hrVal) continue;
			const dSr = (effSr - s.effSr) / 0.65;
			const dLn = (effLnRatio - s.lnRatio) / 0.25;
			const dRate = (rate - s.rate) / 0.22;
			const dDur = (logDur - s.logDur) / 0.6;
			const d2 = dSr * dSr * 2.4 + dLn * dLn * 0.9 + dRate * dRate * 0.7 + dDur * dDur * 0.35;
			if (d2 > 9) continue;
			const w = Math.exp(-d2 * 0.55) * s.rw;
			num += s.acc * w;
			num2 += s.acc * s.acc * w;
			den += w;
		}
		if (den > 0.05) {
			const knnAcc = num / den;
			const trust = clamp(den / 2.2, 0.25, 0.92);
			predAcc = knnAcc * trust + predAcc * (1 - trust);
			const variance = Math.max(0.25, (num2 / den) - knnAcc * knnAcc);
			accStd = clamp(Math.sqrt(variance), 0.75, 2.6);
		}
	}

	// Smooth continuous logistic pass probability curve
	const srSpan = Math.max(0.45, limitSr - safeSr);
	const z = (hrEff - safeSr) / srSpan;
	let passProb = 100 / (1 + Math.exp(1.85 * (z - 1.12)));
	passProb += clamp((predAcc - 93.8) * 1.45, -14, 6);
	if (effLnRatio >= 0.45 && z > 0.3) passProb -= 3.5;

	// Wire full-library .osu physics (Peak NPS, Jack density, simultaneous LN holds, HP drain, OD) + Skill/Prestige/Genetics!
	let physicsTag = "";
	let physModeled = false;
	const simSkills = botProfile?.effSkills || passStats?.charSkills;
	if (chart) {
		physModeled = true;
		const peakNps = Math.round(chart.peakNps1s * rate);
		physicsTag = `Peak ${peakNps} NPS · LN ${Math.round(chart.lnRatio * 100)}% · HP${chart.hp}`;
		const physSim = simulateChartPass(chart, rate, mods || "", simSkills, passStats?.empCaps);
		if (physSim) {
			const simP = Number.isFinite(Number(physSim.passProb))
				? Number(physSim.passProb)
				: Number.isFinite(Number(physSim.passRatePct))
					? Number(physSim.passRatePct)
					: Number.isFinite(Number(physSim.minHp))
						? clamp(Math.round(Number(physSim.minHp) * 0.85 + (physSim.status === "pass" ? 18 : physSim.status === "risk" ? 4 : -18)), 8, 98)
						: (physSim.status === "pass" ? 90 : physSim.status === "risk" ? 64 : 26);
			// Hard physical ceiling: unpassable high-LN/jack/stamina maps can NEVER be inflated by low SR!
			if (simP < passProb) {
				passProb = Math.min(passProb * 0.30 + simP * 0.70, simP + 6);
			} else {
				passProb = passProb * 0.65 + simP * 0.35;
			}
			// Modulate unplayed Acc for OD / jacks / SV AND lagging skill bottlenecks (LN / Jacks / Tech / Acc)
			const odDelta = clamp((chart.od - 8.0) * 0.28, -0.5, 0.9);
			const jackPenalty = chart.jackRatio >= 0.24 ? (chart.jackRatio - 0.20) * 3.4 : 0;
			const svPenalty = chart.svJumps >= 10 ? 0.45 : 0;
			let skillGapPenalty = 0;
			if (botProfile?.effSkills) {
				const es = botProfile.effSkills;
				const avgCore = (es.speed + es.stamina + es.jacks + es.ln + es.technical) / 5;
				if (chart.lnRatio >= 0.30 && es.ln < avgCore - 4) skillGapPenalty += clamp((avgCore - es.ln) * 0.08 * chart.lnRatio * 2.2, 0, 1.8);
				if (chart.peakJack1s * rate >= 9 && es.jacks < avgCore - 4) skillGapPenalty += clamp((avgCore - es.jacks) * 0.09, 0, 1.8);
				if (chart.chord3Pct >= 0.42 && es.technical < avgCore - 4) skillGapPenalty += clamp((avgCore - es.technical) * 0.07, 0, 1.4);
			}
			predAcc -= (odDelta + jackPenalty + svPenalty + skillGapPenalty);
		}
	}
	// Cap optimistic unplayed Acc by the bot's actual Accuracy + Prestige + Genetics ceiling
	if (botProfile?.botAccCap) {
		predAcc = Math.min(predAcc, botProfile.botAccCap);
	}

	// Blend with real historical combo pass/fail outcomes when available
	const ck = `${bid}|${rate}|${normalizeMods(mods || "", false)}`;
	const hist = passStats?.comboPassStats?.get(ck);
	if (hist && hist.count >= 2) {
		const empRate = (hist.pass / hist.count) * 100;
		const w = clamp(hist.count / 5, 0.35, 0.85);
		passProb = passProb * (1 - w) + empRate * w;
		const histAcc = hist.recentAccs?.length ? median(hist.recentAccs) : (hist.count > 0 ? hist.accSum / hist.count : 0);
		if (hist.pass >= 2 && histAcc > 0) {
			predAcc = predAcc * 0.35 + histAcc * 0.65;
		}
	}

	return {
		effSr,
		predAcc: clamp(predAcc, 84.0, 99.3),
		accStd,
		passProb: clamp(Math.round(passProb), 5, 99),
		tested: Boolean(hist && hist.count > 0),
		physicsTag,
		physModeled,
	};
}

// Fast standard normal survival approximation P(Z >= z) for Acc Push confidence
function normalHitProbPct(targetAcc, meanAcc, stdAcc) {
	const s = Math.max(0.55, Number(stdAcc || 1.25));
	const z = (targetAcc - meanAcc) / s;
	const prob = 1 / (1 + Math.exp(1.702 * z));
	return clamp(Math.round(prob * 100), 8, 96);
}

function buildPushRecommendations(data, { bpLimit = 100, minPassProb = 74, accTier = "normal" } = {}) {
	const ppData = data?.ppData;
	const passStats = data?.passStats;
	if (!ppData || !passStats) return { ppPush: [], accPush: [] };
	const targetKeys = data.ruleset === "mania4k" ? 4 : 7;
	const safeSr = Math.max(3.0, Number(passStats.safeSr || 6.5));
	const limitSr = Math.max(safeSr + 0.5, Number(passStats.limitSr || safeSr * 1.18));
	const isBp200 = bpLimit >= 200;
	const floorPp = isBp200 ? ppData.bp200Floor : ppData.bp100Floor;
	const sortedSamples = buildSortedNmSamples(passStats.featureSamples);
	const kNM = ppData.calib?.kNM || 0.89;

	// Tier-responsive parameters so 激进(58%) / 稳健(74%) / 极稳(86%) genuinely explore distinct risk/reward bands!
	const isAggressive = minPassProb <= 62;
	const isUltraSafe = minPassProb >= 84;
	const maxSrFactor = isAggressive ? 1.12 : isUltraSafe ? 0.96 : 1.03;
	const minAccGate = isAggressive ? 89.8 : isUltraSafe ? 93.0 : 91.2;
	const minDeltaGate = isBp200 ? 0.001 : (isUltraSafe ? 0.02 : 0.15);

	// Focus / Concentration long-song drift model + Skill/Prestige/Genetics Bot Profile
	const botProfile = spBuildBotSkillProfile(data);
	const focusEffLv = spGetFocusEffLevel(data.ruleset, data.skillDetails);
	const focusDrift = focusEffLv != null ? spFocusDriftModel(focusEffLv) : null;
	const isLovedOrUnranked = (bid, m) => {
		if (ppData.lovedBids?.has(bid)) return true;
		if (!m) return false;
		if (m.loved) return true;
		const st = String(m.status || "").toLowerCase();
		if (st && st !== "ranked" && st !== "approved") return true;
		return false;
	};

	// 1. PP Push Candidates (NM-only, NO HR, NO Loved/Unranked, strictly within unlocked Speed rate bounds!)
	const rateBounds = spUnlockedRateBounds(data);
	const ppCandidates = [];
	const allTestRates = [0.75, 0.80, 0.85, 0.90, 0.95, 1.00, 1.05, 1.10, 1.15, 1.20, 1.25, 1.30];
	const testRates = allTestRates.filter((r) => spIsRateUnlocked(r, rateBounds));
	if (!testRates.length) testRates.push(1.00);

	for (const [bid, m] of metaCache.entries()) {
		if (!m || !(m.sr > 0)) continue;
		if (m.keys && m.keys !== targetKeys) continue;
		if (isLovedOrUnranked(bid, m)) continue;
		const durSec = normalizeDurSec(m.dur || 0) || 150;
		const objects = Number(m.objects || 0);
		const lnRatio = clamp(Number(m.lnRatio || 0), 0, 1);
		const curBest = ppData.bestByBid.get(bid);

		// In BP200 mode, focus on maps not yet inside BP100 (pushing BP101-200 floor up cleanly!)
		if (isBp200 && curBest && curBest.pp >= ppData.bp100Floor * 1.02) continue;

		const minNeededPp = Math.max(floorPp * 0.99, (curBest?.pp || 0) + (isBp200 ? 6 : 8));
		let bestForMap = null;

		for (let ri = 0; ri < testRates.length; ri++) {
			const rate = testRates[ri];
			const effSr = m.sr * Math.pow(rate, 0.90);
			if (effSr < safeSr * 0.62 || effSr > limitSr * maxSrFactor) continue;

			const maxPossiblePp = kNM * calcManiaBasePp(m.sr, rate, 0.988, objects);
			if (maxPossiblePp * 1.14 < minNeededPp) continue;

			const mods = ""; // Strictly exclude HR from PP Push
			const basePred = predictPushAccAndPass({
				bid, sr: m.sr, lnRatio, durSec, rate, mods, passStats, sortedSamples, botProfile,
			});
			const effPlaySec = Math.max(20, durSec / rate);
			const drift = focusDrift ? focusDrift.evalDuration(effPlaySec) : { hasRisk: false, accDrop: 0, passDropPct: 0 };
			const predAcc = clamp(basePred.predAcc - (basePred.tested ? drift.accDrop * 0.35 : drift.accDrop), 84.0, 99.3);
			const passProb = clamp(Math.round(basePred.passProb - (basePred.tested ? drift.passDropPct * 0.35 : drift.passDropPct)), 5, 99);
			const { tested, physicsTag, physModeled } = basePred;
			const driftWarn = drift.hasRisk ? `长曲漂移(>${fmtTime(focusDrift.driftHoldSec)})` : "";
			if (passProb < minPassProb || predAcc < minAccGate) continue;

			const estPp = estimateSinglePlayPp({
				bid, sr: m.sr, objects, rate, mods, acc01: predAcc / 100, ppData,
			});
			if (!(estPp > minNeededPp)) continue;

			const sim = simulateBpUpdate(ppData.bpList, bid, estPp, predAcc, bpLimit);
			if (sim.newRankInBp > bpLimit) continue;
			if (sim.deltaPp < minDeltaGate && (estPp - (curBest?.pp || floorPp)) < 12) continue;

			// In BP200 mode, prioritize scores landing in the #101-#200 band (or strong unranked upgrades)
			if (isBp200 && sim.newRankInBp <= 85 && ppData.bpList.length >= 150) continue;

			const tag = isBp200
				? (!curBest ? "BP200 新图补底" : `BP200 调速扩容 (${curBest.rate.toFixed(2)}x→${rate.toFixed(2)}x)`)
				: !curBest
					? (passProb >= 86 ? "稳过新图入BP" : passProb <= 68 ? "破限新图冲榜" : "未入BP·新图冲榜")
					: Math.abs(curBest.rate - rate) >= 0.04
						? `NM 调速冲榜 (${curBest.rate.toFixed(2)}x→${rate.toFixed(2)}x)`
						: "同速提准度";

			// Tier-aligned scoring: ultra-safe prefers high passProb; aggressive prefers raw +ΔPP ceiling; gently favors drift-safe maps!
			const safetyExp = isUltraSafe ? 2.2 : isAggressive ? 0.35 : 1.0;
			const gainMetric = isBp200 ? (estPp - floorPp) * 0.25 + sim.deltaPp * 20 : sim.deltaPp;
			const driftScoreMult = drift.hasRisk ? 0.86 : 1.0;
			const score = gainMetric * Math.pow(passProb / 100, safetyExp) * driftScoreMult;

			if (!bestForMap || score > bestForMap._score) {
				bestForMap = {
					bid,
					title: m.title || `Beatmap #${bid}`,
					version: m.version || "",
					sr: m.sr,
					effSr,
					rate,
					mods: "NM",
					rawMods: "",
					durSec: effPlaySec,
					curPp: curBest?.pp || 0,
					curAcc: curBest?.acc || 0,
					predAcc,
					passProb,
					estPp,
					deltaPp: sim.deltaPp,
					deltaAcc: sim.deltaAcc,
					newRankInBp: sim.newRankInBp,
					tested,
					physicsTag,
					driftWarn,
					physModeled,
					tag,
					_score: score,
				};
			}
		}
		if (bestForMap) ppCandidates.push(bestForMap);
	}
	ppCandidates.sort((a, b) => (isBp200 ? (b.estPp - a.estPp) : (b._score - a._score)) || b.deltaPp - a.deltaPp);

	// 2. Accuracy Push Candidates with 3-tier dynamic Target Acc X% & Hit Confidence!
	const accCandidates = [];
	const startIdx = (isBp200 && ppData.bpList.length > 105) ? 100 : 0;
	const endIdx = Math.min(ppData.bpList.length, isBp200 ? 200 : 100);

	for (let idx = startIdx; idx < endIdx; idx++) {
		const bp = ppData.bpList[idx];
		if (String(bp.mods || "").includes("HR")) continue; // Exclude HR from Acc Push as well
		if (!spIsRateUnlocked(bp.rate || 1, rateBounds)) continue; // Respect Speed Prestige rate unlock bounds!
		const maxCurAcc = accTier === "limit" ? 98.6 : accTier === "normal" ? 97.9 : 97.2;
		if (bp.acc >= maxCurAcc || bp.acc < 85.0) continue;

		const m = metaCache.get(bp.bid);
		if (isLovedOrUnranked(bp.bid, m)) continue;
		const sr = bp.sr || Number(m?.sr || 0);
		const objects = bp.objects || Number(m?.objects || 1200);
		const durSec = bp.dur || normalizeDurSec(m?.dur || 0) || 150;
		const lnRatio = clamp(Number(bp.lnRatio ?? m?.lnRatio ?? 0), 0, 1);

		const pred = sr > 0
			? predictPushAccAndPass({ bid: bp.bid, sr, lnRatio, durSec, rate: bp.rate, mods: bp.mods, passStats, sortedSamples, botProfile })
			: { predAcc: Math.min(98.0, bp.acc + 1.4), accStd: 1.3, passProb: 90, effSr: 0 };

		const std = clamp(Number(pred.accStd || 1.3), 0.75, 2.4);
		let targetAcc;
		if (accTier === "safe") {
			const baseT = pred.predAcc > bp.acc + 0.45 ? (bp.acc * 0.25 + pred.predAcc * 0.75) : (bp.acc + 0.55 * std);
			targetAcc = clamp(baseT, bp.acc + 0.45, Math.min(98.2, bp.acc + 1.6));
		} else if (accTier === "limit") {
			const baseT = Math.max(pred.predAcc + 1.25 * std, bp.acc + 1.65 * std);
			targetAcc = clamp(baseT, bp.acc + 1.35, Math.min(99.5, bp.acc + 4.2));
		} else {
			const baseT = Math.max(pred.predAcc + 0.45 * std, bp.acc + 1.0 * std);
			targetAcc = clamp(baseT, bp.acc + 0.8, Math.min(98.9, bp.acc + 2.8));
		}

		const accGap = targetAcc - bp.acc;
		if (accGap < 0.42) continue;

		const effPlaySec = Math.max(20, durSec / Math.max(0.5, bp.rate || 1));
		const drift = focusDrift ? focusDrift.evalDuration(effPlaySec) : { hasRisk: false, accDrop: 0, passDropPct: 0 };
		const driftWarn = drift.hasRisk ? `长曲漂移(>${fmtTime(focusDrift.driftHoldSec)})` : "";
		const centerForProb = Math.max(pred.predAcc - drift.accDrop * 0.55, bp.acc + 0.20);
		const hitProb = normalHitProbPct(targetAcc, centerForProb, std);
		if (accTier === "safe" && hitProb < 55) continue;

		const estNewPp = estimateSinglePlayPp({
			bid: bp.bid, sr, objects, rate: bp.rate, mods: bp.mods, acc01: targetAcc / 100, ppData,
		});
		if (estNewPp <= bp.pp + 1.5) continue;

		const sim = simulateBpUpdate(ppData.bpList, bp.bid, estNewPp, targetAcc, bpLimit);
		const singleGainPp = estNewPp - bp.pp;
		if (!isBp200 && sim.deltaPp < 0.08 && sim.deltaAcc < 0.002) continue;
		if (isBp200 && singleGainPp < 6) continue;

		const rankScore = accTier === "safe"
			? (sim.deltaPp * 1.4 + singleGainPp * 0.08 + sim.deltaAcc * 40) * (hitProb / 100)
			: accTier === "limit"
				? (sim.deltaPp * 2.0 + singleGainPp * 0.14 + sim.deltaAcc * 30)
				: (sim.deltaPp * 1.6 + singleGainPp * 0.10 + sim.deltaAcc * 45) * (0.55 + 0.45 * (hitProb / 100));

		accCandidates.push({
			bid: bp.bid,
			bpIndex: idx + 1,
			title: bp.title,
			version: bp.version,
			rate: bp.rate,
			mods: bp.mods || "NM",
			rawMods: bp.mods,
			curAcc: bp.acc,
			targetAcc,
			accGap,
			hitProb,
			curPp: bp.pp,
			estPp: estNewPp,
			singleGainPp,
			deltaPp: sim.deltaPp,
			deltaAcc: sim.deltaAcc,
			newRankInBp: sim.newRankInBp,
			passProb: Math.max(85, pred.passProb),
			physicsTag: pred.physicsTag || "",
			driftWarn,
			physModeled: Boolean(pred.physModeled),
			miss: bp.miss,
			_score: rankScore * (drift.hasRisk ? 0.88 : 1.0),
		});
	}
	accCandidates.sort((a, b) => b._score - a._score);

	return {
		ppPush: ppCandidates.slice(0, 30),
		accPush: accCandidates.slice(0, 30),
	};
}

// ─── Official Skills, Prestige, Genes (Climaxx/Overdrive) & Read-Only Queue ETA Engine ───
function makeCubicEase(x1, y1, x2, y2) {
	const cx = 3 * x1;
	const bx = 3 * (x2 - x1) - cx;
	const ax = 1 - cx - bx;
	const cy = 3 * y1;
	const by = 3 * (y2 - y1) - cy;
	const ay = 1 - cy - by;
	const xAt = (t) => ((ax * t + bx) * t + cx) * t;
	const yAt = (t) => ((ay * t + by) * t + cy) * t;
	return (x) => {
		if (x <= 0) return 0;
		if (x >= 1) return 1;
		let t = x;
		for (let i = 0; i < 32; i++) {
			const off = xAt(t) - x;
			if (Math.abs(off) < 1e-5) return yAt(t);
			const slope = (3 * ax * t + 2 * bx) * t + cx;
			if (Math.abs(slope) < 1e-5) break;
			t -= off / slope;
		}
		let lo = 0, hi = 1;
		for (t = x; Math.abs(xAt(t) - x) >= 1e-5 && hi - lo > 1e-12; t = (lo + hi) / 2) {
			if (x > xAt(t)) lo = t;
			else hi = t;
		}
		return yAt(t);
	};
}
const SP_EASE_LOW = makeCubicEase(0.1, 0.4, 0.95, 0);
const SP_EASE_HIGH = makeCubicEase(0.5, 0, 1, 0.4);
const SP_XP_BELOW_CACHE = [0];

function spXpForLevel(level) {
	const lv = Math.max(0, Math.floor(Number(level) || 0));
	if (lv < 100) {
		return 100 + SP_EASE_LOW(lv / 100) * 9900 + SP_EASE_HIGH((lv - 60) / 40) * 90000;
	}
	return (1.25 ** Math.floor((lv - 100) / 10)) * (((lv - 99) * (lv - 98)) / 2) * 1e7 + 1e5;
}

function spXpBelow(level) {
	const top = clamp(Math.ceil(Number(level) || 0), 0, 5000);
	while (SP_XP_BELOW_CACHE.length <= top) {
		SP_XP_BELOW_CACHE.push(SP_XP_BELOW_CACHE[SP_XP_BELOW_CACHE.length - 1] + spXpForLevel(SP_XP_BELOW_CACHE.length - 1));
	}
	return SP_XP_BELOW_CACHE[top];
}

function spXpAtFloatLevel(lvlFloat) {
	const lv = Math.max(0, Number(lvlFloat) || 0);
	const fl = Math.floor(lv);
	const frac = lv - fl;
	if (frac <= 1e-9) return spXpBelow(fl);
	const xpIn = frac * spXpForLevel(fl);
	return spXpBelow(fl) + (xpIn <= 1.05 ? 1 : Math.ceil(xpIn));
}

// ─── SmartUpgrades Dual-Algorithm Engine (FarmHelper + Optimal Prestige Routes) ───
const SP_SU_LV_CB = makeCubicEase(0, 0.8, 0.4, 1);
const SP_SU_OPT_ROUTES_RAW = [[0,"8,19.3366,m,m,m,m,m,m,m;10,30,20.0005,30.0004,81.9107,89.4923,97.7444,88,80.0001,m;10,38,c,81.3564,89.9666,100.0567,100.2265,c,c,m;10,36.971,29.74,85.6075,95.921,100.1531,100.524,100.3164,c,m;10,39,c,90.9759,100.0893,100.4103,101.0792,100.3164,c,m;11,88.1752,c,91.3859,100.1733,100.646,101.2839,101.0089,c,m;12,89.2244,c,95.2725,100.2447,100.8973,101.5376,101.3902,c,m;12,90.6382,c,100.091,100.4417,101.1711,102.0525,101.3902,c,m;13,91.8372,82.2491,100.1226,100.5603,101.3062,102.2491,102.018,c,m;14,93.0621,85,100.1687,100.7407,101.517,102.5675,102.2615,c,m;14,94.5073,87,100.2193,100.9415,101.7524,102.9183,102.5583,c,m;14,96.6146,90,100.3108,101.1084,102.1059,103.3753,102.5583,c,m;16,100.0711,c,100.5601,101.4189,102.6287,104.0732,c,c,m;16,100.0711,c,100.6291,101.5209,102.8175,104.4018,101.0732,c,m;16,100.0711,c,100.6831,101.5999,102.9662,104.6123,103.0732,c,m;18,100.0987,c,100.7757,101.7197,103.1013,104.8436,103.7662,c,m;18,100.0987,c,100.8576,101.8457,103.2502,105.1325,103.7662,c,m;18,100.0831,100.1555,101.0188,102.0507,103.5079,105.4954,103.7662,c,m;18,100.0937,100.1928,101.0796,102.1776,103.7858,105.9077,103.7662,c,m;20,100.0885,100.1743,101.0493,102.114,103.6461,105.6999,105.552,c,m;20,100.0991,100.1873,101.0795,102.1817,103.8018,105.9346,106.0072,c,m;20,100.1093,100.2506,101.1749,102.3792,104.1545,106.4296,106.0072,c,m;20,100.1238,100.3067,101.2689,102.5802,104.4531,106.9339,106.0072,c,m;23,100.1446,100.3852,101.4033,102.8578,104.85,107.441,105.6809,c,m;23,100.1416,100.3739,101.3849,102.8256,104.8058,107.4056,106.96,c,m;23,100.1532,100.4286,101.4769,103.0192,105.0934,107.8443,106.96,c,m;23,100.1674,100.4906,101.5844,103.1612,105.3493,108.2568,106.96,c,m;25,100.173,100.5117,101.623,103.2063,105.4139,108.343,107.7599,c,m;25,100.1845,100.5681,101.7204,103.3422,105.6773,108.7472,107.7599,c,m;27,100.212,100.6932,101.9431,103.6252,106.1213,109.3527,106.8988,c,m;28,100.1924,100.6004,101.7853,103.4339,105.8458,109.0012,109.1958,c,m;28,100.2101,100.6891,101.9355,103.6316,106.154,109.4421,109.1958,c,m;28,100.2276,100.7752,102.0456,103.8417,106.443,109.9172,109.1958,c,m;28,100.2457,100.8666,102.1288,104.0459,106.7566,110.2654,109.1958,c,m;28,100.264,100.9615,102.2159,104.2056,107.0692,110.629,109.1958,c,m;30,100.2829,101.0214,102.3061,104.3488,107.2615,110.8694,109.7963,c,m"],[5,"8,19,m,m,m,m,m,m,m;10,29.9527,20.0005,30.0004,81.8441,89.4705,97.7868,88,80.0001,m;10,33.1978,26,81.2784,89.9407,100.0565,100.2265,c,c,m;10,33.5267,25.5304,85.5344,96.0411,100.1542,100.5301,100.3091,c,m;11,35,c,89.527,100.067,100.3292,100.9956,100.7157,c,m;11,88,c,91.3223,100.1714,100.6423,101.2843,101.0089,c,m;12,89.3019,c,96.1427,100.2598,100.9537,101.5957,101.3022,c,m;12,90.4046,80.5206,100.0899,100.4395,101.1701,102.0525,101.3902,c,m;13,91.4643,82.752,100.1227,100.5641,101.3133,102.2647,101.9943,c,m;14,93.0621,85,100.1687,100.7407,101.517,102.5675,102.2615,c,m;14,94.0692,87,100.2154,100.9322,101.7468,102.9186,102.5583,c,m;15,97.3617,91.4271,100.3548,101.1726,102.225,103.5984,101.3007,c,m;16,100.0607,c,100.5016,101.3497,102.5097,104.058,101.0732,c,m;16,94.4885,100.0728,100.4575,101.2945,102.4216,103.937,103.6952,c,m;16,95.8581,100.1008,100.5829,101.4667,102.7321,104.3405,103.7269,c,m;18,100.0886,c,100.7177,101.6475,103.0301,104.7264,103.7662,c,m;18,100.0987,c,100.8532,101.8423,103.2484,105.1319,103.7662,c,m;18,100.0794,100.1551,101.0166,102.048,103.5055,105.4951,103.7662,c,m;18,100.0898,100.192,101.0769,102.1744,103.7829,105.9074,103.7662,c,m;20,100.0885,100.1743,101.0493,102.114,103.6461,105.6999,105.552,c,m;20,100.0921,100.2004,101.0906,102.2034,103.8468,106.002,105.9102,c,m;20,100.1051,100.2492,101.1717,102.3752,104.1518,106.4287,106.0072,c,m;20,100.1192,100.3049,101.2651,102.5757,104.4501,106.933,106.0072,c,m;23,100.1338,100.3648,101.3671,102.7966,104.7812,107.3855,105.6809,c,m;23,100.1344,100.3675,101.3717,102.8067,104.7963,107.4055,106.96,c,m;23,100.148,100.4256,101.4718,103.0155,105.0904,107.8433,106.96,c,m;23,100.1619,100.487,101.5788,103.1572,105.346,108.2559,106.96,c,m;25,100.1649,100.5008,101.603,103.1893,105.4042,108.3429,107.7599,c,m;25,100.1787,100.5639,101.714,103.3376,105.6734,108.7461,107.7599,c,m;27,100.2006,100.6685,101.9005,103.5889,106.0992,109.3564,106.8988,c,m;28,100.1869,100.6028,101.7831,103.4304,105.8424,108.9997,109.1958,c,m;28,100.2038,100.6839,101.928,103.6262,106.1505,109.4407,109.1958,c,m;28,100.2209,100.7693,102.0415,103.8357,106.4391,109.9158,109.1958,c,m;28,100.2387,100.8599,102.1243,104.0415,106.7524,110.2645,109.1958,c,m;28,100.2566,100.9539,102.211,104.2008,107.0657,110.6281,109.1958,c,m;30,100.2631,100.9886,102.2431,104.26,107.162,110.7639,109.7963,c,m"],[10,"8,19,m,m,m,m,m,m,m;10,29,20.0005,30.0004,81.7732,89.4427,97.7997,88,80.0001,m;10,31,21.799,81.1902,89.9186,100.0562,100.2264,c,c,m;10,32.0387,c,85.3995,95.8984,100.1534,100.5302,100.3091,c,m;11,35,c,89.8464,100.072,100.3493,101.0196,100.6208,c,m;11,87.7113,c,91.3836,100.1701,100.6406,101.2845,101.0089,c,m;12,89.3019,c,95.9188,100.2587,100.953,101.5969,101.3009,c,m;12,90.0702,80.7958,100.0888,100.4372,101.169,102.0525,101.3902,c,m;13,91.1249,82.9913,100.1213,100.5613,101.3119,102.2647,101.9943,c,m;14,93.0621,85,100.1687,100.7407,101.517,102.5675,102.2615,c,m;14,93.769,87,100.2132,100.9275,101.7444,102.9182,102.5583,c,m;15,96.7908,91.914,100.3511,101.1701,102.2232,103.5986,101.3007,c,m;16,100.058,c,100.4977,101.3467,102.5076,104.0582,101.0732,c,m;16,94.2214,100.0716,100.4547,101.2927,102.4211,103.9393,103.6926,c,m;16,95.5773,100.0992,100.5785,101.4634,102.7294,104.3401,103.7269,c,m;18,100.0854,c,100.712,101.6431,103.028,104.726,103.7662,c,m;18,100.0987,c,100.849,101.839,103.2466,105.1313,103.7662,c,m;18,100.076,100.1546,101.0143,102.0453,103.503,105.4948,103.7662,c,m;18,100.0861,100.1912,101.0743,102.1713,103.7801,105.9071,103.7662,c,m;20,100.0885,100.1743,101.0493,102.114,103.6461,105.6999,105.552,c,m;20,100.0884,100.1995,101.0879,102.2002,103.8438,106.0017,105.9102,c,m;20,100.1011,100.2478,101.1684,102.3713,104.1491,106.428,106.0072,c,m;20,100.1149,100.3029,101.2613,102.5711,104.4471,106.9323,106.0072,c,m;23,100.1292,100.3623,101.3627,102.7914,104.7778,107.3849,105.6809,c,m;23,100.1298,100.3649,101.3673,102.8012,104.7927,107.4046,106.96,c,m;23,100.1431,100.4225,101.4668,103.0119,105.0875,107.8424,106.96,c,m;23,100.1567,100.4835,101.5732,103.1531,105.3428,108.2552,106.96,c,m;25,100.1597,100.4971,101.5972,103.1851,105.4008,108.3419,107.7599,c,m;25,100.1732,100.5596,101.7076,103.333,105.6697,108.745,107.7599,c,m;27,100.1947,100.6634,101.8932,103.5836,106.0961,109.3557,106.8988,c,m;28,100.1813,100.5981,101.7762,103.4253,105.8381,108.9982,109.1958,c,m;28,100.1978,100.6785,101.9204,103.6205,106.147,109.4394,109.1958,c,m;28,100.2146,100.7631,102.0373,103.8295,106.4353,109.9145,109.1958,c,m;30,100.2304,100.8442,102.1116,104.0223,106.7174,110.2299,109.2122,c,m;30,100.2469,100.9314,102.1921,104.1705,107.0209,110.5691,109.2122,c,m;30,100.256,100.9805,102.2378,104.2548,107.1582,110.7629,109.7963,c,m"],[15,"8,19,m,m,m,m,m,m,m;10,27.9894,20.0005,30.0004,81.6863,89.3921,97.784,88.1966,80.0001,m;10,29,20.0005,81.1024,89.8881,100.056,100.2264,c,c,m;10,32,c,85.3054,95.8437,100.1528,100.5301,100.3091,c,m;11,35,c,89.7762,100.0716,100.3489,101.02,100.6197,c,m;11,87.4236,c,91.4491,100.1689,100.639,101.2846,101.0089,c,m;12,89.0648,c,95.9172,100.257,100.9506,101.5968,101.3009,c,m;12,89.9355,80.7081,100.0878,100.4352,101.1681,102.0525,101.3902,c,m;13,90.9602,82.9435,100.1201,100.5587,101.3106,102.2645,101.9943,c,m;14,93.0621,85,100.1687,100.7407,101.517,102.5675,102.2615,c,m;14,93.4527,87.0814,100.2111,100.9231,101.7421,102.9178,102.5583,c,m;15,96.4743,92,100.348,101.1679,102.2217,103.5987,101.3007,c,m;16,100.0554,c,100.4941,101.3439,102.5057,104.0584,101.0732,c,m;16,93.9817,100.0703,100.4513,101.2902,102.419,103.9386,103.6926,c,m;16,95.3158,100.0976,100.5744,101.4603,102.7269,104.3397,103.7269,c,m;18,100.0823,c,100.7065,101.6389,103.0261,104.7257,103.7662,c,m;18,100.0987,c,100.845,101.8359,103.2449,105.1308,103.7662,c,m;18,100.0727,100.154,101.0121,102.0428,103.5006,105.4946,103.7662,c,m;18,100.0827,100.1903,101.0718,102.1684,103.7773,105.9069,103.7662,c,m;20,100.0792,100.1719,101.042,102.1045,103.6345,105.6922,105.5667,c,m;20,100.0849,100.1985,101.0853,102.1969,103.8405,106.001,105.9102,c,m;20,100.0974,100.2464,101.1653,102.3675,104.1466,106.4272,106.0072,c,m;22,100.1061,100.2815,101.2245,102.4948,104.3366,106.7488,106.3435,c,m;22,100.119,100.3345,101.3148,102.6907,104.6304,107.1931,106.3435,c,m;23,100.1255,100.3625,101.363,102.7961,104.7892,107.4037,106.96,c,m;23,100.1386,100.4196,101.462,103.0084,105.0847,107.8415,106.96,c,m;23,100.152,100.48,101.5679,103.1493,105.3398,108.2545,106.96,c,m;25,100.1549,100.4935,101.5917,103.1811,105.3975,108.341,107.7599,c,m;25,100.1681,100.5555,101.7015,103.3286,105.6661,108.7441,107.7599,c,m;27,100.1893,100.6584,101.8862,103.5786,106.0932,109.3551,106.8988,c,m;28,100.176,100.5936,101.7696,103.4204,105.8341,108.9968,109.1958,c,m;28,100.1922,100.6733,101.9131,103.6152,106.1436,109.4383,109.1958,c,m;28,100.2088,100.7572,102.0332,103.8236,106.4316,109.9133,109.1958,c,m;30,100.2242,100.8376,102.1071,104.0179,106.7134,110.2291,109.2122,c,m;30,100.2404,100.9241,102.1874,104.1658,107.0176,110.5683,109.2122,c,m;30,100.2494,100.9728,102.2327,104.2499,107.1547,110.762,109.7963,c,m"],[20,"8,19,m,m,m,m,m,m,m;10,26,20.0005,30.0004,81.5952,89.3407,97.7696,88.4533,80.0001,m;10,28.9068,20.0005,81.0208,89.846,100.0558,100.2264,c,c,m;10,31,c,85.2005,95.7907,100.1522,100.53,100.3091,c,m;11,34.9883,c,89.699,100.071,100.348,101.02,100.6197,c,m;11,87.1525,c,91.5083,100.1677,100.6375,101.2847,101.0089,c,m;12,88.9473,79,95.8571,100.2556,100.9485,101.5966,101.3009,c,m;12,89.6234,80.9425,100.0868,100.4332,101.1671,102.0526,101.3902,c,m;13,90.664,83,100.1188,100.5561,101.3093,102.2644,101.9943,c,m;14,93.0621,85,100.1687,100.7407,101.517,102.5675,102.2615,c,m;14,93.1469,87.2208,100.2091,100.919,101.74,102.9174,102.5583,c,m;15,96.1958,92,100.3451,101.1659,102.2202,103.5987,101.3007,c,m;16,100.053,c,100.4906,101.3412,102.5038,104.0586,101.0732,c,m;16,93.7222,100.0691,100.4481,101.2877,102.417,103.9381,103.6926,c,m;16,95.0719,100.0961,100.5705,101.4573,102.7245,104.3393,103.7269,c,m;18,100.0794,c,100.7013,101.6348,103.0242,104.7254,103.7662,c,m;18,100.0956,c,100.8388,101.8312,103.2428,105.1306,103.7662,c,m;18,100.0697,100.1535,101.0101,102.0403,103.4983,105.4943,103.7662,c,m;18,100.0795,100.1895,101.0694,102.1656,103.7748,105.9067,103.7662,c,m;20,100.0792,100.1719,101.042,102.1045,103.6345,105.6922,105.5667,c,m;20,100.0816,100.1975,101.0827,102.1938,103.8373,106.0003,105.9102,c,m;20,100.0939,100.245,101.1623,102.3639,104.1442,106.4265,106.0072,c,m;22,100.1025,100.2798,101.2212,102.4909,104.3338,106.748,106.3435,c,m;22,100.1151,100.3323,101.311,102.6862,104.6274,107.1924,106.3435,c,m;23,100.1216,100.3601,101.359,102.7912,104.7858,107.4029,106.96,c,m;23,100.1344,100.4168,101.4575,103.0052,105.0821,107.8407,106.96,c,m;23,100.1475,100.4767,101.5629,103.1457,105.3369,108.2538,106.96,c,m;25,100.1504,100.4901,101.5865,103.1773,105.3944,108.3401,107.7599,c,m;25,100.1634,100.5515,101.6958,103.3244,105.6627,108.7432,107.7599,c,m;27,100.1842,100.6537,101.8796,103.5739,106.0904,109.3545,106.8988,c,m;28,100.1711,100.5893,101.7635,103.4159,105.8303,108.9954,109.1958,c,m;28,100.1871,100.6684,101.9062,103.6101,106.1405,109.4371,109.1958,c,m;28,100.2033,100.7516,102.0294,103.8181,106.4282,109.9122,109.1958,c,m;30,100.2185,100.8313,102.103,104.0138,106.7096,110.2283,109.2122,c,m;30,100.2344,100.9172,102.1828,104.1614,107.0144,110.5675,109.2122,c,m;30,100.2432,100.9654,102.228,104.2452,107.1513,110.7611,109.7963,c,m"],[25,"8,18.9103,m,m,m,m,m,m,m;10,26,20.0005,30.0004,81.5132,89.2846,97.7432,88.6257,80.0001,m;10,28,20.0005,81,89.8053,100.0556,100.2264,c,c,m;10,30.6723,c,85.1112,95.741,100.1517,100.5299,100.3091,c,m;11,34,c,89.6108,100.0704,100.347,101.02,100.6197,c,m;11,87,c,91.4972,100.1667,100.6361,101.2847,101.0089,c,m;12,88.6455,79,95.8588,100.2541,100.9462,101.5966,101.3009,c,m;12,89.3476,81,100.0859,100.4312,101.1662,102.0526,101.3902,c,m;13,90.3951,83,100.1176,100.5535,101.308,102.2643,101.9943,c,m;14,93.0621,85,100.1687,100.7407,101.517,102.5675,102.2615,c,m;14,92.9279,87.2501,100.2073,100.9152,101.738,102.917,102.5583,c,m;15,100.0632,c,100.3802,101.1953,102.2337,103.5805,101.3007,c,m;16,100.0508,c,100.4873,101.3386,102.502,104.0588,101.0732,c,m;16,93.479,100.0679,100.4451,101.2854,102.4151,103.9375,103.6926,c,m;16,94.7923,100.0947,100.5667,101.4544,102.7222,104.3389,103.7269,c,m;18,100.0768,c,100.6964,101.631,103.0224,104.7251,103.7662,c,m;18,100.0926,c,100.8329,101.8267,103.2407,105.1304,103.7662,c,m;18,100.0669,100.1529,101.0081,102.038,103.4961,105.4941,103.7662,c,m;18,100.0765,100.1886,101.0672,102.1629,103.7723,105.9065,103.7662,c,m;20,100.0792,100.1719,101.042,102.1045,103.6345,105.6922,105.5667,c,m;20,100.0786,100.1965,101.0803,102.1909,103.8344,105.9995,105.9102,c,m;20,100.0906,100.2437,101.1595,102.3605,104.142,106.4259,106.0072,c,m;22,100.0991,100.2781,101.2181,102.4871,104.3313,106.7471,106.3435,c,m;22,100.1115,100.3303,101.3075,102.6819,104.6245,107.1918,106.3435,c,m;23,100.1179,100.3578,101.3552,102.7866,104.7827,107.4021,106.96,c,m;23,100.1305,100.4141,101.4532,103.0021,105.0796,107.8398,106.96,c,m;23,100.1434,100.4735,101.5581,103.1422,105.3341,108.2532,106.96,c,m;25,100.1462,100.4867,101.5815,103.1737,105.3915,108.3392,107.7599,c,m;26,100.1572,100.5396,101.6757,103.3006,105.6232,108.6877,107.8851,c,m;27,100.1794,100.6492,101.8734,103.5693,106.0877,109.354,106.8988,c,m;28,100.1666,100.5851,101.7575,103.4115,105.8266,108.9941,109.1958,c,m;28,100.1822,100.6636,101.8996,103.6053,106.1375,109.4361,109.1958,c,m;28,100.1982,100.7463,102.0258,103.8127,106.4249,109.9111,109.1958,c,m;30,100.2131,100.8253,102.099,104.0099,106.706,110.2275,109.2122,c,m;30,100.2288,100.9105,102.1785,104.1571,107.0114,110.5667,109.2122,c,m;30,100.2374,100.9584,102.2234,104.2407,107.1481,110.7602,109.7963,c,m"],[30,"8,18.5845,m,m,m,m,m,m,m;10,25.2963,20.0005,30.0004,81.4376,89.2389,97.7268,88.8038,80.0001,m;10,28,20.0005,81,89.7599,100.0553,100.2265,c,c,m;10,30,20.0005,85.02,95.6927,100.1511,100.5298,100.3091,c,m;11,33.1774,c,89.5283,100.0697,100.3462,101.0199,100.6197,c,m;11,86.827,c,91.4965,100.1657,100.6348,101.2848,101.0089,c,m;12,88.3623,79,95.8583,100.2525,100.9441,101.5965,101.3009,c,m;12,89.1009,81,100.0849,100.4293,101.1653,102.0526,101.3902,c,m;13,90.1426,83,100.1164,100.5511,101.3068,102.2642,101.9943,c,m;14,93.0621,85,100.1687,100.7407,101.517,102.5675,102.2615,c,m;14,92.6397,87.3646,100.2055,100.9114,101.736,102.9167,102.5583,c,m;15,100.0632,c,100.3783,101.194,102.2327,103.5803,101.3007,c,m;16,100.0487,c,100.4841,101.3362,102.5003,104.059,101.0732,c,m;16,93.2501,100.0669,100.4422,101.2832,102.4133,103.9369,103.6926,c,m;17,100.0782,c,100.7238,101.6665,103.0601,104.7559,101.373,c,m;18,100.0742,c,100.6916,101.6274,103.0207,104.7248,103.7662,c,m;18,100.0899,c,100.8272,101.8224,103.2387,105.1302,103.7662,c,m;18,100.0646,100.1521,101.0063,102.0359,103.4941,105.4939,103.7662,c,m;18,100.0738,100.1877,101.065,102.1604,103.7699,105.9063,103.7662,c,m;20,100.0792,100.1719,101.042,102.1045,103.6345,105.6922,105.5667,c,m;20,100.0758,100.1955,101.078,102.1881,103.8315,105.9987,105.9102,c,m;20,100.0876,100.2423,101.1568,102.3573,104.1398,106.4252,106.0072,c,m;22,100.096,100.2765,101.2151,102.4835,104.3288,106.7464,106.3435,c,m;22,100.1081,100.3283,101.3041,102.6778,104.6217,107.1912,106.3435,c,m;23,100.1144,100.3556,101.3515,102.7821,104.7797,107.4013,106.96,c,m;23,100.1268,100.4114,101.4491,102.998,105.0772,107.8391,106.96,c,m;23,100.1395,100.4705,101.5535,103.1389,105.3315,108.2526,106.96,c,m;25,100.1422,100.4836,101.5768,103.1702,105.3886,108.3384,107.7599,c,m;26,100.1531,100.536,101.6705,103.2968,105.6201,108.6868,107.8851,c,m;27,100.1749,100.6448,101.8674,103.565,106.0852,109.3535,106.8988,c,m;28,100.1623,100.5812,101.7519,103.4074,105.8231,108.9929,109.1958,c,m;28,100.1777,100.659,101.8934,103.6007,106.1346,109.435,109.1958,c,m;28,100.1934,100.7411,102.0223,103.8077,106.4218,109.9101,109.1958,c,m;30,100.2081,100.8196,102.0952,104.0062,106.7026,110.2268,109.2122,c,m;30,100.2235,100.9042,102.1744,104.1531,107.0085,110.566,109.2122,c,m;30,100.2319,100.9517,102.2191,104.2365,107.145,110.7594,109.7963,c,m"],[40,"8,16.1571,m,m,m,m,m,m,m;10,25,20.0005,30.0004,81.3071,89.1589,97.701,89,80.0001,m;10,27,20.0005,80.8611,89.69,100.0549,100.2266,c,c,m;10,29,20.0005,85,95.6068,100.1503,100.5295,100.3091,c,m;11,32,c,89.3792,100.0686,100.3445,101.0198,100.6197,c,m;11,86.3599,c,91.5769,100.1637,100.6321,101.285,101.0089,c,m;12,88,79,95.8001,100.25,100.9403,101.5962,101.3009,c,m;12,88.7856,81,100.0833,100.426,101.1637,102.0526,101.3902,c,m;13,89.8023,83,100.1144,100.5468,101.3047,102.2639,101.9943,c,m;14,93.0621,85,100.1687,100.7407,101.517,102.5675,102.2615,c,m;14,92.106,87.5743,100.2022,100.9044,101.7323,102.916,102.5583,c,m;15,94.956,92.4041,100.3345,101.1584,102.2148,103.5989,101.3007,c,m;16,100.0487,c,100.4799,101.3332,102.4979,104.0587,101.0732,c,m;16,92.872,100.0669,100.4376,101.2797,102.4103,103.9357,103.6926,c,m;17,100.0593,c,100.5954,101.4961,102.7986,104.4352,103.3088,c,m;18,100.0696,c,100.6827,101.6205,103.0175,104.7242,103.7662,c,m;18,100.0848,c,100.8166,101.8143,103.235,105.1298,103.7662,c,m;18,100.0646,100.1478,101.0034,102.0325,103.4907,105.4932,103.7662,c,m;18,100.0687,100.186,101.061,102.1557,103.7655,105.9059,103.7662,c,m;20,100.0792,100.1719,101.042,102.1045,103.6345,105.6922,105.5667,c,m;20,100.0706,100.1935,101.0737,102.1829,103.8262,105.9971,105.9102,c,m;20,100.0821,100.2397,101.1518,102.3512,104.1357,106.424,106.0072,c,m;22,100.0902,100.2734,101.2095,102.4767,104.3243,106.7449,106.3435,c,m;22,100.102,100.3245,101.2977,102.6701,104.6166,107.19,106.3435,c,m;23,100.108,100.3514,101.3447,102.7739,104.774,107.3999,106.96,c,m;24,100.1167,100.3909,101.4141,102.928,105.0063,107.7134,107.2459,c,m;24,100.1286,100.4467,101.513,103.0897,105.2479,108.1331,107.2459,c,m;25,100.135,100.4775,101.5679,103.1637,105.3834,108.3368,107.7599,c,m;26,100.1455,100.5291,101.6608,103.2897,105.6144,108.6852,107.8851,c,m;27,100.1667,100.6365,101.8562,103.557,106.0805,109.3525,106.8988,c,m;28,100.1544,100.5736,101.7414,103.3996,105.8166,108.9906,109.1958,c,m;28,100.1693,100.6504,101.8817,103.5921,106.1292,109.4331,109.1958,c,m;28,100.1846,100.7314,102.0159,103.7982,106.4159,109.9081,109.1958,c,m;30,100.1988,100.8087,102.088,103.9986,106.6961,110.2255,109.2122,c,m;30,100.2138,100.8922,102.1666,104.1456,107.0031,110.5647,109.2122,c,m;30,100.222,100.939,102.2109,104.2285,107.1392,110.7579,109.7963,c,m"],[50,"8,15.7613,m,m,m,m,m,m,m;10,24,20.0005,30.0004,81.1984,89.1038,97.6986,89.11,80.0001,m;10,26.3126,m,80.7067,89.6048,100.0543,100.2279,c,c,m;10,28.1794,20.0005,84.7041,95.3108,100.1452,100.5156,100.3419,c,m;11,31.2734,23,89.2616,100.0678,100.3431,101.0197,100.6197,c,m;11,86,c,91.608,100.1619,100.6297,101.2851,101.0089,c,m;12,87.5147,79.1283,95.7724,100.2475,100.9367,101.596,101.3009,c,m;12,88.3326,81.1039,100.0818,100.4228,101.1621,102.0526,101.3902,c,m;13,89.3319,83.1328,100.1124,100.5427,101.3026,102.2637,101.9943,c,m;14,90.4721,85.2919,100.1511,100.6987,101.4881,102.5456,102.3112,c,m;14,91.7328,87.6005,100.1993,100.8982,101.729,102.9154,102.5583,c,m;15,94.4622,92.5136,100.33,101.1553,102.2125,103.599,101.3007,c,m;16,100.0487,c,100.4761,101.3305,102.4957,104.0585,101.0732,c,m;16,92.4613,100.0669,100.4333,101.2764,102.4075,103.9347,103.6926,c,m;17,100.0554,c,100.5882,101.4906,102.7944,104.4349,103.3088,c,m;18,100.0654,c,100.6745,101.6142,103.0146,104.7237,103.7662,c,m;18,100.0802,c,100.8069,101.8069,103.2316,105.1295,103.7662,c,m;18,100.0646,100.1439,101.0008,102.0295,103.4877,105.4926,103.7662,c,m;18,100.0642,100.1843,101.0573,102.1513,103.7615,105.9056,103.7662,c,m;20,100.0792,100.1719,101.042,102.1045,103.6345,105.6922,105.5667,c,m;20,100.0661,100.1917,101.0698,102.1781,103.8213,105.9957,105.9102,c,m;20,100.0772,100.2372,101.1472,102.3457,104.132,106.4229,106.0072,c,m;22,100.085,100.2705,101.2044,102.4705,104.3201,106.7436,106.3435,c,m;22,100.0965,100.3208,101.2919,102.6631,104.6119,107.189,106.3435,c,m;23,100.1023,100.3474,101.3384,102.7663,104.7689,107.3986,106.96,c,m;24,100.1107,100.3864,101.4073,102.9196,105.0023,107.7119,107.2459,c,m;24,100.1223,100.4415,101.5054,103.0841,105.2435,108.1319,107.2459,c,m;25,100.1285,100.4718,101.5599,103.1578,105.3785,108.3354,107.7599,c,m;26,100.1388,100.5228,101.652,103.2833,105.6092,108.6837,107.8851,c,m;27,100.1593,100.6289,101.846,103.5496,106.0761,109.3516,106.8988,c,m;28,100.1474,100.5666,101.7318,103.3925,105.8106,108.9885,109.1958,c,m;28,100.1619,100.6425,101.871,103.5842,106.1243,109.4314,109.1958,c,m;28,100.1768,100.7224,102.0099,103.7895,106.4105,109.9063,109.1958,c,m;30,100.1906,100.7987,102.0816,103.9891,106.6902,110.2243,109.2122,c,m;30,100.2051,100.8811,102.1596,104.1387,106.9976,110.5635,109.2122,c,m;30,100.2131,100.9273,102.2035,104.2212,107.134,110.7565,109.7963,c,m"]];
let spSuParsedRoutes = null;
const spSuPlanCache = new Map();

const spSuMaxUpgrades = (prestige) => 10 + Math.max(0, Math.floor(prestige || 0));
const spSuUpgradeMinLv = (u) => (u < 10 ? (u + 1) * 10 : 100 + (u - 9));
const spSuUpgradeCost = (u) => (u < 10 ? 10 : 1);
const spSuUpgradeMinSpend = (u) => {
	const m = spSuUpgradeMinLv(u);
	return spXpBelow(m) - spXpBelow(m - spSuUpgradeCost(u));
};
const spSuLvFactor = (lv) => 1 + (1 - SP_SU_LV_CB(clamp(lv / 40, 0, 1))) * 2;
const spSuXpMult = (u, od, p) => {
	const odVal = Math.max(0, Number(od) || 0);
	const odMult = Math.max(1, Math.min(odVal, Math.pow(odVal, Math.log10(2)) * 2.5));
	return (1 + 0.1 * u * odMult) * Math.pow(1.1, p);
};

function spSuBuyUpgrade(s, bonus = 0) {
	const level = Math.max(0, s.level - spSuUpgradeCost(s.upgrades));
	const lvXp = spXpForLevel(s.level);
	const xp = lvXp > 0 ? (s.xp / lvXp) * spXpForLevel(level) : 0;
	const minSp = spSuUpgradeMinSpend(s.upgrades);
	const ratio = minSp > 0 ? (spXpBelow(s.level) + s.xp - spXpBelow(level) - xp) / minSp : 0;
	return {
		level,
		xp,
		upgrades: s.upgrades + 1,
		overdrive: s.overdrive + (ratio > 1 ? ratio * (1 + bonus) : 0),
		prestige: s.prestige,
	};
}

function spSuCycleCost(start, buyAt, target, bonus) {
	let s = start;
	let cost = 0;
	let mult = spSuXpMult(s.upgrades, s.overdrive, s.prestige);
	const grow = (lv) => {
		let at = s.level;
		let xp = s.xp;
		while (at < lv) {
			const left = spXpForLevel(at) - xp;
			cost += left / Math.max(1e-9, mult * spSuLvFactor(at));
			at++;
			xp = 0;
		}
		if (at !== s.level) s = { ...s, level: at, xp: 0 };
	};
	const bought = [];
	const maxU = spSuMaxUpgrades(s.prestige);
	for (const at of buyAt) {
		if (s.upgrades >= maxU) break;
		grow(Math.max(at, spSuUpgradeMinLv(s.upgrades)));
		if (s.xp === 0) {
			const extra = spXpForLevel(s.level) * 1e-3;
			cost += extra / Math.max(1e-9, mult * spSuLvFactor(s.level));
			s = { ...s, xp: extra };
		}
		bought.push({ upgrade: s.upgrades + 1, level: s.level });
		s = spSuBuyUpgrade(s, bonus);
		mult = spSuXpMult(s.upgrades, s.overdrive, s.prestige);
	}
	grow(target);
	return { cost, bought };
}

function spSuSearchFarmHelper(start, target, bonus) {
	const slots = spSuMaxUpgrades(start.prestige) - start.upgrades;
	let best = spSuCycleCost(start, [], target, bonus);
	for (let n = 1; n <= slots; n++) {
		const ks = Array.from({ length: n }, (_, i) => start.upgrades + i);
		const lo = ks.map((k) => spSuUpgradeMinLv(k));
		const hi = ks.map((k) => Math.max(target, spSuUpgradeMinLv(k)));
		for (const init of [lo, hi, ks.map((_, i) => (i < 2 ? lo[i] : hi[i]))]) {
			let at = [...init];
			let cost = spSuCycleCost(start, at, target, bonus).cost;
			for (let improved = true; improved;) {
				improved = false;
				for (let i = 0; i < n; i++) {
					for (const d of [-10, -3, -1, 1, 3, 10]) {
						const lv = clamp(at[i] + d, lo[i], hi[i]);
						if (lv === at[i]) continue;
						const tryAt = [...at];
						tryAt[i] = lv;
						const c = spSuCycleCost(start, tryAt, target, bonus).cost;
						if (c < cost - 1e-9) {
							at = tryAt;
							cost = c;
							improved = true;
						}
					}
				}
			}
			const r = spSuCycleCost(start, at, target, bonus);
			if (r.cost < best.cost) best = r;
		}
	}
	return best;
}

function spSuEnsureOptRoutes() {
	if (spSuParsedRoutes) return spSuParsedRoutes;
	spSuParsedRoutes = SP_SU_OPT_ROUTES_RAW.map(([od, raw]) => ({
		od,
		cols: raw.split(";").map((col) => {
			const toks = col.split(",");
			const n = parseInt(toks[0], 10);
			const targets = [];
			const chained = [];
			let prev = null;
			for (let k = 0; k < n; k++) {
				const minL = spSuUpgradeMinLv(k);
				if (k < 9) {
					const t = toks[k + 1];
					if (t === "c") {
						const val = prev - spSuUpgradeCost(k - 1);
						targets.push(val);
						chained.push(true);
						prev = val;
					} else if (t === "m") {
						const val = minL + 1 / spXpForLevel(minL);
						targets.push(val);
						chained.push(false);
						prev = val;
					} else {
						const val = parseFloat(t);
						targets.push(val);
						chained.push(false);
						prev = val;
					}
				} else {
					const val = minL + 1 / spXpForLevel(minL);
					targets.push(val);
					chained.push(false);
					prev = val;
				}
			}
			return { n, targets, chained };
		}),
	}));
	return spSuParsedRoutes;
}

function spSuSelectOptRoute(prestige, bonus = 0) {
	const sheets = spSuEnsureOptRoutes();
	if (!sheets.length || prestige < 0 || prestige >= (sheets[0]?.cols?.length || 0)) return null;
	const odPct = Math.max(0, bonus * 100);
	let bestSh = sheets[0];
	let bestDiff = Math.abs(sheets[0].od - odPct);
	for (const sh of sheets) {
		const diff = Math.abs(sh.od - odPct);
		if (diff < bestDiff) { bestDiff = diff; bestSh = sh; }
	}
	return bestSh.cols[prestige] || null;
}

function spSuFmtLv(lv) {
	const fl = Math.floor(lv);
	const frac = lv - fl;
	if (frac <= 1e-9) return String(fl);
	if (frac * spXpForLevel(fl) <= 1.5) return `${fl}+`;
	return lv.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

function spGetSkillOverdriveBonus(genetics, skill) {
	if (!genetics || !skill) return 0;
	const str = spGetGeneStrength(genetics, skill);
	if (str <= 0) return 0;
	const raw = genetics.genes;
	let bonus = 0;
	const check = (id, tier) => {
		if (!id || tier <= 0 || !SP_OVD_GENES.has(id)) return;
		const cat = SP_7K_GENETICS_CATALOG?.[skill]?.nodes?.find((n) => n.id === id);
		if (cat) bonus += Number(cat.perTier || 0.05) * tier * str;
	};
	if (Array.isArray(raw)) {
		for (const g of raw) check(g?.id, Number(g?.tier ?? g?.level ?? 0));
	} else if (raw && typeof raw === "object") {
		for (const [k, v] of Object.entries(raw)) check(k, Number(v || 0));
	}
	return clamp(bonus, 0, 1.5);
}

function spSmartUpgradeAdvise(skillState, bonus = 0, algo = "farmhelper") {
	const level = Math.max(0, Math.floor(Number(skillState?.level || 0)));
	const xp = Math.max(0, Number(skillState?.xp || 0));
	const upgrades = Math.max(0, Math.floor(Number(skillState?.upgrades || 0)));
	const overdrive = Math.max(0, Number(skillState?.overdrive || 0));
	const prestige = Math.max(0, Math.floor(Number(skillState?.prestige || 0)));
	const target = spPrestigeReqLevel(prestige);
	const mode = algo === "optimal_routes" ? "optimal_routes" : "farmhelper";

	if (level >= target) {
		return { mode, prestigeReady: true, buyNow: false, nextStep: null, plan: [], targetLevel: target };
	}

	const key = `${mode}|${level}|${Math.floor(xp / 100)}|${upgrades}|${Math.round(overdrive * 10)}|${prestige}|${Math.round(bonus * 100)}`;
	const cached = spSuPlanCache.get(key);
	if (cached) return cached;

	const state = { level, xp, upgrades, overdrive, prestige };
	const curAbs = spXpBelow(level) + xp;
	const maxU = spSuMaxUpgrades(prestige);
	const canBuyAny = upgrades < maxU && level >= spSuUpgradeMinLv(upgrades);

	let res;
	if (mode === "optimal_routes") {
		const route = spSuSelectOptRoute(prestige, bonus);
		if (route) {
			const plan = [];
			for (let k = upgrades; k < route.targets.length; k++) {
				plan.push({ upgrade: k + 1, level: route.targets[k], chained: Boolean(route.chained[k]) });
			}
			const nextStep = plan[0] || null;
			let buyNow = false;
			if (canBuyAny && nextStep) {
				const reqAbs = spXpAtFloatLevel(nextStep.level);
				const tol = nextStep.chained ? Math.max(2, Math.ceil(0.0002 * spXpForLevel(Math.floor(nextStep.level)))) : 0;
				buyNow = curAbs + tol >= reqAbs;
			}
			res = {
				mode,
				prestigeReady: false,
				buyNow,
				nextStep,
				plan,
				targetLevel: nextStep ? nextStep.level : target,
			};
		}
	}

	if (!res) {
		const best = spSuSearchFarmHelper(state, target, bonus);
		const plan = best.bought || [];
		const nextStep = plan[0] || null;
		const buyNow = Boolean(canBuyAny && nextStep && level >= Math.floor(nextStep.level));
		res = {
			mode,
			prestigeReady: false,
			buyNow,
			nextStep,
			plan,
			targetLevel: nextStep ? nextStep.level : target,
		};
	}

	if (spSuPlanCache.size > 400) spSuPlanCache.clear();
	spSuPlanCache.set(key, res);
	return res;
}

function spLevelFromLifetimeXp(totalXp) {
	const xp = Math.max(0, Number(totalXp) || 0);
	let lv = 0;
	let rem = xp;
	while (lv < 5000) {
		const need = spXpForLevel(lv);
		if (rem < need) return lv + rem / Math.max(1, need);
		rem -= need;
		lv++;
	}
	return lv;
}

function spPrestigeReqLevel(prestige) {
	return 100 + Math.max(0, Math.floor(Number(prestige) || 0));
}

function spLevelProgress(level, xp) {
	const lv = Math.max(0, Math.floor(Number(level) || 0));
	const need = spXpForLevel(lv);
	return need > 0 ? clamp((Number(xp) || 0) / need, 0, 0.999) : 0;
}

function spFmtLevel(level, xp) {
	const lv = Math.max(0, Math.floor(Number(level) || 0));
	const frac = spLevelProgress(lv, xp);
	if (lv < 100) return `${lv}`;
	const h2 = Math.floor(frac * 100);
	return h2 > 0 ? `${lv}.${String(h2).padStart(2, "0")}` : `${lv}`;
}

function spFmtEta(hours) {
	if (!Number.isFinite(hours) || hours <= 0) return "已达成";
	const totalMin = Math.round(hours * 60);
	if (totalMin < 1) return "<1m";
	if (totalMin < 60) return `${totalMin}m`;
	const totalH = Math.floor(totalMin / 60);
	const remM = totalMin % 60;
	if (totalH < 24) return `${totalH}h ${remM}m`;
	const d = Math.floor(totalH / 24);
	const remH = totalH % 24;
	if (d > 365) return ">1y";
	return `${d}d ${remH}h`;
}

// Official Genes / Climaxx formulas (shared/genetics.ts)
const SP_TIER_BASE = 100;
const SP_TIER_GROWTH = 1.08;
const SP_GENE_MILESTONES = [0, 10, 25, 50, 75, 90, 100];
const SP_XP_GENES = new Set([
	"talented", "tailChaser", "ambidextrous", "adrenaline", "marathoner",
	"iceVeins", "hammer", "sightReader", "waveRider", "thoroughLearner", "deepFocus",
]);
const SP_OVD_GENES = new Set([
	"perfectPitch", "holdout", "twoMinds", "rush", "longHaul",
	"coldBlood", "anvil", "secondGlance", "undertow", "prodigy", "inTheZone",
]);

function spTierPrice(n) {
	return Math.round(SP_TIER_BASE * (SP_TIER_GROWTH ** Math.max(0, n)));
}

function spOverdriveToClimaxx(sigma) {
	return Math.floor(100 * (Math.max(0, Number(sigma) || 0) ** 0.3));
}

function spClimaxxToOverdrive(climaxx) {
	return (Math.max(0, Number(climaxx) || 0) / 100) ** (1 / 0.3);
}

function spCalcGeneGain(genetics, gene) {
	const ring = Array.isArray(genetics?.skills) ? genetics.skills.map((e) => e?.skill) : [];
	const picks = Array.isArray(genetics?.picks) ? genetics.picks.map((p) => (typeof p === "string" ? p : p?.skill)).filter(Boolean) : [];
	const held = Array.isArray(genetics?.genes) ? genetics.genes : [];
	const skill = gene?.skill;
	const at = ring.indexOf(skill);
	if (at < 0 || typeof gene?.id !== "string" || !(Number(gene?.price) > 0)) return null;
	const beside = [ring[(at + 1) % ring.length], ring[(at + ring.length - 1) % ring.length]];
	const strength = picks.reduce((sum, p) => sum + (p === skill ? 1 : beside.includes(p) ? 0.5 : 0), 0);
	let tiers = 0;
	let xpTiers = 0;
	for (const g of held) {
		if (g?.skill !== skill) continue;
		const t = Number(g.tier || 0);
		tiers += t;
		if (SP_XP_GENES.has(g.id)) xpTiers += t;
	}
	const nowMult = 1 + 0.1 * strength + 0.05 * xpTiers * strength + 0.05 * tiers;
	const added = 0.05 + (SP_XP_GENES.has(gene.id) ? 0.05 * strength : 0);
	return {
		skill,
		strength,
		xpPct: (added / nowMult) * 100,
		perClimaxx: (added / nowMult) / Number(gene.price),
		overdrivePct: SP_OVD_GENES.has(gene.id) ? 5 * strength : 0,
	};
}

function spSimulateGeneticsRing(genetics, fallbackSkills = SKILLS_7K, simPicksInput = null, staminaUpgrades = 0, affordableGenes = []) {
	const rawRing = Array.isArray(genetics?.skills)
		? genetics.skills.map((e) => (typeof e === "string" ? e : e?.skill)).filter(Boolean)
		: [];
	const ring = rawRing.length >= 3 ? rawRing : (Array.isArray(fallbackSkills) ? fallbackSkills.slice() : SKILLS_7K.slice());
	const curPicks = Array.isArray(genetics?.picks)
		? genetics.picks.map((p) => (typeof p === "string" ? p : p?.skill)).filter((sk) => ring.includes(sk))
		: [];
	const simPicks = Array.isArray(simPicksInput)
		? simPicksInput.filter((sk) => ring.includes(sk))
		: curPicks.slice();
	const heldArr = Array.isArray(genetics?.genes) ? genetics.genes : [];

	const strengthOf = (picksList, sk) => {
		const at = ring.indexOf(sk);
		if (at < 0 || !picksList.length) return 0;
		const beside = [ring[(at + 1) % ring.length], ring[(at + ring.length - 1) % ring.length]];
		return picksList.reduce((sum, p) => sum + (p === sk ? 1 : beside.includes(p) ? 0.5 : 0), 0);
	};

	const warmGenesForPicks = (picksList) => {
		const findTier = (id) => {
			const g = heldArr.find((e) => e?.id === id);
			return g && Number.isFinite(g.tier) ? { tier: Number(g.tier), skill: g.skill || "stamina" } : null;
		};
		const eff = (id, per) => {
			const hit = findTier(id);
			if (!hit || hit.tier <= 0) return 0;
			return per * hit.tier * strengthOf(picksList, hit.skill);
		};
		return {
			warmHold: eff("stayWarm", 10),
			warmRate: eff("quickWarmup", 0.1),
			restRate: eff("wellRested", 0.1),
			strainRate: eff("longSets", 0.05),
		};
	};

	const nodes = ring.map((sk, idx) => {
		const curStr = strengthOf(curPicks, sk);
		const simStr = strengthOf(simPicks, sk);
		let heldTiers = 0;
		let xpTiers = 0;
		let ovdTiers = 0;
		for (const g of heldArr) {
			if (g?.skill !== sk) continue;
			const t = Number(g.tier || 0);
			heldTiers += t;
			if (SP_XP_GENES.has(g.id)) xpTiers += t;
			if (SP_OVD_GENES.has(g.id)) ovdTiers += t;
		}
		const curXpMult = 1 + 0.1 * curStr + 0.05 * xpTiers * curStr + 0.05 * heldTiers;
		const simXpMult = 1 + 0.1 * simStr + 0.05 * xpTiers * simStr + 0.05 * heldTiers;
		const xpDeltaPct = curXpMult > 0 ? ((simXpMult - curXpMult) / curXpMult) * 100 : 0;
		const ovdDeltaPct = 5 * ovdTiers * (simStr - curStr);
		return {
			idx,
			skill: sk,
			isCurPick: curPicks.includes(sk),
			isSimPick: simPicks.includes(sk),
			curStr,
			simStr,
			strDelta: simStr - curStr,
			heldTiers,
			xpTiers,
			ovdTiers,
			curXpMult,
			simXpMult,
			xpDeltaPct,
			ovdDeltaPct,
		};
	});

	const curWarmGenes = warmGenesForPicks(curPicks);
	const simWarmGenes = warmGenesForPicks(simPicks);
	const curShape = spWarmShape(staminaUpgrades, curWarmGenes);
	const simShape = spWarmShape(staminaUpgrades, simWarmGenes);
	const curPeakSpan = Math.max(0, curShape.peakTo - curShape.peakFrom);
	const simPeakSpan = Math.max(0, simShape.peakTo - simShape.peakFrom);
	const warmImpact = {
		curPeakSpan,
		simPeakSpan,
		peakSpanDeltaMin: simPeakSpan - curPeakSpan,
		curWarmMin: curShape.curve.warm,
		simWarmMin: simShape.curve.warm,
		warmDeltaMin: simShape.curve.warm - curShape.curve.warm,
		curStrainSavePct: Math.round((curWarmGenes.strainRate || 0) * 100),
		simStrainSavePct: Math.round((simWarmGenes.strainRate || 0) * 100),
		changed: Math.abs(simPeakSpan - curPeakSpan) >= 0.5 || Math.abs(simShape.curve.warm - curShape.curve.warm) >= 0.3 || Math.abs((simWarmGenes.strainRate || 0) - (curWarmGenes.strainRate || 0)) >= 0.005,
	};

	const fakeGenetics = {
		...(genetics && typeof genetics === "object" ? genetics : {}),
		skills: ring.map((sk, i) => (genetics?.skills?.[i] && typeof genetics.skills[i] === "object" ? genetics.skills[i] : { skill: sk })),
		picks: simPicks,
		genes: heldArr,
	};
	const simAffordable = Array.isArray(affordableGenes)
		? affordableGenes
				.map((gene, idx) => ({ gene, idx, gain: spCalcGeneGain(fakeGenetics, gene) }))
				.filter((x) => x.gain)
				.sort((a, b) => (b.gain.perClimaxx - a.gain.perClimaxx) || (a.idx - b.idx))
		: [];

	const changedNodes = nodes.filter((n) => Math.abs(n.strDelta) > 0.01 || Math.abs(n.xpDeltaPct) > 0.05);
	const sameAsLive = curPicks.length === simPicks.length && curPicks.every((p) => simPicks.includes(p));
	return {
		ring,
		curPicks,
		simPicks,
		sameAsLive,
		nodes,
		changedNodes,
		warmImpact,
		topSimGene: simAffordable[0] || null,
		simAffordable,
	};
}

let SP_LAUNCH_AT = Date.now();

function buildSkillXpPace(rows, ruleset, skills, now, xpProj = null) {
	const win1h = now - 3600 * 1000;
	const win24h = now - DAY_MS;
	const g1h = {};
	const g24h = {};
	const gSess = {};
	let first1h = 0, first24h = 0, firstSess = 0;
	let plays1h = 0, plays24h = 0, playsSess = 0;
	const comboXp = new Map(); // "bid|rate|mods" -> { recent: { [sk]: number[] }, durSec }
	const mapXpFallback = new Map(); // bid -> { recent: { [sk]: number[] }, durSec }

	for (const sk of skills) {
		g1h[sk] = 0;
		g24h[sk] = 0;
		gSess[sk] = 0;
	}

	for (const r of rows) {
		let gains;
		try {
			gains = typeof r.gains === "string" ? JSON.parse(r.gains) : r.gains;
		} catch {
			continue;
		}
		if (!gains || typeof gains !== "object") continue;

		const sid = Number(r.id || 0);
		const ts = Number(r.playedAt || 0);
		const bid = Number(r.beatmapId);
		if (!rowMatchesRuleset(ruleset, bid, gains)) continue;
		const rate = Math.round(Number(r.rate || 1) * 100) / 100;
		const mods = normalizeMods(r.mods || "", false);
		const meta = metaCache.get(bid);
		const effDur = Math.max(20, (normalizeDurSec(meta?.dur || 0) || 150) / Math.max(0.5, rate));
		const getV = (sk) => {
			const raw = Number(gains[sk] || 0);
			if (!(raw > 0)) return 0;
			return xpProj ? xpProj.projectPlay(sid, ts, sk, raw).xp : raw;
		};

		if (ts >= win1h) {
			if (!first1h || ts < first1h) first1h = ts;
			plays1h++;
			for (const sk of skills) g1h[sk] += getV(sk);
		}
		if (ts >= win24h) {
			if (!first24h || ts < first24h) first24h = ts;
			plays24h++;
			for (const sk of skills) g24h[sk] += getV(sk);
		}
		if (ts >= SP_LAUNCH_AT) {
			if (!firstSess || ts < firstSess) firstSess = ts;
			playsSess++;
			for (const sk of skills) gSess[sk] += getV(sk);
		}

		// Track real-time projected per-combo & per-map XP for queue & saved-playlist ETA
		const ck = `${bid}|${rate}|${mods}`;
		let ce = comboXp.get(ck);
		if (!ce) { ce = { recent: {}, durSec: effDur }; comboXp.set(ck, ce); }
		let me = mapXpFallback.get(bid);
		if (!me) { me = { recent: {}, durSec: effDur }; mapXpFallback.set(bid, me); }
		for (const sk of skills) {
			const v = getV(sk);
			if (v > 0) {
				if (!ce.recent[sk]) ce.recent[sk] = [];
				ce.recent[sk].push(v);
				if (ce.recent[sk].length > 5) ce.recent[sk].shift();
				if (!me.recent[sk]) me.recent[sk] = [];
				me.recent[sk].push(v);
				if (me.recent[sk].length > 5) me.recent[sk].shift();
			}
		}
	}

	const toHourly = (sumMap, firstTs, minSpanHours, maxSpanHours) => {
		const out = {};
		const spanH = firstTs > 0 ? clamp((now - firstTs) / 3600000, minSpanHours, maxSpanHours) : maxSpanHours;
		for (const sk of skills) out[sk] = sumMap[sk] > 0 ? sumMap[sk] / spanH : 0;
		return { perHour: out, spanHours: spanH };
	};

	const p1h = toHourly(g1h, first1h, 0.15, 1.0);
	const p24h = toHourly(g24h, first24h, 0.5, 24.0);
	const pSess = toHourly(gSess, firstSess, 0.1, Math.max(0.1, (now - SP_LAUNCH_AT) / 3600000));

	return {
		h1: { ...p1h, gained: g1h, plays: plays1h },
		h24: { ...p24h, gained: g24h, plays: plays24h },
		session: { ...pSess, gained: gSess, plays: playsSess },
		comboXp,
		mapXpFallback,
	};
}

// Strictly read-only reader for the live play dock queue (never mutates DOM/state, identical read-only pattern to Idle Companion)
function readLiveQueueReadOnly(ruleset) {
	try {
		const dock = document.querySelector?.(".dock__transport");
		if (!dock) return null;
		const fiberKey = Object.keys(dock).find((k) => k.startsWith("__reactFiber$"));
		let fiber = fiberKey ? dock[fiberKey] : null;
		let queue = null;
		for (let up = 0; fiber && up < 6 && !queue; up++, fiber = fiber.return) {
			let hook = fiber.memoizedState;
			for (let n = 0; hook && typeof hook === "object" && "next" in hook && n < 30; n++, hook = hook.next) {
				const q = hook.memoizedState?.current;
				const entries = q?.entries;
				if (Array.isArray(entries) && entries.length > 0 && entries.every((e) => Number.isInteger(e?.beatmap?.metadata?.id))) {
					queue = q;
					break;
				}
			}
		}
		if (!queue) return null;
		const readSetting = (name) => {
			for (const k of ruleset && ruleset !== "mania4k" ? [`${name}:${ruleset}`, name] : [name]) {
				try {
					const raw = localStorage.getItem(k);
					if (raw !== null) return JSON.parse(raw);
				} catch { /* ignore */ }
			}
			return undefined;
		};
		const defRate = Number(readSetting("rate")) || 1;
		const defMods = readSetting("mods");
		const rawDelay = readSetting("autopilotDelay");
		const delaySec = Number.isFinite(Number(rawDelay)) && Number(rawDelay) >= 0 ? Number(rawDelay) : 3;
		const once = readSetting("queuePlayOnce") === true && String(queue.mode || "").toUpperCase() !== "LOOP";
		const entries = queue.entries.map(({ beatmap, repeat, played }) => {
			const rate = Math.round((Number(beatmap.lockedRate ?? defRate) || 1) * 100) / 100;
			const rawMods = beatmap.lockedMods ?? (Array.isArray(defMods) ? defMods : []);
			const mods = normalizeMods(Array.isArray(rawMods) ? rawMods.join(",") : String(rawMods || ""), false);
			const full = Number.isInteger(repeat) && repeat > 0 ? repeat : 1;
			const playedCnt = Number.isInteger(played) && played > 0 ? played : 0;
			const left = Math.max(0, full - playedCnt);
			const origSec = Math.max(20, normalizeDurSec(beatmap.metadata?.total_length || 150) || 150);
			return {
				bid: Number(beatmap.metadata.id),
				title: beatmap.metadata?.title || `Beatmap #${beatmap.metadata.id}`,
				rate,
				mods,
				repeat: full,
				played: playedCnt,
				left,
				effSec: Math.max(15, origSec / rate),
			};
		});
		const groupKey = typeof queue.groupKey === "string" ? queue.groupKey : "";
		const gm = groupKey.match(/^p(\d+)$/);
		const playlistId = gm ? Number(gm[1]) : null;
		const label = typeof queue.label === "string" ? queue.label : "";
		return { entries, delaySec, once, loopMode: once ? "ONCE" : String(queue.mode || "LOOP"), groupKey, playlistId, label };
	} catch {
		return null;
	}
}

function lookupMapSkillXp(bid, rate, mods, skill, xpPace) {
	if (!bid || !xpPace) return { xp: 0, known: false };
	const r = Math.round((Number(rate || 1)) * 100) / 100;
	const m = normalizeMods(mods || "", false);
	const ck = `${bid}|${r}|${m}`;
	const exact = xpPace.comboXp?.get(ck);
	if (exact) {
		const arr = exact.recent[skill];
		return { xp: arr && arr.length ? median(arr) : 0, known: true };
	}
	const fb = xpPace.mapXpFallback?.get(bid);
	if (fb) {
		const arr = fb.recent[skill];
		const base = arr && arr.length ? median(arr) : 0;
		const nfScale = m.includes("NF") ? 0.5 : 1.0;
		return { xp: base * nfScale, known: true };
	}
	return { xp: 0, known: false };
}

// True sequential playlist-walk simulator with real Warm-up / Fatigue (0..420m) simulation!
// Mirrors exact map order, remaining repeats, currently playing song, gaps, Fatigue XP cut (down to 5% on physical skills),
// and Cold/Fatigue play-strength (fR) impact until reaching periodic thermal steady state, then O(1) skips full cycles.
function simulatePlaylistSequentialEta({ entries, currentPlay = null, delaySec = 3, loopOnce = false, skill, needXp, xpPace, thermalCtx = null }) {
	const MAX_MS = 365 * DAY_MS;
	const gapMs = Math.max(1, Number(delaySec || 3)) * 1000;
	const gapMin = gapMs / 60000;
	if (!entries || !entries.length || !xpPace) {
		return { status: "empty", ms: Infinity, perHour: 0, roundXp: 0, roundMs: 0, firstHitMs: null, rounds: 0, hitTitle: "", thermalRatio: 1 };
	}

	const useThermal = Boolean(thermalCtx && thermalCtx.shape);
	const shape = thermalCtx?.shape || spWarmShape(0, {});
	const warmGenes = thermalCtx?.warmGenes || {};
	const ruleset = thermalCtx?.ruleset || "mania7k";
	const playLevel = Number(thermalCtx?.playLevel || 100);
	const isPlayingNow = Boolean(currentPlay && typeof currentPlay.endsAt === "number" && currentPlay.endsAt > Date.now());

	const normEntries = entries.map((it, idx) => {
		const bid = Number(it.bid || it.beatmapId || 0);
		const rate = Math.round((Number(it.rate || 1)) * 100) / 100;
		const mods = normalizeMods(it.mods || "", false);
		const full = Math.max(1, Number(it.repeat || 1));
		let left = it.left != null ? Math.max(0, Number(it.left)) : full;
		if (idx === 0 && isPlayingNow && Number(currentPlay.beatmapId) === bid && Math.abs(Number(currentPlay.rate || 1) - rate) < 0.02 && Number(it.played || 0) === 0 && left === full) {
			left = Math.max(0, full - 1);
		}
		const meta = metaCache.get(bid);
		const effSec = Number(it.effSec || 0) || Math.max(20, (normalizeDurSec(meta?.dur || 0) || 150) / Math.max(0.5, rate));
		const { xp, known } = lookupMapSkillXp(bid, rate, mods, skill, xpPace);
		const st = useThermal
			? resolveEntryStrainForSim(bid, rate, mods, effSec, xpPace, thermalCtx)
			: { strainShare: 0.52, srRatio: 0.8 };
		return {
			bid,
			title: it.title || meta?.title || `Beatmap #${bid}`,
			rate,
			mods,
			full,
			left,
			durMin: Math.max(0.25, effSec / 60),
			stepMs: effSec * 1000 + gapMs,
			xp,
			known,
			strainShare: st.strainShare,
			srRatio: st.srRatio,
		};
	});

	let roundMs = 0;
	let rawRoundXp = 0;
	let knownEntries = 0;
	for (const e of normEntries) {
		roundMs += e.full * e.stepMs;
		rawRoundXp += e.full * e.xp;
		if (e.known) knownEntries++;
	}

	let simMin = useThermal && Number.isFinite(thermalCtx.startMin)
		? clamp(thermalCtx.startMin, 0, SP_STRAIN_CAP)
		: shape.minutesAtBar(0.5);

	const evalXp = (baseXp, strainShare, srRatio) => {
		if (!(baseXp > 0)) return { effXp: 0, fatXpMult: 1, strengthMult: 1 };
		if (!useThermal) return { effXp: baseXp, fatXpMult: 1, strengthMult: 1 };
		const th = spEffectiveThermalXpMult({ ruleset, skill, minutes: simMin, shape, strainShare, srRatio, playLevel });
		return { effXp: baseXp * th.xpMult, fatXpMult: th.fatXpMult, strengthMult: th.strengthMult };
	};

	// Pre-probe steady-state thermal cycle (up to 10 rounds) so perHour & thermal diagnostics are accurate even when needXp <= 0 or huge!
	const probeThermalSteady = () => {
		if (!useThermal || !(roundMs > 0)) {
			const bar = shape.barAt(simMin);
			return { steadyRoundXp: rawRoundXp, steadyMin: simMin, steadyBar: bar, minBar: bar, maxBar: bar, fatRuns: 0, coldRuns: 0, probeRuns: 0, avgFatXp: 1, avgStrength: 1 };
		}
		let pMin = simMin;
		let minB = shape.barAt(pMin);
		let maxB = minB;
		let lastRoundXp = rawRoundXp;
		let lastFatRuns = 0;
		let lastColdRuns = 0;
		let lastRuns = 0;
		let lastFatXpSum = 0;
		let lastStrSum = 0;
		const maxProbeRounds = Math.min(120, Math.max(16, Math.ceil((18 * 3600000) / Math.max(60000, roundMs))));
		for (let r = 0; r < maxProbeRounds; r++) {
			const rStart = pMin;
			let rXp = 0, rFat = 0, rCold = 0, rCnt = 0, fSum = 0, sSum = 0;
			for (const e of normEntries) {
				for (let k = 0; k < e.full; k++) {
					const th = spEffectiveThermalXpMult({ ruleset, skill, minutes: pMin, shape, strainShare: e.strainShare, srRatio: e.srRatio, playLevel });
					rXp += e.xp * th.xpMult;
					fSum += th.fatXpMult;
					sSum += th.strengthMult;
					if (pMin > SP_FATIGUE_FROM) rFat++;
					else if (pMin < shape.peakFrom) rCold++;
					rCnt++;
					pMin = stepWarmupMinutes(pMin, e.strainShare, e.durMin, gapMin, shape, warmGenes).nextMin;
					const b = shape.barAt(pMin);
					if (b < minB) minB = b;
					if (b > maxB) maxB = b;
				}
			}
			lastRoundXp = rXp;
			lastFatRuns = rFat;
			lastColdRuns = rCold;
			lastRuns = rCnt;
			lastFatXpSum = fSum;
			lastStrSum = sSum;
			if (r >= 1 && Math.abs(pMin - rStart) < 0.8) break;
		}
		return {
			steadyRoundXp: lastRoundXp,
			steadyMin: pMin,
			steadyBar: shape.barAt(pMin),
			minBar: minB,
			maxBar: maxB,
			fatRuns: lastFatRuns,
			coldRuns: lastColdRuns,
			probeRuns: Math.max(1, lastRuns),
			avgFatXp: lastRuns ? lastFatXpSum / lastRuns : 1,
			avgStrength: lastRuns ? lastStrSum / lastRuns : 1,
		};
	};

	const steady = probeThermalSteady();
	const roundXp = steady.steadyRoundXp;
	const perHour = roundMs > 0 ? (roundXp / (roundMs / 3600000)) : 0;
	const thermalRatio = rawRoundXp > 0 ? clamp(roundXp / rawRoundXp, 0, 1) : 1;
	const thermalMeta = {
		thermalRatio,
		rawRoundXp,
		steadyMin: steady.steadyMin,
		steadyBar: steady.steadyBar,
		steadyStage: warmupStageOf(steady.steadyBar),
		minBar: steady.minBar,
		maxBar: steady.maxBar,
		fatiguedPct: Math.round((steady.fatRuns / steady.probeRuns) * 100),
		coldPct: Math.round((steady.coldRuns / steady.probeRuns) * 100),
		avgFatXp: steady.avgFatXp,
		avgStrength: steady.avgStrength,
	};

	if (needXp <= 0) {
		return { status: "done", ms: 0, perHour, roundXp, roundMs, firstHitMs: 0, rounds: 0, hitTitle: "", knownEntries, totalEntries: normEntries.length, ...thermalMeta };
	}

	let t = 0;
	let got = 0;
	let mapsWalked = 0;
	let firstHitMs = null;

	// Step 0: Account for the currently playing map (if running)
	if (currentPlay && typeof currentPlay.endsAt === "number" && currentPlay.endsAt > Date.now()) {
		const leftMs = Math.max(0, currentPlay.endsAt - Date.now());
		const curMods = Array.isArray(currentPlay.mods) ? currentPlay.mods.join(",") : String(currentPlay.mods || "");
		const curBid = Number(currentPlay.beatmapId);
		const curRate = Number(currentPlay.rate || 1);
		const curInfo = lookupMapSkillXp(curBid, curRate, curMods, skill, xpPace);
		const curSt = useThermal ? resolveEntryStrainForSim(curBid, curRate, curMods, Math.max(20, leftMs / 1000), xpPace, thermalCtx) : { strainShare: 0.52, srRatio: 0.8 };
		const { effXp } = evalXp(curInfo.xp, curSt.strainShare, curSt.srRatio);
		if (effXp > 0) firstHitMs = 0;
		t += leftMs;
		got += effXp;
		if (useThermal) {
			simMin = stepWarmupMinutes(simMin, curSt.strainShare, Math.max(0.2, leftMs / 60000), gapMin, shape, warmGenes).nextMin;
		}
		if (got >= needXp) {
			return {
				status: "ok",
				ms: t,
				perHour,
				roundXp,
				roundMs,
				firstHitMs: 0,
				rounds: 0,
				mapsWalked: 0,
				withCurrentMap: true,
				hitTitle: "当前进行中谱面",
				knownEntries,
				totalEntries: normEntries.length,
				...thermalMeta,
			};
		}
	}

	const walkPass = (useLeft, roundIdx) => {
		let passXp = 0;
		for (const e of normEntries) {
			const k = useLeft ? e.left : e.full;
			if (k <= 0) continue;
			for (let r = 0; r < k; r++) {
				const { effXp } = evalXp(e.xp, e.strainShare, e.srRatio);
				if (effXp > 0 && firstHitMs === null) firstHitMs = t;
				t += e.stepMs;
				got += effXp;
				passXp += effXp;
				mapsWalked++;
				if (useThermal) {
					simMin = stepWarmupMinutes(simMin, e.strainShare, e.durMin, gapMin, shape, warmGenes).nextMin;
				}
				if (effXp > 0 && got >= needXp) {
					return { hit: true, hitTitle: e.title, roundIdx, passXp };
				}
				if (t > MAX_MS) return { hit: false, overflow: true, passXp };
			}
		}
		return { hit: false, passXp };
	};

	// Step 1: Remaining tail of the current loop (respecting remaining repeats `left`!)
	const p0 = walkPass(true, 0);
	if (p0.hit) {
		return { status: "ok", ms: t, perHour, roundXp, roundMs, firstHitMs, rounds: 0, mapsWalked, hitTitle: p0.hitTitle, knownEntries, totalEntries: normEntries.length, ...thermalMeta };
	}
	if (p0.overflow) {
		return { status: "overflow", ms: Infinity, perHour, roundXp, roundMs, firstHitMs, rounds: 0, hitTitle: "", knownEntries, totalEntries: normEntries.length, ...thermalMeta };
	}

	if (loopOnce) {
		return { status: "once_short", ms: Infinity, onceGained: got, perHour, roundXp, roundMs, firstHitMs, rounds: 1, hitTitle: "", knownEntries, totalEntries: normEntries.length, ...thermalMeta };
	}

	if (!(rawRoundXp > 0) || !(roundMs > 0)) {
		return { status: "no_output", ms: Infinity, perHour: 0, roundXp: 0, roundMs, firstHitMs: null, rounds: 0, hitTitle: "", knownEntries, totalEntries: normEntries.length, ...thermalMeta };
	}

	// Step 2: Walk transient thermal rounds (up to ~18h or convergence) until simMin reaches periodic steady state!
	let totalRounds = 1;
	let steadyPassXp = roundXp;
	if (useThermal) {
		const maxTransRounds = Math.min(120, Math.max(16, Math.ceil((18 * 3600000) / Math.max(60000, roundMs))));
		for (let tr = 0; tr < maxTransRounds; tr++) {
			const beforeMin = simMin;
			const res = walkPass(false, totalRounds);
			if (res.hit) {
				return { status: "ok", ms: t, perHour, roundXp, roundMs, firstHitMs, rounds: totalRounds, mapsWalked, hitTitle: res.hitTitle, knownEntries, totalEntries: normEntries.length, ...thermalMeta };
			}
			if (res.overflow) {
				return { status: "overflow", ms: Infinity, perHour, roundXp, roundMs, firstHitMs, rounds: totalRounds, hitTitle: "", knownEntries, totalEntries: normEntries.length, ...thermalMeta };
			}
			steadyPassXp = res.passXp > 0 ? res.passXp : roundXp;
			totalRounds++;
			if (Math.abs(simMin - beforeMin) < 0.8) break;
		}
	}

	if (!(steadyPassXp > 0)) {
		return { status: "no_output", ms: Infinity, perHour: 0, roundXp: 0, roundMs, firstHitMs: null, rounds: totalRounds, hitTitle: "", knownEntries, totalEntries: normEntries.length, ...thermalMeta };
	}

	// Step 3: O(1) skip complete steady-state loop cycles, then walk final cycle map-by-map!
	const skipRounds = Math.max(0, Math.floor((needXp - got) / steadyPassXp) - 1);
	if (t + skipRounds * roundMs > MAX_MS) {
		return { status: "overflow", ms: Infinity, perHour, roundXp, roundMs, firstHitMs, rounds: totalRounds + skipRounds, hitTitle: "", knownEntries, totalEntries: normEntries.length, ...thermalMeta };
	}
	t += skipRounds * roundMs;
	got += skipRounds * steadyPassXp;
	totalRounds += skipRounds;

	for (let extra = 0; extra < 4; extra++) {
		const res = walkPass(false, totalRounds);
		if (res.hit) {
			return { status: "ok", ms: t, perHour, roundXp, roundMs, firstHitMs, rounds: totalRounds, mapsWalked, hitTitle: res.hitTitle, knownEntries, totalEntries: normEntries.length, ...thermalMeta };
		}
		if (res.overflow) break;
		totalRounds++;
	}
	return { status: "overflow", ms: Infinity, perHour, roundXp, roundMs, firstHitMs, rounds: totalRounds, hitTitle: "", knownEntries, totalEntries: normEntries.length, ...thermalMeta };
}

function projectPlaylistHourlyXp(entries, skills, xpPace, delaySec = 3, thermalCtx = null) {
	const perHour = {};
	let totalSec = 0;
	let matchedEntries = 0;
	let thermalSummary = null;
	for (const sk of skills) {
		const sim = simulatePlaylistSequentialEta({ entries, delaySec, skill: sk, needXp: 1e18, xpPace, thermalCtx });
		perHour[sk] = sim.perHour || 0;
		if (sim.roundMs > totalSec * 1000) totalSec = Math.round(sim.roundMs / 1000);
		if (sim.knownEntries > matchedEntries) matchedEntries = sim.knownEntries;
		if (!thermalSummary && sim.steadyStage) {
			thermalSummary = {
				steadyMin: sim.steadyMin,
				steadyBar: sim.steadyBar,
				steadyStage: sim.steadyStage,
				minBar: sim.minBar,
				maxBar: sim.maxBar,
				fatiguedPct: sim.fatiguedPct,
				coldPct: sim.coldPct,
				avgFatXp: sim.avgFatXp,
				avgStrength: sim.avgStrength,
			};
		}
	}
	return { perHour, totalSec, matchedEntries, totalEntries: entries?.length || 0, thermalSummary };
}

const charApiCache = { key: "", at: 0, payload: null };

function normalizeLiveProfile(me, v1Char, ruleset) {
	const skList = ruleset === "mania4k" ? SKILLS_4K : SKILLS_7K;
	const skillsOut = {};
	for (const sk of skList) {
		const ms = me?.skills?.[sk];
		const level = typeof ms?.xp_level === "number"
			? ms.xp_level
			: (v1Char && v1Char[`${sk}Level`] != null ? Number(v1Char[`${sk}Level`]) : 0);
		const xp = ms?.xp != null
			? Number(ms.xp)
			: (v1Char && v1Char[`${sk}Xp`] != null ? Number(v1Char[`${sk}Xp`]) : 0);
		const lifetimeXp = ms?.total_xp != null
			? Number(ms.total_xp)
			: (v1Char && v1Char[`${sk}LifetimeXp`] != null ? Number(v1Char[`${sk}LifetimeXp`]) : Number(v1Char?.[`${sk}TotalXp`] || 0));
		const prestige = typeof ms?.prestige === "number"
			? ms.prestige
			: (v1Char && v1Char[`${sk}Prestige`] != null ? Number(v1Char[`${sk}Prestige`]) : 0);
		const upgrades = typeof ms?.upgrades === "number"
			? ms.upgrades
			: (v1Char && v1Char[`${sk}Upgrades`] != null ? Number(v1Char[`${sk}Upgrades`]) : 0);
		const overdrive = typeof ms?.overdrive === "number"
			? ms.overdrive
			: (v1Char && v1Char[`${sk}Overdrive`] != null ? Number(v1Char[`${sk}Overdrive`]) : 0);
		skillsOut[sk] = { skill: sk, level, xp, lifetimeXp, prestige, upgrades, overdrive };
	}

	let warmup = null;
	if (typeof me?.warmup?.bar === "number" && Number.isFinite(me.warmup.bar)) {
		warmup = {
			bar: clamp(me.warmup.bar, 0, 1),
			level: Number(me.warmup.level ?? 0),
			minutes: Number(me.fatigue?.minutes ?? 0),
			fatigue: Number(me.fatigue?.level ?? 0),
			at: me.fatigue?.at || null,
			live: true,
		};
	} else if (v1Char?.fatigue && typeof v1Char.fatigue.minutes === "number") {
		const atMs = typeof v1Char.fatigue.at === "number" ? v1Char.fatigue.at : Date.parse(String(v1Char.fatigue.at || ""));
		const restedMin = Number.isFinite(atMs) && atMs > 0 ? Math.max(0, (Date.now() - atMs) / 60000) : 0;
		const mins = clamp(Number(v1Char.fatigue.minutes) - restedMin, 0, SP_STRAIN_CAP);
		const v1Genes = spExtractWarmGenes(v1Char?.genetics);
		const v1StamUpg = Number(skillsOut?.stamina?.upgrades ?? v1Char?.staminaUpgrades ?? 0);
		const v1Shape = spWarmShape(v1StamUpg, v1Genes);
		warmup = {
			bar: clamp(v1Shape.barAt(mins), 0, 1),
			level: spWarmthAt(mins, v1Shape.curve),
			minutes: mins,
			fatigue: spFatigueOf(mins),
			at: v1Char.fatigue.at || null,
			live: true,
		};
	}

	return {
		characterId: Number(me?.character_id ?? v1Char?.id ?? 0),
		name: me?.username || v1Char?.name || "",
		skills: skillsOut,
		warmup,
		genetics: v1Char?.genetics || null,
		rawMe: me || null,
		rawV1: v1Char || null,
		fetchedAt: Date.now(),
	};
}

async function fetchCharacterFullSnapshot(host, characterId, ruleset, force = false) {
	const rs = ruleset === "mania4k" ? "mania4k" : "mania7k";
	const cid = Number(characterId || 0);
	const key = `${cid || "me"}|${rs}`;
	const cacheHit = charApiCache.payload && Date.now() - charApiCache.at < 30000 && (
		charApiCache.key === key || (cid <= 0 && charApiCache.key.endsWith(`|${rs}`))
	);
	if (!force && cacheHit) {
		return charApiCache.payload;
	}

	let me = null;
	const api = host?.api || globalThis.ossIdle?.api;
	if (typeof api?.me === "function") {
		try {
			me = await api.me({ ruleset: rs });
		} catch {
			me = null;
		}
	}

	const effCid = cid > 0 ? cid : Number(me?.character_id || 0);
	let v1Char = null;
	if (effCid > 0) {
		// Note: fetchJsonSafe returns parsed JSON directly (or null on error)!
		const raw = await fetchJsonSafe(`${PUBLIC_API_BASE}/v1/characters/${effCid}?ruleset=${encodeURIComponent(rs)}`);
		if (raw && typeof raw === "object" && (raw.id || raw.accuracyLevel != null || raw.speedLevel != null)) {
			v1Char = raw;
		}
	}

	if (!me && !v1Char) {
		throw new Error("联网同步失败：host.api.me 与公开角色接口均未返回数据，请确认已登录并联网");
	}

	const normalized = normalizeLiveProfile(me, v1Char, rs);
	charApiCache.key = `${effCid || "me"}|${rs}`;
	charApiCache.at = Date.now();
	charApiCache.payload = normalized;
	return normalized;
}

// Lightweight on-demand Online Rank Estimator using public oss!idle /v1/ API (no OAuth 401!)
const rankCache = { key: "", at: 0, info: null };
const PUBLIC_API_BASE = "https://api.oss.idle.rhythmgamers.net";

function extractRankAndPpFromChar(obj, ruleset) {
	if (!obj || typeof obj !== "object") return { rank: 0, pp: 0, accuracy: 0, bestPpRank: 0, countryRank: 0 };
	const root = obj.character || obj.user || obj;
	const sub = root?.[ruleset] || root?.stats?.[ruleset] || root?.rulesets?.[ruleset] || root?.statistics || root?.profile || root;
	const rank = Number(
		root?.globalRank ?? root?.global_rank ?? sub?.globalRank ?? sub?.global_rank
		?? sub?.rank ?? sub?.pp_rank ?? root?.rank ?? 0,
	);
	const pp = Number(
		root?.pp ?? sub?.pp ?? root?.profile?.pp ?? sub?.performance ?? root?.performance ?? 0,
	);
	const accuracy = Number(root?.accuracy ?? sub?.accuracy ?? root?.profile?.accuracy ?? 0);
	const bestPpRank = Number(root?.highestRanks?.pp?.rank ?? 0);
	const countryRank = Number(root?.highestRanks?.country?.rank ?? 0);
	return {
		rank: Number.isFinite(rank) && rank > 0 ? Math.round(rank) : 0,
		pp: Number.isFinite(pp) && pp > 0 ? pp : 0,
		accuracy: Number.isFinite(accuracy) ? (accuracy <= 1.5 ? accuracy * 100 : accuracy) : 0,
		bestPpRank: Number.isFinite(bestPpRank) && bestPpRank > 0 ? Math.round(bestPpRank) : 0,
		countryRank: Number.isFinite(countryRank) && countryRank > 0 ? Math.round(countryRank) : 0,
	};
}

function extractRankingRows(resp, page, pageSize = 50) {
	const rawList = Array.isArray(resp)
		? resp
		: (resp?.ranking || resp?.rankings || resp?.entries || resp?.characters || resp?.leaderboard || resp?.rows || resp?.data || resp?.items || []);
	const effPageSize = rawList.length >= 20 ? rawList.length : pageSize;
	const out = [];
	rawList.forEach((item, i) => {
		const pp = Number(item?.pp ?? item?.stats?.pp ?? item?.profile?.pp ?? item?.performance ?? 0);
		const rank = Number(
			item?.globalRank ?? item?.global_rank ?? item?.rank ?? item?.position
			?? ((Math.max(1, page) - 1) * effPageSize + i + 1),
		);
		if (pp > 0 && rank > 0) out.push({ rank, pp, id: Number(item?.id ?? item?.characterId ?? item?.character?.id ?? 0) });
	});
	return out;
}

async function fetchJsonSafe(url, timeoutMs = 8000) {
	const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
	const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
	try {
		const r = await fetch(url, { headers: { Accept: "application/json" }, signal: ctrl?.signal });
		if (!r.ok) return null;
		return await r.json();
	} catch {
		return null;
	} finally {
		if (timer) clearTimeout(timer);
	}
}

async function fetchOnlineRankAnchor(host, characterId, ruleset) {
	const cacheKey = `${characterId}|${ruleset}`;
	if (rankCache.key === cacheKey && Date.now() - rankCache.at < 10 * 60 * 1000 && rankCache.info) {
		return rankCache.info;
	}
	if (!(characterId > 0)) throw new Error("当前为本地游客角色，无法查询全服排名");

	let prof = { rank: 0, pp: 0, accuracy: 0, bestPpRank: 0, countryRank: 0 };
	const rsEnc = encodeURIComponent(ruleset || "mania7k");

	// 1. Primary path: official public /v1/characters/:id/stats?ruleset=... (no OAuth 401!)
	const v1Stats = await fetchJsonSafe(`${PUBLIC_API_BASE}/v1/characters/${characterId}/stats?ruleset=${rsEnc}`);
	if (v1Stats) prof = extractRankAndPpFromChar(v1Stats, ruleset);

	// 2. Fallback to host.api if v1 didn't return rank
	const api = host?.api || globalThis.ossIdle?.api;
	if (!prof.rank && api) {
		try {
			if (typeof api.character === "function") {
				const cRes = await api.character(characterId, { ruleset });
				prof = extractRankAndPpFromChar(cRes, ruleset);
			}
		} catch { /* fallback */ }
		if (!prof.rank && typeof api.me === "function") {
			try {
				const mRes = await api.me({ ruleset });
				prof = extractRankAndPpFromChar(mRes, ruleset);
			} catch { /* ignore */ }
		}
	}
	if (!prof.rank || !prof.pp) {
		throw new Error("联网请求未返回排名数据，请检查网络连接或确认角色已同步至线上榜单");
	}

	// 3. Fetch nearby global leaderboard pages via official /v1/ranking/global/:page?ruleset=... (max 2 lightweight requests)
	const pageSize = 50;
	const myPage = Math.max(1, Math.ceil(prof.rank / pageSize));
	const pagesToFetch = myPage > 1 ? [myPage, myPage - 1] : [1];
	const ladder = [];

	for (const p of pagesToFetch) {
		const v1Board = await fetchJsonSafe(`${PUBLIC_API_BASE}/v1/ranking/global/${p}?ruleset=${rsEnc}`);
		if (v1Board) {
			const parsed = extractRankingRows(v1Board, p, pageSize);
			if (parsed.length) ladder.push(...parsed);
		}
	}
	if (!ladder.length && typeof api?.rankings === "function") {
		for (const p of pagesToFetch) {
			try {
				const r = await api.rankings("performance", { ruleset, page: p });
				ladder.push(...extractRankingRows(r, p, pageSize));
			} catch { /* skip */ }
		}
	}

	ladder.sort((a, b) => a.rank - b.rank);
	const dedup = [];
	const seenR = new Set();
	for (const x of ladder) {
		if (!seenR.has(x.rank)) { seenR.add(x.rank); dedup.push(x); }
	}

	const info = {
		onlineRank: prof.rank,
		onlinePp: prof.pp,
		onlineAcc: prof.accuracy,
		bestPpRank: prof.bestPpRank,
		countryRank: prof.countryRank,
		ladder: dedup,
		fetchedAt: Date.now(),
	};
	rankCache.key = cacheKey;
	rankCache.at = Date.now();
	rankCache.info = info;
	return info;
}

function estimateNewRank(rankInfo, deltaPp) {
	if (!rankInfo || !(rankInfo.onlineRank > 0) || !(rankInfo.onlinePp > 0)) return null;
	if (!(deltaPp > 0.05)) return { newRank: rankInfo.onlineRank, gain: 0, approx: false };
	const targetPp = rankInfo.onlinePp + deltaPp;
	const ladder = rankInfo.ladder || [];
	if (ladder.length >= 2) {
		// Exact lookup if targetPp falls inside the fetched nearby leaderboard pages
		const top = ladder[0];
		const bot = ladder[ladder.length - 1];
		if (targetPp <= top.pp && targetPp >= bot.pp) {
			let bestRank = rankInfo.onlineRank;
			for (const row of ladder) {
				if (targetPp >= row.pp) {
					bestRank = Math.min(bestRank, row.rank);
					break;
				}
			}
			const gain = Math.max(0, rankInfo.onlineRank - bestRank);
			return { newRank: bestRank, gain, approx: false };
		}
		// Beyond fetched top page: smooth log-rank extrapolation from fetched page slope
		const dPp = Math.max(1, top.pp - bot.pp);
		const dLogR = Math.log(Math.max(1, bot.rank)) - Math.log(Math.max(1, top.rank));
		const slope = clamp(dLogR / dPp, 0.00015, 0.015);
		const estRank = Math.max(1, Math.round(top.rank * Math.exp(-slope * Math.max(0, targetPp - top.pp))));
		return { newRank: Math.min(rankInfo.onlineRank, estRank), gain: Math.max(0, rankInfo.onlineRank - estRank), approx: true };
	}
	return null;
}

function sanitizePlaylistCode(raw) {
	let s = String(raw || "").trim().replace(/^["'`]+|["'`]+$/g, "").replace(/[\s\u200B-\u200D\uFEFF]+/g, "");
	if (!s) return "";
	let payload = s;
	if (s.toUpperCase().startsWith("SPPL1:")) {
		payload = s.slice(6);
	}
	// Normalize URL-safe Base64 and ensure valid 4-char padding
	payload = payload.replace(/-/g, "+").replace(/_/g, "/");
	const rem = payload.length % 4;
	if (rem === 2) payload += "==";
	else if (rem === 3) payload += "=";
	return `SPPL1:${payload}`;
}

function getSortedTop10(items, sortMode, dedupeMap = true, hideOutdated = true) {
	const base = hideOutdated ? items.filter((it) => !it.outdated) : items;
	const cmp =
		sortMode === "peak" ? (a, b) => b.peakXp - a.peakXp
		: sortMode === "xpm" ? (a, b) => b.medXpm - a.medXpm
		: (a, b) => b.medXp - a.medXp;
	const sorted = [...base].sort(cmp);
	if (!dedupeMap) return sorted.slice(0, 10);
	const seen = new Set();
	const out = [];
	for (const it of sorted) {
		if (seen.has(it.bid)) continue;
		seen.add(it.bid);
		out.push(it);
		if (out.length >= 10) break;
	}
	return out;
}

// ─── Stage 2 (v2.10.0): Speed-Gated Anti-Pushing & Anti-Cold Peak Playlist Generator ──
function buildOptimalSchedule(data, config) {
	const {
		targetSkills,
		hours = 12,
		keepPeakWarmup = true,
		minUniqueMaps = 10,
		maxPerMapNonImmune = 6,
		maxPerMapImmune = 10,
		maxPerMapMemory = 6,
		useMedian = true,
		gapSec = 6,
	} = config;

	const rateBounds = spUnlockedRateBounds(data);
	const chosenSkills = (targetSkills || []).filter((s) => data.skills.includes(s));
	if (!chosenSkills.length) {
		return {
			entries: [], totalSec: 0, expectedBySkill: {}, mapCount: 0, peakRatio: 1,
			coldRuns: 0, hotRuns: 0, startBar: 0.5, endBar: 0.5, minBar: 0.5, maxBar: 0.5,
			startMin: 0, endMin: 0, peakRange: [15, 180], hasWarmers: false, hasCoolers: false, targetSkills: [],
			rateBounds, rateLockedSkipped: 0,
		};
	}

	const budgetSec = Math.max(1800, Number(hours) * 3600);
	const durScale = Number(hours) > 12 ? (Number(hours) / 12) : 1;
	// Include +4s real client result-screen/load-time cooling margin so simulated Peak never over-promises vs live gameplay!
	const gapMin = Math.max(0.15, (Number(gapSec || 6) + 4) / 60);

	const hasAccTarget = chosenSkills.includes("accuracy");
	const hasFocusTarget = chosenSkills.includes("focus");
	const precisionSensitive = hasAccTarget || hasFocusTarget;
	const focusEffLv = spGetFocusEffLevel("mania7k", data.skillDetails);
	const focusDrift = focusEffLv != null ? spFocusDriftModel(focusEffLv) : null;
	// Official played.js class y: notes at t <= driftHoldMs have c=0 (zero Focus offset/strain -> 0 Focus XP!)
	const focusHoldSec = focusDrift ? focusDrift.driftHoldSec : 110;

	// Real player warm-up curve (stamina upgrades + warm genes)
	const warmGenes = data.warmProfile?.warmGenes || {};
	const staminaUpgrades = Number(data.warmProfile?.staminaUpgrades ?? data.skillDetails?.stamina?.upgrades ?? 0);
	const shape = data.warmProfile?.shape || spWarmShape(staminaUpgrades, warmGenes);
	const peakFrom = shape.peakFrom;
	const peakTo = shape.peakTo;
	const peakSpan = Math.max(10, peakTo - peakFrom);

	// Rebalanced Anti-Cold + Anti-Pushing Sweet Band inside [peakFrom, peakTo]:
	// Raised safeLo (+34% cushion above 40% Warming Up) & targetMin (~54% Peak) so long sessions never drift Cold!
	const safeLo = peakFrom + Math.min(40, peakSpan * (precisionSensitive ? 0.38 : 0.34));
	const safeHi = peakTo - Math.min(34, peakSpan * 0.24);
	const targetMin = peakFrom + peakSpan * 0.54;

	const learnedStrainMap = data.strainByKey instanceof Map ? data.strainByKey : new Map();
	const resolveStrain = (it, primarySkill) => {
		const rateNum = Math.round(Number(it.rate || 1) * 100) / 100;
		const sKey = `${Number(it.bid || 0)}|${rateNum}|${normalizeMods(it.rawMods ?? it.mods)}`;
		const measured = learnedStrainMap.get(sKey);
		if (typeof measured === "number" && Number.isFinite(measured)) {
			const spm = spHeatRatePerMin(measured, warmGenes);
			return {
				strainShare: measured,
				strainPerMin: spm,
				heatTag: spm >= 0.1 ? "实测升温" : spm <= -0.1 ? "实测降温" : "实测稳态",
				measured: true,
			};
		}
		if (typeof it.strainShare === "number" && Number.isFinite(it.strainShare)) {
			return {
				strainShare: it.strainShare,
				strainPerMin: Number(it.strainPerMin ?? 0),
				heatTag: it.heatTag || "微稳态",
				measured: false,
			};
		}
		const sm = estimateMapStrainModel({
			ruleset: "mania7k",
			rate: it.rate,
			effSr: it.effSr || 0,
			safeSr: data.passStats?.safeSr || 0,
			avgPp: it.avgPp,
			avgMiss: it.avgMiss,
			effDur: it.effDur,
			medGains: it.medGains || it.peakGains || null,
			primarySkill,
		});
		return { strainShare: sm.strainShare, strainPerMin: sm.strainPerMin, heatTag: sm.heatTag, measured: false };
	};

	// Specialized official-engine affinity weight for Accuracy (99.5% yt gate + HR x1.10 + Focus drift avoidance) & Focus (t > driftHoldSec + Bt 2..5m)
	const computeSkillMechMult = (sk, it) => {
		let m = it.tailDecaying ? 0.62 : 1.0;
		const dur = Number(it.effDur || 0);
		if (sk === "focus") {
			if (dur <= focusHoldSec + 10) m *= 0.22; // dangerously close to 0-XP driftHold floor on next level-up
			else if (dur <= focusHoldSec + 26) m *= 0.76;
			else {
				const activeFocusSec = dur - focusHoldSec;
				m *= clamp(1.04 + Math.min(150, activeFocusSec) / 420, 1.04, 1.38);
			}
			if (it.avgAcc >= 97.2) m *= 1.12;
			else if (it.avgAcc < 95.2) m *= 0.45; // official xt floor hits 0 near 95% at Focus Lv>=50
		} else if (sk === "accuracy") {
			// Official yt gate climbs to 99.5% floor at Acc Lv>=75: strongly prefer ultra-clean >=99.2% maps
			if (it.avgAcc >= 99.4) m *= 1.44;
			else if (it.avgAcc >= 98.8) m *= 1.28;
			else if (it.avgAcc >= 97.8) m *= 1.12;
			else if (it.avgAcc < 96.5) m *= 0.45;
			if (String(it.rawMods || "").includes("HR") && it.avgAcc >= 97.5) m *= 1.10; // official HR x1.10 on Accuracy
			// Avoid Focus-drift tail drops on long songs while Focus effLv < 108 (unless map still holds >=99.3% acc)
			if (focusDrift && focusDrift.driftFocus > 0.08 && dur > focusHoldSec + 12) {
				if (it.avgAcc < 99.3) m *= 0.72;
			} else if (dur >= 140) {
				m *= clamp(1 + (Math.min(260, dur) - 140) / 900, 1.0, 1.13);
			}
		}
		return m;
	};

	// Build candidate pool STRICTLY from tested, non-outdated, rate-unlocked, positive-XP Pass maps (plays >= 1)
	// Note: RT ("Right Thumb") is purely a 7K center-lane Layout mod and does NOT reduce Mindblock; deduct full 24h c24 plays!
	const pool = [];
	const seenKey = new Set();
	let c24TrimmedMaps = 0;
	let focusShortFiltered = 0;
	const rateLockedBids = new Set();
	for (const sk of chosenSkills) {
		const isImmune = data.immuneSet.has(sk);
		const allTested = (data.rankings[sk] || [])
			.filter((it) => it.plays >= 1 && !it.outdated && (useMedian ? it.medXp : it.peakXp) > 0);
		const rawCands = allTested
			.filter((it) => {
				if (!spIsRateUnlocked(it.rate, rateBounds)) {
					rateLockedBids.add(it.bid);
					return false;
				}
				return true;
			})
			.sort((a, b) => (useMedian ? b.medXpm * computeSkillMechMult(sk, b) - a.medXpm * computeSkillMechMult(sk, a) : b.peakXpm - a.peakXpm));
		const seenBid = new Set();
		const restedBackups = [];
		let addedForSk = 0;
		for (const it of rawCands) {
			if (seenBid.has(it.bid)) continue;
			if (sk === "focus" && it.effDur <= focusHoldSec + 6 && rawCands.length > 4) {
				focusShortFiltered++;
				continue;
			}
			seenBid.add(it.bid);
			rateLockedBids.delete(it.bid); // map has an unlocked tested rate, not skipped!
			const finalMods = normalizeMods(it.rawMods);
			const key = `${sk}|${it.bid}|${it.rate}|${finalMods}`;
			if (seenKey.has(key)) continue;

			const baseXp = useMedian ? it.medXp : it.peakXp;
			const baseCap = sk === "memory"
				? maxPerMapMemory
				: isImmune
					? maxPerMapImmune
					: maxPerMapNonImmune;
			// Mindblock is a rolling 24h window: NEVER multiply non-immune cap by durScale at 24h!
			const scaledCap = (isImmune || sk === "memory")
				? Math.max(1, Math.round(baseCap * durScale))
				: Math.max(1, baseCap);
			let cap = scaledCap;
			if (!isImmune && sk !== "memory") {
				const usedPenalty = Number(it.c24 || 0);
				if (usedPenalty > 0) c24TrimmedMaps++;
				cap = Math.max(0, scaledCap - usedPenalty);
				if (it.tailDecaying) cap = Math.min(cap, 2);
			}
			const st = resolveStrain(it, sk);
			const mechMult = computeSkillMechMult(sk, it);
			const candEntry = {
				skill: sk,
				isImmune,
				bid: it.bid,
				title: it.title,
				version: it.version,
				rate: it.rate,
				mods: finalMods,
				effDur: Math.max(20, it.effDur + gapSec),
				rawEffDur: it.effDur,
				effSr: it.effSr || 0,
				baseXp,
				mechMult,
				medGains: it.medGains || it.peakGains || {},
				avgAcc: it.avgAcc,
				avgMiss: it.avgMiss,
				avgPp: it.avgPp,
				strainShare: st.strainShare,
				strainPerMin: st.strainPerMin,
				heatDelta: it.heatDelta,
				heatTag: st.heatTag,
				c24: it.c24,
				mbLabel: it.mbLabel,
				cap,
				isHelper: false,
				helperSkill: sk,
			};
			if (cap <= 0) {
				restedBackups.push(candEntry);
				continue;
			}
			seenKey.add(key);
			pool.push(candEntry);
			addedForSk++;
			if (seenBid.size >= 75) break;
		}
		// Fallback if every single unlocked map of this skill was played heavily today: allow top 3 least-fatigued maps for 1 light run
		if (addedForSk === 0 && restedBackups.length > 0) {
			restedBackups.sort((a, b) => (a.c24 - b.c24) || (b.baseXp - a.baseXp));
			for (const fb of restedBackups.slice(0, 3)) {
				const key = `${sk}|${fb.bid}|${fb.rate}|${fb.mods}`;
				if (seenKey.has(key)) continue;
				seenKey.add(key);
				pool.push({ ...fb, cap: 1 });
			}
		}
	}
	const rateLockedSkipped = rateLockedBids.size;

	// Real Physical Warming Helpers & High-XP Cooling Helpers (strictly plays >= 1, !outdated, medXp > 0)
	let warmerCount = pool.filter((p) => p.strainPerMin >= 0.10).length;
	let coolerCount = pool.filter((p) => p.strainPerMin <= -0.10).length;

	if (keepPeakWarmup && pool.length) {
		// 1. High-XP Cooling Helpers: prefer Mindblock-immune LN/Memory first, then rested low-strain maps (strainPerMin <= -0.18)
		const coolSources = [["ln", data.rankings.ln || []], ["memory", data.rankings.memory || []], ["accuracy", data.rankings.accuracy || []], ["focus", data.rankings.focus || []], ["sv", data.rankings.sv || []]];
		const coolCandidates = [];
		for (const [srcSk, arr] of coolSources) {
			const srcImm = data.immuneSet.has(srcSk);
			for (const it of arr) {
				if (!(it.plays >= 1 && !it.outdated && it.medXp > 0)) continue;
				if (!spIsRateUnlocked(it.rate, rateBounds)) continue;
				if (!srcImm && Number(it.c24 || 0) >= maxPerMapNonImmune) continue;
				const st = resolveStrain(it, srcSk);
				if (st.strainPerMin <= -0.14) {
					coolCandidates.push({ srcSk, it, st, rankScore: it.medXpm * Math.min(1.6, Math.abs(st.strainPerMin) + 0.55) * (srcImm ? 1.3 : 0.85) });
				}
			}
		}
		coolCandidates.sort((a, b) => b.rankScore - a.rankScore);
		const seenCool = new Set();
		for (const { srcSk, it, st } of coolCandidates) {
			if (seenCool.has(it.bid)) continue;
			seenCool.add(it.bid);
			const isImm = data.immuneSet.has(srcSk);
			const finalMods = normalizeMods(it.rawMods);
			const remCoolCap = isImm
				? Math.max(2, Math.round(Math.max(12, maxPerMapImmune) * durScale))
				: Math.max(1, maxPerMapNonImmune - Number(it.c24 || 0));
			pool.push({
				skill: `降温(${SKILL_SHORT[srcSk]?.[0] || srcSk})`,
				isImmune: isImm,
				bid: it.bid,
				title: it.title,
				version: it.version,
				rate: it.rate,
				mods: finalMods,
				effDur: Math.max(20, it.effDur + gapSec),
				rawEffDur: it.effDur,
				effSr: it.effSr || 0,
				baseXp: it.medXp,
				mechMult: 1.0,
				medGains: it.medGains || it.peakGains || {},
				avgAcc: it.avgAcc,
				avgMiss: it.avgMiss,
				avgPp: it.avgPp,
				strainShare: st.strainShare,
				strainPerMin: st.strainPerMin,
				heatDelta: it.heatDelta,
				heatTag: "高XP降温",
				c24: it.c24,
				mbLabel: it.mbLabel,
				cap: remCoolCap,
				isHelper: true,
				helperType: "cool",
				helperSkill: srcSk,
			});
			coolerCount++;
			if (seenCool.size >= 14) break;
		}

		// 2. Real Physical Warming Helpers: genuinely positive physical strain (strainPerMin >= +0.14)
		// Prioritizes proven Speed / Jacks / Stamina / full-speed LN maps so cold hands CANNOT happen!
		const heatSources = [["speed", data.rankings.speed || []], ["jacks", data.rankings.jacks || []], ["stamina", data.rankings.stamina || []], ["ln", data.rankings.ln || []]];
		const heatCandidates = [];
		for (const [srcSk, arr] of heatSources) {
			for (const it of arr) {
				if (!(it.plays >= 1 && !it.outdated && it.medXp > 0)) continue;
				if (!spIsRateUnlocked(it.rate, rateBounds)) continue;
				const st = resolveStrain(it, srcSk);
				if (st.strainPerMin >= 0.14) {
					heatCandidates.push({
						srcSk,
						it,
						st,
						rankScore: st.strainPerMin * Math.pow(Math.max(1, it.medXpm), 0.35) * (st.measured ? 1.38 : 1.0),
					});
				}
			}
		}
		// Fallback if player has very high safeSr and few >=0.14 maps: take the top positive-strain tested maps
		if (heatCandidates.length < 4) {
			for (const [srcSk, arr] of heatSources) {
				for (const it of arr) {
					if (!(it.plays >= 1 && !it.outdated && it.medXp > 0)) continue;
					if (!spIsRateUnlocked(it.rate, rateBounds)) continue;
					const st = resolveStrain(it, srcSk);
					if (st.strainPerMin > 0.02) {
						heatCandidates.push({
							srcSk,
							it,
							st,
							rankScore: st.strainPerMin * 100 + Math.log10(Math.max(10, it.medXpm)),
						});
					}
				}
			}
		}
		heatCandidates.sort((a, b) => b.rankScore - a.rankScore);
		const seenHeat = new Set();
		for (const { srcSk, it, st } of heatCandidates) {
			if (seenHeat.has(it.bid)) continue;
			seenHeat.add(it.bid);
			pool.push({
				skill: `热身(${SKILL_SHORT[srcSk]?.[0] || srcSk})`,
				isImmune: data.immuneSet.has(srcSk),
				bid: it.bid,
				title: it.title,
				version: it.version,
				rate: it.rate,
				mods: normalizeMods(it.rawMods, false),
				effDur: Math.max(20, it.effDur + gapSec),
				rawEffDur: it.effDur,
				baseXp: it.medXp,
				medGains: it.medGains || it.peakGains || {},
				avgAcc: it.avgAcc,
				avgMiss: it.avgMiss,
				avgPp: it.avgPp,
				strainShare: st.strainShare,
				strainPerMin: st.strainPerMin,
				heatDelta: it.heatDelta,
				heatTag: "物理升温",
				c24: it.c24,
				mbLabel: it.mbLabel,
				cap: Math.max(4, Math.round(Math.max(14, maxPerMapImmune) * durScale)),
				isHelper: true,
				helperType: "heat",
				helperSkill: srcSk,
			});
			warmerCount++;
			if (seenHeat.size >= 16) break;
		}
	}

	if (!pool.length) {
		return {
			entries: [], totalSec: 0, expectedBySkill: {}, mapCount: 0, peakRatio: 1,
			coldRuns: 0, hotRuns: 0, startBar: 0.5, endBar: 0.5, minBar: 0.5, maxBar: 0.5,
			startMin: 0, endMin: 0, peakRange: [Math.round(peakFrom), Math.round(peakTo)],
			hasWarmers: false, hasCoolers: false, targetSkills: chosenSkills,
		};
	}

	const skillTimeSpent = Object.fromEntries(chosenSkills.map((s) => [s, 0]));
	const skillMaxXpm = {};
	for (const sk of chosenSkills) {
		const skItems = pool.filter((p) => !p.isHelper && p.skill === sk);
		skillMaxXpm[sk] = Math.max(1, ...skItems.map((p) => p.baseXp / (p.effDur / 60)));
	}

	const mapUses = new Map();
	const lastSlotByMap = new Map();
	const scheduled = [];
	const expectedBySkill = Object.fromEntries(chosenSkills.map((s) => [s, 0]));
	let totalSec = 0;

	// Start from live strained minutes if synced; otherwise start inside safe Peak belly
	const liveHasMin = Boolean(data.warmup?.live) && Number.isFinite(data.warmup?.minutes);
	let simMin = liveHasMin
		? clamp(Number(data.warmup.minutes), 0, SP_STRAIN_CAP)
		: clamp(Math.max(safeLo + 8, targetMin - 6), peakFrom + 4, safeHi);
	const startMin = simMin;
	const startBar = shape.barAt(simMin);
	let minBar = startBar;
	let maxBar = startBar;
	let peakSlots = 0;
	let coldRuns = 0;
	let hotRuns = 0;

	// Official 50-play & 24h rolling Mindblock queue (Credit: @/OxalicAcid)
	const planStartAt = Number(data.updatedAt || Date.now());
	const recentQueue = [];
	const recentFreqByBid = new Map();
	for (const rec of (data.recentPlayLog || []).slice(-50)) {
		const b = Number(rec?.bid || rec?.beatmapId || 0);
		const at = Number(rec?.playedAt || rec?.at || 0);
		if (b > 0 && at >= planStartAt - 86400000) {
			recentQueue.push({ bid: b, at });
			recentFreqByBid.set(b, (recentFreqByBid.get(b) || 0) + 1);
		}
	}
	const pushRecentPlay = (bid, simAtMs) => {
		recentQueue.push({ bid, at: simAtMs });
		recentFreqByBid.set(bid, (recentFreqByBid.get(bid) || 0) + 1);
		while (recentQueue.length > 50 || (recentQueue.length && recentQueue[0].at < simAtMs - 86400000)) {
			const old = recentQueue.shift();
			const rem = (recentFreqByBid.get(old.bid) || 1) - 1;
			if (rem <= 0) recentFreqByBid.delete(old.bid);
			else recentFreqByBid.set(old.bid, rem);
		}
	};

	function effectiveDecayForSkill(sk, item, priorUses, extraInSlot = 0) {
		if (sk === "memory") return Math.max(0.25, 1 - (priorUses + extraInSlot) * 0.12);
		if (data.immuneSet.has(sk)) return 1.0;
		// RT ("Right Thumb") does NOT mitigate Mindblock in 7K; use official cubic-bezier mindFactor over 50-play/24h window!
		const freq = (recentFreqByBid.get(item.bid) || 0) + extraInSlot;
		const effectiveCount = Math.max(freq, Number(item.c24 || 0) > 0 && !recentQueue.length ? Number(item.c24 || 0) + priorUses + extraInSlot : freq);
		return spMindFactor(effectiveCount);
	}

	function effectiveDecay(item, priorUses, extraInSlot = 0) {
		return effectiveDecayForSkill(item.isHelper ? item.helperSkill : item.skill, item, priorUses, extraInSlot);
	}

	// Phase-2 Anti-Loop Immune Co-Farm Pool: if non-immune maps hit their safe 24h Mindblock caps before filling target hours,
	// seamlessly fill remaining duration with Mindblock-immune 7K maps (prioritizing ones that also co-produce chosenSkills!)
	// so game queue looping NEVER re-burns exhausted Acc/Focus maps 4-5x overnight!
	let phase2Active = false;
	let paddedImmuneSec = 0;
	let paddedImmuneRuns = 0;
	const hasNonImmuneChosen = chosenSkills.some((s) => !data.immuneSet.has(s));
	const buildPhase2ImmuneCandidates = () => {
		const immSkills = ["ln", "speed", "jacks", "stamina", "memory"];
		const existingBids = new Set(pool.filter((p) => !p.isHelper && p.isImmune).map((p) => p.bid));
		const added = [];
		for (const isk of immSkills) {
			const arr = (data.rankings[isk] || [])
				.filter((it) => it.plays >= 1 && !it.outdated && it.medXp > 0 && spIsRateUnlocked(it.rate, rateBounds))
				.sort((a, b) => {
					const coA = chosenSkills.reduce((s, k) => s + Number(a.medGains?.[k] || 0), 0);
					const coB = chosenSkills.reduce((s, k) => s + Number(b.medGains?.[k] || 0), 0);
					return (coB * 3 + b.medXpm) - (coA * 3 + a.medXpm);
				});
			let cnt = 0;
			for (const it of arr) {
				if (existingBids.has(it.bid)) continue;
				existingBids.add(it.bid);
				const st = resolveStrain(it, isk);
				const coSum = chosenSkills.reduce((s, k) => s + Number(it.medGains?.[k] || 0), 0);
				added.push({
					skill: `稳态防刷(${SKILL_SHORT[isk]?.[0] || isk})`,
					isImmune: true,
					bid: it.bid,
					title: it.title,
					version: it.version,
					rate: it.rate,
					mods: normalizeMods(it.rawMods, false),
					effDur: Math.max(20, it.effDur + gapSec),
					rawEffDur: it.effDur,
					effSr: it.effSr || 0,
					baseXp: it.medXp,
					mechMult: coSum > 0 ? 1.22 : 1.0,
					medGains: it.medGains || it.peakGains || {},
					avgAcc: it.avgAcc,
					avgMiss: it.avgMiss,
					avgPp: it.avgPp,
					strainShare: st.strainShare,
					strainPerMin: st.strainPerMin,
					heatDelta: it.heatDelta,
					heatTag: st.heatTag,
					c24: it.c24,
					mbLabel: "免疫防刷",
					cap: Math.max(4, Math.round(Math.max(12, maxPerMapImmune) * durScale)),
					isHelper: true,
					helperType: "pad",
					helperSkill: isk,
				});
				if (++cnt >= 6) break;
			}
		}
		return added;
	};

	const MAX_NATIVE_ENTRIES = 110; // strictly under oss!idle native 120-entry cap
	let guard = 0;
	while (totalSec < budgetSec && scheduled.length < MAX_NATIVE_ENTRIES && guard < 1500) {
		guard++;
		const minTime = Math.min(...chosenSkills.map((s) => skillTimeSpent[s]));
		const uniqueSoFar = mapUses.size;

		// Symmetric Closed-Loop Peak Regime Flags: guard BOTH Cold (<40%) AND Pushing (>60%)!
		const isCold = keepPeakWarmup && simMin < peakFrom;
		const needWarm = keepPeakWarmup && simMin < safeLo;
		const driftWarm = keepPeakWarmup && simMin < safeLo + 10;
		const isOverHot = keepPeakWarmup && simMin > peakTo;
		const needCool = keepPeakWarmup && simMin > safeHi;
		const driftCool = keepPeakWarmup && simMin > safeHi - 10;

		// Last 14% of playlist: steer gently toward center band [safeLo+6, safeHi-6] so looping drifts neither Cold nor Pushing!
		const endLoopGuard = keepPeakWarmup && totalSec >= budgetSec * 0.86 && simMin < safeLo + 6;
		const endLoopCoolGuard = keepPeakWarmup && totalSec >= budgetSec * 0.86 && simMin > safeHi - 6;

		let best = null;
		let bestScore = -1;

		for (const item of pool) {
			const used = mapUses.get(item.bid) || 0;
			// Allow warming helpers to exceed cap ONLY if genuinely Cold/below safeLo so thermal recovery never stalls!
			if (used >= item.cap && !(item.helperType === "heat" && (isCold || needWarm))) continue;

			if (item.isHelper) {
				if (item.helperType === "cool" && !(isOverHot || needCool || driftCool || endLoopCoolGuard)) continue;
				if (item.helperType === "heat" && !(isCold || needWarm || driftWarm || endLoopGuard)) continue;
				if (item.helperType === "pad" && !phase2Active) continue;
			}

			const decay = effectiveDecay(item, used);
			const durMin = Math.max(0.25, item.rawEffDur / 60);
			// Conservative -0.04 strainShare margin on unmeasured non-heat maps prevents optimistic drift into Warming up / Cold
			const effSimStrain = (!item.measured && item.helperType !== "heat") ? clamp(item.strainShare - 0.04, 0, 1) : item.strainShare;
			const step = stepWarmupMinutes(simMin, effSimStrain, durMin, gapMin, shape, warmGenes);
			const settledMin = step.settledMin;
			const nextMin = step.nextMin;
			const dMin = step.deltaMin;

			// Helper base score rises symmetrically when approaching Cold OR Pushing guardrails
			const helperBase = item.helperType === "heat"
				? (isCold ? 1.35 : needWarm ? 1.15 : endLoopGuard ? 0.92 : 0.58)
				: item.helperType === "pad"
					? (0.78 * (item.mechMult || 1))
					: (isOverHot ? 1.45 : needCool ? 1.25 : endLoopCoolGuard ? 1.05 : 0.72);

			const normXpm = item.isHelper
				? helperBase * decay
				: (((item.baseXp * (item.mechMult || 1) * decay) / (item.effDur / 60)) / (skillMaxXpm[item.skill] || 1));

			// Dual-skill co-yield synergy bonus (e.g., Acc+Focus double-dipper maps)
			let coYieldMult = 1.0;
			if (!item.isHelper && chosenSkills.length > 1) {
				let coNormSum = 0;
				for (const oSk of chosenSkills) {
					if (oSk === item.skill) continue;
					const coBase = Number(item.medGains?.[oSk] || 0);
					if (coBase > 0) {
						const coDec = effectiveDecayForSkill(oSk, item, used);
						coNormSum += clamp(((coBase * coDec) / (item.effDur / 60)) / (skillMaxXpm[oSk] || 1), 0, 1.2);
					}
				}
				coYieldMult = 1 + Math.min(0.65, coNormSum * 0.55);
			}

			const balanceFactor = item.isHelper
				? 1.0
				: 1 / (1 + Math.max(0, (skillTimeSpent[item.skill] - minTime) / 1800) * 1.35);

			const lastIdx = lastSlotByMap.get(item.bid);
			const gap = lastIdx === undefined ? 99 : scheduled.length - lastIdx;
			let spacingFactor = 1.0;
			if (gap === 1) spacingFactor = item.isImmune && maxPerMapImmune >= 15 ? 0.16 : 0.05;
			else if (gap === 2) spacingFactor = item.isImmune && maxPerMapImmune >= 10 ? 0.60 : 0.30;
			else if (gap <= 4) spacingFactor = item.isImmune && maxPerMapImmune >= 10 ? 0.88 : 0.70;

			const immFocusBoost = item.isImmune && !item.isHelper
				? (1 + Math.max(0, maxPerMapImmune - 5) * 0.045 * Math.pow(clamp(normXpm, 0, 1), 2))
				: 1.0;
			const noveltyBoost = (used === 0 && uniqueSoFar < minUniqueMaps && !isCold && !isOverHot)
				? (item.isImmune && maxPerMapImmune >= 15 ? 1.15 : 1.60)
				: (item.isImmune ? (1 / (1 + used * 0.012)) * immFocusBoost : (1 / (1 + used * 0.12)));

			// Strained-Minutes Closed-Loop Peak Controller
			let warmupFactor = 1.0;
			if (keepPeakWarmup) {
				if (isCold) {
					// Emergency Cold/Warming recovery: strongly demand real positive physical strain!
					if (dMin > 0.35) warmupFactor = 4.5 + Math.min(3.5, dMin * 1.4);
					else if (dMin > 0) warmupFactor = 2.2;
					else warmupFactor = 0.008;
				} else if (needWarm || endLoopGuard) {
					// Inside Peak but below safeLo (or near loop end): proactively climb back to targetMin!
					if (dMin > 0.35) warmupFactor = 3.6 + Math.min(2.4, dMin * 1.0);
					else if (dMin > 0) warmupFactor = 2.1;
					else if (nextMin >= peakFrom + 4) warmupFactor = 0.18;
					else warmupFactor = 0.01;
				} else if (isOverHot) {
					// Pushing / Fatigued: strongly demand cooling!
					if (dMin < -0.30) warmupFactor = 5.0 + Math.min(3.2, Math.abs(dMin) * 1.4);
					else if (dMin < 0) warmupFactor = 2.6;
					else warmupFactor = 0.005;
				} else if (needCool || endLoopCoolGuard) {
					// Inside Peak but above safeHi (approaching 60% Pushing): proactively glide back down to center!
					if (dMin < -0.25) warmupFactor = 4.2 + Math.min(2.4, Math.abs(dMin) * 1.1);
					else if (dMin < 0) warmupFactor = 2.4;
					else if (nextMin <= peakTo - 12) warmupFactor = 0.14;
					else warmupFactor = 0.006;
				} else if (driftWarm) {
					// Approaching lower guardrail (safeLo + 10m): proactively pick warming/neutral maps BEFORE dipping toward Warming Up!
					if (dMin > 0.25) warmupFactor = 2.8;
					else if (dMin >= 0) warmupFactor = 1.65;
					else if (nextMin >= safeLo) warmupFactor = 0.55;
					else warmupFactor = 0.10;
				} else if (driftCool) {
					// Approaching upper guardrail: gently prefer cooling/neutral maps before ever touching safeHi
					if (dMin < 0) warmupFactor = 2.2;
					else if (nextMin <= safeHi) warmupFactor = 0.85;
					else warmupFactor = 0.12;
				} else {
					// Inside safe Peak belly [safeLo, safeHi]: full XP priority with gentle centering + mid-play settledMin<peakTo guard!
					if (nextMin < peakFrom) {
						warmupFactor = 0.01;
					} else if (settledMin >= peakTo || nextMin > peakTo - 8) {
						warmupFactor = 0.006;
					} else if (nextMin >= safeLo && nextMin <= safeHi && settledMin < peakTo - 4) {
						const distNorm = Math.abs(nextMin - targetMin) / Math.max(12, peakSpan * 0.5);
						warmupFactor = 1.85 - distNorm * 0.45; // 1.40 .. 1.85 inside safe belly
					} else if (nextMin >= peakFrom && nextMin <= peakTo - 8) {
						warmupFactor = 0.88;
					} else {
						warmupFactor = 0.08;
					}
				}
			}

			const score = normXpm * coYieldMult * balanceFactor * spacingFactor * noveltyBoost * warmupFactor;
			if (score > bestScore) {
				bestScore = score;
				best = { item, decay };
			}
		}

		if (!best) {
			if (!phase2Active && hasNonImmuneChosen && totalSec < budgetSec * 0.85 && scheduled.length < MAX_NATIVE_ENTRIES - 1) {
				const padItems = buildPhase2ImmuneCandidates();
				if (padItems.length) {
					pool.push(...padItems);
					phase2Active = true;
					continue;
				}
			}
			break;
		}
		const { item } = best;
		const usedBefore = mapUses.get(item.bid) || 0;

		// Smart duration-aware repeat scaling (fixes 4h/8h > 12h/24h inversion & 110-slot early truncation):
		// - Non-immune 1st plays (usedBefore===0) & Accuracy stay at rep=1 to maximize 100% fresh Mindblock yield
		// - Heat/Cool helpers stay lean (<=2) so they nudge Warm-up without hogging target budget
		// - Immune primaries & Phase-2 immune co-farm scale cleanly so 12h/24h fill full budget within 110 native slots
		const slotsLeft = Math.max(1, MAX_NATIVE_ENTRIES - scheduled.length);
		const secLeft = Math.max(0, budgetSec - totalSec);
		const targetSlotSec = secLeft / slotsLeft;
		let maxSlotRep;
		if (item.isHelper && (item.helperType === "heat" || item.helperType === "cool")) {
			maxSlotRep = 2;
		} else if (!item.isImmune) {
			const isAccPrimary = !item.isHelper && item.skill === "accuracy";
			if (isAccPrimary || (usedBefore === 0 && slotsLeft > 14)) {
				maxSlotRep = 1;
			} else {
				maxSlotRep = targetSlotSec > item.effDur * 1.55 || slotsLeft <= 14 ? 2 : 1;
			}
		} else {
			maxSlotRep = hours >= 20 ? 10 : hours >= 11 ? 5 : 3;
		}
		let rep = Math.max(1, Math.min(maxSlotRep, Math.round(targetSlotSec / Math.max(30, item.effDur))));
		const remCap = Math.max(1, item.cap - usedBefore);
		rep = Math.min(rep, remCap);
		if (!item.isImmune) rep = Math.min(rep, 2);
		while (rep > 1 && totalSec + item.effDur * rep > budgetSec + item.effDur * 0.5) rep--;

		// Multi-Repeat Strained-Minutes Lookahead Guard: never let a repeat block breach Cold OR Pushing (<60%)!
		if (keepPeakWarmup && rep > 1) {
			const durMin = Math.max(0.25, item.rawEffDur / 60);
			const upperWall = Math.min(peakTo - 12, safeHi + 4);
			while (rep > 1) {
				let probeMin = simMin;
				let safe = true;
				for (let r = 0; r < rep; r++) {
					const stProbe = stepWarmupMinutes(probeMin, item.strainShare, durMin, gapMin, shape, warmGenes);
					probeMin = stProbe.nextMin;
					if (simMin >= peakFrom && probeMin < Math.max(peakFrom + 6, safeLo - 6)) { safe = false; break; }
					if (simMin <= peakTo && (stProbe.settledMin >= peakTo || probeMin > upperWall)) { safe = false; break; }
					// Stop repeating helpers as soon as we return comfortably toward center targetMin!
					if (item.isHelper && item.helperType === "heat" && probeMin >= Math.min(targetMin, safeLo + 12) && r >= 1) { safe = false; break; }
					if (item.isHelper && item.helperType === "cool" && probeMin <= Math.max(targetMin, safeHi - 12) && r >= 1) { safe = false; break; }
				}
				if (safe) break;
				rep--;
			}
		}

		let expXp = 0;
		let decaySum = 0;
		const slotStartMin = simMin;
		const durMin = Math.max(0.25, item.rawEffDur / 60);
		const slotPrimarySk = item.isHelper ? item.helperSkill : item.skill;
		const safeSrRef = Number(data.passStats?.safeSr || 0);
		const itemSrRatio = (item.effSr > 0 && safeSrRef > 0) ? (item.effSr / safeSrRef) : clamp(item.strainShare + 0.35, 0.45, 1.05);
		for (let rIdx = 0; rIdx < rep; rIdx++) {
			const dStep = effectiveDecay(item, usedBefore + rIdx);
			const primaryTh = spEffectiveThermalXpMult({
				ruleset: data.ruleset,
				skill: slotPrimarySk,
				minutes: simMin,
				shape,
				strainShare: item.strainShare,
				srRatio: itemSrRatio,
				playLevel: Number(data.skillDetails?.[slotPrimarySk]?.level || 100),
			});
			expXp += item.baseXp * dStep * primaryTh.xpMult;
			decaySum += dStep * primaryTh.xpMult;

			// Co-produced XP accounting across ALL selected target skills with real Fatigue/Cold scaling!
			for (const sk of chosenSkills) {
				const skTh = sk === slotPrimarySk
					? primaryTh
					: spEffectiveThermalXpMult({
							ruleset: data.ruleset,
							skill: sk,
							minutes: simMin,
							shape,
							strainShare: item.strainShare,
							srRatio: itemSrRatio,
							playLevel: Number(data.skillDetails?.[sk]?.level || 100),
						});
				if (!item.isHelper && sk === item.skill) {
					expectedBySkill[sk] += item.baseXp * dStep * skTh.xpMult;
				} else if (item.isHelper && sk === item.helperSkill) {
					expectedBySkill[sk] += item.baseXp * dStep * skTh.xpMult;
				} else {
					const coBase = Number(item.medGains?.[sk] || 0);
					if (coBase > 0) {
						expectedBySkill[sk] += coBase * effectiveDecayForSkill(sk, item, usedBefore + rIdx) * skTh.xpMult;
					}
				}
			}

			pushRecentPlay(item.bid, planStartAt + (totalSec + item.effDur * (rIdx + 1)) * 1000);
			const step = stepWarmupMinutes(simMin, item.strainShare, durMin, gapMin, shape, warmGenes);
			simMin = step.nextMin;
			const settledBar = shape.barAt(step.settledMin);
			const curBar = shape.barAt(simMin);
			if (curBar < minBar) minBar = curBar;
			if (Math.max(curBar, settledBar) > maxBar) maxBar = Math.max(curBar, settledBar);
			if (simMin >= peakFrom && step.settledMin < peakTo) peakSlots++;
			else if (simMin < peakFrom) coldRuns++;
			else hotRuns++;
		}
		const avgDecay = decaySum / rep;
		const slotDur = item.effDur * rep;
		const slotDeltaMin = simMin - slotStartMin;
		const simBar = shape.barAt(simMin);

		scheduled.push({
			bid: item.bid,
			title: item.title,
			version: item.version,
			skill: item.skill,
			rate: item.rate,
			mods: item.mods,
			repeat: rep,
			effDur: item.rawEffDur,
			totalDur: slotDur,
			expXp,
			decay: avgDecay,
			avgAcc: item.avgAcc,
			mbLabel: item.mbLabel,
			simBar,
			simMin,
			deltaMin: slotDeltaMin,
			strainShare: item.strainShare,
			heatTag: item.heatTag,
		});
		totalSec += slotDur;
		if (item.helperType === "pad") {
			paddedImmuneSec += slotDur;
			paddedImmuneRuns += rep;
		}
		if (!item.isHelper) {
			skillTimeSpent[item.skill] += slotDur;
		} else if (item.helperSkill && !chosenSkills.includes(item.helperSkill)) {
			expectedBySkill[item.helperSkill] = (expectedBySkill[item.helperSkill] || 0) + expXp;
		}
		mapUses.set(item.bid, usedBefore + rep);
		lastSlotByMap.set(item.bid, scheduled.length - 1);
	}

	// 24h multi-lap seam verification (Credit: @/OxalicAcid): if looping drifts out of Peak, trim tail to a closed-loop seam
	const inspectLoop24h = (seq, len = seq.length) => {
		let lMin = startMin;
		let elapsed = 0;
		let entered = lMin >= peakFrom && lMin < peakTo;
		for (let i = 0; len > 0 && elapsed < 86400 && i < 20000; i++) {
			const e = seq[i % len];
			const rCnt = Math.max(1, e.repeat || 1);
			const dMin = Math.max(0.25, Number(e.effDur || 120) / 60);
			for (let r = 0; r < rCnt; r++) {
				const st = stepWarmupMinutes(lMin, e.strainShare ?? 0.44, dMin, gapMin, shape, warmGenes);
				if (entered && (st.settledMin >= peakTo || st.nextMin < peakFrom)) return { ok: false, exitSec: elapsed };
				entered ||= st.nextMin >= peakFrom && st.nextMin < peakTo;
				lMin = st.nextMin;
				elapsed += Math.max(20, Number(e.effDur || 120) + gapSec);
				if (elapsed >= 86400) break;
			}
		}
		return { ok: true, exitSec: null };
	};
	let loopTrimmed = 0;
	if (keepPeakWarmup && scheduled.length > 4 && startMin >= peakFrom && startMin < peakTo && !inspectLoop24h(scheduled).ok) {
		const floorSec = totalSec * 0.84;
		let curSec = totalSec;
		for (let cut = scheduled.length - 1; cut >= 4; cut--) {
			curSec -= scheduled[cut].totalDur || 0;
			if (curSec < floorSec) break;
			if (inspectLoop24h(scheduled, cut).ok) {
				loopTrimmed = scheduled.length - cut;
				scheduled.length = cut;
				totalSec = curSec;
				simMin = scheduled[scheduled.length - 1]?.simMin ?? simMin;
				break;
			}
		}
	}

	const endMin = simMin;
	const endBar = shape.barAt(endMin);
	const totalRuns = scheduled.reduce((s, e) => s + (e.repeat || 1), 0);
	return {
		entries: scheduled,
		coldRuns,
		hotRuns,
		startBar,
		endBar,
		minBar,
		maxBar,
		startMin,
		endMin,
		peakRange: [Math.round(peakFrom), Math.round(peakTo)],
		hasWarmers: warmerCount > 0,
		hasCoolers: coolerCount > 0,
		targetSkills: chosenSkills,
		totalSec,
		totalRuns,
		expectedBySkill,
		mapCount: new Set(scheduled.map((e) => e.bid)).size,
		peakRatio: totalRuns ? peakSlots / totalRuns : 1,
		focusHoldSec: Math.round(focusHoldSec),
		c24TrimmedMaps,
		focusShortFiltered,
		paddedImmuneSec,
		paddedImmuneRuns,
		loopTrimmed,
		learnedStrainCount: learnedStrainMap.size,
		rateBounds,
		rateLockedSkipped,
	};
}

// ─── Whole-Playlist Pass/Fail & Final Accuracy Predictor (with Warm-up / Fatigue fR Debuff) ──
function evaluatePlaylistPassFail(playlist, passStats, livePred, thermalCtx = null) {
	if (!playlist || !Array.isArray(playlist.entries)) {
		return { rows: [], counts: { pass: 0, risk: 0, fluke: 0, fail: 0, unknown: 0 }, avgPredAcc: null, thermalTrace: null };
	}
	const { comboPassStats, mapRateHistory } = passStats || {};
	const empCaps = calibratePhysicalCaps(passStats);
	const counts = { pass: 0, risk: 0, fluke: 0, fail: 0, unknown: 0 };
	let accSum = 0;
	let accCnt = 0;
	const thermalTrace = thermalCtx?.shape ? simulatePlaylistThermalTrace(playlist.entries, thermalCtx, 3) : null;
	const physList = SP_PHYSICAL_SKILLS[thermalCtx?.ruleset || "mania7k"] || SP_PHYSICAL_SKILLS.mania7k;

	const rows = playlist.entries.map((e, idx) => {
		const bid = Number(e.bid);
		const rate = Math.round(Number(e.rate || 1) * 100) / 100;
		const mods = normalizeMods(e.mods || "", false);
		const repeat = Math.max(1, Number(e.repeat || 1));
		const meta = metaCache.get(bid);
		const title = meta?.title || `Beatmap #${bid}`;
		const version = meta?.version || "";
		const sr = Number(meta?.sr || 0);
		const feat = buildFeatureVec({
			sr,
			dur: meta?.dur,
			bpm: meta?.bpm,
			objects: meta?.objects,
			lnRatio: meta?.lnRatio,
			rate,
			mods,
		});
		const effSr = feat.effSr;

		// Apply official fR play-strength debuff to physical charSkills if this slot runs Cold or Fatigued!
		const slotTh = thermalTrace?.perEntry?.[idx] || null;
		const slotStrength = slotTh ? slotTh.avgStrength : 1.0;
		const slotFatXp = slotTh ? slotTh.avgFatXpKept : 1.0;
		const thermalDemanding = Boolean(slotTh && slotStrength < 0.94 && (slotTh.srRatio >= 0.76 || slotTh.strainShare >= 0.44));
		const entryEffSec = Number(e.effSec || 0) || Math.max(20, (normalizeDurSec(meta?.dur || 0) || 150) / Math.max(0.5, rate));
		const focusDrift = thermalCtx?.focusDrift || null;
		const driftEval = focusDrift ? focusDrift.evalDuration(entryEffSec) : { hasRisk: false, accDrop: 0, passDropPct: 0 };
		let effCharSkills = passStats?.charSkills;
		if (thermalDemanding && effCharSkills) {
			const lvScale = 0.72 + 0.28 * slotStrength; // smooth equivalent playLevel drop from fR XP scaling
			effCharSkills = { ...effCharSkills };
			for (const pSk of physList) {
				if (effCharSkills[pSk] > 0) effCharSkills[pSk] = effCharSkills[pSk] * lvScale;
			}
		}

		// Precompute self-calibrated real .osu HP-Bar simulation & 6D Acc baseline
		const chart = chartCache.get(bid) || null;
		const simPred = chart ? simulateChartPass(chart, rate, mods, effCharSkills, empCaps) : null;
		const physPred = effSr > 0 ? predictPassAndAcc6D(feat, mods, passStats) : null;
		const driftNote = driftEval.hasRisk ? ` · 长曲漂移(>${fmtTime(focusDrift.driftHoldSec)})` : "";
		const rateLockNote = thermalCtx?.rateBounds?.restricted && !spIsRateUnlocked(rate, thermalCtx.rateBounds)
			? ` · ⚠️倍速未解锁(当前${thermalCtx.rateBounds.minRate.toFixed(2)}x–${thermalCtx.rateBounds.maxRate.toFixed(2)}x)`
			: "";
		const thNote = (thermalDemanding
			? (slotFatXp < 0.98
				? ` · 疲劳发挥${Math.round(slotStrength * 100)}%/物理XP×${Math.round(slotFatXp * 100)}%`
				: ` · 冷手发挥${Math.round(slotStrength * 100)}%`)
			: "") + driftNote + rateLockNote;

		let status = "unknown";
		let verdict = "暂无实测数据";
		let reason = "未打过且未解析 .osu 谱面";
		let passRatePct = null;
		let predAcc = physPred?.predAcc ?? null;
		let accStd = physPred?.accStd ?? null;
		let isLive = false;
		const chartSummary = chart
			? `峰${(chart.peakNps1s * rate).toFixed(1)}NPS · 纵连${Math.round(chart.jackRatio * 100)}% · 3K+${Math.round(chart.chord3Pct * 100)}% · LN${chart.maxSimulHold}押 · HP${(mods.includes("HR") ? Math.min(10, chart.hp * 1.4) : mods.includes("EZ") ? chart.hp * 0.5 : chart.hp).toFixed(1)}`
			: "";

		// Tier 1: Live server exact prediction for currently playing song
		if (livePred && livePred.bid === bid && Math.abs(livePred.rate - rate) < 0.02) {
			isLive = true;
			if (livePred.status === "pass") {
				status = "pass";
				verdict = "实况必过";
				reason = `当前正在挂 (${fmtTime(livePred.plannedSec)})${thNote}`;
				passRatePct = 100;
			} else if (livePred.status === "fail") {
				status = "fail";
				verdict = `实况必炸 @ ${fmtTime(livePred.plannedSec)}`;
				reason = `预计撑到 ${livePred.pct}% 处 Fail${thNote}`;
				passRatePct = 0;
			}
		}

		// Tier 2: Exact (bid, rate, mods) history with Bayesian Fluke-Pass Guard + fR Thermal Penalty!
		const exactSt = comboPassStats?.get(`${bid}|${rate}|${mods}`);
		if (exactSt && exactSt.count > 0) {
			const recAccs = exactSt.recentAccs?.length ? exactSt.recentAccs : [exactSt.accSum / exactSt.count];
			const meanAcc = recAccs.reduce((a, b) => a + b, 0) / recAccs.length;
			const avgMiss = exactSt.missSum / exactSt.count;
			const stdAcc = Math.sqrt(recAccs.reduce((a, b) => a + Math.pow(b - meanAcc, 2), 0) / recAccs.length);
			const thAccDrop = thermalDemanding ? clamp((0.94 - slotStrength) * 3.8, 0, 3.2) : 0;
			predAcc = clamp(meanAcc - thAccDrop, 50, 100);
			accStd = clamp(stdAcc, 0.2, 4.0);

			if (status === "unknown") {
				if (mods.includes("NF")) {
					status = "pass";
					verdict = "NF 保底必过";
					reason = `已开启 NF · 历史均准 ${meanAcc.toFixed(2)}%${thNote}`;
					passRatePct = 100;
				} else {
					const rawPr = exactSt.pass / exactSt.count;
					const recPr = exactSt.recent.filter(Boolean).length / exactSt.recent.length;
					const obsPr = rawPr * 0.45 + recPr * 0.55;
					const priorPr = simPred ? simPred.passRatePct / 100 : (physPred?.passRatePct != null ? physPred.passRatePct / 100 : 0.75);
					const scrapedPenalty = (exactSt.count <= 4 && (avgMiss >= 45 || meanAcc < 90.5)) ? 0.22 : (exactSt.count <= 2 && (avgMiss >= 30 || meanAcc < 92.5)) ? 0.10 : 0;
					const thermalPenalty = thermalDemanding ? clamp((0.94 - slotStrength) * 0.36, 0, 0.28) : 0;
					const priorW = exactSt.count >= 6 ? 1.2 : 2.8;
					const postPr = clamp(((obsPr * exactSt.count + priorPr * priorW) / (exactSt.count + priorW)) - scrapedPenalty - thermalPenalty, 0.02, 0.99);
					passRatePct = Math.round(postPr * 100);

					if (postPr >= 0.88) {
						status = "pass";
						verdict = "实测稳过";
						reason = `实测 ${exactSt.pass}/${exactSt.count} 过 · 均准 ${meanAcc.toFixed(1)}% · 均${avgMiss.toFixed(0)}m${thNote}`;
					} else if (postPr >= 0.65) {
						status = "risk";
						verdict = "偏危/不稳定";
						reason = `实测 ${exactSt.pass}/${exactSt.count} 过 · 均准 ${meanAcc.toFixed(1)}% · 均${avgMiss.toFixed(0)}m${scrapedPenalty > 0 ? " (样本少/险过)" : ""}${thNote}`;
					} else if (postPr >= 0.35) {
						status = "fluke";
						verdict = "偶发混过 (多数难过)";
						reason = `实测 ${exactSt.pass}/${exactSt.count} 过 · 均${avgMiss.toFixed(0)}m · 仅少数能混过${thNote}`;
					} else {
						status = "fail";
						verdict = "高危易炸";
						reason = `实测仅 ${exactSt.pass}/${exactSt.count} 过 · 均${avgMiss.toFixed(0)}m${thNote}`;
					}
				}
			}
		}

		// Tier 3: Cross-rate same-map history (only trusts reliable >=2 passes, never a single fluke!)
		const thAccDropAny = (thermalDemanding ? clamp((0.94 - slotStrength) * 3.8, 0, 3.2) : 0) + (driftEval.hasRisk ? driftEval.accDrop : 0);
		const thermalPenaltyAny = (thermalDemanding ? clamp((0.94 - slotStrength) * 0.36, 0, 0.28) : 0) + (driftEval.hasRisk ? driftEval.passDropPct / 100 : 0);
		if (status === "unknown" && mapRateHistory) {
			const mh = mapRateHistory.get(bid) || [];
			if (mh.length) {
				const closest = [...mh].sort((a, b) => Math.abs(a.rate - rate) - Math.abs(b.rate - rate))[0];
				if (closest?.acc > 0) {
					const rateDelta = rate - closest.rate;
					const transferred = clamp(closest.acc - rateDelta * 4.2 - (mods.includes("HR") && !closest.mods.includes("HR") ? 1.1 : 0) - thAccDropAny, 60, 99.8);
					predAcc = predAcc != null ? clamp(predAcc * 0.35 + transferred * 0.65, 50, 100) : transferred;
					accStd = 1.1;
				}
				const cleanFasterPasses = mh.filter((x) => x.passed && x.acc >= 93 && x.rate >= rate - 0.02);
				const slowerFails = mh.filter((x) => !x.passed && x.rate <= rate + 0.02);
				if (mods.includes("NF")) {
					status = "pass";
					verdict = "NF 保底必过";
					reason = `已开启 No Fail${thNote}`;
					passRatePct = 100;
				} else if (cleanFasterPasses.length >= 2 && !slowerFails.length && !mods.includes("SD") && !mods.includes("PF") && !mods.includes("JT")) {
					const bestR = Math.max(...cleanFasterPasses.map((x) => x.rate));
					const adjPct = Math.round(clamp(0.93 - thermalPenaltyAny, 0.05, 0.99) * 100);
					passRatePct = adjPct;
					status = adjPct >= 88 ? "pass" : adjPct >= 65 ? "risk" : adjPct >= 35 ? "fluke" : "fail";
					verdict = adjPct >= 88 ? "推算稳过" : adjPct >= 65 ? "推算偏危 (受热身影响)" : "推算存疑";
					reason = `同图更高倍速 (${bestR.toFixed(2)}x) 多次稳过${thNote}`;
				} else if (slowerFails.length >= 2 && !cleanFasterPasses.length) {
					const minR = Math.min(...slowerFails.map((x) => x.rate));
					status = "fail";
					verdict = "推算易炸";
					reason = `同图更低倍速 (${minR.toFixed(2)}x) 多次 Fail${thNote}`;
					passRatePct = 15;
				}
			}
		}

		// Tier 4: Self-Calibrated Real .osu Chart Physics Time-Series HP-Bar Simulation & 6D Fallback
		if (status === "unknown" && simPred) {
			status = simPred.status;
			verdict = simPred.verdict;
			reason = `${simPred.reason}${thNote}`;
			passRatePct = simPred.passRatePct;
			if (predAcc != null && thAccDropAny > 0) predAcc = clamp(predAcc - thAccDropAny, 50, 100);
		} else if (status === "unknown" && physPred) {
			const adjPct = mods.includes("NF") ? 100 : Math.round(clamp((physPred.passRatePct / 100) - thermalPenaltyAny, 0.02, 0.99) * 100);
			passRatePct = adjPct;
			status = adjPct >= 88 ? "pass" : adjPct >= 65 ? "risk" : adjPct >= 35 ? "fluke" : "fail";
			verdict = adjPct >= 88 ? physPred.verdict : adjPct >= 65 ? "偏危/不稳定" : adjPct >= 35 ? "偶发混过" : "高危易炸";
			reason = `${physPred.reason}${thNote}`;
			if (predAcc != null && thAccDropAny > 0) predAcc = clamp(predAcc - thAccDropAny, 50, 100);
		} else if (status === "unknown") {
			// Ensure every row still carries a reasonable estimated Pass % even before .osu or SR metadata arrives
			const safeLine = Number(passStats?.safeSr || 6.5);
			const baseEst = mods.includes("NF")
				? 100
				: effSr > 0
					? clamp(Math.round(92 - Math.max(0, effSr - safeLine) * 26), 15, 95)
					: (rate <= 0.85 ? 86 : rate >= 1.25 ? 58 : 74);
			const estPct = mods.includes("NF") ? 100 : clamp(Math.round(baseEst - thermalPenaltyAny * 100), 5, 98);
			passRatePct = estPct;
			status = estPct >= 88 ? "pass" : estPct >= 65 ? "risk" : estPct >= 35 ? "fluke" : "fail";
			verdict = estPct >= 88 ? "初估稳过" : estPct >= 65 ? "待建模·偏危" : estPct >= 35 ? "待建模·存疑" : "待建模·高危";
			reason = `缺少历史与星数，按倍速保守初估（后台建模后自动精确化）${thNote}`;
		}

		if (passRatePct == null) {
			passRatePct = status === "pass" ? 92 : status === "risk" ? 72 : status === "fluke" ? 48 : status === "fail" ? 20 : 75;
		}

		if (predAcc != null) {
			accSum += predAcc;
			accCnt++;
		}
		counts[status]++;
		return {
			idx: idx + 1, bid, title, version, rate, mods: mods || "NM", repeat,
			effSr, status, verdict, reason, passRatePct, predAcc, accStd,
			predGrade: accToGrade(predAcc), isLive, hasChart: !!chart, chartSummary,
			minHp: simPred?.minHp ?? null,
		};
	});

	return { rows, counts, avgPredAcc: accCnt ? accSum / accCnt : null, thermalTrace };
}

// ─── CSV Exporter ───────────────────────────────────────────────────────────
function exportCsv(data, sortMode) {
	const header = [
		"Skill", "Rank", "BeatmapID", "Title", "Difficulty",
		"Rate", "Mods", "Plays", "RecentMedianXP", "PeakXP",
		"MedianXP_PerMin", "EffLengthSec", "AvgAcc%", "AvgMiss",
		"WarmupEffect", "Mindblock24h", "CliffWarning", "Outdated", "OtherGains",
	];
	const lines = [header.map(csvCell).join(",")];
	for (const sk of data.skills) {
		const rows = getSortedTop10(data.rankings[sk] || [], sortMode, true, true);
		rows.forEach((it, idx) => {
			lines.push([
				sk, idx + 1, it.bid, it.title, it.version,
				`${it.rate.toFixed(2)}x`, it.mods, it.plays,
				Math.round(it.medXp), Math.round(it.peakXp), Math.round(it.medXpm),
				Math.round(it.effDur), it.avgAcc.toFixed(2), it.avgMiss.toFixed(1),
				it.heatTag, it.mbLabel, it.cliffWarn ? "YES" : "NO", it.outdated ? "YES" : "NO", it.others,
			].map(csvCell).join(","));
		});
	}
	const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = `skillpilot_${data.ruleset}_top10_${new Date().toISOString().slice(0, 10)}.csv`;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ─── Shadow DOM Styles (v2.0.0 Native oss!idle Obsidian-Rose Tactical Console) ─
const CSS = `
:host { all: initial; }
*, *::before, *::after { box-sizing: border-box; }
::selection { background: rgb(56 232 214 / 28%); color: #fff; }
::-webkit-scrollbar { width: 5px; height: 5px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: rgb(170 198 230 / 16%); border-radius: 999px; }
::-webkit-scrollbar-thumb:hover { background: rgb(56 232 214 / 42%); }

.root {
	--bg-canvas: #11161f;
	--bg-rail: #161c27;
	--bg-elev: #1c2432;
	--bg-ctrl: #232d3e;
	--bg-hover: #2b374b;
	--line: rgb(186 208 236 / 9%);
	--line-strong: rgb(186 208 236 / 17%);
	--fg-1: #dce4ee;
	--fg-2: #9aa8bc;
	--fg-3: #6e7f96;
	--ice: #4cc9be;
	--ice-soft: rgb(76 201 190 / 12%);
	--ice-line: rgb(76 201 190 / 38%);
	--rose: #4cc9be;
	--rose-soft: rgb(76 201 190 / 12%);
	--gold: #e5a445;
	--gold-soft: rgb(229 164 69 / 14%);
	--mint: #45bf99;
	--mint-soft: rgb(69 191 153 / 14%);
	--cyan: #5d94e8;
	--cyan-soft: rgb(93 148 232 / 14%);
	--danger: #e06666;
	--warn: #e28d48;
	--mono: "Bahnschrift", "JetBrains Mono", "Cascadia Mono", ui-monospace, Consolas, monospace;
	position: absolute; inset: 0;
	font: 12.5px/1.45 "Segoe UI", system-ui, -apple-system, "Microsoft YaHei", sans-serif;
	color: var(--fg-1); -webkit-font-smoothing: antialiased;
}

.backdrop {
	position: absolute; inset: 0;
	background: rgb(4 6 10 / 76%);
	backdrop-filter: blur(7px);
	pointer-events: auto;
}

/* CHRONO-7 Top-Bar 4-Deck Flight Shell */
.panel {
	position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
	width: min(1240px, 95vw); height: min(88vh, 850px); max-height: 92vh;
	display: flex; flex-direction: column;
	overflow: hidden; pointer-events: auto;
	background: var(--bg-canvas);
	border: 1px solid var(--line-strong);
	border-radius: 10px;
	box-shadow: 0 32px 90px rgb(0 0 0 / 85%), inset 0 1px 0 rgb(255 255 255 / 5%);
}
.panel:focus { outline: none; }

/* 7-Key Signature Emblem (3 white + 1 ice-cyan center + 3 white) */
.k7-logo {
	display: inline-flex; align-items: flex-end; gap: 2px; height: 15px; flex-shrink: 0;
}
.k7-bar { width: 2px; border-radius: 1px; background: rgb(225 236 250 / 72%); }
.k7-bar.b1, .k7-bar.b7 { height: 8px; }
.k7-bar.b2, .k7-bar.b6 { height: 11px; }
.k7-bar.b3, .k7-bar.b5 { height: 13px; }
.k7-bar.b4 {
	width: 2.5px; height: 15px; background: var(--ice);
	box-shadow: 0 0 8px rgb(56 232 214 / 75%);
}
.brand-pip {
	width: 6px; height: 6px; border-radius: 1px; background: var(--ice);
	transform: rotate(45deg); flex-shrink: 0; box-shadow: 0 0 6px rgb(56 232 214 / 55%);
}

/* Top Flight Bar */
.c7-topbar {
	height: 52px; flex-shrink: 0; padding: 0 16px;
	background: var(--bg-rail); border-bottom: 1px solid var(--line-strong);
	display: flex; align-items: center; gap: 14px;
}
.c7-brand { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
.c7-brand-title { font-family: var(--mono); font-size: 15px; font-weight: 800; letter-spacing: 0.06em; color: var(--fg-1); }
.c7-brand-ver {
	font-family: var(--mono); font-size: 10.5px; font-weight: 700; padding: 1px 6px; border-radius: 4px;
	color: var(--ice); background: var(--ice-soft); border: 1px solid var(--ice-line);
}
.c7-char-tag {
	font-size: 11px; color: var(--fg-3); font-variant-numeric: tabular-nums;
	padding-left: 10px; border-left: 1px solid var(--line); white-space: nowrap;
}

/* 4-Deck Switcher */
.c7-decks {
	display: inline-flex; align-items: center; gap: 4px;
	background: #070a0f; border: 1px solid var(--line); border-radius: 7px; padding: 3px;
}
.c7-deck-btn {
	position: relative; padding: 6px 14px; border-radius: 5px; border: 1px solid transparent;
	background: transparent; color: var(--fg-2); font-size: 12.5px; font-weight: 650;
	display: inline-flex; align-items: center; gap: 7px; cursor: pointer; transition: all 140ms ease;
}
.c7-deck-btn:hover:not(.on) { color: var(--fg-1); background: rgb(255 255 255 / 3.5%); }
.c7-deck-btn.on {
	background: var(--bg-elev); color: var(--ice); border-color: var(--ice-line);
	box-shadow: inset 0 -2px 0 var(--ice);
}
.c7-deck-badge {
	font-family: var(--mono); font-size: 10px; font-weight: 700; padding: 0 5px; border-radius: 999px;
	background: rgb(255 255 255 / 8%); color: var(--fg-2);
}
.c7-deck-badge.hot { background: var(--gold-soft); color: var(--gold); border: 1px solid rgb(245 165 36 / 40%); }

/* Top-Right Live Thermal Pulse */
.c7-top-wu {
	display: inline-flex; align-items: center; gap: 9px;
	padding: 4px 10px; border-radius: 6px; background: #070a0f; border: 1px solid var(--line);
	font-family: var(--mono); font-size: 11.5px; font-variant-numeric: tabular-nums;
}
.c7-wu-mini-bar {
	position: relative; width: 64px; height: 5px; border-radius: 999px;
	background: linear-gradient(90deg, #4c8bf5 0%, #38e8d6 36%, #f5a524 52%, #f2554b 100%);
}
.c7-wu-mini-zone {
	position: absolute; top: -2px; bottom: -2px; left: 40%; width: 20%;
	border-left: 1px solid rgb(255 255 255 / 50%); border-right: 1px solid rgb(255 255 255 / 50%);
}
.c7-wu-mini-pin {
	position: absolute; top: -3px; width: 3px; height: 11px; border-radius: 1px;
	background: #fff; transform: translateX(-50%); box-shadow: 0 0 5px #000;
}

.workspace {
	display: flex; flex-direction: column; flex: 1; min-width: 0; min-height: 0; overflow: hidden;
	background: var(--bg-canvas); position: relative;
}

.c7-subbar {
	height: 42px; flex-shrink: 0; padding: 0 18px;
	background: rgb(15 20 29 / 76%); border-bottom: 1px solid var(--line);
	display: flex; align-items: center; gap: 10px;
}

/* Dual-Pane Split Workspace */
.c7-split {
	display: grid; grid-template-columns: minmax(0, 1fr) 328px;
	flex: 1; min-height: 0; overflow: hidden;
}
.c7-main { display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: hidden; }
.c7-side {
	background: var(--bg-rail); border-left: 1px solid var(--line);
	display: flex; flex-direction: column; min-height: 0; overflow-y: auto;
	padding: 14px; gap: 12px;
}
.c7-pod {
	background: var(--bg-elev); border: 1px solid var(--line); border-radius: 8px;
	padding: 11px 12px; display: flex; flex-direction: column; gap: 9px;
}
.c7-pod-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 11px; font-weight: 700; color: var(--fg-3); }
.c7-pod-title { color: var(--fg-2); font-weight: 700; font-size: 11.5px; display: inline-flex; align-items: center; gap: 6px; }

/* Autopilot Thermal Wave Banner */
.c7-wave-box {
	padding: 12px 18px 10px; border-bottom: 1px solid var(--line);
	background: linear-gradient(180deg, rgb(16 22 32 / 90%), rgb(10 13 19 / 90%));
	display: flex; flex-direction: column; gap: 8px; flex-shrink: 0;
}
.c7-hero-kpis { display: flex; align-items: baseline; gap: 20px; flex-wrap: wrap; }
.c7-hkpi { display: inline-flex; align-items: baseline; gap: 6px; }
.c7-hkpi-v { font-family: var(--mono); font-size: 18px; font-weight: 800; color: var(--fg-1); font-variant-numeric: tabular-nums; }
.c7-hkpi-v.ice { color: var(--ice); }
.c7-hkpi-v.gold { color: var(--gold); }
.c7-hkpi-v.mint { color: var(--mint); }
.c7-hkpi-v.danger { color: var(--danger); }
.c7-hkpi-k { font-size: 11px; color: var(--fg-3); }
.c7-wave-svg { width: 100%; height: 56px; display: block; overflow: visible; }

/* 2x5 Piano-Key Skill Paddles */
.c7-key-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; }
.c7-key {
	display: flex; align-items: center; justify-content: space-between; gap: 6px;
	padding: 6.5px 9px; border-radius: 6px;
	background: var(--bg-canvas); border: 1px solid var(--line); color: var(--fg-2);
	cursor: pointer; text-align: left; transition: all 130ms ease;
}
.c7-key:hover { border-color: var(--line-strong); color: var(--fg-1); }
.c7-key.on {
	background: var(--ice-soft); border-color: var(--ice-line); color: #fff;
	box-shadow: inset 2px 0 0 var(--ice);
}
.c7-key-name { font-size: 12px; font-weight: 700; display: inline-flex; align-items: baseline; gap: 4px; }
.c7-key-sub { font-size: 10px; color: var(--fg-3); font-weight: 500; }
.c7-key.on .c7-key-sub { color: var(--ice); }
.c7-key-val { font-family: var(--mono); font-size: 11px; color: var(--fg-3); font-variant-numeric: tabular-nums; display: inline-flex; align-items: center; gap: 5px; }
.c7-key.on .c7-key-val { color: var(--gold); font-weight: 700; }

/* Progression Deck: 2x5 Skill Instrument Cards */
.c7-sk-cards {
	display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px;
	padding: 14px 18px; overflow-y: auto; align-content: start; flex: 1;
}
.c7-sk-card {
	background: var(--bg-rail); border: 1px solid var(--line); border-radius: 8px;
	padding: 12px 14px; display: flex; flex-direction: column; gap: 8px;
	cursor: pointer; transition: border-color 140ms ease, background 140ms ease;
}
.c7-sk-card:hover { border-color: var(--line-strong); background: var(--bg-elev); }
.c7-sk-card.sel { border-color: var(--ice-line); background: rgb(56 232 214 / 6%); box-shadow: inset 2px 0 0 var(--ice); }
.c7-sk-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.c7-sk-title { font-size: 13.5px; font-weight: 750; color: var(--fg-1); display: inline-flex; align-items: center; gap: 6px; }
.c7-sk-lv { font-family: var(--mono); font-size: 19px; font-weight: 800; color: var(--fg-1); font-variant-numeric: tabular-nums; }
.c7-sk-mid { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.c7-sk-eta { font-family: var(--mono); font-size: 13px; font-weight: 700; color: var(--ice); font-variant-numeric: tabular-nums; }
.c7-sk-track { width: 100%; height: 4px; border-radius: 999px; background: rgb(255 255 255 / 7%); overflow: hidden; }
.c7-sk-fill { height: 100%; border-radius: 999px; background: var(--ice); transition: width 200ms ease; }
.c7-sk-fill.ready { background: var(--mint); }

/* Circular 10-Node SVG 7K Gene Astrolabe */
.c7-astro-layout {
	display: grid; grid-template-columns: 348px minmax(0, 1fr); flex: 1; min-height: 0; overflow: hidden;
}
.c7-astro-pane {
	background: var(--bg-rail); border-right: 1px solid var(--line);
	padding: 14px; display: flex; flex-direction: column; align-items: center; gap: 10px; overflow-y: auto;
}
.c7-astro-svg { width: 300px; height: 300px; display: block; overflow: visible; flex-shrink: 0; }

/* Single-Strip Magnetic Telemetry HUD */
.c7-hud {
	position: fixed; z-index: 25; pointer-events: auto; user-select: none;
	background: rgb(18 23 33 / 92%);
	border: 1px solid var(--line-strong); border-left: 2.5px solid var(--ice);
	border-radius: 7px;
	box-shadow: 0 12px 30px rgb(0 0 0 / 68%);
	backdrop-filter: blur(10px);
	color: var(--fg-1); transform-origin: top left;
}
.c7-hud.dragging { border-color: var(--ice); box-shadow: 0 18px 42px rgb(0 0 0 / 85%), 0 0 0 1px var(--ice); transition: none; }
.c7-hud.snapped { border-left-color: var(--mint); }
.c7-hud-bar {
	height: 32px; padding: 0 11px;
	display: flex; align-items: center; gap: 9px;
	cursor: grab; white-space: nowrap; font-family: var(--mono); font-size: 12px; font-variant-numeric: tabular-nums;
	touch-action: none;
}
.c7-hud-bar:active:not(.locked) { cursor: grabbing; }
.c7-hud-bar.locked { cursor: default; }
.c7-hud-sep { width: 1px; height: 12px; background: var(--line-strong); flex-shrink: 0; }
.c7-hud-drawer {
	border-top: 1px solid var(--line);
	padding: 8px 10px; display: grid; grid-template-columns: repeat(auto-fit, minmax(136px, 1fr)); gap: 10px;
	min-width: 176px; max-width: 480px; font-size: 11.5px;
}

/* Shared Buttons, Inputs & Clean Tables */
button {
	font: inherit; color: inherit; cursor: pointer;
	border: 1px solid transparent; border-radius: 6px; background: none;
	padding: 5px 10px; display: inline-flex; align-items: center; gap: 5px;
	transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
}
button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible {
	outline: 1.5px solid var(--ice); outline-offset: 1px;
}
button:disabled { opacity: 0.38; cursor: default; }
.ico { flex-shrink: 0; display: inline-block; vertical-align: middle; }

.btn { background: var(--bg-ctrl); border-color: var(--line-strong); color: var(--fg-1); font-size: 11.5px; font-weight: 600; white-space: nowrap; }
.btn:hover:not(:disabled) { background: var(--bg-hover); border-color: rgb(180 208 240 / 28%); }
.btn-xs { padding: 3px 8px; font-size: 11px; border-radius: 5px; }
.btn-active { background: var(--ice-soft); border-color: var(--ice-line); color: var(--ice); }
.btn-accent { background: var(--ice-soft); border-color: var(--ice-line); color: var(--ice); font-weight: 650; }
.btn-accent:hover:not(:disabled) { background: var(--ice); color: #041014; }
.btn-primary { background: var(--ice); border-color: transparent; color: #041214; font-weight: 800; }
.btn-primary:hover:not(:disabled) { background: #5cf2e2; }
.btn-green { background: #169c74; border-color: rgb(44 212 164 / 45%); color: #fff; font-weight: 700; }
.btn-green:hover:not(:disabled) { background: #1cb386; }
.btn-ghost { background: transparent; border-color: transparent; color: var(--fg-2); padding: 4px 8px; }
.btn-ghost:hover:not(:disabled) { background: rgb(255 255 255 / 6%); color: var(--fg-1); }
.close-btn { padding: 5px 7px; color: var(--fg-3); border-radius: 6px; }
.close-btn:hover { background: rgb(242 85 75 / 16%); color: #fca5a5; }

.seg {
	display: inline-flex; align-items: center;
	background: #070a0f; border: 1px solid var(--line-strong);
	border-radius: 6px; padding: 2px; gap: 2px;
}
.seg button { padding: 3px 9px; font-size: 11.5px; color: var(--fg-3); border-radius: 4px; font-weight: 650; }
.seg button:hover:not(.on) { color: var(--fg-1); }
.seg button.on { background: var(--bg-ctrl); color: var(--ice); border-color: rgb(56 232 214 / 28%); }

input[type="text"], input[type="number"], .inp, select {
	font: inherit; font-size: 12px; color: var(--fg-1);
	background: #070a0f; border: 1px solid var(--line-strong);
	border-radius: 6px; padding: 5px 9px;
}
input:focus, select:focus, textarea:focus { outline: none; border-color: var(--ice); }
select { max-width: 310px; }
textarea.code-box, .cfg-import-area {
	width: 100%; min-height: 86px; max-height: 170px; resize: vertical;
	font: 11.5px/1.45 var(--mono); color: var(--fg-1);
	background: #070a0f; border: 1px solid var(--line-strong); border-radius: 6px; padding: 8px 10px;
}

.badge {
	display: inline-flex; align-items: center; gap: 4px;
	font-family: var(--mono); font-size: 10.5px; font-weight: 700; padding: 1px 7px; border-radius: 4px;
	background: var(--ice-soft); color: var(--ice); border: 1px solid var(--ice-line);
	font-variant-numeric: tabular-nums;
}
.badge-new { background: var(--mint-soft); color: #6ee7b7; border-color: rgb(44 212 164 / 38%); }
.pill {
	display: inline-flex; align-items: center; gap: 4px;
	padding: 1.5px 6.5px; border-radius: 4px; font-size: 11px; font-weight: 600;
	background: rgb(22 30 43 / 80%); border: 1px solid var(--line); color: var(--fg-2);
	white-space: nowrap; font-variant-numeric: tabular-nums;
}
.pill-xp { color: var(--gold); border-color: rgb(245 165 36 / 34%); background: var(--gold-soft); }
.pill-rose { color: var(--ice); border-color: var(--ice-line); background: var(--ice-soft); }
.pill-pass { color: #6ee7b7; border-color: rgb(44 212 164 / 38%); background: var(--mint-soft); }
.pill-risk { color: #fde047; border-color: rgb(234 179 8 / 38%); background: rgb(234 179 8 / 12%); }
.pill-fluke { color: #fdba74; border-color: rgb(245 132 38 / 40%); background: rgb(245 132 38 / 14%); }
.pill-fail { color: #fca5a5; border-color: rgb(242 85 75 / 40%); background: rgb(242 85 75 / 14%); }
.pill-unk { color: var(--fg-3); border-color: var(--line); background: var(--bg-rail); }
.pill-ovd { color: #8fd3ff; border-color: rgb(76 139 245 / 34%); background: var(--cyan-soft); }

.sdot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; display: inline-block; }
.sdot-imm { background: var(--ice); }
.sdot-mb { background: var(--gold); }
.sdot-pass { background: var(--mint); }
.sdot-risk { background: #fde047; }
.sdot-fluke { background: var(--warn); }
.sdot-fail { background: var(--danger); }

.metric-bar {
	display: flex; align-items: center; gap: 0; flex-wrap: nowrap;
	overflow-x: auto; scrollbar-width: none;
	padding: 7px 18px; background: #0c1018; border-bottom: 1px solid var(--line);
}
.metric-bar::-webkit-scrollbar { display: none; }
.metric-item {
	display: flex; align-items: baseline; gap: 6px; flex-shrink: 0;
	padding: 2px 14px 2px 0; margin-right: 14px; border-right: 1px solid var(--line);
}
.metric-item:last-of-type { border-right: none; }
.metric-k { font-size: 11px; color: var(--fg-3); white-space: nowrap; }
.metric-v { font-family: var(--mono); font-size: 14px; font-weight: 800; color: var(--fg-1); font-variant-numeric: tabular-nums; white-space: nowrap; }
.metric-v.v-gold { color: var(--gold); }
.metric-v.v-mint { color: var(--mint); }
.metric-v.v-rose { color: var(--ice); }

.hint-chip {
	display: inline-flex; align-items: center; gap: 5px; flex-shrink: 0;
	padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600;
	background: var(--gold-soft); border: 1px solid rgb(245 165 36 / 30%); color: #fcd34d;
	cursor: help; white-space: nowrap;
}
.hint-chip.is-ok { background: var(--mint-soft); border-color: rgb(44 212 164 / 30%); color: #6ee7b7; }
.stat-plain { font-family: var(--mono); font-size: 11.5px; color: var(--fg-2); font-variant-numeric: tabular-nums; white-space: nowrap; }
.stat-mult { font-family: var(--mono); font-size: 11.5px; font-weight: 700; color: var(--gold); font-variant-numeric: tabular-nums; white-space: nowrap; }
.heat-txt { font-size: 11px; color: var(--fg-2); white-space: nowrap; }
.reason-cell { max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; color: var(--fg-3); }

.ctrl-bar { padding: 9px 18px; background: var(--bg-rail); border-bottom: 1px solid var(--line); display: flex; flex-direction: column; gap: 8px; }
.ctrl-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ctrl-label { font-size: 11px; font-weight: 700; color: var(--fg-3); }
.spacer { flex: 1; }
.pane-title { font-size: 11.5px; font-weight: 700; color: var(--fg-2); display: inline-flex; align-items: center; gap: 8px; }
.legend-row { display: inline-flex; align-items: center; gap: 8px; font-size: 10.5px; color: var(--fg-3); }
.legend-item { display: inline-flex; align-items: center; gap: 4px; }

.skill-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px; width: 100%; }
.skill-chip {
	display: flex; align-items: center; justify-content: space-between; gap: 4px;
	padding: 5px 8px; border-radius: 6px; text-align: left;
	background: var(--bg-elev); border: 1px solid var(--line); color: var(--fg-2);
}
.skill-chip:hover { background: var(--bg-ctrl); border-color: var(--line-strong); color: var(--fg-1); }
.skill-chip.on { background: var(--ice-soft); border-color: var(--ice-line); color: #fff; }
.skill-chip-main { display: flex; align-items: baseline; gap: 4px; min-width: 0; overflow: hidden; }
.skill-en { font-size: 11.5px; font-weight: 700; white-space: nowrap; }
.skill-zh { font-size: 10px; color: var(--fg-3); white-space: nowrap; }
.skill-chip.on .skill-zh { color: var(--ice); }
.skill-meta { display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; }
.skill-cnt { font-family: var(--mono); font-size: 10px; color: var(--fg-3); }

.notice-strip {
	padding: 6px 18px; background: rgb(44 212 164 / 9%); border-bottom: 1px solid rgb(44 212 164 / 26%);
	display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 11.5px;
}
.notice-strip.err { background: rgb(242 85 75 / 11%); border-bottom-color: rgb(242 85 75 / 30%); }
.status-ok { color: #6ee7b7; font-weight: 600; }
.status-err { color: #fca5a5; font-weight: 600; }

.table-wrap { overflow: auto; flex: 1; min-height: 0; padding: 0 18px 16px; background: var(--bg-canvas); }
table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 12px; }
th {
	position: sticky; top: 0; z-index: 2;
	background: rgb(10 13 19 / 96%); backdrop-filter: blur(6px);
	color: var(--fg-3); font-size: 10.5px; font-weight: 700; letter-spacing: 0.03em;
	text-align: left; padding: 10px 10px 8px;
	border-bottom: 1px solid var(--line-strong); white-space: nowrap;
}
td { padding: 9.5px 10px; border-bottom: 1px solid rgb(180 208 240 / 4.5%); vertical-align: middle; }
tbody tr { transition: background 100ms ease; }
tbody tr:hover td { background: rgb(56 232 214 / 3.5%); }
tbody tr.row-sel td { background: rgb(56 232 214 / 8%); }
tbody tr.row-live td { background: rgb(56 232 214 / 10%); }
.num { text-align: right; font-family: var(--mono); font-variant-numeric: tabular-nums; white-space: nowrap; }
.ctr { text-align: center; white-space: nowrap; }
.rank { font-family: var(--mono); font-weight: 800; color: var(--fg-3); width: 34px; }
.rank-1 { color: var(--gold); }
.rank-2 { color: var(--ice); }
.rank-3 { color: #93c5fd; }
.map-name { font-size: 12.5px; font-weight: 650; line-height: 1.35; color: var(--fg-1); max-width: 360px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.map-ver { margin-top: 2px; font-size: 11px; color: var(--fg-3); max-width: 360px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-variant-numeric: tabular-nums; }
.xp-main { font-family: var(--mono); font-size: 13.5px; font-weight: 750; color: var(--gold); font-variant-numeric: tabular-nums; }
.pp-main { font-family: var(--mono); font-size: 13.5px; font-weight: 750; color: var(--ice); font-variant-numeric: tabular-nums; }
.mint-main { font-family: var(--mono); font-size: 13.5px; font-weight: 750; color: var(--mint); font-variant-numeric: tabular-nums; }
.xp-sub { font-size: 11px; color: var(--fg-3); font-variant-numeric: tabular-nums; }

.tag-mb { display: inline-flex; align-items: center; gap: 4px; padding: 1.5px 7px; border-radius: 4px; font-size: 10.5px; font-weight: 600; white-space: nowrap; }
.mb-immune { background: var(--cyan-soft); color: #93c5fd; border: 1px solid rgb(76 139 245 / 35%); }
.mb-fresh { background: var(--mint-soft); color: #6ee7b7; border: 1px solid rgb(44 212 164 / 35%); }
.mb-warm { background: var(--gold-soft); color: #fcd34d; border: 1px solid rgb(245 165 36 / 35%); }
.mb-hot { background: rgb(242 85 75 / 14%); color: #fca5a5; border: 1px solid rgb(242 85 75 / 35%); }
.cliff { display: inline-block; margin-left: 5px; font-size: 10px; padding: 0 5px; border-radius: 3px; background: var(--gold-soft); color: var(--gold); }
.outdated { display: inline-block; margin-left: 5px; font-size: 10px; padding: 0 5px; border-radius: 3px; background: rgb(242 85 75 / 15%); color: #fca5a5; }

.mini-meter { width: 56px; height: 3.5px; border-radius: 999px; background: rgb(255 255 255 / 8%); overflow: hidden; margin-left: auto; margin-top: 3px; }
.mini-fill { height: 100%; border-radius: 999px; }

.io-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; padding: 14px 18px; overflow: auto; flex: 1; }
.io-pane, .gene-card, .settings-card, .svg-card {
	background: var(--bg-rail); border: 1px solid var(--line); border-radius: 8px; overflow: hidden;
}
.io-pane { padding: 13px 14px; display: flex; flex-direction: column; gap: 10px; align-self: start; }
.io-title { font-size: 12.5px; font-weight: 700; color: var(--fg-1); display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.gene-card-head, .settings-card-head {
	padding: 9px 14px; background: rgb(255 255 255 / 2%); border-bottom: 1px solid var(--line);
	display: flex; align-items: center; justify-content: space-between; gap: 10px;
}
.gene-card-title, .settings-card-title { font-size: 12px; font-weight: 700; color: var(--fg-1); display: inline-flex; align-items: center; gap: 7px; }
.gene-card-sub, .settings-card-sub { font-size: 11px; color: var(--fg-3); }

.empty { padding: 48px 24px; text-align: center; color: var(--fg-3); display: flex; flex-direction: column; align-items: center; gap: 8px; max-width: 440px; margin: 0 auto; }
.empty-title { font-size: 13.5px; font-weight: 700; color: var(--fg-2); }
.empty-desc { font-size: 12px; line-height: 1.55; color: var(--fg-3); }

/* Floating Edge Launcher with 7-Key Signature */
.launcher {
	position: fixed; pointer-events: auto; z-index: 50020;
	height: 30px; padding: 0 11px; font-size: 12px; font-weight: 700; color: var(--fg-1);
	background: rgb(12 16 24 / 95%);
	border: 1px solid var(--line-strong);
	box-shadow: 0 10px 28px rgb(0 0 0 / 70%);
	backdrop-filter: blur(8px);
	display: inline-flex; align-items: center; gap: 8px;
	cursor: grab; user-select: none; touch-action: none; white-space: nowrap;
	font-family: var(--mono); font-variant-numeric: tabular-nums;
	transition: transform 0.22s cubic-bezier(0.2, 0.9, 0.3, 1.08), opacity 0.18s ease, border-color 0.15s ease;
}
.launcher.side-left {
	left: 0; border-left: none; border-radius: 0 6px 6px 0;
	flex-direction: row-reverse; transform: translateX(calc(-100% + 34px)); opacity: 0.88;
}
.launcher.side-right {
	right: 0; border-right: none; border-radius: 6px 0 0 6px;
	flex-direction: row; transform: translateX(calc(100% - 34px)); opacity: 0.88;
}
.launcher.side-left:hover, .launcher.side-right:hover, .launcher.expanded, .launcher.dragging {
	transform: translateX(0); opacity: 1; border-color: var(--ice-line); color: #fff;
}
.launcher.dragging { cursor: grabbing; transition: none; }
.launcher-time { font-size: 12.5px; font-weight: 800; color: var(--ice); }
.launcher-sep { width: 3px; height: 3px; border-radius: 999px; background: var(--line-strong); }
.launcher-sub { font-size: 11px; font-weight: 700; color: var(--fg-2); }
.sentinel-dot { width: 7px; height: 7px; border-radius: 999px; background: var(--gold); box-shadow: 0 0 8px var(--gold); flex-shrink: 0; }

/* Toasts, Guide & Settings */
.offline-toast {
	position: absolute; z-index: 30; pointer-events: auto;
	width: min(380px, 92vw); padding: 14px 16px;
	background: rgb(14 19 28 / 97%); border: 1px solid var(--line-strong); border-left: 3px solid var(--ice);
	border-radius: 8px; box-shadow: 0 22px 54px rgb(0 0 0 / 82%); backdrop-filter: blur(10px);
}
.offline-toast.pos-top-right { top: 18px; right: 18px; }
.offline-toast.pos-center { top: 50%; left: 50%; transform: translate(-50%, -50%); width: min(430px, 92vw); }
.toast-head { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.toast-title { font-size: 13.5px; font-weight: 700; color: #fff; }
.toast-hero { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; padding: 9px 12px; margin: 7px 0 9px; border-radius: 6px; background: var(--bg-canvas); border: 1px solid var(--line); }
.toast-xp { font-family: var(--mono); font-size: 20px; font-weight: 800; color: var(--gold); }
.toast-sub { font-size: 11.5px; color: var(--fg-2); }
.toast-skills { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 9px; }
.toast-actions { display: flex; align-items: center; justify-content: flex-end; gap: 7px; }
.sentinel-toast-badge-danger { background: rgb(242 85 75 / 18%); border-color: rgb(242 85 75 / 45%); color: #fca5a5; }
.sentinel-toast-badge-warn { background: var(--gold-soft); border-color: rgb(245 165 36 / 45%); color: var(--gold); }
.sentinel-toast-badge-ok { background: var(--mint-soft); border-color: rgb(44 212 164 / 45%); color: var(--mint); }

.guide-overlay { position: absolute; inset: 0; z-index: 40; display: flex; align-items: center; justify-content: center; background: rgb(4 6 10 / 78%); backdrop-filter: blur(5px); pointer-events: auto; }
.guide-modal { width: min(720px, 92vw); max-height: 84vh; display: flex; flex-direction: column; overflow: hidden; background: var(--bg-rail); border: 1px solid var(--line-strong); border-radius: 10px; box-shadow: 0 28px 72px rgb(0 0 0 / 85%); }
.guide-head { padding: 12px 16px; border-bottom: 1px solid var(--line); display: flex; align-items: center; gap: 9px; }
.guide-body { overflow: auto; padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; }
.guide-steps { background: var(--bg-canvas); border: 1px solid var(--ice-line); border-radius: 8px; padding: 10px 13px; display: flex; flex-direction: column; gap: 5px; font-size: 11.5px; color: var(--fg-2); }
.guide-steps b { color: var(--ice); font-size: 12px; }
.guide-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
.guide-item { background: var(--bg-elev); border: 1px solid var(--line); border-radius: 7px; padding: 10px 12px; display: flex; flex-direction: column; gap: 4px; }
.guide-item b { font-size: 12px; color: var(--fg-1); }
.guide-item span { font-size: 11.5px; color: var(--fg-3); line-height: 1.45; }

.chart-wrap, .settings-page { padding: 14px 18px 20px; display: flex; flex-direction: column; gap: 12px; overflow-y: auto; flex: 1; min-height: 0; }
.kpi-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.kpi-box { background: var(--bg-rail); border: 1px solid var(--line); border-radius: 7px; padding: 10px 12px; display: flex; flex-direction: column; gap: 3px; }
.kpi-k { font-size: 10.5px; color: var(--fg-3); }
.kpi-v { font-family: var(--mono); font-size: 17px; font-weight: 800; color: var(--fg-1); }
.kpi-v.rose { color: var(--ice); }
.kpi-v.mint { color: var(--mint); }
.kpi-v.gold { color: var(--gold); }
.svg-card { padding: 10px 14px 12px; display: flex; flex-direction: column; gap: 8px; }
.svg-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.svg-title { font-size: 12px; font-weight: 700; color: var(--fg-1); display: inline-flex; align-items: center; gap: 6px; }
.svg-readout { font-family: var(--mono); font-size: 11px; color: var(--fg-2); background: var(--bg-canvas); border: 1px solid var(--line); border-radius: 5px; padding: 3px 9px; }
.svg-canvas { width: 100%; height: 172px; display: block; overflow: visible; }

.settings-toast { padding: 7px 12px; border-radius: 6px; font-size: 11.5px; font-weight: 600; background: var(--mint-soft); border: 1px solid rgb(44 212 164 / 35%); color: #6ee7b7; display: flex; align-items: center; gap: 7px; }
.settings-banner { padding: 10px 14px; border-radius: 8px; background: var(--bg-rail); border: 1px solid var(--ice-line); display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.settings-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: start; }
.settings-card-body { padding: 10px 14px 12px; display: flex; flex-direction: column; gap: 10px; }
.setting-item { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 8px; border-bottom: 1px solid rgb(180 208 240 / 5%); }
.setting-item:last-child { padding-bottom: 0; border-bottom: none; }
.setting-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.setting-title { font-size: 12px; font-weight: 600; color: var(--fg-1); }
.setting-desc { font-size: 11px; color: var(--fg-3); line-height: 1.4; }
.switch-btn { min-width: 54px; padding: 3px 10px; border-radius: 4px; font-size: 11px; font-weight: 700; border: 1px solid var(--line-strong); background: var(--bg-ctrl); color: var(--fg-3); }
.switch-btn.on { background: var(--ice-soft); border-color: var(--ice-line); color: var(--ice); }
.cfg-import-box { display: flex; flex-direction: column; gap: 7px; padding: 9px 10px; border-radius: 6px; background: var(--bg-canvas); border: 1px solid var(--line-strong); }

@media (max-width: 920px) {
	.c7-split, .c7-astro-layout, .io-grid, .guide-grid, .settings-grid { grid-template-columns: 1fr; }
	.c7-side { border-left: none; border-top: 1px solid var(--line); }
	.c7-sk-cards { grid-template-columns: 1fr; }
	.c7-char-tag { display: none; }
}
`;

// ─── React UI & Unified Geometric SVG Icons ─────────────────────────────────
let React;
const h = (type, props, ...kids) => React.createElement(type, props, ...kids);
const grabFocus = (e) => e.currentTarget.focus({ preventScroll: true });

function Brand7Key() {
	return h("span", { className: "k7-logo", "aria-hidden": "true" }, [1, 2, 3, 4, 5, 6, 7].map((n) => h("span", { key: n, className: `k7-bar b${n}` })));
}

function Icon({ name, size = 14 }) {
	const p = {
		viewBox: "0 0 16 16", width: size, height: size,
		fill: "none", stroke: "currentColor", strokeWidth: 1.6,
		strokeLinecap: "round", strokeLinejoin: "round", className: "ico",
	};
	if (name === "planner") return h("svg", p, h("path", { d: "M2.5 4.5h11M2.5 8h7.5M2.5 11.5h5" }), h("circle", { cx: 12.5, cy: 10.5, r: 2.2 }), h("path", { d: "M12.5 9.3v1.3l.9.6" }));
	if (name === "passcheck") return h("svg", p, h("path", { d: "M8 2L3 4.2v3.6c0 3.2 2.1 5.4 5 6.2 2.9-.8 5-3 5-6.2V4.2L8 2z" }), h("path", { d: "M5.8 8.1l1.5 1.5 3-3.1" }));
	if (name === "share") return h("svg", p, h("rect", { x: 2.5, y: 3, width: 11, height: 10, rx: 1.8 }), h("path", { d: "M5.5 6.5h5M5.5 9.5h3" }));
	if (name === "top10") return h("svg", p, h("path", { d: "M3 13V8.5M8 13V3.5M13 13V6" }));
	if (name === "skills") return h("svg", p, h("path", { d: "M4.5 2.5c0 3 7 3.5 7 5.5s-7 2.5-7 5.5" }), h("path", { d: "M11.5 2.5c0 3-7 3.5-7 5.5s7 2.5 7 5.5" }), h("path", { d: "M5.5 5h5M5.5 11h5" }));
	if (name === "bppush") return h("svg", p, h("path", { d: "M2.5 11.5l3.5-3.5 2.5 2.2 5-5.2" }), h("path", { d: "M10 5h3.5v3.5" }));
	if (name === "newmaps") return h("svg", p, h("circle", { cx: 8, cy: 8, r: 5.5 }), h("circle", { cx: 8, cy: 8, r: 2 }), h("path", { d: "M8 2.5V1.5M13.5 8h1M8 14.5v-1M1.5 8h1" }));
	if (name === "offline") return h("svg", p, h("path", { d: "M12.5 10.3A5.2 5.2 0 0 1 5.7 3.5a5.3 5.3 0 1 0 6.8 6.8z" }));
	if (name === "refresh") return h("svg", p, h("path", { d: "M13.2 8a5.2 5.2 0 1 1-1.4-3.6" }), h("path", { d: "M13.2 2.6v2.6h-2.6" }));
	if (name === "gear") return h("svg", p, h("circle", { cx: 8, cy: 8, r: 2.3 }), h("path", { d: "M8 2v1.4M8 12.6V14M2 8h1.4M12.6 8H14M3.8 3.8l1 1M11.2 11.2l1 1M12.2 3.8l-1 1M4.8 11.2l-1 1" }));
	if (name === "help") return h("svg", p, h("circle", { cx: 8, cy: 8, r: 5.8 }), h("path", { d: "M6.5 6.3a1.6 1.6 0 0 1 3 .6c0 1.1-1.5 1.4-1.5 2.4" }), h("circle", { cx: 8, cy: 11.6, r: 0.5, fill: "currentColor" }));
	if (name === "close") return h("svg", p, h("path", { d: "M4 4l8 8M12 4l-8 8" }));
	if (name === "download") return h("svg", p, h("path", { d: "M8 2.5v7.5M5.2 7.5L8 10.3l2.8-2.8M3 13h10" }));
	if (name === "hud") return h("svg", p, h("rect", { x: 2, y: 2.5, width: 12, height: 11, rx: 1.8 }), h("path", { d: "M9.5 2.5v11M2 6.5h7.5" }));
	return null;
}

const NAV_GROUPS = [
	{
		label: "挂机与歌单",
		items: [
			{ id: "planner", icon: "planner", label: "Peak 智能编排", title: "Peak 智能恒温编排", sub: "仅从已实测稳过谱面抽样，自动维持 40%–60% 巅峰热身并抑制 Mindblock" },
			{ id: "passcheck", icon: "passcheck", label: "歌单体检预测", title: "歌单通关与准度体检", sub: "解析本地 .osu 物理密度与自校准血条模拟，排查歌单翻车点" },
			{ id: "share", icon: "share", label: "歌单库与分享码", title: "本地歌单库 & Base64 分享码", sub: "查看单曲重复明细、导入导出 SPPL1 分享码、冷启动无损克隆与还原" },
		],
	},
	{
		label: "实力与冲榜",
		items: [
			{ id: "top10", icon: "top10", label: "技能效率榜", title: "各技能实测效率 Top 10", sub: "基于本地 SQLite 真实结算记录，按近期中位 XP / 峰值 / 每分钟效率排序" },
			{ id: "skills", icon: "skills", label: "技能与基因", title: "技能转生 ETA & 基因 (Genes) 升级顾问", sub: "支持只读实时队列、近期实测与已保存歌单估算升级/转生耗时，并按官方公式测算基因 Climaxx 性价比" },
			{ id: "bppush", icon: "bppush", label: "PP 冲榜推荐", title: "BP100 / BP200 冲榜与提准推荐", sub: "自校准纯 NM 调速 PP 模型 + 本地 .osu 物理建模，精确计算净加权 +ΔPP 与预计可升全服名次" },
		],
	},
	{
		label: "监控与战报",
		items: [
			{ id: "newmaps", icon: "newmaps", label: "雷达与宝藏挖掘", title: "新图首测雷达 & 未打曲库宝藏挖掘", sub: "监测 #maps 新增谱面，并基于 64MB 本地 .osu 物理缓存从全库未打谱面挖掘高潜力粮图与一键摸底单" },
			{ id: "offline", icon: "offline", label: "战报与演进趋势", title: "单局 XP 柱图 · 实力演进时间轴 · 离线战报", sub: "纯 SVG 实时监控本轮逐局 XP 波动、近 30 天日产 XP/PP/准度演进曲线与离线挂机收益记录" },
		],
	},
	{
		label: "系统与设置",
		items: [
			{ id: "settings", icon: "gear", label: "设置与悬浮窗", title: "设置与常驻 HUD 悬浮窗中心", sub: "定制 Judgements / Now Playing / Next Level / Thermal Pace 悬浮窗、磁性吸附、排程默认参数、.osu 缓存与 JSON 配置迁移" },
		],
	},
];

function PlannerTab({ data, refreshCfg, chartVersion, focusSkillReq, onClearFocusSkill, onPlaylistsChanged, onNotifyAction }) {
	const defaultTargets = ["focus", "sv", "memory", "accuracy"];
	const [targets, setTargets] = React.useState(() => defaultTargets.filter((s) => data.skills.includes(s)));
	const initHours = [4, 8, 12, 24].includes(Number(refreshCfg?.defaultPlanHours)) ? Number(refreshCfg.defaultPlanHours) : 12;
	const [hours, setHours] = React.useState(initHours);
	const [keepPeak, setKeepPeak] = React.useState(refreshCfg?.defaultKeepPeak !== false);
	const [minMaps, setMinMaps] = React.useState(10);
	const [maxNonImm, setMaxNonImm] = React.useState([3, 6, 8].includes(Number(refreshCfg?.defaultMaxNonImm)) ? Number(refreshCfg.defaultMaxNonImm) : 6);
	const [maxImm, setMaxImm] = React.useState([5, 10, 15, 20].includes(Number(refreshCfg?.defaultMaxImm)) ? Number(refreshCfg.defaultMaxImm) : 10);
	const [showMore, setShowMore] = React.useState(false);
	const [plName, setPlName] = React.useState(`[SkillPilot] ${initHours}h Peak Optimal`);
	const [saving, setSaving] = React.useState(false);
	const [note, setNote] = React.useState(null);
	const [lastBackupCode, setLastBackupCode] = React.useState("");
	const [copied, setCopied] = React.useState(false);
	const [viewSrc, setViewSrc] = React.useState("plan"); // plan | check
	const [checkPlId, setCheckPlId] = React.useState("__live_queue__");
	const [selIdx, setSelIdx] = React.useState(null);
	const [chartVer, setChartVer] = React.useState(0);

	React.useEffect(() => {
		if (focusSkillReq?.skill && data.skills.includes(focusSkillReq.skill)) {
			const sk = focusSkillReq.skill;
			setTargets([sk]);
			setViewSrc("plan");
			setPlName(`[SkillPilot] ${SKILL_SHORT[sk]?.[0] || sk} Rush`);
			onClearFocusSkill?.();
		}
	}, [focusSkillReq?.ts]);

	const dynamicWeakSkills = React.useMemo(() => spComputeWeakSkillPreset(data), [data]);
	const rateBounds = React.useMemo(() => spUnlockedRateBounds(data), [data]);
	const nativeGapSec = Math.max(2, Math.round(Number(data?.clientSettings?.autopilotDelay ?? 3) + 2));

	const plan = React.useMemo(
		() => buildOptimalSchedule(data, {
			targetSkills: targets,
			hours,
			keepPeakWarmup: keepPeak,
			minUniqueMaps: minMaps,
			maxPerMapNonImmune: maxNonImm,
			maxPerMapImmune: maxImm,
			useMedian: true,
			gapSec: nativeGapSec,
		}),
		[data, targets, hours, keepPeak, minMaps, maxNonImm, maxImm, nativeGapSec],
	);

	const liveQueue = React.useMemo(() => readLiveQueueReadOnly(data?.ruleset), [data?.ruleset, data?.updatedAt]);
	const savedAndLiveList = React.useMemo(() => {
		const base = data?.nativePlaylists || [];
		if (liveQueue?.entries?.length) {
			return [{ id: "__live_queue__", name: `实时队列 (${liveQueue.loopMode})`, entries: liveQueue.entries }, ...base];
		}
		return base;
	}, [data?.nativePlaylists, liveQueue]);

	const targetPlaylistForEval = React.useMemo(() => {
		if (viewSrc === "plan") return { id: "__plan__", name: plName, entries: plan.entries };
		return savedAndLiveList.find((p) => String(p.id) === String(checkPlId)) || savedAndLiveList[0] || { id: "__empty__", name: "", entries: [] };
	}, [viewSrc, plName, plan.entries, savedAndLiveList, checkPlId]);

	React.useEffect(() => {
		const list = targetPlaylistForEval?.entries || [];
		if (!list.length) return;
		const missing = list.map((e) => e.bid).filter((id) => id && !chartCache.has(id));
		if (!missing.length) return;
		let alive = true;
		ensureChartsLoaded(missing).then((n) => {
			if (alive && n > 0) setChartVer((v) => v + 1);
		});
		return () => { alive = false; };
	}, [targetPlaylistForEval?.id, targetPlaylistForEval?.entries?.length]);

	const passThermalCtx = React.useMemo(() => {
		const shape = data?.warmProfile?.shape || spWarmShape(Number(data?.skillDetails?.stamina?.upgrades || 0), data?.warmProfile?.warmGenes || {});
		const startMin = data?.warmup?.live && Number.isFinite(data?.warmup?.minutes) ? Number(data.warmup.minutes) : shape.minutesAtBar(0.5);
		const physKeys = SP_PHYSICAL_SKILLS.mania7k;
		const physLvs = physKeys.map((k) => Number(data?.skillDetails?.[k]?.level || 0)).filter((v) => v > 0);
		const avgPhysLv = physLvs.length ? physLvs.reduce((a, b) => a + b, 0) / physLvs.length : 100;
		const focusEffLv = spGetFocusEffLevel("mania7k", data?.skillDetails);
		return {
			ruleset: "mania7k", shape, warmGenes: data?.warmProfile?.warmGenes || {}, startMin,
			safeSr: data?.passStats?.safeSr || 0, xpPace: data?.xpPace || null, avgPhysLv,
			focusDrift: focusEffLv != null ? spFocusDriftModel(focusEffLv) : null,
			rateBounds,
		};
	}, [data, rateBounds]);

	const evalRes = React.useMemo(
		() => evaluatePlaylistPassFail(targetPlaylistForEval, data?.passStats, data?.livePred, passThermalCtx),
		[targetPlaylistForEval, data?.passStats, data?.livePred, passThermalCtx, chartVer, chartVersion],
	);

	const livePl = React.useMemo(() => resolveLiveHotTarget(data), [data?.nativePlaylists, data?.activePlaylistId, data?.activePlaylistSource]);
	const [targetPlId, setTargetPlId] = React.useState(() => (livePl ? String(livePl.id) : ""));

	React.useEffect(() => {
		if (livePl) {
			setTargetPlId(String(livePl.id));
		} else {
			setTargetPlId((prev) => {
				if (!prev) return "";
				const exists = (data?.nativePlaylists || []).some((p) => String(p.id) === String(prev));
				return exists ? prev : "";
			});
		}
	}, [livePl?.id, data?.nativePlaylists]);

	const selectedPl = React.useMemo(() => {
		if (!targetPlId) return null;
		return (data?.nativePlaylists || []).find((p) => String(p.id) === String(targetPlId)) || null;
	}, [data?.nativePlaylists, targetPlId]);
	const isTargetLive = Boolean(livePl && selectedPl && selectedPl.id === livePl.id);

	const doOverwriteActive = async () => {
		if (!plan.entries.length) return;
		if (!selectedPl) {
			await doSaveNew();
			return;
		}
		setSaving(true);
		setNote(null);
		try {
			const res = await overwritePlaylistById({
				playlistId: selectedPl.id,
				entries: plan.entries,
				characterId: data.characterId,
				ruleset: data.ruleset,
				backupReason: `Peak ${hours}h 覆盖备份`,
			});
			const bCode = res.backupRec?.code || "";
			if (bCode) { setLastBackupCode(bCode); setCopied(false); }
			setNote({
				ok: true,
				text: isTargetLive
					? `已热覆盖当前「${res.name}」(${res.count}条)· 约 2 秒后点底部播放条 ↻ 即刻生效`
					: `已覆盖选定歌单「${res.name}」(${res.count}条)· 切换至该歌单或重启后生效`,
			});
			onPlaylistsChanged?.();
		} catch (e) {
			setNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
		} finally {
			setSaving(false);
		}
	};

	const doSaveNew = async () => {
		if (!plan.entries.length) return;
		setSaving(true);
		setNote(null);
		try {
			const res = await saveNativePlaylist({
				name: plName, entries: plan.entries, characterId: data.characterId, ruleset: data.ruleset, overwrite: false,
			});
			setNote({ ok: true, text: `已新建「${res.name}」· 重启游戏后在 By Playlist 加载` });
			onNotifyAction?.({ title: `已新建「${res.name}」`, body: `共 ${res.count} 条排布已落盘，重启游戏生效。`, backupCode: "" });
			onPlaylistsChanged?.();
		} catch (e) {
			setNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
		} finally {
			setSaving(false);
		}
	};

	const doCopyCode = async () => {
		if (!plan.entries.length) return;
		const codeStr = encodePlaylistCode({ name: (plName || "").trim() || `[SkillPilot] ${hours}h Peak`, ruleset: data.ruleset, entries: plan.entries });
		setLastBackupCode(codeStr);
		const ok = await copyText(codeStr);
		setCopied(ok);
		setNote({ ok: true, text: ok ? "已复制 SPPL1 分享码" : "已生成分享码" });
	};

	const wavePts = React.useMemo(() => {
		if (viewSrc === "plan") {
			if (!plan.entries.length) return [];
			return [{ bar: plan.startBar ?? 0.5 }, ...plan.entries.map((e) => ({ bar: clamp(e.simBar ?? 0.5, 0.02, 0.98) }))];
		}
		const tr = evalRes.thermalTrace;
		if (tr?.bars?.length) return tr.bars.map((b) => ({ bar: clamp(b, 0.02, 0.98) }));
		return [{ bar: tr?.startBar ?? 0.5 }, { bar: tr?.endBar ?? 0.5 }];
	}, [viewSrc, plan, evalRes]);

	const knownCnt = evalRes.counts.pass + evalRes.counts.risk + evalRes.counts.fluke + evalRes.counts.fail;
	const passPct = knownCnt ? Math.round((evalRes.counts.pass / knownCnt) * 100) : 100;
	const totalPrimaryXp = targets.reduce((s, sk) => s + Number(plan.expectedBySkill?.[sk] || 0), 0);
	const inspectedRow = selIdx != null ? (evalRes.rows[selIdx] || null) : null;
	const inspectedPlanEntry = selIdx != null && viewSrc === "plan" ? (plan.entries[selIdx] || null) : null;

	const renderWaveSvg = () => {
		const W = 680, H = 54;
		const yOf = (b) => Math.round((1 - clamp(b, 0, 1)) * (H - 8) + 4);
		const y60 = yOf(0.60), y40 = yOf(0.40);
		if (wavePts.length < 2) {
			return h("svg", { viewBox: `0 0 ${W} ${H}`, className: "c7-wave-svg", preserveAspectRatio: "none" },
				h("rect", { x: 0, y: y60, width: W, height: Math.max(4, y40 - y60), fill: "rgba(245, 165, 36, 0.11)" }),
			);
		}
		const dPath = wavePts.map((p, idx) => {
			const x = ((idx / (wavePts.length - 1)) * W).toFixed(1);
			const y = yOf(p.bar).toFixed(1);
			return `${idx === 0 ? "M" : "L"}${x},${y}`;
		}).join(" ");
		const endPt = wavePts[wavePts.length - 1];
		return h(
			"svg",
			{ viewBox: `0 0 ${W} ${H}`, className: "c7-wave-svg", preserveAspectRatio: "none" },
			h("rect", { x: 0, y: y60, width: W, height: Math.max(4, y40 - y60), fill: "rgba(245, 165, 36, 0.12)" }),
			h("line", { x1: 0, y1: y60, x2: W, y2: y60, stroke: "rgba(245, 165, 36, 0.34)", strokeDasharray: "3 3", strokeWidth: 1 }),
			h("line", { x1: 0, y1: y40, x2: W, y2: y40, stroke: "rgba(56, 232, 214, 0.28)", strokeDasharray: "3 3", strokeWidth: 1 }),
			h("path", { d: dPath, fill: "none", stroke: "#38e8d6", strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" }),
			h("circle", { cx: 3, cy: yOf(wavePts[0].bar), r: 3, fill: "#f5a524" }),
			h("circle", { cx: W - 3, cy: yOf(endPt.bar), r: 3, fill: "#38e8d6" }),
		);
	};

	const streamRows = viewSrc === "plan"
		? plan.entries.map((e, i) => ({
				idx: i, bid: e.bid, title: e.title, version: e.version, skill: e.skill,
				rate: e.rate, mods: e.mods, repeat: e.repeat, expXp: e.expXp, simBar: e.simBar, decay: e.decay,
				ev: evalRes.rows[i] || null,
		  }))
		: evalRes.rows.map((r, i) => ({
				idx: i, bid: r.bid, title: r.title, version: r.version, skill: r.effSr > 0 ? `★${r.effSr.toFixed(2)}` : `#${r.idx}`,
				rate: r.rate, mods: r.mods, repeat: r.repeat, expXp: 0, simBar: null, decay: null,
				ev: r,
		  }));

	return h(
		"div",
		{ className: "c7-split" },
		h(
			"div",
			{ className: "c7-main" },
			h(
				"div",
				{ className: "c7-wave-box" },
				h(
					"div",
					{ className: "ctrl-row" },
					h(
						"div",
						{ className: "seg" },
						h("button", { className: viewSrc === "plan" ? "on" : "", onClick: () => { setViewSrc("plan"); setSelIdx(null); } }, "智能编排"),
						h("button", { className: viewSrc === "check" ? "on" : "", onClick: () => { setViewSrc("check"); setSelIdx(null); } }, `队列体检 (${savedAndLiveList.length})`),
					),
					viewSrc === "check" &&
						h(
							"select",
							{
								value: String(targetPlaylistForEval?.id || ""),
								onMouseDown: grabFocus,
								onChange: (e) => { setCheckPlId(e.target.value); setSelIdx(null); },
							},
							savedAndLiveList.map((p) => h("option", { key: String(p.id), value: String(p.id) }, `${p.name} (${p.entries.length})`)),
						),
					h("span", { className: "spacer" }),
					h(
						"div",
						{ className: "c7-hero-kpis" },
						viewSrc === "plan" && h("div", { className: "c7-hkpi" }, h("span", { className: "c7-hkpi-v ice" }, fmtTime(plan.totalSec)), h("span", { className: "c7-hkpi-k" }, `${plan.entries.length}曲/${plan.totalRuns || 0}局`)),
						viewSrc === "plan" && h("div", { className: "c7-hkpi" }, h("span", { className: `c7-hkpi-v ${(plan.coldRuns || 0) + (plan.hotRuns || 0) > 0 ? "danger" : "gold"}` }, `${Math.round(plan.peakRatio * 100)}%`), h("span", { className: "c7-hkpi-k" }, "Peak恒温")),
						viewSrc === "plan" && totalPrimaryXp > 0 && h("div", { className: "c7-hkpi" }, h("span", { className: "c7-hkpi-v gold" }, `+${fmtXP(totalPrimaryXp)}`), h("span", { className: "c7-hkpi-k" }, "主攻XP")),
						h("div", { className: "c7-hkpi" }, h("span", { className: `c7-hkpi-v ${passPct >= 90 ? "mint" : passPct >= 70 ? "gold" : "danger"}` }, `${passPct}%`), h("span", { className: "c7-hkpi-k" }, "整单稳过")),
					),
				),
				renderWaveSvg(),
			),
			note &&
				h(
					"div",
					{ className: `notice-strip ${note.ok ? "" : "err"}` },
					h("span", { className: note.ok ? "status-ok" : "status-err" }, note.text),
					h("span", { className: "spacer" }),
					lastBackupCode && h("button", { className: "btn btn-xs", onClick: async () => { await copyText(lastBackupCode); setCopied(true); } }, copied ? "已复制" : "备份码"),
				),
			h(
				"div",
				{ className: "table-wrap" },
				!streamRows.length
					? h("div", { className: "empty" }, h("div", { className: "empty-title" }, viewSrc === "plan" ? "在右侧点选目标技能" : "暂无可检测队列"), h("div", { className: "empty-desc" }, viewSrc === "plan" ? "选择至少 1 项已实测过的 7K 技能即可生成 40%–60% 恒温歌单。" : "请先在游戏内开启队列或保存歌单。"))
					: h(
							"table",
							null,
							h(
								"thead",
								null,
								h(
									"tr",
									null,
									h("th", { className: "ctr" }, "#"),
									h("th", null, "谱面"),
									h("th", { className: "ctr" }, "配置"),
									h("th", { className: "num" }, viewSrc === "plan" ? "收益 / 温度" : "预计准度"),
									h("th", { className: "num" }, "稳过率"),
								),
							),
							h(
								"tbody",
								null,
								streamRows.map((r) => {
									const pPct = r.ev?.passRatePct;
									const pColor = pPct == null ? "var(--fg-3)" : pPct >= 88 ? "var(--mint)" : pPct >= 65 ? "var(--gold)" : "var(--danger)";
									return h(
										"tr",
										{
											key: `${r.idx}-${r.bid}-${r.rate}`,
											className: selIdx === r.idx ? "row-sel" : (r.ev?.isLive ? "row-live" : undefined),
											style: { cursor: "pointer" },
											onClick: () => setSelIdx((prev) => (prev === r.idx ? null : r.idx)),
										},
										h("td", { className: "ctr rank" }, r.idx + 1),
										h(
											"td",
											null,
											h("div", { className: "map-name", title: r.title }, r.title),
											h("div", { className: "map-ver" }, `${r.version || `ID:${r.bid}`} · ${r.skill}`),
										),
										h("td", { className: "ctr" }, h("span", { className: "pill" }, `${r.rate.toFixed(2)}x ${r.mods || "NM"}${r.repeat > 1 ? ` ×${r.repeat}` : ""}`)),
										viewSrc === "plan"
											? h(
													"td",
													{ className: "num" },
													h("div", { className: "xp-main" }, r.expXp > 0 ? `+${fmtXP(r.expXp)}` : "控温"),
													h("div", { className: "xp-sub" }, `${Math.round((r.simBar ?? 0.5) * 100)}% · 留${Math.round((r.decay ?? 1) * 100)}%`),
											  )
											: h(
													"td",
													{ className: "num" },
													h("div", { className: "xp-main" }, r.ev?.predAcc != null ? `${r.ev.predAcc.toFixed(1)}%` : "-"),
													h("div", { className: "xp-sub" }, r.ev?.verdict || "-"),
											  ),
										h(
											"td",
											{ className: "num" },
											h("div", { style: { color: pColor, fontWeight: 800 } }, pPct != null ? `${pPct}%` : "-"),
											pPct != null && h("div", { className: "mini-meter" }, h("div", { className: "mini-fill", style: { width: `${clamp(pPct, 5, 100)}%`, background: pColor } })),
										),
									);
								}),
							),
						),
			),
		),
		h(
			"aside",
			{ className: "c7-side" },
			h(
				"div",
				{ className: "c7-pod" },
				h(
					"div",
					{ className: "c7-pod-head" },
					h("span", { className: "c7-pod-title" }, h("span", { className: "brand-pip" }), `7K 目标 (${targets.length})`),
					h(
						"div",
						{ style: { display: "flex", gap: "4px" } },
						h("button", { className: "btn btn-xs", onClick: () => setTargets(dynamicWeakSkills) }, "短板"),
						h("button", { className: "btn btn-xs", onClick: () => setTargets(["accuracy", "focus"].filter((s) => data.skills.includes(s))) }, "准+专"),
						h("button", { className: "btn btn-xs", onClick: () => setTargets(data.skills.filter((s) => data.immuneSet.has(s))) }, "免疫"),
						h("button", { className: "btn btn-xs", onClick: () => setTargets(targets.length === data.skills.length ? [] : [...data.skills]) }, targets.length === data.skills.length ? "清" : "全"),
					),
				),
				h(
					"div",
					{ className: "c7-key-grid" },
					data.skills.map((sk) => {
						const isOn = targets.includes(sk);
						const isImm = data.immuneSet.has(sk);
						const [en, zh] = SKILL_SHORT[sk] || [sk, ""];
						const gain = Number(plan.expectedBySkill?.[sk] || 0);
						return h(
							"button",
							{
								key: sk,
								className: `c7-key ${isOn ? "on" : ""}`,
								onClick: () => {
									setViewSrc("plan");
									setTargets((prev) => (prev.includes(sk) ? prev.filter((x) => x !== sk) : [...prev, sk]));
								},
							},
							h("span", { className: "c7-key-name" }, en, h("span", { className: "c7-key-sub" }, zh)),
							h("span", { className: "c7-key-val" }, gain > 0 ? `+${fmtXP(gain)}` : "", h("span", { className: `sdot ${isImm ? "sdot-imm" : "sdot-mb"}` })),
						);
					}),
				),
			),
			h(
				"div",
				{ className: "c7-pod" },
				h(
					"div",
					{ className: "c7-pod-head" },
					h("span", { className: "c7-pod-title" }, "时长与投放"),
					rateBounds.restricted && h("span", { className: "pill pill-risk" }, `${rateBounds.minRate.toFixed(2)}–${rateBounds.maxRate.toFixed(2)}x`),
				),
				h(
					"div",
					{ className: "ctrl-row" },
					h(
						"div",
						{ className: "seg", style: { flex: 1, display: "grid", gridTemplateColumns: "repeat(4, 1fr)" } },
						[4, 8, 12, 24].map((hr) =>
							h("button", {
								key: hr,
								style: { justifyContent: "center" },
								className: hours === hr ? "on" : "",
								onClick: () => { setViewSrc("plan"); setHours(hr); setPlName(`[SkillPilot] ${hr}h Peak Optimal`); },
							}, `${hr}h`),
						),
					),
					h("button", { className: `btn btn-xs ${keepPeak ? "btn-active" : ""}`, onClick: () => setKeepPeak((v) => !v) }, keepPeak ? "恒温" : "自由"),
				),
				!livePl && (data?.nativePlaylists || []).length > 0 &&
					h(
						"select",
						{
							value: targetPlId,
							onChange: (e) => setTargetPlId(e.target.value),
							style: { width: "100%", fontSize: "11.5px", padding: "5px 8px" },
							title: "当前未在 By Playlist 挂机：默认新建不重名歌单，也可手动指定要覆盖的已有歌单",
						},
						h("option", { value: "" }, "未在挂机歌单 · 默认新建不重名歌单"),
						(data?.nativePlaylists || []).map((p) =>
							h("option", { key: p.id, value: String(p.id) }, `手动覆盖：${p.name} (${p.entries.length}条)`),
						),
					),
				h(
					"button",
					{
						className: "btn btn-primary",
						style: { width: "100%", justifyContent: "center", padding: "8px 12px", fontSize: "12.5px" },
						disabled: saving || !plan.entries.length,
						onClick: doOverwriteActive,
						title: isTargetLive
							? `原位热覆盖当前活跃歌单「${selectedPl.name}」(#${selectedPl.id})，自动备份原单；约 2 秒后点底部 ↻ 热刷新`
							: selectedPl
								? `原位覆盖选定歌单「${selectedPl.name}」(#${selectedPl.id})，自动备份原单（非当前挂机队列，需切换或重启生效）`
								: "当前未检测到活跃 By Playlist 队列，点击将新建一个不重名歌单并落盘",
					},
					saving
						? "写入中..."
						: isTargetLive
							? `🟢 热覆盖「${selectedPl.name.slice(0, 14)}」`
							: selectedPl
								? `覆盖选定「${selectedPl.name.slice(0, 14)}」`
								: "＋ 新建歌单（无活跃队列）",
				),
				h(
					"div",
					{ className: "ctrl-row" },
					h("button", { className: "btn btn-xs", style: { flex: 1, justifyContent: "center" }, disabled: saving || !plan.entries.length, onClick: doSaveNew }, "新建歌单"),
					h("button", { className: "btn btn-xs", style: { flex: 1, justifyContent: "center" }, disabled: !plan.entries.length, onClick: doCopyCode }, "分享码"),
					h("button", { className: `btn btn-xs ${showMore ? "btn-active" : ""}`, onClick: () => setShowMore((v) => !v) }, "配额 ▾"),
				),
				showMore &&
					h(
						"div",
						{ style: { display: "flex", flexDirection: "column", gap: "6px", paddingTop: "6px", borderTop: "1px solid var(--line)" } },
						h("input", { type: "text", value: plName, onMouseDown: grabFocus, onChange: (e) => setPlName(e.target.value), placeholder: "新歌单名称" }),
						h(
							"div",
							{ className: "ctrl-row", style: { justifyContent: "space-between" } },
							h("span", { className: "xp-sub" }, "非免疫上限"),
							h("div", { className: "seg" }, [3, 6, 8].map((c) => h("button", { key: c, className: maxNonImm === c ? "on" : "", onClick: () => setMaxNonImm(c) }, `≤${c}`))),
						),
						h(
							"div",
							{ className: "ctrl-row", style: { justifyContent: "space-between" } },
							h("span", { className: "xp-sub" }, "免疫曲上限"),
							h("div", { className: "seg" }, [5, 10, 15, 20].map((c) => h("button", { key: c, className: maxImm === c ? "on" : "", onClick: () => setMaxImm(c) }, `≤${c}`))),
						),
					),
			),
			inspectedRow
				? h(
						"div",
						{ className: "c7-pod" },
						h(
							"div",
							{ className: "c7-pod-head" },
							h("span", { className: "c7-pod-title" }, "单曲检视"),
							h("button", { className: "btn btn-xs", onClick: () => setSelIdx(null) }, "收起"),
						),
						h("div", { className: "map-name", style: { maxWidth: "100%" } }, inspectedRow.title),
						h("div", { className: "xp-sub" }, `${inspectedRow.version || `ID:${inspectedRow.bid}`} · ${inspectedRow.rate.toFixed(2)}x ${inspectedRow.mods || "NM"}`),
						h(
							"div",
							{ className: "ctrl-row", style: { justifyContent: "space-between" } },
							h("span", { className: "pill pill-pass" }, `稳过 ${inspectedRow.passRatePct ?? "-"}%`),
							inspectedRow.minHp != null && h("span", { className: "pill" }, `低血 ${inspectedRow.minHp}%`),
							inspectedRow.predAcc != null && h("span", { className: "pill pill-xp" }, `准 ${inspectedRow.predAcc.toFixed(1)}%`),
						),
						inspectedRow.chartSummary && h("div", { className: "xp-sub", style: { lineHeight: 1.5 } }, inspectedRow.chartSummary),
						inspectedRow.reason && h("div", { style: { fontSize: "11.5px", color: "var(--fg-2)", lineHeight: 1.45 } }, inspectedRow.reason),
						inspectedPlanEntry && h("div", { className: "xp-sub" }, `热身位移 ${inspectedPlanEntry.deltaMin >= 0 ? "+" : ""}${(inspectedPlanEntry.deltaMin || 0).toFixed(1)}m · ${inspectedPlanEntry.heatTag}`),
				  )
				: h(
						"div",
						{ className: "c7-pod" },
						h("div", { className: "c7-pod-head" }, h("span", { className: "c7-pod-title" }, "物理检视")),
						h("div", { className: "xp-sub", style: { lineHeight: 1.5 } }, "点击左侧任意谱面查看 .osu 峰值密度与血条归因。"),
				  ),
		),
	);
}

function NewMapsTab({ data, chartVersion, onPlaylistsChanged, onNotifyAction }) {
	const rawList = data?.newMaps || [];
	const [subView, setSubView] = React.useState(() => (rawList.length > 0 ? "new" : "gems"));
	const [gemSkill, setGemSkill] = React.useState("all");
	const [gemMaxPlays, setGemMaxPlays] = React.useState(0);
	const [gemMinPass, setGemMinPass] = React.useState(88);
	const [savingScout, setSavingScout] = React.useState(false);

	React.useEffect(() => {
		if (gemSkill !== "all" && !(data?.skills || []).includes(gemSkill)) setGemSkill("all");
	}, [data?.ruleset, data?.skills, gemSkill]);

	const rateBounds = React.useMemo(() => spUnlockedRateBounds(data), [data?.liveProfile?.skills?.speed, data?.skillDetails?.speed]);

	const list = React.useMemo(
		() => rawList.map((m) => {
			const meta = metaCache.get(m.bid);
			const sr = Number(meta?.sr || m.sr || 0);
			const dur = normalizeDurSec(meta?.dur || m.dur || 150) || 150;
			const lnRatio = Number(meta?.lnRatio ?? m.lnRatio ?? 0);
			const objects = Number(meta?.objects ?? m.objects ?? 0);
			const bpm = Number(meta?.bpm ?? m.bpm ?? 0);
			const rec = recommendNewMapRate({ bid: m.bid, dur, sr, lnRatio, objects, bpm }, data?.passStats, { rateBounds });
			return { ...m, sr, dur, lnRatio, objects, bpm, ...rec };
		}),
		[rawList, data?.passStats, rateBounds, chartVersion],
	);

	const isGemsView = subView === "gems";
	const gemPool = React.useMemo(() => {
		if (!isGemsView || !data) return null;
		return buildUnplayedGemPool(data, 5);
	}, [isGemsView, data?.passStats, data?.playedBidCounts, data?.skillDetails, rateBounds, chartVersion]);

	const gemsRes = React.useMemo(() => {
		if (!isGemsView) return { items: [], totalUnplayed: 0, totalModeled: 0 };
		return mineUnplayedGems({
			data,
			pool: gemPool,
			targetSkill: gemSkill,
			maxPlays: gemMaxPlays,
			minPassPct: gemMinPass,
			limit: 50,
		});
	}, [isGemsView, data, gemPool, gemSkill, gemMaxPlays, gemMinPass]);

	const safeLine = data?.passStats?.safeSr || 0;
	const modeledCnt = list.filter((x) => x.physModeled).length;

	const activePl = React.useMemo(() => resolveLiveHotTarget(data), [data?.nativePlaylists, data?.activePlaylistId, data?.activePlaylistSource]);

	const writeScoutPlaylist = async (overwriteActive = false) => {
		const top = gemsRes.items.slice(0, 10);
		if (!top.length || savingScout) return;
		if (overwriteActive && !activePl) return;
		setSavingScout(true);
		try {
			const skTag = gemSkill === "all" ? "全技能" : (SKILL_SHORT[gemSkill]?.[0] || gemSkill);
			const entries = top.map((g) => ({ bid: g.bid, rate: g.idealRate, mods: "", repeat: 1 }));
			if (overwriteActive) {
				const res = await overwritePlaylistById({
					playlistId: activePl.id,
					entries,
					characterId: data.characterId,
					ruleset: "mania7k",
					backupReason: `未打宝藏 Top10 (${skTag}) 覆盖前自动备份`,
				});
				onNotifyAction?.({
					title: `已热覆盖当前歌单「${res.name}」· 2秒热刷新队列`,
					body: `已将 ${res.count} 首高潜力未打宝藏谱原位覆盖到当前歌单并自动备份原单。By Playlist 挂机中约 2 秒后点底部播放条官方 ↻ 按钮即可热刷新队列！`,
					backupCode: res.backupRec?.code || "",
				});
			} else {
				const res = await saveNativePlaylist({
					name: `[SkillPilot] 未打宝藏摸底 (${skTag})`,
					entries,
					characterId: data.characterId,
					ruleset: "mania7k",
					overwrite: false,
				});
				onNotifyAction?.({
					title: `已生成宝藏摸底歌单「${res.name}」· 重启游戏生效`,
					body: `已从本地未打曲库中精选 ${res.count} 首高潜力谱面（每首 1 局安全倍速摸底，已落盘 IndexedDB）。重启一次 oss!idle 后在 By Playlist 点开即可首测并录入真实 XP 榜单！`,
					backupCode: "",
				});
			}
			onPlaylistsChanged?.();
		} catch (e) {
			onNotifyAction?.({
				title: "写入宝藏摸底歌单失败",
				body: e instanceof Error ? e.message : String(e),
				backupCode: "",
			});
		} finally {
			setSavingScout(false);
		}
	};

	return h(
		"div",
		{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
		h(
			"div",
			{ className: "metric-bar" },
			h(
				"div",
				{ className: "seg", style: { marginRight: "8px" } },
				[
					["new", `本轮新图雷达 (${list.length})`],
					["gems", `未打曲库宝藏挖掘${subView === "gems" ? ` (${gemsRes.items.length})` : ""}`],
				].map(([id, lbl]) => h("button", { key: id, className: subView === id ? "on" : "", onClick: () => setSubView(id) }, lbl)),
			),
			h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, "当前稳过基准"), h("span", { className: "metric-v v-gold" }, safeLine > 0 ? `★${safeLine.toFixed(2)}` : "待建立")),
			subView === "new"
				? h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, ".osu 物理建模"), h("span", { className: "metric-v v-mint" }, `${modeledCnt}/${list.length} 首`))
				: h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, "已建模未打曲库"), h("span", { className: "metric-v v-mint" }, `${gemsRes.totalModeled}/${gemsRes.totalUnplayed} 首`)),
			h("span", { className: "spacer" }),
			subView === "gems" &&
				h(
					"button",
					{
						className: "btn btn-xs btn-green",
						disabled: savingScout || !gemsRes.items.length,
						onClick: () => writeScoutPlaylist(false),
						title: "将当前筛选出的前 10 首高潜力未打谱面写成新摸底歌单",
					},
					savingScout ? "写入中..." : "新建 Top10",
				),
			subView === "gems" && activePl &&
				h(
					"button",
					{
						className: "btn btn-xs btn-primary",
						style: { marginLeft: "6px" },
						disabled: savingScout || !gemsRes.items.length,
						onClick: () => writeScoutPlaylist(true),
						title: `用 Top 10 宝藏谱热覆盖当前歌单「${activePl.name}」(#${activePl.id})，自动先备份原单`,
					},
					savingScout ? "写入中..." : "热覆盖",
				),
		),
		subView === "gems" &&
			h(
				"div",
				{ className: "ctrl-bar" },
				h(
					"div",
					{ className: "ctrl-row" },
					h("span", { className: "ctrl-label" }, "游玩门槛"),
					h(
						"div",
						{ className: "seg" },
						[[0, "完全未打 (0次)"], [1, "浅尝 (≤1次)"]].map(([n, lbl]) =>
							h("button", { key: n, className: gemMaxPlays === n ? "on" : "", onClick: () => setGemMaxPlays(n) }, lbl),
						),
					),
					h("span", { className: "ctrl-label", style: { marginLeft: "6px" } }, "安全底线"),
					h(
						"div",
						{ className: "seg" },
						[[80, "≥80%"], [88, "≥88% 稳健"], [94, "≥94% 极稳"]].map(([p, lbl]) =>
							h("button", { key: p, className: gemMinPass === p ? "on" : "", onClick: () => setGemMinPass(p) }, lbl),
						),
					),
					h("span", { className: "spacer" }),
					h("span", { className: "meta-bar" }, "基于 64MB 本地 .osu 物理特征（LN/纵连/SV/和弦/平滑度）× 5分钟长曲倍率挖掘"),
				),
				h(
					"div",
					{ className: "ctrl-row", style: { flexWrap: "wrap", gap: "4px" } },
					h("button", { className: `btn btn-xs ${gemSkill === "all" ? "btn-active" : ""}`, onClick: () => setGemSkill("all") }, "全部潜力图"),
					(data?.skills || []).map((sk) =>
						h("button", { key: sk, className: `btn btn-xs ${gemSkill === sk ? "btn-active" : ""}`, onClick: () => setGemSkill(sk) }, SKILL_SHORT[sk]?.[0] || sk),
					),
				),
			),
		h(
			"div",
			{ className: "table-wrap" },
			subView === "new"
				? (!list.length
						? h(
								"div",
								{ className: "empty" },
								h("div", { className: "empty-title" }, "本次会话暂未发现新下载谱面"),
								h("div", { className: "empty-desc" }, "在游戏 #maps 下载新的 7K 谱面后可点右上角「扫描新图」，或切换到上方「未打曲库宝藏挖掘」直接淘本地未打过的 7K 粮图！"),
							)
						: h(
								"table",
								null,
								h(
									"thead",
									null,
									h(
										"tr",
										null,
										h("th", { className: "ctr" }, "捕获时间"),
										h("th", null, "新谱面 / 难度"),
										h("th", { className: "num" }, "原曲长"),
										h("th", { className: "ctr" }, "推荐首测 Rate"),
										h("th", { className: "ctr" }, "首测通关与准度预测"),
										h("th", { className: "num" }, "有效时长 (倍率)"),
										h("th", null, "试打定位"),
									),
								),
								h(
									"tbody",
									null,
									list.map((m) => {
										const st = m.pred?.status;
										const pCls = st === "pass" ? "pill-pass" : st === "fail" ? "pill-fail" : st === "risk" ? "pill-risk" : "pill-unk";
										const dCls = st === "pass" ? "sdot-pass" : st === "fail" ? "sdot-fail" : st === "risk" ? "sdot-risk" : "";
										return h(
											"tr",
											{ key: m.bid },
											h("td", { className: "ctr xp-sub" }, fmtAgo(m.detectedAt)),
											h(
												"td",
												null,
												h("div", { className: "map-name", title: m.title }, m.title),
												h(
													"div",
													{ className: "map-ver" },
													`${m.version || `ID:${m.bid}`}${m.sr ? ` · 原★${m.sr.toFixed(2)}` : ""}${!m.physicsTag && m.lnRatio >= 0.35 ? ` · LN ${Math.round(m.lnRatio * 100)}%` : ""}`,
													m.physicsTag && h("span", { className: "phys-tag" }, m.physicsTag),
												),
											),
											h("td", { className: "num" }, fmtTime(m.dur)),
											h(
												"td",
												{ className: "ctr" },
												h("span", { className: "pill pill-xp" }, `${m.idealRate.toFixed(2)}x`),
												m.effSr > 0 && h("div", { className: "xp-sub" }, `等效 ★${m.effSr.toFixed(2)}`),
											),
											h(
												"td",
												{ className: "ctr" },
												h("span", { className: `pill ${pCls}`, title: m.pred?.reason || "" }, dCls && h("span", { className: `sdot ${dCls}` }), `${m.pred?.verdict || "待测"}${m.pred?.passRatePct != null ? ` ${m.pred.passRatePct}%` : ""}`),
												m.pred?.predAcc != null && h("div", { className: "xp-sub" }, `预计 ${m.pred.predAcc.toFixed(1)}% ±${(m.pred.accStd || 1).toFixed(1)}%`),
											),
											h("td", { className: "num" }, `${fmtTime(m.effSec)} (${m.lenMult}x)`),
											h("td", { className: "xp-sub" }, m.hint),
										);
									}),
								),
							))
				: (!gemsRes.items.length
						? h(
								"div",
								{ className: "empty" },
								h("div", { className: "empty-title" }, gemsRes.totalModeled === 0 ? "本地未打曲库尚未完成 .osu 物理建模" : "当前筛选条件下未找到匹配的高潜力粮图"),
								h("div", { className: "empty-desc" }, gemsRes.totalModeled === 0 ? "请前往「设置与悬浮窗 → 立即全库建模」解析本地 .osu 缓存（64MB 独立库），完成后即可全库挖掘未打宝藏图。" : "可尝试放宽安全底线至 ≥80%、切换「浅尝 (≤1次)」或选择「全部潜力图」。"),
							)
						: h(
								"table",
								null,
								h(
									"thead",
									null,
									h(
										"tr",
										null,
										h("th", { className: "ctr" }, "#"),
										h("th", null, "未打潜力谱面 / 物理特征"),
										h("th", { className: "ctr" }, "主匹配技能"),
										h("th", { className: "ctr" }, "安全首测 Rate"),
										h("th", { className: "ctr" }, "通关与准度预测"),
										h("th", { className: "num" }, "有效时长 (倍率)"),
										h("th", { className: "ctr" }, "潜力分"),
									),
								),
								h(
									"tbody",
									null,
									gemsRes.items.map((g, idx) =>
										h(
											"tr",
											{ key: g.bid },
											h("td", { className: `ctr rank ${idx < 3 ? `rank-${idx + 1}` : ""}` }, idx + 1),
											h(
												"td",
												null,
												h("div", { className: "map-name", title: g.title }, g.title, g.playCnt === 0 && h("span", { className: "badge badge-new", style: { marginLeft: "6px" } }, "未打")),
												h(
													"div",
													{ className: "map-ver" },
													`${g.version || `ID:${g.bid}`}${g.sr ? ` · 原★${g.sr.toFixed(2)}` : ""}`,
													g.reasonTag && h("span", { className: "phys-tag" }, g.reasonTag),
												),
											),
											h("td", { className: "ctr" }, h("span", { className: "pill pill-xp" }, SKILL_SHORT[g.bestSkill]?.[0] || g.bestSkill)),
											h(
												"td",
												{ className: "ctr" },
												h("span", { className: "pill" }, `${g.idealRate.toFixed(2)}x NM`),
												g.effSr > 0 && h("div", { className: "xp-sub" }, `等效 ★${g.effSr.toFixed(2)}`),
											),
											h(
												"td",
												{ className: "ctr" },
												h("span", { className: `pill ${g.passRatePct >= 92 ? "pill-pass" : "pill-risk"}`, title: g.pred?.reason || "" }, `${g.passRatePct}% 稳过`),
												g.pred?.predAcc != null && h("div", { className: "xp-sub" }, `预计 ${g.pred.predAcc.toFixed(1)}%`),
											),
											h("td", { className: "num" }, `${fmtTime(g.effSec)} (${g.lenMult}x)`),
											h("td", { className: "ctr" }, h("span", { className: `pill ${g.gemScore >= 75 ? "pill-pass" : "pill-xp"}` }, `${g.gemScore}`)),
										),
									),
								),
							)),
		),
	);
}

function SentinelToast({ alert, pos, onJump, onDismiss }) {
	if (!alert) return null;
	const badgeCls = alert.severity === "danger" ? "sentinel-toast-badge-danger" : alert.severity === "warn" ? "sentinel-toast-badge-warn" : "sentinel-toast-badge-ok";
	return h(
		"div",
		{ className: `offline-toast ${pos === "center" ? "pos-center" : "pos-top-right"}`, role: "status", "aria-label": "挂机哨兵提醒" },
		h(
			"div",
			{ className: "toast-head" },
			h("span", { className: `badge ${badgeCls}` }, alert.badge || "哨兵提醒"),
			h("span", { className: "toast-title" }, alert.title),
			h("span", { className: "spacer" }),
			h("button", { className: "close-btn", onClick: () => onDismiss?.(alert.id), title: "关闭（4小时内不再重复提醒）" }, h(Icon, { name: "close", size: 13 })),
		),
		h("div", { className: "toast-sub", style: { margin: "6px 0 10px", lineHeight: 1.5 } }, alert.detail),
		h(
			"div",
			{ className: "toast-actions" },
			h("button", { className: "btn", onClick: () => onDismiss?.(alert.id) }, "4h 内静音"),
			alert.jumpTab && h("button", { className: "btn btn-primary", onClick: () => onJump?.(alert.jumpTab, alert.id) }, alert.cta || "前往处理"),
		),
	);
}

function OfflineToast({ summary, pos, onOpenHistory, onDismiss }) {
	if (!summary) return null;
	const skillPairs = Object.entries(summary.bySkill || {}).slice(0, 6);
	const xph = summary.durationSec >= 60 ? (summary.totalXp / (summary.durationSec / 3600)) : 0;
	return h(
		"div",
		{ className: `offline-toast ${pos === "center" ? "pos-center" : "pos-top-right"}`, role: "status", "aria-label": "离线挂机战报" },
		h(
			"div",
			{ className: "toast-head" },
			h("span", { className: "badge badge-new" }, "离线战报"),
			h("span", { className: "toast-title" }, "离开期间挂机收益结算"),
			h("span", { className: "spacer" }),
			h("button", { className: "close-btn", onClick: onDismiss, title: "关闭" }, h(Icon, { name: "close", size: 13 })),
		),
		h(
			"div",
			{ className: "toast-sub" },
			`离线 ${fmtDurationLong(summary.durationSec)} (${fmtDateTime(summary.closedAt)} → ${fmtDateTime(summary.openedAt)})`,
		),
		h(
			"div",
			{ className: "toast-hero" },
			h("span", { className: "toast-xp" }, `+${fmtXP(summary.totalXp)} XP`),
			h("span", { className: "toast-sub" }, `${summary.plays} 局${xph > 0 ? ` · ${fmtXP(xph)}/h` : ""}`),
		),
		skillPairs.length > 0 &&
			h(
				"div",
				{ className: "toast-skills" },
				skillPairs.map(([sk, v]) =>
					h("span", { key: sk, className: "pill pill-xp" }, `${sk} +${fmtXP(v)}`),
				),
			),
		h(
			"div",
			{ className: "toast-actions" },
			h("button", { className: "btn", onClick: onOpenHistory }, "查看战报记录"),
			h("button", { className: "btn btn-primary", onClick: onDismiss }, "知道了"),
		),
	);
}

function OfflineHistoryTab({ history, data, refreshCfg, onUpdateRefreshCfg, onPreviewPopup, onClearHistory }) {
	const [subView, setSubView] = React.useState("session");
	const [chartScope, setChartScope] = React.useState("last50");
	const [hoverBarIdx, setHoverBarIdx] = React.useState(-1);
	const [hoverDayIdx, setHoverDayIdx] = React.useState(-1);

	const totalSessions = history.length;
	const totalDur = history.reduce((a, x) => a + (x.durationSec || 0), 0);
	const totalPlays = history.reduce((a, x) => a + (x.plays || 0), 0);
	const totalXp = history.reduce((a, x) => a + (x.totalXp || 0), 0);

	const sessionChart = React.useMemo(
		() => buildSessionChartData(data?.recentPlayLog || [], chartScope, SP_LAUNCH_AT),
		[data?.recentPlayLog, chartScope],
	);

	// Merge SQLite 30-day daily XP with saved daily character snapshots for rich Progress Timeline
	const timelinePoints = React.useMemo(() => {
		const ruleset = data?.ruleset || "mania7k";
		const byDate = new Map();
		for (const d of data?.dailyXpSeries || []) {
			byDate.set(d.date, {
				date: d.date,
				plays: d.plays,
				fails: d.fails,
				totalXp: d.totalXp,
				avgAcc: d.avgAcc,
				pp: 0,
				rank: 0,
				totalPrestige: 0,
			});
		}
		const snaps = (data?.progressSnapshots || loadProgressSnapshots()).filter((s) => s.ruleset === ruleset);
		for (const s of snaps) {
			const cur = byDate.get(s.date) || { date: s.date, plays: s.plays || 0, fails: 0, totalXp: s.totalXp || 0, avgAcc: s.avgAcc || 0, pp: 0, rank: 0, totalPrestige: 0 };
			byDate.set(s.date, {
				...cur,
				pp: Number(s.pp || cur.pp || 0),
				rank: Number(s.rank || cur.rank || 0),
				avgAcc: Number(s.avgAcc || cur.avgAcc || 0),
				totalPrestige: Number(s.totalPrestige || cur.totalPrestige || 0),
				plays: Math.max(cur.plays, Number(s.plays || 0)),
				totalXp: Math.max(cur.totalXp, Number(s.totalXp || 0)),
			});
		}
		return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-30);
	}, [data?.dailyXpSeries, data?.progressSnapshots, data?.ruleset]);

	const activeBar = hoverBarIdx >= 0 && hoverBarIdx < sessionChart.bars.length
		? sessionChart.bars[hoverBarIdx]
		: sessionChart.bars[sessionChart.bars.length - 1] || null;
	const activeDay = hoverDayIdx >= 0 && hoverDayIdx < timelinePoints.length
		? timelinePoints[hoverDayIdx]
		: timelinePoints[timelinePoints.length - 1] || null;

	const svgW = 760;
	const svgH = 166;
	const padX = 12;
	const padY = 14;
	const innerW = svgW - padX * 2;
	const innerH = svgH - padY * 2;

	const { maxBarXp, maxDayXp, usePpLine, lineMin, lineSpan, timelinePolyline } = React.useMemo(() => {
		const mBar = Math.max(1, ...sessionChart.bars.map((b) => Number(b.totalXp || 0)));
		const mDay = Math.max(1, ...timelinePoints.map((d) => Number(d.totalXp || 0)));
		const pVals = timelinePoints.map((d) => d.pp).filter((v) => v > 0);
		const aVals = timelinePoints.map((d) => d.avgAcc).filter((v) => v > 0);
		const isPp = pVals.length >= 2;
		const lMin = isPp ? Math.min(...pVals) * 0.985 : (aVals.length ? Math.max(70, Math.min(...aVals) - 1.5) : 85);
		const lMax = isPp ? Math.max(...pVals) * 1.015 : (aVals.length ? Math.min(100, Math.max(...aVals) + 1) : 100);
		const lSpan = Math.max(0.5, lMax - lMin);
		const poly = timelinePoints
			.map((pt, i) => {
				const val = isPp ? pt.pp : pt.avgAcc;
				if (!(val > 0)) return null;
				const x = padX + (timelinePoints.length <= 1 ? innerW / 2 : (i / (timelinePoints.length - 1)) * innerW);
				const y = padY + innerH - clamp((val - lMin) / lSpan, 0, 1) * innerH;
				return `${x.toFixed(1)},${y.toFixed(1)}`;
			})
			.filter(Boolean)
			.join(" ");
		return { maxBarXp: mBar, maxDayXp: mDay, usePpLine: isPp, lineMin: lMin, lineSpan: lSpan, timelinePolyline: poly };
	}, [sessionChart.bars, timelinePoints]);

	return h(
		"div",
		{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
		h(
			"div",
			{ className: "metric-bar" },
			h(
				"div",
				{ className: "seg", style: { marginRight: "8px" } },
				[
					["session", "单局 XP 柱图"],
					["timeline", `演进时间轴 (${timelinePoints.length}天)`],
					["offline", `离线战报 (${totalSessions})`],
				].map(([id, lbl]) => h("button", { key: id, className: subView === id ? "on" : "", onClick: () => setSubView(id) }, lbl)),
			),
			subView === "session" &&
				h(
					"div",
					{ className: "seg" },
					[
						["session", "本次启动"],
						["last50", "最近 50 局"],
						["h24", "近 24h"],
					].map(([sc, lbl]) => h("button", { key: sc, className: chartScope === sc ? "on" : "", onClick: () => { setChartScope(sc); setHoverBarIdx(-1); } }, lbl)),
				),
			subView === "offline" &&
				h(
					React.Fragment,
					null,
					h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, "累计离线"), h("span", { className: "metric-v" }, fmtDurationLong(totalDur))),
					h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, "累计局数"), h("span", { className: "metric-v" }, `${totalPlays} 局`)),
					h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, "累计总 XP"), h("span", { className: "metric-v v-gold" }, `+${fmtXP(totalXp)}`)),
				),
			h("span", { className: "spacer" }),
			subView === "offline" &&
				h(
					React.Fragment,
					null,
					h(
						"button",
						{ className: `btn btn-xs ${refreshCfg.offlinePopup ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ offlinePopup: !refreshCfg.offlinePopup }) },
						refreshCfg.offlinePopup ? "进游弹窗: 开" : "进游弹窗: 关",
					),
					h("button", { className: "btn btn-xs", style: { marginLeft: "6px" }, onClick: () => onPreviewPopup(history[0] || data?.recentPreview || null) }, "预览弹窗"),
					h("button", { className: "btn btn-xs", style: { marginLeft: "4px" }, disabled: !history.length, onClick: onClearHistory }, "清空记录"),
				),
		),
		subView === "session"
			? h(
					"div",
					{ className: "chart-wrap" },
					h(
						"div",
						{ className: "kpi-row" },
						h("div", { className: "kpi-box" }, h("span", { className: "kpi-k" }, "统计局数 (含 Fail)"), h("span", { className: "kpi-v" }, `${sessionChart.plays}${sessionChart.fails > 0 ? ` (${sessionChart.fails}F)` : ""}`)),
						h("div", { className: "kpi-box" }, h("span", { className: "kpi-k" }, "局均产出 / 峰值 XP"), h("span", { className: "kpi-v rose" }, `${fmtXP(sessionChart.avgXp)} · 峰 ${fmtXP(sessionChart.bestXp)}`)),
						h("div", { className: "kpi-box" }, h("span", { className: "kpi-k" }, "平均准度"), h("span", { className: "kpi-v mint" }, sessionChart.avgAcc > 0 ? `${sessionChart.avgAcc.toFixed(2)}%` : "--%")),
						h(
							"div",
							{ className: "kpi-box" },
							h("span", { className: "kpi-k" }, "末段 vs 初期效率"),
							h(
								"span",
								{ className: `kpi-v ${sessionChart.latestVsFirstPct == null ? "" : sessionChart.latestVsFirstPct >= 0 ? "mint" : "rose"}` },
								sessionChart.latestVsFirstPct == null ? "-" : `${sessionChart.latestVsFirstPct >= 0 ? "+" : ""}${sessionChart.latestVsFirstPct}%`,
							),
						),
					),
					h(
						"div",
						{ className: "svg-card" },
						h(
							"div",
							{ className: "svg-head" },
							h("span", { className: "svg-title" }, h("span", { className: "brand-pip" }), "单局总 XP 波动柱状图（冰青=Pass · 暗红底线=Fail）"),
							h(
								"span",
								{ className: "svg-readout" },
								activeBar
									? `${fmtDateTime(activeBar.playedAt)} · ${activeBar.title} (${activeBar.rate.toFixed(2)}x) · ${activeBar.passed ? `+${fmtXP(activeBar.totalXp)} XP` : "FAIL"} · ${activeBar.acc.toFixed(1)}%${activeBar.topSkill ? ` · 主 ${SKILL_SHORT[activeBar.topSkill]?.[0] || activeBar.topSkill}` : ""}`
									: "悬停任意柱体查看单局详情",
							),
						),
						!sessionChart.bars.length
							? h("div", { className: "empty", style: { padding: "28px 12px" } }, h("div", { className: "empty-desc" }, chartScope === "session" ? "本次启动后尚未产生新局，可切换上方「最近 50 局」或「近 24h」查看历史波动。" : "当前时间窗口暂无游玩记录。"))
							: h(
									"svg",
									{ className: "svg-canvas", viewBox: `0 0 ${svgW} ${svgH}`, preserveAspectRatio: "xMidYMid meet", style: { width: "100%", height: "auto", maxHeight: "184px", display: "block" } },
									h(
										"defs",
										null,
										h(
											"linearGradient",
											{ id: "spBarGrad", x1: "0", y1: "0", x2: "0", y2: "1" },
											h("stop", { offset: "0%", stopColor: "#38e8d6" }),
											h("stop", { offset: "100%", stopColor: "#169c90", stopOpacity: "0.78" }),
										),
									),
									[0.25, 0.5, 0.75, 1].map((g) => {
										const gy = padY + innerH * (1 - g);
										return h("line", { key: g, x1: padX, y1: gy, x2: svgW - padX, y2: gy, stroke: "rgba(255,255,255,0.06)", strokeDasharray: "3 4" });
									}),
									sessionChart.bars.map((b, i) => {
										const n = sessionChart.bars.length;
										const slotW = innerW / Math.max(1, n);
										const barW = Math.max(4, Math.min(22, slotW - 3));
										const bx = padX + i * slotW + (slotW - barW) / 2;
										const bh = b.passed ? Math.max(4, (Number(b.totalXp || 0) / maxBarXp) * innerH) : 10;
										const by = padY + innerH - bh;
										const isHot = i === hoverBarIdx;
										return h("rect", {
											key: `${b.playedAt}-${i}`,
											x: bx.toFixed(1),
											y: by.toFixed(1),
											width: barW.toFixed(1),
											height: bh.toFixed(1),
											rx: 2,
											fill: !b.passed ? "rgba(248,113,113,0.48)" : "url(#spBarGrad)",
											stroke: isHot ? "#ffffff" : (!b.passed ? "#f87171" : "none"),
											strokeWidth: isHot ? 1.4 : 0.8,
											opacity: hoverBarIdx >= 0 && !isHot ? 0.52 : 1,
											style: { cursor: "pointer" },
											onMouseEnter: () => setHoverBarIdx((prev) => (prev === i ? prev : i)),
										});
									}),
								),
					),
				)
			: subView === "timeline"
				? h(
						"div",
						{ className: "chart-wrap" },
						h(
							"div",
							{ className: "svg-card" },
							h(
								"div",
								{ className: "svg-head" },
								h("span", { className: "svg-title" }, h("span", { className: "brand-pip" }), `近 ${timelinePoints.length} 天实力演进双轨图（冰青柱=日总 XP · 翡翠折线=${usePpLine ? "总 PP" : "日均准度 %"}）`),
								h(
									"span",
									{ className: "svg-readout" },
									activeDay
										? `${activeDay.date} · ${activeDay.plays}局 · +${fmtXP(activeDay.totalXp)} XP${activeDay.pp > 0 ? ` · ${Math.round(activeDay.pp)}pp` : ""}${activeDay.avgAcc > 0 ? ` · 均准 ${activeDay.avgAcc.toFixed(2)}%` : ""}${activeDay.rank > 0 ? ` · #${activeDay.rank}` : ""}`
										: "每日自动落盘快照，换机可通过 JSON 迁移包完整保留",
								),
							),
							!timelinePoints.length
								? h("div", { className: "empty", style: { padding: "24px 12px" } }, h("div", { className: "empty-desc" }, "近 30 天暂无 SQLite 战绩或每日快照数据。"))
								: h(
										"svg",
										{ className: "svg-canvas", viewBox: `0 0 ${svgW} ${svgH}`, preserveAspectRatio: "xMidYMid meet", style: { width: "100%", height: "auto", maxHeight: "184px", display: "block" } },
										[0.25, 0.5, 0.75, 1].map((g) => {
											const gy = padY + innerH * (1 - g);
											return h("line", { key: g, x1: padX, y1: gy, x2: svgW - padX, y2: gy, stroke: "rgba(255,255,255,0.06)", strokeDasharray: "3 4" });
										}),
										timelinePoints.map((pt, i) => {
											const n = timelinePoints.length;
											const slotW = innerW / Math.max(1, n);
											const barW = Math.max(6, Math.min(26, slotW - 5));
											const bx = padX + i * slotW + (slotW - barW) / 2;
											const bh = Math.max(3, (Number(pt.totalXp || 0) / maxDayXp) * innerH * 0.85);
											const by = padY + innerH - bh;
											const isHot = i === hoverDayIdx;
											return h("rect", {
												key: pt.date,
												x: bx.toFixed(1),
												y: by.toFixed(1),
												width: barW.toFixed(1),
												height: bh.toFixed(1),
												rx: 2,
												fill: isHot ? "rgba(56, 232, 214, 0.76)" : "rgba(56, 232, 214, 0.34)",
												style: { cursor: "pointer" },
												onMouseEnter: () => setHoverDayIdx((prev) => (prev === i ? prev : i)),
											});
										}),
										timelinePolyline &&
											h("polyline", {
												fill: "none",
												stroke: "#2dd4a0",
												strokeWidth: 2.2,
												strokeLinecap: "round",
												strokeLinejoin: "round",
												points: timelinePolyline,
											}),
										timelinePoints.map((pt, i) => {
											const val = usePpLine ? pt.pp : pt.avgAcc;
											if (!(val > 0)) return null;
											const cx = padX + (timelinePoints.length <= 1 ? innerW / 2 : (i / (timelinePoints.length - 1)) * innerW);
											const cy = padY + innerH - clamp((val - lineMin) / lineSpan, 0, 1) * innerH;
											return h("circle", {
												key: `pt-${pt.date}`,
												cx: cx.toFixed(1),
												cy: cy.toFixed(1),
												r: i === hoverDayIdx ? 4.5 : 2.8,
												fill: i === hoverDayIdx ? "#fff" : "#2dd4a0",
												stroke: "#0d0d12",
												strokeWidth: 1.2,
												style: { cursor: "pointer" },
												onMouseEnter: () => setHoverDayIdx((prev) => (prev === i ? prev : i)),
											});
										}),
									),
						),
						timelinePoints.length > 0 &&
							h(
								"div",
								{ className: "gene-card" },
								h(
									"table",
									null,
									h(
										"thead",
										null,
										h(
											"tr",
											null,
											h("th", null, "日期"),
											h("th", { className: "num" }, "当日局数"),
											h("th", { className: "num" }, "当日总 XP"),
											h("th", { className: "num" }, "均准度"),
											h("th", { className: "num" }, "快照总 PP"),
											h("th", { className: "ctr" }, "全服排名 / 总转生"),
										),
									),
									h(
										"tbody",
										null,
										timelinePoints.slice().reverse().slice(0, 14).map((pt) =>
											h(
												"tr",
												{ key: pt.date },
												h("td", { className: "map-name" }, pt.date),
												h("td", { className: "num" }, `${pt.plays} 局${pt.fails > 0 ? ` (${pt.fails}F)` : ""}`),
												h("td", { className: "num xp-main" }, `+${fmtXP(pt.totalXp)}`),
												h("td", { className: "num mint-main" }, pt.avgAcc > 0 ? `${pt.avgAcc.toFixed(2)}%` : "-"),
												h("td", { className: "num" }, pt.pp > 0 ? `${Math.round(pt.pp).toLocaleString()}pp` : "-"),
												h("td", { className: "ctr xp-sub" }, `${pt.rank > 0 ? `#${pt.rank}` : "-"}${pt.totalPrestige > 0 ? ` · P总 ${pt.totalPrestige}` : ""}`),
											),
										),
									),
								),
							),
					)
				: h(
						"div",
						{ className: "table-wrap" },
						!history.length
							? h(
									"div",
									{ className: "empty" },
									h("div", { className: "empty-title" }, "暂无离线挂机结算记录"),
									h("div", { className: "empty-desc" }, "插件每 20 秒自动记录在线心跳。下次关闭游戏超过 1 分钟再重新打开时，将自动汇总期间结算的局数与 XP 并弹出战报。"),
								)
							: h(
									"table",
									null,
									h(
										"thead",
										null,
										h(
											"tr",
											null,
											h("th", null, "离线时段"),
											h("th", { className: "num" }, "离开时长"),
											h("th", { className: "num" }, "完成局数"),
											h("th", { className: "num" }, "离线总 XP"),
											h("th", { className: "num" }, "时均效率"),
											h("th", null, "主要技能收益"),
											h("th", { className: "ctr" }, "回看"),
										),
									),
									h(
										"tbody",
										null,
										history.map((rec) => {
											const xph = rec.durationSec >= 60 ? (rec.totalXp / (rec.durationSec / 3600)) : 0;
											const topSkills = Object.entries(rec.bySkill || {}).slice(0, 5);
											return h(
												"tr",
												{ key: rec.id },
												h(
													"td",
													null,
													h("div", { className: "map-name" }, `${fmtDateTime(rec.closedAt)} → ${fmtDateTime(rec.openedAt)}`),
													rec.topMaps?.length
														? h("div", { className: "map-ver" }, `主力谱面: ${rec.topMaps[0].title} (${rec.topMaps[0].plays}局)`)
														: h("div", { className: "map-ver" }, rec.ruleset ? rec.ruleset.toUpperCase() : ""),
												),
												h("td", { className: "num" }, fmtDurationLong(rec.durationSec)),
												h("td", { className: "num" }, `${rec.plays} 局`),
												h("td", { className: "num xp-main" }, `+${fmtXP(rec.totalXp)}`),
												h("td", { className: "num" }, xph > 0 ? `${fmtXP(xph)}/h` : "-"),
												h(
													"td",
													null,
													h(
														"div",
														{ className: "ctrl-row", style: { gap: "4px" } },
														topSkills.length
															? topSkills.map(([sk, v]) => h("span", { key: sk, className: "pill pill-xp" }, `${sk} +${fmtXP(v)}`))
															: h("span", { className: "xp-sub" }, "无正 XP"),
													),
												),
												h("td", { className: "ctr" }, h("button", { className: "btn btn-xs", onClick: () => onPreviewPopup(rec) }, "重放弹窗")),
											);
										}),
									),
								),
					),
	);
}

function PassCheckTab({ data, chartVersion }) {
	const liveQueue = React.useMemo(() => readLiveQueueReadOnly(data?.ruleset), [data?.ruleset, data?.updatedAt]);
	const playlists = React.useMemo(() => {
		const base = data?.nativePlaylists || [];
		if (liveQueue?.entries?.length) {
			const totalRuns = liveQueue.entries.reduce((s, e) => s + Math.max(1, Number(e.repeat || 1)), 0);
			const virtualPl = {
				id: "__live_queue__",
				name: `实时播放队列 (${liveQueue.loopMode})`,
				entries: liveQueue.entries,
				totalRuns,
			};
			return [virtualPl, ...base];
		}
		return base;
	}, [data?.nativePlaylists, liveQueue]);

	const [selectedId, setSelectedId] = React.useState(() => (playlists[0]?.id != null ? String(playlists[0].id) : String(data?.activePlaylistId || "")));
	const [filterMode, setFilterMode] = React.useState("all");
	const [chartVer, setChartVer] = React.useState(0);
	const [scanningCharts, setScanningCharts] = React.useState(false);

	React.useEffect(() => {
		if (!playlists.some((p) => String(p.id) === String(selectedId))) {
			setSelectedId(playlists[0]?.id != null ? String(playlists[0].id) : "");
		}
	}, [playlists, selectedId]);

	const activePl = playlists.find((p) => String(p.id) === String(selectedId)) || playlists[0] || null;

	React.useEffect(() => {
		if (!activePl?.entries?.length) return;
		let alive = true;
		const bids = activePl.entries.map((e) => e.bid);
		const missing = bids.filter((id) => !chartCache.has(id));
		if (!missing.length) return;
		setScanningCharts(true);
		ensureChartsLoaded(missing).then((n) => {
			if (!alive) return;
			setScanningCharts(false);
			if (n > 0) setChartVer((v) => v + 1);
		});
		return () => { alive = false; };
	}, [activePl?.id, activePl?.entries?.length]);

	const passThermalCtx = React.useMemo(() => {
		const shape = data?.warmProfile?.shape || spWarmShape(Number(data?.skillDetails?.stamina?.upgrades || 0), data?.warmProfile?.warmGenes || {});
		const startMin = data?.warmup?.live && Number.isFinite(data?.warmup?.minutes)
			? Number(data.warmup.minutes)
			: shape.minutesAtBar(0.5);
		const physKeys = SP_PHYSICAL_SKILLS[data?.ruleset || "mania7k"] || SP_PHYSICAL_SKILLS.mania7k;
		const physLvs = physKeys.map((k) => Number(data?.skillDetails?.[k]?.level || 0)).filter((v) => v > 0);
		const avgPhysLv = physLvs.length ? physLvs.reduce((a, b) => a + b, 0) / physLvs.length : 100;
		const focusEffLv = spGetFocusEffLevel(data?.ruleset || "mania7k", data?.skillDetails);
		const focusDrift = focusEffLv != null ? spFocusDriftModel(focusEffLv) : null;
		return {
			ruleset: data?.ruleset || "mania7k",
			shape,
			warmGenes: data?.warmProfile?.warmGenes || {},
			startMin,
			safeSr: data?.passStats?.safeSr || 0,
			xpPace: data?.xpPace || null,
			avgPhysLv,
			focusDrift,
			rateBounds: spUnlockedRateBounds(data),
		};
	}, [data]);

	const evalRes = React.useMemo(
		() => evaluatePlaylistPassFail(activePl, data?.passStats, data?.livePred, passThermalCtx),
		[activePl, data?.passStats, data?.livePred, passThermalCtx, chartVer, chartVersion],
	);
	const plThermalTrace = evalRes.thermalTrace || null;
	const parsedChartCnt = evalRes.rows.filter((r) => r.hasChart).length;
	const riskTotal = evalRes.counts.risk + evalRes.counts.fluke + evalRes.counts.fail;
	const visibleRows = filterMode === "issues"
		? evalRes.rows.filter((r) => r.status === "fail" || r.status === "fluke" || r.status === "risk")
		: evalRes.rows;
	const knownTotal = evalRes.counts.pass + riskTotal;
	const overallPassPct = knownTotal ? Math.round((evalRes.counts.pass / knownTotal) * 100) : 0;
	const lp = data?.livePred;

	return h(
		"div",
		{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
		h(
			"div",
			{ className: "ctrl-bar" },
			h(
				"div",
				{ className: "ctrl-row" },
				h("span", { className: "ctrl-label" }, "检测歌单"),
				h(
					"select",
					{
						value: activePl?.id != null ? String(activePl.id) : "",
						onMouseDown: grabFocus,
						onChange: (e) => setSelectedId(e.target.value),
					},
					playlists.length
						? playlists.map((p) =>
								h("option", { key: String(p.id), value: String(p.id) }, `${p.id === "__live_queue__" ? "[实时] " : p.id === data.activePlaylistId ? "[当前] " : ""}${p.name} (${p.entries.length}条${p.totalRuns > p.entries.length ? `/共${p.totalRuns}局` : ""})`),
							)
						: h("option", { value: "" }, "暂无已保存歌单"),
				),
				h(
					"div",
					{ className: "seg" },
					[
						["all", `全部曲目 (${evalRes.rows.length})`],
						["issues", `仅看风险项 (${riskTotal})`],
					].map(([id, lbl]) =>
						h("button", { key: id, className: filterMode === id ? "on" : "", onClick: () => setFilterMode(id) }, lbl),
					),
				),
				h("span", { className: "spacer" }),
				lp &&
					h(
						"span",
						{ className: `pill ${lp.status === "fail" ? "pill-fail" : lp.status === "pass" ? "pill-pass" : ""}` },
						h("span", { className: `sdot ${lp.status === "fail" ? "sdot-fail" : lp.status === "pass" ? "sdot-pass" : "sdot-imm"}` }),
						`正在游玩: ${lp.label}`,
					),
			),
		),
		h(
			"div",
			{ className: "metric-bar" },
			h("div", { className: "metric-item", title: "预估通关概率 ≥88%" }, h("span", { className: "metric-k" }, "稳过"), h("span", { className: "metric-v v-mint" }, `${evalRes.counts.pass}`)),
			h("div", { className: "metric-item", title: "预估通关概率 65%–87%" }, h("span", { className: "metric-k" }, "偏危"), h("span", { className: "metric-v", style: { color: "#fde047" } }, `${evalRes.counts.risk}`)),
			h("div", { className: "metric-item", title: "偶发混过概率 35%–64%" }, h("span", { className: "metric-k" }, "混过"), h("span", { className: "metric-v", style: { color: "#fdba74" } }, `${evalRes.counts.fluke}`)),
			h("div", { className: "metric-item", title: "高危易炸概率 <35%" }, h("span", { className: "metric-k" }, "高危"), h("span", { className: "metric-v", style: { color: "#fca5a5" } }, `${evalRes.counts.fail}`)),
			h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, "整单稳过"), h("span", { className: "metric-v" }, knownTotal ? `${overallPassPct}%` : "-")),
			h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, "预计均准"), h("span", { className: "metric-v v-gold" }, evalRes.avgPredAcc != null ? `${evalRes.avgPredAcc.toFixed(2)}%` : "-")),
			plThermalTrace &&
				h(
					"div",
					{
						className: "metric-item",
						title: `单轮模拟热身轨迹：起 ${Math.round(plThermalTrace.startBar * 100)}% → 终 ${Math.round(plThermalTrace.endBar * 100)}%（最低 ${Math.round(plThermalTrace.minBar * 100)}% / 最高 ${Math.round(plThermalTrace.maxBar * 100)}%，冷手 ${plThermalTrace.coldRuns} 局 / 疲劳 ${plThermalTrace.fatRuns} 局）`,
					},
					h("span", { className: "metric-k" }, "热身走势"),
					h(
						"span",
						{ className: `metric-v ${plThermalTrace.coldRuns > 0 || plThermalTrace.fatRuns > 0 ? "v-rose" : "v-mint"}` },
						`${Math.round(plThermalTrace.startBar * 100)}%→${Math.round(plThermalTrace.endBar * 100)}% ${plThermalTrace.endStage.label.split(" ")[0]}`,
					),
				),
			passThermalCtx.focusDrift && passThermalCtx.focusDrift.driftFocus > 0.05 &&
				h(
					"div",
					{
						className: "metric-item",
						title: `按官方 Focus/Concentration 漂移公式（当前有效级 ${passThermalCtx.focusDrift.effLv.toFixed(1)}），超过此时长的谱面后半段会出现准度漂移与 Choke 风险`,
					},
					h("span", { className: "metric-k" }, "稳态歌长"),
					h("span", { className: "metric-v v-gold" }, `≤${fmtTime(passThermalCtx.focusDrift.driftHoldSec)}`),
				),
			h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, ".osu 物理建模"), h("span", { className: "metric-v", style: { color: "#93c5fd" } }, scanningCharts ? "解析中..." : `${parsedChartCnt}/${evalRes.rows.length}`)),
		),
		h(
			"div",
			{ className: "table-wrap" },
			!activePl || !activePl.entries.length
				? h(
						"div",
						{ className: "empty" },
						h("div", { className: "empty-title" }, "未检测到可体检的原生歌单"),
						h("div", { className: "empty-desc" }, "若要检测当前临时挂机队列，请先在游戏选歌界面将其保存为一个命名 Playlist，随后点击右上角「刷新数据」。"),
					)
				: !visibleRows.length
					? h(
							"div",
							{ className: "empty" },
							h("div", { className: "empty-title" }, "整单无风险曲目"),
							h("div", { className: "empty-desc" }, "当前歌单未发现偏危、混过或高危 Fail 曲目，可放心长时挂机。"),
						)
					: h(
							"table",
							null,
							h(
								"thead",
								null,
								h(
									"tr",
									null,
									h("th", { className: "ctr" }, "序"),
									h("th", null, "谱面 / 物理特征"),
									h("th", { className: "ctr" }, "Rate / Mods"),
									h("th", { className: "ctr" }, "连刷"),
									h("th", { className: "ctr" }, "风险评估"),
									h("th", { className: "num" }, "预计最终 Acc"),
									h("th", { className: "num" }, "通关率"),
									h("th", null, "判定依据"),
								),
							),
							h(
								"tbody",
								null,
								visibleRows.map((r) => {
									const pillCls =
										r.status === "pass" ? "pill-pass"
										: r.status === "fail" ? "pill-fail"
										: r.status === "fluke" ? "pill-fluke"
										: r.status === "risk" ? "pill-risk"
										: "pill-unk";
									const dotCls =
										r.status === "pass" ? "sdot-pass"
										: r.status === "fail" ? "sdot-fail"
										: r.status === "fluke" ? "sdot-fluke"
										: r.status === "risk" ? "sdot-risk"
										: "";
									return h(
										"tr",
										{ key: `${r.idx}-${r.bid}-${r.rate}-${r.mods}`, className: r.isLive ? "row-live" : undefined },
										h("td", { className: "ctr rank" }, r.idx),
										h(
											"td",
											{ title: r.chartSummary || undefined },
											h("div", { className: "map-name" }, r.isLive && h("span", { className: "badge", style: { marginRight: "6px" } }, "进行中"), r.title),
											h("div", { className: "map-ver" }, `${r.version || `ID:${r.bid}`}${r.effSr > 0 ? ` · ★${r.effSr.toFixed(2)}` : ""}${r.hasChart ? " · 已建模" : ""}`),
										),
										h("td", { className: "ctr" }, h("span", { className: "pill" }, `${r.rate.toFixed(2)}x ${r.mods}`)),
										h("td", { className: "ctr xp-sub" }, `×${r.repeat}`),
										h("td", { className: "ctr" }, h("span", { className: `pill ${pillCls}` }, dotCls && h("span", { className: `sdot ${dotCls}` }), r.verdict)),
										h(
											"td",
											{ className: "num" },
											r.predAcc != null
												? h("span", null, h("span", { className: "xp-main" }, `${r.predAcc.toFixed(1)}%`), h("span", { className: "xp-sub" }, ` ${r.predGrade}`))
												: h("span", { className: "xp-sub" }, "-"),
										),
										h(
											"td",
											{ className: "num", title: r.minHp != null ? `物理血条模拟最低血量 ${r.minHp}%` : undefined },
											h("div", { className: r.passRatePct >= 88 ? "mint-main" : r.passRatePct >= 65 ? "xp-main" : "pp-main" }, r.passRatePct != null ? `${r.passRatePct}%` : "-"),
											r.passRatePct != null &&
												h(
													"div",
													{ className: "mini-meter" },
													h("div", {
														className: "mini-fill",
														style: {
															width: `${clamp(r.passRatePct, 4, 100)}%`,
															background: r.passRatePct >= 88 ? "var(--mint)" : r.passRatePct >= 65 ? "var(--gold)" : "var(--danger)",
														},
													}),
												),
										),
										h("td", { className: "reason-cell", title: r.reason }, r.reason),
									);
								}),
							),
						),
		),
	);
}

function GuideModal({ onClose }) {
	return h(
		"div",
		{ className: "guide-overlay", onClick: onClose },
		h(
			"div",
			{ className: "guide-modal", onClick: (e) => e.stopPropagation(), role: "dialog", "aria-label": "SkillPilot 使用说明" },
			h(
				"div",
				{ className: "guide-head" },
				h(Brand7Key, null),
				h("strong", { style: { fontSize: "14px" } }, "SKILLPILOT · CHRONO-7 战术航电指南"),
				h("span", { className: "badge badge-new" }, "v3.0.0"),
				h("span", { className: "spacer" }),
				h("button", { className: "close-btn", onClick: onClose, title: "关闭" }, h(Icon, { name: "close", size: 13 })),
			),
			h(
				"div",
				{ className: "guide-body" },
				h(
					"div",
					{ className: "guide-steps" },
					h("b", null, "2 秒热切换歌单（无需重启 · 无需手动加队列）"),
					h("div", null, "1. 在「编排舱」点选右侧 7K 目标技能拨片，确认顶部 24h 热身波形处于 40%–60% 黄金带。"),
					h("div", null, "2. 点击「🟢 热覆盖」，若游戏正处于 By Playlist 模式，约 2 秒后点底部播放条弹出的官方 ↻ 按钮即刻生效！"),
				),
				h(
					"div",
					{ className: "guide-grid" },
					h("div", { className: "guide-item" }, h("b", null, "1 · 编排舱"), h("span", null, "集成恒温排程与内联 .osu 通关率体检；点击任意曲目即可在右侧检视峰值密度与最低血量。")),
					h("div", { className: "guide-item" }, h("b", null, "2 · 成长舱"), h("span", null, "2×5 技能仪表卡直读升级/转生 ETA，配 10 节点环形「7K 基因星盘」与 115 基因实效图鉴。")),
					h("div", { className: "guide-item" }, h("b", null, "3 · 冲榜舱"), h("span", null, "收纳 BP100/200 纯 NM 冲分推荐、单技实测效率 Top 10 与未打曲库宝藏雷达。")),
					h("div", { className: "guide-item" }, h("b", null, "4 · 档案库 & 遥测条"), h("span", null, "收纳 SPPL1 分享码/备份箱、离线收益时间轴与单行磁吸微遥测条（单击展开三格明细）。")),
				),
				h("div", { className: "toast-actions" }, h("button", { className: "btn btn-primary", onClick: onClose }, "进入控制台")),
			),
		),
	);
}

function ActionNoticeToast({ notice, pos, onDismiss }) {
	const [copied, setCopied] = React.useState(false);
	if (!notice) return null;
	return h(
		"div",
		{ className: `offline-toast ${pos === "center" ? "pos-center" : "pos-top-right"}`, role: "alert", "aria-label": "操作完成提醒" },
		h(
			"div",
			{ className: "toast-head" },
			h("span", { className: "badge badge-new" }, "冷启动已落盘"),
			h("span", { className: "toast-title" }, notice.title),
			h("span", { className: "spacer" }),
			h("button", { className: "close-btn", onClick: onDismiss, title: "关闭" }, h(Icon, { name: "close", size: 13 })),
		),
		h("div", { className: "toast-sub", style: { margin: "6px 0 10px", lineHeight: 1.5 } }, notice.body),
		h(
			"div",
			{ className: "toast-actions" },
			notice.backupCode &&
				h(
					"button",
					{
						className: "btn",
						onClick: async () => {
							await copyText(notice.backupCode);
							setCopied(true);
						},
					},
					copied ? "已复制分享码" : "复制分享码",
				),
			h("button", { className: "btn btn-primary", onClick: onDismiss }, "知道了，稍后重启游戏"),
		),
	);
}

function BpPushTab({ data, host, chartVersion, chartStats, onPlaylistsChanged, onNotifyAction, onJumpTab }) {
	const ppData = data?.ppData;
	const [bpLimit, setBpLimit] = React.useState(100);
	const [viewMode, setViewMode] = React.useState("pp_push");
	const [minPassProb, setMinPassProb] = React.useState(74);
	const [accTier, setAccTier] = React.useState("normal"); // safe | normal | limit
	const [rankInfo, setRankInfo] = React.useState(() => (rankCache.key === `${data?.characterId}|${data?.ruleset}` ? rankCache.info : null));
	const [rankLoading, setRankLoading] = React.useState(false);
	const [rankErr, setRankErr] = React.useState("");
	const [savingPl, setSavingPl] = React.useState(false);
	const [saveNote, setSaveNote] = React.useState(null);

	const recs = React.useMemo(
		() => buildPushRecommendations(data, { bpLimit, minPassProb, accTier }),
		[data, bpLimit, minPassProb, accTier, chartVersion],
	);

	const batchSim = React.useMemo(() => {
		if (!ppData?.bpList?.length) return { top5Delta: 0, top10Delta: 0, top5AccDelta: 0 };
		const list = viewMode === "acc_push" ? recs.accPush : recs.ppPush;
		const runBatch = (n) => {
			let cur = ppData.bpList.map((x) => ({ bid: x.bid, pp: x.pp, acc: x.acc }));
			const calcW = (arr) => {
				const sl = arr.slice(0, bpLimit);
				let wpp = 0, wn = 0, wd = 0;
				for (let i = 0; i < sl.length; i++) {
					const w = Math.pow(0.95, i);
					wpp += sl[i].pp * w;
					wn += sl[i].acc * w;
					wd += w;
				}
				return { wpp, wacc: wd > 0 ? wn / wd : 0 };
			};
			const base = calcW(cur);
			for (const item of list.slice(0, n)) {
				const accVal = item.targetAcc ?? item.predAcc ?? 96;
				const idx = cur.findIndex((x) => x.bid === item.bid);
				if (idx >= 0) {
					if (item.estPp > cur[idx].pp) cur[idx] = { bid: item.bid, pp: item.estPp, acc: accVal };
				} else {
					cur.push({ bid: item.bid, pp: item.estPp, acc: accVal });
				}
			}
			cur.sort((a, b) => b.pp - a.pp);
			const after = calcW(cur);
			return { dpp: Math.max(0, after.wpp - base.wpp), dacc: after.wacc - base.wacc };
		};
		const b5 = runBatch(5);
		const b10 = runBatch(10);
		return { top5Delta: b5.dpp, top10Delta: b10.dpp, top5AccDelta: b5.dacc };
	}, [ppData, recs, viewMode, bpLimit]);

	const doFetchRank = async () => {
		setRankLoading(true);
		setRankErr("");
		try {
			const info = await fetchOnlineRankAnchor(host, data.characterId, data.ruleset);
			setRankInfo(info);
		} catch (e) {
			setRankErr(e instanceof Error ? e.message : String(e));
		} finally {
			setRankLoading(false);
		}
	};

	const activePl = React.useMemo(() => resolveLiveHotTarget(data), [data?.nativePlaylists, data?.activePlaylistId, data?.activePlaylistSource]);

	const doSavePushPlaylist = async (overwriteActive = false) => {
		const list = (viewMode === "acc_push" ? recs.accPush : recs.ppPush).slice(0, 15);
		if (!list.length) return;
		if (overwriteActive && !activePl) return;
		setSavingPl(true);
		setSaveNote(null);
		try {
			const entries = list.map((it) => ({
				bid: it.bid,
				rate: it.rate,
				mods: it.rawMods || "",
				repeat: viewMode === "acc_push" ? 2 : 1,
			}));
			const label = viewMode === "acc_push" ? `Acc Push Top${entries.length}` : `PP Push Top${entries.length}`;
			if (overwriteActive) {
				const res = await overwritePlaylistById({
					playlistId: activePl.id,
					entries,
					characterId: data.characterId,
					ruleset: data.ruleset,
					backupReason: `${label} 覆盖前自动备份`,
				});
				setSaveNote({ ok: true, text: `已热覆盖当前歌单「${res.name}」（${res.count} 首，原单已备份）。By Playlist 挂机中约 2 秒后点底部 ↻ 即热刷新队列！` });
				onNotifyAction?.({
					title: `已热覆盖当前歌单「${res.name}」· 2秒热刷新队列`,
					body: `已写入 ${res.count} 首纯 NM 高收益 ${viewMode === "acc_push" ? "Acc Push" : "PP Push"} 谱面并备份原单。约 2 秒后点底部播放条官方 ↻ 图标即可一键热刷新实时队列！`,
					backupCode: res.backupRec?.code || "",
				});
			} else {
				const res = await saveNativePlaylist({
					name: `[SkillPilot] ${label} (BP${bpLimit})`,
					entries,
					characterId: data.characterId,
					ruleset: data.ruleset,
					overwrite: false,
				});
				setSaveNote({ ok: true, text: `已新建冲榜歌单「${res.name}」（${res.count} 首，已落盘）。重启游戏后即可在 By Playlist 加载。` });
				onNotifyAction?.({
					title: `已新建冲榜歌单「${res.name}」· 重启游戏生效`,
					body: `已写入 ${res.count} 首纯 NM 高收益 ${viewMode === "acc_push" ? "Acc Push" : "PP Push"} 推荐谱面（完整保留倍速与重复次数并强制落盘 IndexedDB）。重启一次 oss!idle 即可在 By Playlist 直接开冲！`,
					backupCode: "",
				});
			}
			onPlaylistsChanged?.();
		} catch (e) {
			setSaveNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
		} finally {
			setSavingPl(false);
		}
	};

	if (!ppData) return h("div", { className: "empty" }, h("div", { className: "empty-title" }, "正在构建 BP100 / BP200 模型..."));

	const curWpp = bpLimit >= 200 ? ppData.wpp200 : ppData.wpp100;
	const curWacc = bpLimit >= 200 ? ppData.wacc200 : ppData.wacc100;
	const curFloor = bpLimit >= 200 ? ppData.bp200Floor : ppData.bp100Floor;
	const top5Rank = estimateNewRank(rankInfo, batchSim.top5Delta);
	const top10Rank = estimateNewRank(rankInfo, batchSim.top10Delta);
	const bpSlice = ppData.bpList.slice(0, bpLimit);
	const accDiag = spDiagnoseAccBottleneck({
		ruleset: data?.ruleset || "mania7k",
		skills: data?.skills || SKILLS_7K,
		mergedSkills: data?.skillDetails || {},
		warmup: data?.warmup,
		warmProfile: data?.warmProfile,
	});
	const showDiagBanner = Boolean(accDiag.text && (accDiag.severity === "warn" || accDiag.severity === "info"));

	return h(
		"div",
		{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
		h(
			"div",
			{ className: "metric-bar" },
			h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, `BP${bpLimit} 加权`), h("span", { className: "metric-v v-rose" }, `${curWpp.toFixed(1)} pp`)),
			h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, `门槛 / Top1`), h("span", { className: "metric-v" }, `${curFloor.toFixed(0)} / ${(ppData.bpList[0]?.pp || 0).toFixed(0)} pp`)),
			h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, "加权准度"), h("span", { className: "metric-v v-gold" }, `${curWacc.toFixed(2)}%`)),
			h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, "达成前5 / 前10"), h("span", { className: "metric-v v-mint" }, `+${batchSim.top5Delta.toFixed(1)} / +${batchSim.top10Delta.toFixed(1)} pp`)),
			accDiag.focusDrift && accDiag.focusDrift.driftFocus > 0.05 &&
				h(
					"div",
					{ className: "metric-item", title: "当前 Focus/Concentration 有效等级下的无漂移稳态歌长，超长曲已自动扣减权重并标记" },
					h("span", { className: "metric-k" }, "稳态歌长"),
					h("span", { className: "metric-v v-gold" }, `≤${fmtTime(accDiag.focusDrift.driftHoldSec)}`),
				),
			rankInfo
				? h(
						"div",
						{ className: "metric-item" },
						h("span", { className: "metric-k" }, `全服 #${rankInfo.onlineRank}`),
						h(
							"span",
							{ className: "metric-v v-mint" },
							top10Rank && top10Rank.gain > 0
								? `前10 → ${top10Rank.approx ? "≈" : ""}#${top10Rank.newRank} (↑${top10Rank.gain})`
								: top5Rank && top5Rank.gain > 0
									? `前5 → ${top5Rank.approx ? "≈" : ""}#${top5Rank.newRank} (↑${top5Rank.gain})`
									: `${rankInfo.onlinePp.toFixed(0)} pp`,
						),
					)
				: h("span", { className: "meta-bar", title: `自校准 NM×${(ppData.calib?.kNM ?? 1).toFixed(2)} · 已剔除 HR 与 Loved/未上架谱 · 结合当前 Skill/Prestige/Genetics 建模` }, `物理库 ${chartStats?.modeledLocal || 0}/${chartStats?.totalLocal || 0} · 已滤Loved`),
			h("span", { className: "spacer" }),
			showDiagBanner &&
				h(
					"span",
					{ className: `hint-chip ${accDiag.severity === "warn" ? "" : "is-ok"}`, title: accDiag.text },
					"准度诊断 ⓘ",
				),
		),
		h(
			"div",
			{ className: "ctrl-bar" },
			h(
				"div",
				{ className: "ctrl-row" },
				h(
					"div",
					{ className: "seg" },
					[
						["pp_push", `PP Push 推荐 (${recs.ppPush.length})`],
						["acc_push", `Acc Push 推荐 (${recs.accPush.length})`],
						["bp_list", `当前 BP${bpLimit} 明细 (${bpSlice.length})`],
					].map(([id, lbl]) => h("button", { key: id, className: viewMode === id ? "on" : "", onClick: () => setViewMode(id) }, lbl)),
				),
				h(
					"div",
					{ className: "seg", title: "切换 BP100 / BP200 权重基准" },
					[100, 200].map((lim) => h("button", { key: lim, className: bpLimit === lim ? "on" : "", onClick: () => setBpLimit(lim) }, `BP${lim}`)),
				),
				viewMode === "pp_push" &&
					h(
						"div",
						{ className: "seg", title: "最低通关置信度门槛" },
						[[58, "激进 ≥58%"], [74, "稳健 ≥74%"], [86, "极稳 ≥86%"]].map(([p, lbl]) =>
							h("button", { key: p, className: minPassProb === p ? "on" : "", onClick: () => setMinPassProb(p) }, lbl),
						),
					),
				viewMode === "acc_push" &&
					h(
						"div",
						{ className: "seg", title: "按本地准度分布切换目标 Acc X% 与达成置信度" },
						[["safe", "稳妥保底"], ["normal", "常规提准"], ["limit", "极限冲准"]].map(([id, lbl]) =>
							h("button", { key: id, className: accTier === id ? "on" : "", onClick: () => setAccTier(id) }, lbl),
						),
					),
				h("span", { className: "spacer" }),
				h(
					"button",
					{ className: "btn", disabled: rankLoading, onClick: doFetchRank, title: "最多 2 次轻量请求拉取当前全服排名与邻近分段梯队" },
					rankLoading ? "查询中..." : rankInfo ? "刷新排名" : "查排名",
				),
				viewMode !== "bp_list" &&
					h(
						"button",
						{
							className: "btn btn-green",
							disabled: savingPl || !(viewMode === "acc_push" ? recs.accPush.length : recs.ppPush.length),
							onClick: () => doSavePushPlaylist(false),
						},
						savingPl ? "写入中..." : "建单 Top15",
					),
				viewMode !== "bp_list" && activePl &&
					h(
						"button",
						{
							className: "btn btn-primary",
							disabled: savingPl || !(viewMode === "acc_push" ? recs.accPush.length : recs.ppPush.length),
							onClick: () => doSavePushPlaylist(true),
							title: `用 Top15 冲榜谱热覆盖当前歌单「${activePl.name}」(#${activePl.id})，自动先备份原单`,
						},
						savingPl ? "写入中..." : "热覆盖当前",
					),
			),
		),
		(rankErr || saveNote) &&
			h(
				"div",
				{ className: `notice-strip ${(rankErr || (saveNote && !saveNote.ok)) ? "err" : ""}` },
				rankErr && h("span", { className: "status-err" }, `排名查询: ${rankErr}`),
				saveNote && h("span", { className: saveNote.ok ? "status-ok" : "status-err" }, saveNote.text),
				h("span", { className: "spacer" }),
				saveNote?.ok && onJumpTab && h("button", { className: "btn btn-xs", onClick: () => onJumpTab("share") }, "前往歌单库"),
			),
		h(
			"div",
			{ className: "table-wrap" },
			viewMode === "pp_push"
				? (!recs.ppPush.length
					? h(
							"div",
							{ className: "empty" },
							h("div", { className: "empty-title" }, "当前门槛下暂无更高收益的 NM 候选谱面"),
							h("div", { className: "empty-desc" }, "可尝试将上方置信度切至「激进 ≥58%」、切换至「BP200」基准，或在游戏 #maps 下载更多高星谱面。"),
						)
					: h(
							"table",
							null,
							h(
								"thead",
								null,
								h(
									"tr",
									null,
									h("th", { className: "ctr" }, "#"),
									h("th", null, "推荐谱面 / 星数变化"),
									h("th", { className: "ctr" }, "推荐倍速"),
									h("th", { className: "ctr" }, "通关置信"),
									h("th", { className: "num" }, "预计 Acc"),
									h("th", { className: "num" }, "单局预估 PP"),
									h("th", { className: "num" }, "净增 +ΔPP"),
									h("th", { className: "ctr" }, "目标位次 / 升名"),
									h("th", null, "推荐路径"),
								),
							),
							h(
								"tbody",
								null,
								recs.ppPush.map((it, i) => {
									const rk = estimateNewRank(rankInfo, it.deltaPp);
									return h(
										"tr",
										{ key: `ppp-${it.bid}-${it.rate}` },
										h("td", { className: `ctr rank ${i < 3 ? `rank-${i + 1}` : ""}` }, i + 1),
										h(
											"td",
											null,
											h("div", { className: "map-name", title: it.title }, it.title),
											h(
												"div",
												{ className: "map-ver" },
												`${it.version || `ID:${it.bid}`} · ★${it.sr.toFixed(2)} → 等效★${it.effSr.toFixed(2)} · ${fmtTime(it.durSec)}`,
												it.physicsTag && h("span", { className: "phys-tag" }, it.physicsTag),
												it.driftWarn && h("span", { className: "cliff", title: "曲长超出当前 Focus 稳态时间，后半段易漂移" }, it.driftWarn),
											),
										),
										h("td", { className: "ctr" }, h("span", { className: "pill" }, `${it.rate.toFixed(2)}x NM`)),
										h("td", { className: "ctr" }, h("span", { className: `pill ${it.passProb >= 88 ? "pill-pass" : "pill-risk"}` }, h("span", { className: `sdot ${it.passProb >= 88 ? "sdot-pass" : "sdot-risk"}` }), `${it.passProb}%`)),
										h("td", { className: "num" }, `${it.predAcc.toFixed(2)}%`),
										h("td", { className: "num" }, it.curPp > 0 && h("span", { className: "xp-sub" }, `${it.curPp.toFixed(0)} → `), h("span", { className: "pp-main" }, `${it.estPp.toFixed(0)} pp`)),
										h("td", { className: "num mint-main" }, `+${it.deltaPp.toFixed(2)}`),
										h(
											"td",
											{ className: "ctr" },
											h("span", { className: "pill" }, `BP #${it.newRankInBp}`),
											rk && rk.gain > 0 && h("span", { className: "pill pill-pass", style: { marginLeft: "4px" } }, `${rk.approx ? "≈" : ""}↑${rk.gain}`),
										),
										h("td", { className: "xp-sub" }, it.tag),
									);
								}),
							),
						))
				: viewMode === "acc_push"
					? (!recs.accPush.length
						? h(
								"div",
								{ className: "empty" },
								h("div", { className: "empty-title" }, "当前 BP 内准度已非常扎实"),
								h("div", { className: "empty-desc" }, "未检测到准度明显低于模型预期的非 HR 谱面，建议切至「PP Push 推荐」拓展新谱面或更高倍速。"),
							)
						: h(
								"table",
								null,
								h(
									"thead",
									null,
									h(
										"tr",
										null,
										h("th", { className: "ctr" }, "原位"),
										h("th", null, "可推准度谱面 / 难度"),
										h("th", { className: "ctr" }, "倍速 / Mods"),
										h("th", { className: "num" }, "当前 → 目标 Acc"),
										h("th", { className: "ctr" }, "达成置信"),
										h("th", { className: "num" }, "当前 → 预估 PP"),
										h("th", { className: "num" }, "净增 +ΔPP"),
										h("th", { className: "num" }, "总准度增益"),
										h("th", { className: "ctr" }, "预计升名"),
									),
								),
								h(
									"tbody",
									null,
									recs.accPush.map((it) => {
										const rk = estimateNewRank(rankInfo, it.deltaPp);
										const hpCls = it.hitProb >= 65 ? "pill-pass" : it.hitProb >= 40 ? "pill-risk" : "pill-fluke";
										const hpDot = it.hitProb >= 65 ? "sdot-pass" : it.hitProb >= 40 ? "sdot-risk" : "sdot-fluke";
										return h(
											"tr",
											{ key: `accp-${it.bid}-${accTier}` },
											h("td", { className: "ctr rank" }, `#${it.bpIndex}`),
											h(
												"td",
												null,
												h("div", { className: "map-name", title: it.title }, it.title),
												h(
													"div",
													{ className: "map-ver" },
													`${it.version || `ID:${it.bid}`} · 历史 ${it.miss} miss`,
													it.physicsTag && h("span", { className: "phys-tag" }, it.physicsTag),
													it.driftWarn && h("span", { className: "cliff", title: "曲长超出当前 Focus 稳态时间，冲准易后程漂移" }, it.driftWarn),
												),
											),
											h("td", { className: "ctr" }, h("span", { className: "pill" }, `${it.rate.toFixed(2)}x ${it.mods}`)),
											h("td", { className: "num" }, `${it.curAcc.toFixed(2)}% → `, h("span", { className: "xp-main" }, `${it.targetAcc.toFixed(2)}%`), h("span", { className: "xp-sub" }, ` (+${it.accGap.toFixed(1)}%)`)),
											h("td", { className: "ctr" }, h("span", { className: `pill ${hpCls}` }, h("span", { className: `sdot ${hpDot}` }), `${it.hitProb}%`)),
											h("td", { className: "num" }, `${it.curPp.toFixed(0)} → `, h("span", { className: "pp-main" }, `${it.estPp.toFixed(0)} pp`)),
											h("td", { className: "num mint-main" }, `+${it.deltaPp.toFixed(2)}`),
											h("td", { className: "num" }, it.deltaAcc >= 0.001 ? `+${it.deltaAcc.toFixed(3)}%` : "-"),
											h("td", { className: "ctr" }, rk && rk.gain > 0 ? h("span", { className: "pill pill-pass" }, `${rk.approx ? "≈" : ""}↑${rk.gain}`) : h("span", { className: "xp-sub" }, `BP #${it.newRankInBp}`)),
										);
									}),
								),
							))
					: (!bpSlice.length
						? h("div", { className: "empty" }, h("div", { className: "empty-title" }, "暂无有效 PP 成绩记录"))
						: h(
								"table",
								null,
								h(
									"thead",
									null,
									h(
										"tr",
										null,
										h("th", { className: "ctr" }, "BP#"),
										h("th", null, "谱面 / 难度"),
										h("th", { className: "ctr" }, "Rate / Mods"),
										h("th", { className: "num" }, "准度 / Miss"),
										h("th", { className: "num" }, "原始 PP"),
										h("th", { className: "ctr" }, "权重"),
										h("th", { className: "num" }, "贡献加权 PP"),
										h("th", { className: "ctr" }, "准度空间"),
									),
								),
								h(
									"tbody",
									null,
									bpSlice.map((bp, i) => {
										const w = Math.pow(0.95, i);
										const pushable = bp.acc < 95.5 && !String(bp.mods || "").includes("HR");
										return h(
											"tr",
											{ key: `bp-${bp.bid}` },
											h("td", { className: `ctr rank ${i < 3 ? `rank-${i + 1}` : ""}` }, i + 1),
											h(
												"td",
												null,
												h("div", { className: "map-name", title: bp.title }, bp.title),
												h("div", { className: "map-ver" }, `${bp.version || `ID:${bp.bid}`}${bp.sr > 0 ? ` · ★${bp.sr.toFixed(2)}` : ""}`),
											),
											h("td", { className: "ctr" }, h("span", { className: "pill" }, `${bp.rate.toFixed(2)}x ${bp.mods || "NM"}`)),
											h("td", { className: "num" }, `${bp.acc.toFixed(2)}% · ${bp.miss}m`),
											h("td", { className: "num pp-main" }, `${bp.pp.toFixed(1)} pp`),
											h("td", { className: "ctr xp-sub" }, `${Math.round(w * 100)}%`),
											h("td", { className: "num" }, `${(bp.pp * w).toFixed(1)} pp`),
											h("td", { className: "ctr" }, pushable ? h("span", { className: "pill pill-xp" }, "可推准度") : h("span", { className: "xp-sub" }, "稳固")),
										);
									}),
								),
							)),
		),
	);
}

function ShareCodeTab({ data, onPlaylistsChanged, onNotifyAction }) {
	const playlists = data?.nativePlaylists || [];
	const [subView, setSubView] = React.useState("library"); // library | io | backups
	const [exportPlId, setExportPlId] = React.useState(() => data?.activePlaylistId || (playlists[0]?.id ?? ""));
	const [exportCode, setExportCode] = React.useState("");
	const [copyMsg, setCopyMsg] = React.useState("");
	const [expandedPlId, setExpandedPlId] = React.useState(null);

	const [importRaw, setImportRaw] = React.useState("");
	const [importName, setImportName] = React.useState("");
	const [importNote, setImportNote] = React.useState(null);
	const [busy, setBusy] = React.useState(false);
	const [backups, setBackups] = React.useState(() => loadPlaylistBackups());

	React.useEffect(() => {
		if (!playlists.some((p) => p.id === Number(exportPlId))) {
			setExportPlId(data?.activePlaylistId || (playlists[0]?.id ?? ""));
		}
	}, [data?.activePlaylistId, playlists.length]);

	const parsedImport = React.useMemo(() => {
		if (!importRaw.trim()) return { ok: false, empty: true };
		try {
			const clean = sanitizePlaylistCode(importRaw);
			const res = decodePlaylistCode(clean);
			const totalRuns = res.entries.reduce((s, e) => s + Math.max(1, Number(e.repeat || 1)), 0);
			const missingMaps = res.entries.filter((e) => !metaCache.has(Number(e.bid))).length;
			return { ok: true, data: { ...res, totalRuns, missingMaps } };
		} catch (e) {
			return { ok: false, error: e instanceof Error ? e.message : String(e) };
		}
	}, [importRaw]);

	React.useEffect(() => {
		if (parsedImport.ok && parsedImport.data?.name) {
			setImportName(parsedImport.data.name);
		}
	}, [parsedImport.ok, parsedImport.data?.name]);

	const doExportPl = async (pl, switchToIo = false) => {
		if (!pl || !pl.entries.length) {
			setCopyMsg("所选歌单为空");
			return;
		}
		const code = encodePlaylistCode({ name: pl.name, ruleset: pl.ruleset || data.ruleset, entries: pl.entries });
		setExportPlId(pl.id);
		setExportCode(code);
		const ok = await copyText(code);
		setCopyMsg(ok ? `已复制「${pl.name}」分享码（${pl.entries.length}条 / 共${pl.totalRuns}局）` : `已生成「${pl.name}」分享码，请在导出框全选复制`);
		if (switchToIo && !ok) setSubView("io");
	};

	const doExport = async () => {
		const pl = playlists.find((p) => p.id === Number(exportPlId));
		await doExportPl(pl, false);
	};

	const doColdCreatePlaylist = async ({ name, entries, totalRuns, sourceLabel }) => {
		if (!entries || !entries.length) {
			setImportNote({ ok: false, text: "歌单条目为空，无法写入。" });
			return;
		}
		setBusy(true);
		setImportNote(null);
		try {
			const runs = totalRuns || entries.reduce((s, e) => s + Math.max(1, Number(e.repeat || 1)), 0);
			const res = await saveNativePlaylist({
				name: String(name || "[SkillPilot] Imported").trim(),
				entries,
				characterId: data.characterId,
				ruleset: data.ruleset,
				overwrite: false,
			});
			setImportNote({
				ok: true,
				text: `${sourceLabel}完成：已新建不重名歌单「${res.name}」（#${res.id} · ${res.count} 条 / 共 ${runs} 局，已持久化落盘），重启游戏一次即可加载。`,
			});
			onNotifyAction?.({
				title: `已新建歌单「${res.name}」· 重启游戏生效`,
				body: `来源：${sourceLabel}。已写入 ${res.count} 条曲目（共 ${runs} 局，完整保留倍速 / Mods / 单曲重复次数并强制落盘 IndexedDB）。请重启一次 oss!idle，在 By Playlist 即可完整加载。`,
				backupCode: "",
			});
			onPlaylistsChanged?.();
		} catch (e) {
			setImportNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
		} finally {
			setBusy(false);
		}
	};

	const doImportNew = async () => {
		if (!parsedImport.ok) return;
		await doColdCreatePlaylist({
			name: (importName || "").trim() || parsedImport.data.name,
			entries: parsedImport.data.entries,
			totalRuns: parsedImport.data.totalRuns,
			sourceLabel: "Base64 分享码冷启动导入",
		});
	};

	const doPasteClipboard = async () => {
		try {
			if (navigator.clipboard?.readText) {
				const txt = await navigator.clipboard.readText();
				if (txt) { setImportRaw(txt); setImportNote(null); }
				else setImportNote({ ok: false, text: "剪贴板为空，请先复制 SPPL1 分享码。" });
			} else {
				setImportNote({ ok: false, text: "当前环境不支持直接读取剪贴板，请点击输入框按 Ctrl+V 粘贴。" });
			}
		} catch {
			setImportNote({ ok: false, text: "剪贴板读取受限，请直接点击输入框按 Ctrl+V 粘贴。" });
		}
	};

	const doCloneHistoryPl = async (pl) => {
		await doColdCreatePlaylist({
			name: `${pl.name} (副本)`,
			entries: pl.entries,
			totalRuns: pl.totalRuns,
			sourceLabel: `历史歌单「${pl.name}」克隆`,
		});
	};

	const doHotApplyToActive = async (entries, label) => {
		if (!entries?.length || !activePl) return;
		setBusy(true);
		setImportNote(null);
		try {
			const res = await overwritePlaylistById({
				playlistId: activePl.id,
				entries,
				characterId: data.characterId,
				ruleset: data.ruleset,
				backupReason: `切换应用「${label}」前自动备份`,
			});
			setBackups(loadPlaylistBackups());
			setImportNote({ ok: true, text: `已将「${label}」热覆盖至当前歌单「${res.name}」（${res.count} 条，原单已备份）。约 2 秒后点底部 ↻ 即可热切换队列！` });
			onNotifyAction?.({
				title: `已切换覆盖当前歌单「${res.name}」· 2秒热刷新`,
				body: `已将「${label}」的 ${res.count} 条排布原位写入当前歌单并备份原单。By Playlist 挂机中约 2 秒后点底部播放条官方 ↻ 图标即完成整套歌单热切换！`,
				backupCode: res.backupRec?.code || "",
			});
			onPlaylistsChanged?.();
		} catch (e) {
			setImportNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
		} finally {
			setBusy(false);
		}
	};

	const doRestoreBackup = async (b, hotOverwrite = false) => {
		try {
			const dec = decodePlaylistCode(sanitizePlaylistCode(b.code));
			if (hotOverwrite) {
				await doHotApplyToActive(dec.entries, `备份:${b.name}`);
			} else {
				await doColdCreatePlaylist({
					name: `${b.name} (还原)`,
					entries: dec.entries,
					sourceLabel: `备份「${b.name}」还原`,
				});
			}
		} catch (e) {
			setImportNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
		}
	};

	const activePl = React.useMemo(() => resolveLiveHotTarget(data), [data?.nativePlaylists, data?.activePlaylistId, data?.activePlaylistSource]);

	const doImportOverwriteActive = async () => {
		if (!parsedImport.ok || !activePl) return;
		setBusy(true);
		setImportNote(null);
		try {
			const res = await overwritePlaylistById({
				playlistId: activePl.id,
				entries: parsedImport.data.entries,
				characterId: data.characterId,
				ruleset: parsedImport.data.ruleset || data.ruleset,
				backupReason: "Base64 分享码覆盖前自动备份",
			});
			setBackups(loadPlaylistBackups());
			setImportNote({
				ok: true,
				text: `已覆盖当前歌单「${res.name}」（#${res.id} · ${res.count} 条，原单已自动备份）。By Playlist 挂机中约 2 秒后点游戏底部播放条 ↻ 即可热刷新队列！`,
			});
			onNotifyAction?.({
				title: `已覆盖当前歌单「${res.name}」· 2秒热刷新队列`,
				body: `已用 Base64 分享码原位覆盖 ${res.count} 条排布并落盘，原歌单已存入历史备份箱。若当前正以 By Playlist 模式挂机，约 2 秒后点击游戏底部播放条弹出的官方 ↻ 图标即可一键热替换整条队列（无需重启）。`,
				backupCode: res.backupRec?.code || "",
			});
			onPlaylistsChanged?.();
		} catch (e) {
			setImportNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
		} finally {
			setBusy(false);
		}
	};

	return h(
		"div",
		{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
		h(
			"div",
			{ className: "ctrl-bar" },
			h(
				"div",
				{ className: "ctrl-row" },
				h(
					"div",
					{ className: "seg" },
					[
						["library", `本地歌单库 (${playlists.length})`],
						["io", "Base64 导入 / 导出"],
						["backups", `历史备份箱 (${backups.length})`],
					].map(([id, lbl]) => h("button", { key: id, className: subView === id ? "on" : "", onClick: () => setSubView(id) }, lbl)),
				),
				h("span", { className: "spacer" }),
				subView === "library" && h("button", { className: "btn btn-primary", onClick: () => setSubView("io") }, "导入分享码"),
				subView === "backups" && backups.length > 0 && h("button", { className: "btn btn-xs", onClick: () => { savePlaylistBackups([]); setBackups([]); } }, "清空备份箱"),
			),
		),
		(copyMsg || importNote) &&
			h(
				"div",
				{ className: `notice-strip ${(importNote && !importNote.ok) ? "err" : ""}` },
				copyMsg && h("span", { className: "status-ok" }, copyMsg),
				importNote && h("span", { className: importNote.ok ? "status-ok" : "status-err", style: { marginLeft: copyMsg ? "10px" : 0 } }, importNote.text),
			),
		subView === "io"
			? h(
					"div",
					{ className: "io-grid" },
					h(
						"div",
						{ className: "io-pane" },
						h("div", { className: "io-title" }, h("span", null, "导入 Base64 分享码 → 冷启动新建歌单"), h("button", { className: "btn btn-xs", onClick: doPasteClipboard }, "读取剪贴板")),
						h("textarea", {
							className: "code-box",
							value: importRaw,
							onMouseDown: grabFocus,
							onChange: (e) => { setImportRaw(e.target.value); setImportNote(null); },
							placeholder: "在此粘贴 SPPL1:... Base64 歌单分享码（自动兼容换行、空格与 URL-Safe Base64）",
						}),
						parsedImport.ok
							? h(
									"div",
									{ style: { display: "flex", flexDirection: "column", gap: "6px" } },
									h("span", { className: "status-ok" }, `解析通过：共 ${parsedImport.data.entries.length} 条 / ${parsedImport.data.totalRuns} 局 (${parsedImport.data.ruleset.toUpperCase()})${parsedImport.data.missingMaps ? ` · 本机未下载 ${parsedImport.data.missingMaps} 图` : ""}`),
									h(
										"div",
										{ style: { display: "flex", flexWrap: "wrap", gap: "4px", maxHeight: "64px", overflow: "auto" } },
										parsedImport.data.entries.slice(0, 8).map((e, idx) => {
											const m = metaCache.get(e.bid);
											const nm = m?.title ? m.title.slice(0, 22) : `#${e.bid}`;
											return h("span", { key: `${idx}-${e.bid}`, className: "pill" }, `${nm} ${e.rate.toFixed(2)}x${e.repeat > 1 ? ` ×${e.repeat}` : ""}`);
										}),
										parsedImport.data.entries.length > 8 && h("span", { className: "xp-sub" }, `...等 ${parsedImport.data.entries.length} 条`),
									),
								)
							: !parsedImport.empty && h("span", { className: "status-err" }, parsedImport.error),
						h(
							"div",
							{ className: "ctrl-row" },
							h("input", {
								type: "text",
								value: importName,
								onMouseDown: grabFocus,
								onChange: (e) => setImportName(e.target.value),
								placeholder: "新歌单名称（自动防重名）",
								style: { flex: 1, minWidth: "150px" },
							}),
							h("button", { className: "btn btn-green", disabled: busy || !parsedImport.ok, onClick: doImportNew, title: "作为不重名新歌单落盘，重启一次游戏生效" }, busy ? "写入中..." : "导入新歌单"),
							h(
								"button",
								{
									className: "btn btn-primary",
									disabled: busy || !parsedImport.ok || !activePl,
									onClick: doImportOverwriteActive,
									title: activePl ? `用该分享码原位覆盖当前歌单「${activePl.name}」(#${activePl.id})，自动先备份原单；By Playlist 挂机中 2 秒后点底部 ↻ 热刷新` : "未检测到可覆盖的当前歌单",
								},
								busy ? "写入中..." : "热覆盖",
							),
						),
					),
					h(
						"div",
						{ className: "io-pane" },
						h("div", { className: "io-title" }, h("span", null, "导出本地歌单 → SPPL1 Base64 分享码")),
						h(
							"div",
							{ className: "ctrl-row" },
							h(
								"select",
								{ value: exportPlId, onMouseDown: grabFocus, onChange: (e) => setExportPlId(Number(e.target.value)), style: { flex: 1 } },
								playlists.length
									? playlists.map((p) =>
											h("option", { key: p.id, value: p.id }, `${p.id === data.activePlaylistId ? "[当前] " : ""}${p.name} (${p.entries.length}条${p.totalRuns > p.entries.length ? `/共${p.totalRuns}局` : ""})`),
										)
									: h("option", { value: "" }, "暂无原生歌单"),
							),
							h("button", { className: "btn btn-primary", disabled: !playlists.length, onClick: doExport }, "生成并复制分享码"),
						),
						h("textarea", {
							className: "code-box",
							readOnly: true,
							value: exportCode,
							onMouseDown: grabFocus,
							onFocus: (e) => e.currentTarget.select(),
							placeholder: "选择任一本地歌单并点击「生成并复制分享码」，将输出包含完整倍速、Mods 与单曲重复次数的 SPPL1 字符串。",
						}),
					),
				)
			: subView === "backups"
				? h(
						"div",
						{ className: "table-wrap" },
						!backups.length
							? h(
									"div",
									{ className: "empty" },
									h("div", { className: "empty-title" }, "备份箱为空"),
									h("div", { className: "empty-desc" }, "历史自动备份记录会保留在此处；你也可以随时在「本地歌单库」点击「复制码」导出任意歌单备份。"),
								)
							: h(
									"table",
									null,
									h(
										"thead",
										null,
										h(
											"tr",
											null,
											h("th", null, "备份时间"),
											h("th", null, "原歌单名称"),
											h("th", { className: "ctr" }, "曲目数"),
											h("th", null, "备份备注"),
											h("th", { className: "ctr" }, "操作"),
										),
									),
									h(
										"tbody",
										null,
										backups.map((b) =>
											h(
												"tr",
												{ key: b.id },
												h("td", { className: "xp-sub" }, fmtDateTime(b.savedAt)),
												h("td", { className: "map-name" }, b.name),
												h("td", { className: "ctr" }, `${b.count} 条`),
												h("td", { className: "xp-sub" }, b.reason),
												h(
													"td",
													{ className: "ctr" },
													h("button", { className: "btn btn-xs", style: { marginRight: "5px" }, onClick: async () => { await copyText(b.code); setCopyMsg(`已复制备份「${b.name}」`); } }, "复制码"),
													h("button", { className: "btn btn-xs", style: { marginRight: "5px" }, onClick: () => { setImportRaw(b.code); setImportName(b.name); setSubView("io"); } }, "载入编辑"),
													h("button", { className: "btn btn-xs btn-green", style: { marginRight: "5px" }, disabled: busy, onClick: () => doRestoreBackup(b, false) }, "还原新单"),
													activePl && h("button", { className: "btn btn-xs btn-primary", disabled: busy, onClick: () => doRestoreBackup(b, true), title: `直接热覆盖还原至当前歌单「${activePl.name}」` }, "热覆盖当前"),
												),
											),
										),
									),
								),
					)
				: h(
						"div",
						{ className: "table-wrap" },
						!playlists.length
							? h(
									"div",
									{ className: "empty" },
									h("div", { className: "empty-title" }, "本地数据库暂无已保存歌单"),
									h("div", { className: "empty-desc" }, "可在「Peak 智能编排」生成歌单，或在「Base64 导入 / 导出」粘贴分享码创建。"),
								)
							: h(
									"table",
									null,
									h(
										"thead",
										null,
										h(
											"tr",
											null,
											h("th", null, "歌单名称"),
											h("th", { className: "ctr" }, "模式"),
											h("th", { className: "ctr" }, "曲目条数 / 总局数"),
											h("th", { className: "ctr" }, "更新时间"),
											h("th", { className: "ctr" }, "明细 / 分享 / 克隆"),
										),
									),
									h(
										"tbody",
										null,
										playlists.flatMap((pl) => {
											const isExp = expandedPlId === pl.id;
											const mainRow = h(
												"tr",
												{ key: `pl-${pl.id}`, className: pl.id === data.activePlaylistId ? "row-live" : undefined },
												h(
													"td",
													null,
													h(
														"div",
														{ className: "map-name" },
														pl.id === data.activePlaylistId && h("span", { className: "badge", style: { marginRight: "6px" } }, "当前活跃"),
														pl.name,
													),
												),
												h("td", { className: "ctr xp-sub" }, (pl.ruleset || "").toUpperCase()),
												h(
													"td",
													{ className: "ctr" },
													h("span", { className: "pill" }, `${pl.entries.length} 条 · 共 ${pl.totalRuns} 局`),
													pl.maxRepeat > 1 && h("span", { className: "pill pill-xp", style: { marginLeft: "5px" } }, `最高 ×${pl.maxRepeat}`),
												),
												h("td", { className: "ctr xp-sub" }, pl.createdAt ? fmtDateTime(pl.createdAt) : "-"),
												h(
													"td",
													{ className: "ctr" },
													h("button", { className: "btn btn-xs", style: { marginRight: "5px" }, onClick: () => setExpandedPlId(isExp ? null : pl.id) }, isExp ? "收起明细" : "展开明细"),
													h("button", { className: "btn btn-xs", style: { marginRight: "5px" }, disabled: !pl.entries.length, onClick: () => doExportPl(pl, true) }, "复制分享码"),
													h("button", { className: "btn btn-xs btn-green", style: { marginRight: "5px" }, disabled: busy || !pl.entries.length, onClick: () => doCloneHistoryPl(pl) }, "克隆"),
													activePl && pl.id !== activePl.id && h("button", { className: "btn btn-xs btn-primary", disabled: busy || !pl.entries.length, onClick: () => doHotApplyToActive(pl.entries, pl.name), title: `将此歌单热覆盖到当前活跃歌单「${activePl.name}」(#${activePl.id})，2秒后点底部 ↻ 即完成一键切换` }, "热应用"),
												),
											);
											if (!isExp) return [mainRow];
											const detailRow = h(
												"tr",
												{ key: `pl-det-${pl.id}` },
												h(
													"td",
													{ colSpan: 5, style: { background: "#111119", padding: "9px 12px" } },
													!pl.entries.length
														? h("span", { className: "xp-sub" }, "该歌单为空")
														: h(
																"div",
																{ style: { display: "flex", flexWrap: "wrap", gap: "5px" } },
																pl.entries.map((e, i) => {
																	const m = metaCache.get(e.bid);
																	const nm = m?.title ? `${m.title}${m.version ? ` [${m.version}]` : ""}` : `#${e.bid}`;
																	return h(
																		"span",
																		{ key: `${i}-${e.bid}`, className: `pill ${e.repeat > 1 ? "pill-xp" : ""}`, title: nm },
																		`#${i + 1} ${nm.slice(0, 26)} · ${e.rate.toFixed(2)}x ${e.mods || "NM"} · ×${e.repeat}`,
																	);
																}),
															),
												),
											);
											return [mainRow, detailRow];
										}),
									),
								),
					),
	);
}

// ─── Dedicated Skills, Prestige & Genes (Climaxx / Overdrive) Tab (Carbon v2.0.0 UI) ───

const SP_7K_GENETICS_CATALOG = {"accuracy":[{"id":"talented","name":"Talented","zh":"天资","tag":"基础","desc":"提升 Accuracy 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"perfectPitch","name":"Perfect pitch","zh":"绝对音感","tag":"基础","desc":"强化 Accuracy 技能树核心收益","p":"","max":5,"base":true},{"id":"calibrated","name":"Calibrated","zh":"精准校准","tag":"准度","desc":"失误偏移按键减少 {v}%（收益递增收敛）","p":"","max":3,"per":30,"dim":1},{"id":"cleanStart","name":"Clean start","zh":"平稳开局","tag":"准度","desc":"开局前 {v} 个键保底不差于 Great","p":"calibrated","max":5,"per":5},{"id":"perfectStart","name":"Perfect start","zh":"完美开局","tag":"准度","desc":"开局前 {v} 个键保底不差于 Perfect","p":"cleanStart","max":5,"per":5},{"id":"marvelousStart","name":"Marvelous start","zh":"彩光开局","tag":"准度","desc":"开局前 {v} 个键必出 Marvelous","p":"perfectStart","max":5,"per":5},{"id":"learner","name":"Learner","zh":"熟能生巧","tag":"准度","desc":"同图每打 10 次 +1 级 Accuracy 有效级，最高 +{v} 级","p":"cleanStart","max":5,"per":1},{"id":"busyHands","name":"Busy hands","zh":"忙碌双手","tag":"准度","desc":"高密度按键场景下的准度惩罚降低 {v}%","p":"calibrated","max":5,"per":10},{"id":"outerFingers","name":"Outer fingers","zh":"外指强化","tag":"准度","desc":"外侧键位（无名指/小指）准度等效提升 +{v} 级","p":"","max":3,"per":1},{"id":"chordCohesion","name":"Chord cohesion","zh":"多押齐鸣","tag":"准度","desc":"{v}% 概率将同一拍多押视作整体统一判定","p":"outerFingers","max":5,"per":5}],"ln":[{"id":"tailChaser","name":"Tail chaser","zh":"追尾者","tag":"基础","desc":"提升 LN 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"holdout","name":"Holdout","zh":"持久按压","tag":"基础","desc":"强化 LN 技能树核心收益","p":"","max":5,"base":true},{"id":"lnSpecialist","name":"LN specialist","zh":"面条专家","tag":"挂机XP","desc":"LN 谱面额外提供 +{v}% LN 经验值","p":"tailChaser","max":5,"per":10},{"id":"lightTouch","name":"Light touch","zh":"轻触松手","tag":"LN","desc":"粗糙松手失误减少 {v}%（收益递增收敛）","p":"","max":3,"per":30,"dim":1},{"id":"shieldBreaker","name":"Short holds","zh":"短面克星","tag":"LN","desc":"短面条按过头概率降低 {v}%","p":"lightTouch","max":5,"per":15},{"id":"patience","name":"Patience","zh":"稳住尾判","tag":"LN","desc":"长面条过早松手概率降低 {v}%","p":"lightTouch","max":5,"per":15},{"id":"letGoTogether","name":"Let go together","zh":"同步松手","tag":"LN","desc":"多条面条同时尾判松手更稳，误差降 {v}%","p":"","max":5,"per":10},{"id":"cleanLift","name":"Clean lift","zh":"干脆抬指","tag":"LN","desc":"面条尾判抬指干扰相邻键的概率降低 {v}%","p":"letGoTogether","max":5,"per":10},{"id":"lnFlow","name":"LN flow","zh":"面条流畅","tag":"LN","desc":"面条段密度上限提升 +{v}% 后才开始掉尾判","p":"","max":5,"per":2},{"id":"holdOn","name":"Hold on","zh":"紧握不放","tag":"LN","desc":"高压段按住面条时不易断尾，稳定性 +{v}%","p":"lnFlow","max":5,"per":10}],"independence":[{"id":"ambidextrous","name":"Ambidextrous","zh":"左右互搏","tag":"基础","desc":"提升 Independence 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"twoMinds","name":"Two minds","zh":"一心二用","tag":"基础","desc":"强化 Independence 技能树核心收益","p":"","max":5,"base":true},{"id":"splitFocus","name":"Split focus","zh":"分心控键","tag":"交互","desc":"按住面条时点按单键难度降低 {v}%","p":"","max":5,"per":1},{"id":"handsApart","name":"Hands apart","zh":"双手独立","tag":"交互","desc":"一手按面条时另一手点按干扰降低 {v}%","p":"splitFocus","max":5,"per":10},{"id":"fullHands","name":"Full hands","zh":"满手操作","tag":"交互","desc":"同时按住 2 条及以上面条时点按难度降 {v}%","p":"splitFocus","max":5,"per":1.5},{"id":"looseFingers","name":"Loose fingers","zh":"灵活指节","tag":"交互","desc":"同手相邻手指同时操作阻力降低 {v}%","p":"","max":5,"per":4},{"id":"firmGrip","name":"Firm grip","zh":"稳固抓力","tag":"交互","desc":"高复合按压时手指不打滑，稳定性 +{v}%","p":"looseFingers","max":5,"per":10},{"id":"inversePress","name":"Inverse","zh":"反面精控","tag":"交互","desc":"反面/高密度空隙抬指再按精度提升 {v}%","p":"","max":5,"per":10},{"id":"composure","name":"Composure","zh":"临危不乱","tag":"防暴死","desc":"双手超载时打结（tangle）概率降低 {v}%","p":"","max":5,"per":10},{"id":"safeFumble","name":"Safe fumble","zh":"安全失误","tag":"防暴死","desc":"双手打结时 {v}% 更倾向早松面条而非直接 Miss","p":"composure","max":5,"per":10},{"id":"regroup","name":"Regroup","zh":"迅速重整","tag":"防暴死","desc":"打结失误后双手恢复镇定速度提升 {v}%","p":"composure","max":5,"per":10}],"speed":[{"id":"adrenaline","name":"Adrenaline","zh":"肾上腺素","tag":"基础","desc":"提升 Speed 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"rush","name":"Rush","zh":"疾风突进","tag":"基础","desc":"强化 Speed 技能树核心收益","p":"","max":5,"base":true},{"id":"quickFingers","name":"Manip","zh":"糊键救场","tag":"防暴死","desc":"超出当前手速上限时 Miss 减少 {v}%","p":"","max":5,"per":2},{"id":"cleanStreams","name":"Still sharp","zh":"疲而不乱","tag":"准度","desc":"手部疲劳时损失的准度减少 {v}%","p":"quickFingers","max":5,"per":2.5},{"id":"pacing","name":"Pacing","zh":"节奏分配","tag":"高速","desc":"超限高速段内手部变累的速度减慢 {v}%","p":"","max":5,"per":4},{"id":"secondHand","name":"Second hand","zh":"高速回气","tag":"高速","desc":"切流过程中仍保留 {v}% 休息恢复速率","p":"pacing","max":5,"per":1.5},{"id":"ceiling","name":"Ceiling","zh":"疲劳上限","tag":"高速","desc":"单局内手部最大疲劳上限降低 {v}%","p":"secondHand","max":5,"per":1},{"id":"topSpeed","name":"Top speed","zh":"极限手速","tag":"高速","desc":"双手绝对手速上限提高 +{v}%","p":"","max":5,"per":0.15},{"id":"comfortZone","name":"Comfort zone","zh":"舒适区扩展","tag":"高速","desc":"高出 {v}% 速度的切流仍视为舒适区","p":"topSpeed","max":5,"per":1},{"id":"rollingHands","name":"Rolling hands","zh":"滚键顺滑","tag":"高速","desc":"楼梯/滚键切换顺滑度提升 {v}%","p":"","max":5,"per":10},{"id":"chordPress","name":"Chord press","zh":"高速多押","tag":"高速","desc":"高速段内夹杂多押的失误惩罚降低 {v}%","p":"rollingHands","max":5,"per":10}],"stamina":[{"id":"marathoner","name":"Marathoner","zh":"马拉松","tag":"基础","desc":"提升 Stamina 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"longHaul","name":"Long haul","zh":"持久战","tag":"基础","desc":"强化 Stamina 技能树核心收益","p":"","max":5,"base":true},{"id":"slowBurn","name":"Slow burn","zh":"慢燃耐力","tag":"耐力","desc":"高密度段落耐力消耗减慢 {v}%","p":"","max":5,"per":5},{"id":"secondBreath","name":"Second breath","zh":"二次换气","tag":"耐力","desc":"从高耗能段落恢复耐力的速度提升 {v}%","p":"slowBurn","max":5,"per":7.5},{"id":"chordEndurance","name":"Chord endurance","zh":"多押续航","tag":"耐力","desc":"多押密集段的耐力损耗降低 {v}%","p":"slowBurn","max":5,"per":5},{"id":"deepLungs","name":"Deep lungs","zh":"深肺活量","tag":"耐力","desc":"单局内耐力续航时间延长 +{v} 秒","p":"","max":5,"per":60},{"id":"restStops","name":"Rest stops","zh":"间隙回蓝","tag":"耐力","desc":"曲中轻松段落的耐力恢复效果提升 {v}%","p":"deepLungs","max":5,"per":20},{"id":"lowGear","name":"Low gear","zh":"低档节能","tag":"耐力","desc":"中低密度段几乎不耗耐力，节能 +{v}%","p":"restStops","max":5,"per":15},{"id":"ironWrists","name":"Iron wrists","zh":"钢铁手腕","tag":"耐力","desc":"极限疲劳下仍保底留存更高发挥强度（+{v}%）","p":"lowGear","max":3,"per":30,"dim":1},{"id":"longSets","name":"Hardened","zh":"长程连打","tag":"热身控温","desc":"全局热身/疲劳累积速率降低 {v}%（抗 Pushing 神技）","p":"","max":5,"per":5},{"id":"wellRested","name":"Well rested","zh":"高效休息","tag":"热身控温","desc":"超过 Peak 后局间休息降温速度加快 +{v}%","p":"longSets","max":5,"per":10},{"id":"quickWarmup","name":"Quick warm-up","zh":"快速热身","tag":"热身控温","desc":"开局进入 Peak 状态所需热身时间缩短 {v}%","p":"longSets","max":5,"per":10},{"id":"stayWarm","name":"Stay warm","zh":"保温恒态","tag":"热身控温","desc":"Peak 舒适区间持续时长延长 +{v} 分钟","p":"quickWarmup","max":5,"per":10}],"jacks":[{"id":"hammer","name":"Hammer","zh":"重锤","tag":"基础","desc":"提升 Jacks 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"anvil","name":"Anvil","zh":"铁砧","tag":"基础","desc":"强化 Jacks 技能树核心收益","p":"","max":5,"base":true},{"id":"anchor","name":"Anchor","zh":"锚点稳定","tag":"纵连","desc":"高速纵连中落后掉拍的概率降低 {v}%","p":"","max":5,"per":5},{"id":"bounce","name":"Bounce","zh":"弹性追拍","tag":"纵连","desc":"纵连落后时追回节奏的概率提升 +{v}%","p":"anchor","max":5,"per":15},{"id":"freshFingers","name":"Fresh fingers","zh":"清新指力","tag":"纵连","desc":"连续纵连引发的手指局部疲劳降低 {v}%","p":"","max":5,"per":3},{"id":"shortRest","name":"Short rest","zh":"瞬息回力","tag":"纵连","desc":"两段纵连之间的短暂空隙回力加速 +{v}%","p":"freshFingers","max":5,"per":1.2},{"id":"jackCeiling","name":"Jack ceiling","zh":"纵连上限","tag":"纵连","desc":"单指高速纵连极限频率提升 +{v}%","p":"","max":5,"per":0.25},{"id":"easyJacks","name":"Easy jacks","zh":"轻快纵连","tag":"纵连","desc":"中低速纵连的准度与稳定性提升 +{v}%","p":"jackCeiling","max":5,"per":1.2},{"id":"chordjack","name":"Chordjack","zh":"叠键重锤","tag":"纵连","desc":"多押叠键（Chordjack）失误率降低 {v}%","p":"","max":5,"per":5},{"id":"pump","name":"Pump","zh":"持续轰击","tag":"纵连","desc":"长段叠键耐力与节奏维持能力 +{v}%","p":"chordjack","max":5,"per":1},{"id":"trainedFingers","name":"Trained fingers","zh":"均指特训","tag":"纵连","desc":"弱势手指纵连上限补强 +{v}%","p":"","max":5,"per":2},{"id":"strongMiddle","name":"Strong middle","zh":"铁拇指","tag":"纵连","desc":"7K 中间键（4轨）纵连不再成为短板","p":"trainedFingers","max":1}],"technical":[{"id":"sightReader","name":"Sight reader","zh":"初见读谱","tag":"基础","desc":"提升 Technical 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"secondGlance","name":"Second glance","zh":"二次审视","tag":"基础","desc":"强化 Technical 技能树核心收益","p":"","max":5,"base":true},{"id":"patternSense","name":"Pattern sense","zh":"排布直觉","tag":"读谱","desc":"从复杂排布失误中恢复速度加快 +{v}%","p":"","max":5,"per":1},{"id":"steadyEyes","name":"Steady eyes","zh":"稳健动态视力","tag":"防暴死","desc":"超出读谱上限的怪排布 Miss 减少 {v}%","p":"patternSense","max":5,"per":12},{"id":"rhythmSense","name":"Rhythm sense","zh":"节奏感知","tag":"读谱","desc":"变速/切分复杂节奏型的判定误差降低 {v}%","p":"","max":5,"per":1.5},{"id":"offBeat","name":"Off-beat","zh":"反拍掌控","tag":"读谱","desc":"弱拍/反拍音符的准度偏移降低 {v}%","p":"rhythmSense","max":5,"per":1},{"id":"twoRhythms","name":"Two rhythms","zh":"双轨复节奏","tag":"读谱","desc":"左右手不同节奏型（复节奏）干扰降低 {v}%","p":"rhythmSense","max":5,"per":5},{"id":"shapeReading","name":"Shape reading","zh":"形状识别","tag":"读谱","desc":"快速识别常见多押形状，读谱负担降 {v}%","p":"","max":5,"per":1},{"id":"trillHands","name":"Trill hands","zh":"交互读谱","tag":"读谱","desc":"复杂交互/分叉交互排布稳定性 +{v}%","p":"shapeReading","max":5,"per":1.5},{"id":"settleIn","name":"Settle in","zh":"进入状态","tag":"读谱","desc":"连续读完前 {v} 个和弦形状后立刻进入读谱稳态","p":"shapeReading","max":3,"per":1},{"id":"familiarShapes","name":"Familiar shapes","zh":"熟悉键型","tag":"读谱","desc":"单局内额外记住最近 {v} 种高频和弦键型","p":"settleIn","max":5,"per":3},{"id":"graceNotes","name":"Grace notes","zh":"装饰音处理","tag":"读谱","desc":"微偏移装饰音（Grace Notes）误判率降 {v}%","p":"","max":5,"per":5}],"sv":[{"id":"waveRider","name":"Wave rider","zh":"踏浪者","tag":"基础","desc":"提升 SV 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"undertow","name":"Undertow","zh":"暗流掌控","tag":"基础","desc":"强化 SV 技能树核心收益","p":"","max":5,"base":true},{"id":"speedReader","name":"Speed reader","zh":"高速突袭读谱","tag":"SV","desc":"突然加速冲来的 SV 音符难度降 {v}%","p":"","max":5,"per":0.2},{"id":"brake","name":"Brake","zh":"急刹掌控","tag":"SV","desc":"骤降减速 SV 音符的判定难度降 {v}%","p":"speedReader","max":5,"per":0.5},{"id":"lateLook","name":"Late look","zh":"高位抗干扰","tag":"SV","desc":"屏幕上方剧烈变速视觉干扰降低 {v}%","p":"speedReader","max":5,"per":0.2},{"id":"dejaVu","name":"Déjà vu","zh":"似曾相识","tag":"SV","desc":"{v}% 概率认出曲目更早出现过的相同 SV 段","p":"","max":5,"per":3},{"id":"looseMatch","name":"Loose match","zh":"模糊匹配","tag":"SV","desc":"SV 段差异放宽 {v}% 仍可按重复段处理","p":"dejaVu","max":5,"per":0.5},{"id":"oldNews","name":"Old news","zh":"轻车熟路","tag":"SV","desc":"识别出的重复 SV 段难度进一步降低 {v}%","p":"dejaVu","max":5,"per":2},{"id":"shakeItOff","name":"Shake it off","zh":"甩开晕眩","tag":"SV","desc":"离开 SV 段后的视觉/节奏恢复加速 +{v}%","p":"","max":5,"per":0.25},{"id":"softLanding","name":"Soft landing","zh":"软着陆","tag":"防暴死","desc":"超限 SV 段内的 Miss 概率降低 {v}%","p":"shakeItOff","max":5,"per":0.25},{"id":"svSurfer","name":"SV surfer","zh":"SV 冲浪","tag":"准度","desc":"SV 导致的早判/晚判准度漂移减少 {v}%","p":"softLanding","max":5,"per":5}],"memory":[{"id":"thoroughLearner","name":"Thorough learner","zh":"深度学习","tag":"基础","desc":"提升 Memory 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"prodigy","name":"Prodigy","zh":"过目不忘","tag":"基础","desc":"强化 Memory 技能树核心收益","p":"","max":5,"base":true},{"id":"beatmapStudy","name":"Beatmap study","zh":"谱面研读","tag":"记谱","desc":"单张谱面记忆学习速度加快 +{v}%","p":"","max":5,"per":10},{"id":"learnFromFailure","name":"Learn from failure","zh":"败中求进","tag":"记谱","desc":"即使 Fail 也能获得相当于 Pass {v}% 的记谱进度","p":"beatmapStudy","max":5,"per":20},{"id":"educatedGuess","name":"Educated guess","zh":"举一反三","tag":"记谱","desc":"打一张图顺带记住同曲集其他难度 {v}% 进度","p":"beatmapStudy","max":5,"per":10},{"id":"mapperAdvantage","name":"Mapper advantage","zh":"熟图师加成","tag":"记谱","desc":"熟悉作者（Mapper）的谱面学习速度 +{v}%","p":"educatedGuess","max":5,"per":10},{"id":"longMemory","name":"Long memory","zh":"长期记忆","tag":"记谱","desc":"已记忆谱面的遗忘衰减速度减慢 {v}%","p":"","max":5,"per":10},{"id":"personalFavorites","name":"Personal favorites","zh":"常驻收藏","tag":"记谱","desc":"锁定 {v} 张最爱谱面永不遗忘","p":"longMemory","max":5,"per":1},{"id":"muscleMemory","name":"Muscle memory","zh":"肌肉记忆","tag":"记谱","desc":"Memory 转生后仍保留 {v}% 已学谱面记忆","p":"longMemory","max":5,"per":10},{"id":"accurateMemory","name":"Accurate memory","zh":"精准回忆","tag":"准度","desc":"已熟记谱面额外获得 +{v} 级准度加成","p":"muscleMemory","max":5,"per":1}],"focus":[{"id":"deepFocus","name":"Deep focus","zh":"深度专注","tag":"基础","desc":"提升 Focus 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"inTheZone","name":"In the zone","zh":"心流之境","tag":"基础","desc":"强化 Focus 技能树核心收益","p":"","max":5,"base":true},{"id":"steady","name":"Steady","zh":"稳如磐石","tag":"防断连","desc":"局内突发手抖/断连（Choke）概率降 {v}%","p":"","max":5,"per":10},{"id":"smallChokes","name":"Small chokes","zh":"轻微失误","tag":"准度","desc":"发生断连时引发的后续准度偏移减少 {v}%","p":"steady","max":5,"per":10},{"id":"cleanReleases","name":"Clean releases","zh":"不断尾判","tag":"LN","desc":"发生断连时绝不连累正在按住的面条尾判","p":"smallChokes","max":1},{"id":"unshakeable","name":"Unshakeable","zh":"心如止水","tag":"防暴死","desc":"高压难段中手抖变成 Miss 的概率降 {v}%","p":"","max":5,"per":10},{"id":"thickSkin","name":"Thick skin","zh":"大心脏","tag":"防断连","desc":"段落难度需高出 {v}% 才会动摇你的心态","p":"unshakeable","max":5,"per":4},{"id":"flowState","name":"Flow state","zh":"连击心流","tag":"防断连","desc":"达成 100+ Combo 后断连概率降低 {v}%","p":"","max":5,"per":5},{"id":"clutch","name":"Clutch","zh":"残局大心脏","tag":"防暴死","desc":"曲目最后 {v}% 段落内，断连变 Miss 概率降 {v}%","p":"flowState","max":5,"per":10},{"id":"attentionSpan","name":"Attention span","zh":"专注时长","tag":"防漂移","desc":"长曲开始走神漂移前的稳态时间延长 +{v} 秒","p":"","max":5,"per":5},{"id":"slowFade","name":"Slow fade","zh":"缓步衰减","tag":"防漂移","desc":"专注开始滑坡后的衰减速度减慢 {v}%","p":"attentionSpan","max":5,"per":20},{"id":"steadyHands","name":"Steady hands","zh":"稳手抗抖","tag":"准度","desc":"走神后判定来回大幅摇摆幅度降低 {v}%","p":"","max":5,"per":10},{"id":"anchored","name":"Anchored","zh":"锚定中心","tag":"准度","desc":"走神后判定整体偏早/偏晚漂移量减少 {v}%","p":"steadyHands","max":5,"per":10},{"id":"secondWind","name":"Second wind","zh":"间奏回神","tag":"防漂移","desc":"曲中 ≥5 秒休息段可恢复 +{v} 秒专注时长","p":"","max":5,"per":5},{"id":"freshStart","name":"Fresh start","zh":"满血重启","tag":"防漂移","desc":"曲中 ≥15 秒长休息段直接全额回满专注状态","p":"secondWind","max":1}]};

function spFmtGeneVal(node, lv, ringStrength = 1) {
	if (!node || !node.per) return null;
	const effLv = Math.max(0, Number(lv || 0)) * (ringStrength > 0 ? ringStrength : 1);
	if (effLv <= 0) return 0;
	if (node.dim) {
		const pct = 100 * (1 - Math.pow(1 - node.per / 100, effLv));
		return Math.round(pct * 10) / 10;
	}
	return Math.round(node.per * effLv * 100) / 100;
}

function spRenderGeneDesc(node, curLv, ringStrength) {
	const d = String(node.desc || "");
	if (!d.includes("{v}")) return d;
	const perV = node.per != null ? node.per : 1;
	const maxV = spFmtGeneVal(node, node.max, ringStrength > 0 ? ringStrength : 1);
	if (curLv > 0) {
		const curV = spFmtGeneVal(node, curLv, ringStrength > 0 ? ringStrength : 1);
		return d.replace(/\{v\}/g, `${curV} (满级 ${maxV})`);
	}
	return d.replace(/\{v\}/g, node.dim ? `约 ${perV}%/档 → 满级 ${maxV}` : `${perV}/级 → 满级 ${maxV}`);
}

function SkillsGenesTab({ data, host, liveWarmup, onFocusSkillPlanner, onProfileSynced }) {
	const skills = data?.skills || SKILLS_7K;
	const [subView, setSubView] = React.useState("eta"); // eta | genes
	const [treeSkill, setTreeSkill] = React.useState("accuracy");
	const [treeQuery, setTreeQuery] = React.useState("");
	const [treeTag, setTreeTag] = React.useState("all");
	const [inspSkill, setInspSkill] = React.useState("focus");
	const [simRingMode, setSimRingMode] = React.useState(false);
	const [goalMode, setGoalMode] = React.useState("prestige"); // next | prestige | smart | target
	const [smartAlgo, setSmartAlgo] = React.useState(() => {
		try {
			const s = localStorage.getItem("smartupgrades_method");
			return s === "optimal_routes" ? "optimal_routes" : "farmhelper";
		} catch { return "farmhelper"; }
	});
	const [targetLvStr, setTargetLvStr] = React.useState("100");
	const [paceSrc, setPaceSrc] = React.useState("queue"); // queue | h1 | h24 | session | playlist
	const [selPlId, setSelPlId] = React.useState(() => String(data?.nativePlaylists?.[0]?.id || ""));
	const [apiProfile, setApiProfile] = React.useState(() => data?.liveProfile || (charApiCache.payload || null));
	const [syncing, setSyncing] = React.useState(false);
	const [syncErr, setSyncErr] = React.useState("");
	const [liveTick, setLiveTick] = React.useState(0);

	React.useEffect(() => {
		if (data?.liveProfile) setApiProfile(data.liveProfile);
	}, [data?.liveProfile]);

	const playlists = data?.nativePlaylists || [];
	React.useEffect(() => {
		if (!playlists.some((p) => String(p.id) === String(selPlId))) {
			setSelPlId(playlists[0]?.id != null ? String(playlists[0].id) : "");
		}
	}, [playlists, selPlId]);

	const liveState = React.useMemo(() => {
		try { return host?.state?.current?.() || {}; } catch { return {}; }
	}, [host, data?.updatedAt, liveTick, subView]);

	const liveQueue = React.useMemo(
		() => readLiveQueueReadOnly(data?.ruleset),
		[data?.ruleset, data?.updatedAt, paceSrc, liveTick],
	);

	const doSyncApi = async () => {
		setSyncing(true);
		setSyncErr("");
		setLiveTick((v) => v + 1);
		try {
			const snap = await fetchCharacterFullSnapshot(host, data?.characterId, data?.ruleset, true);
			setApiProfile(snap);
			onProfileSynced?.(snap);
		} catch (e) {
			setSyncErr(e instanceof Error ? e.message : String(e));
		} finally {
			setSyncing(false);
		}
	};

	// Auto-sync once when opening Skills tab if levels are still missing
	React.useEffect(() => {
		const hasAnyLv = skills.some((sk) => {
			const a = apiProfile?.skills?.[sk];
			const d = data?.skillDetails?.[sk];
			return (a && (a.level > 0 || a.prestige > 0)) || (d && (d.level > 0 || d.prestige > 0));
		});
		if (!hasAnyLv && !syncing) {
			doSyncApi();
		}
	}, [data?.characterId, data?.ruleset]);

	// Merge skill stats from live host.api.me / public /v1/ API / host.state / local SQLite (preserves Lv.0 post-prestige skills!)
	const mergedSkills = React.useMemo(() => {
		const out = {};
		const stateChar = liveState?.character;
		const stateSkArr = Array.isArray(stateChar?.skills) ? stateChar.skills : [];
		const stateSkMap = new Map(stateSkArr.map((x) => [x?.name || x?.skill, x]));
		for (const sk of skills) {
			const apiS = apiProfile?.skills?.[sk];
			const dbS = data?.skillDetails?.[sk] || {};
			const stS = stateSkMap.get(sk);
			const hasSt = stS && typeof stS === "object" && (typeof stS.upgrades === "number" || typeof stS.prestige === "number" || stS.level > 0);
			const hasApi = apiS && typeof apiS.level === "number" && (apiS.level > 0 || apiS.prestige > 0 || apiS.xp > 0 || apiS.upgrades > 0);
			const level = hasSt && typeof stS.level === "number" ? Number(stS.level) : (hasApi ? apiS.level : Number(dbS.level || 0));
			const xp = hasSt && typeof stS.xp === "number" ? Number(stS.xp) : (hasApi ? Number(apiS.xp || 0) : Number(dbS.xp || 0));
			const lifetimeXp = (hasSt && stS.lifetimeXp > 0) ? Number(stS.lifetimeXp) : ((apiS?.lifetimeXp > 0) ? Number(apiS.lifetimeXp) : Number(dbS.lifetimeXp || dbS.totalXp || 0));
			const prestige = hasSt && typeof stS.prestige === "number" ? Number(stS.prestige) : (hasApi ? Number(apiS.prestige || 0) : Number(dbS.prestige || 0));
			const upgrades = hasSt && typeof stS.upgrades === "number" ? Number(stS.upgrades) : (hasApi ? Number(apiS.upgrades || 0) : Number(dbS.upgrades || 0));
			const overdrive = hasSt && typeof stS.overdrive === "number" ? Number(stS.overdrive) : (hasApi ? Number(apiS.overdrive || 0) : Number(dbS.overdrive || 0));
			out[sk] = { skill: sk, level, xp, lifetimeXp, prestige, upgrades, overdrive };
		}
		return out;
	}, [skills, data?.skillDetails, liveState, apiProfile]);

	const activePlForEta = React.useMemo(
		() => playlists.find((p) => String(p.id) === String(selPlId)) || playlists[0] || null,
		[playlists, selPlId],
	);

	const skillThermalCtx = React.useMemo(() => {
		const liveGen = liveState?.genetics || apiProfile?.genetics || null;
		const warmGenes = liveGen ? spExtractWarmGenes(liveGen) : (data?.warmProfile?.warmGenes || {});
		const stamUpg = Number(mergedSkills?.stamina?.upgrades ?? data?.warmProfile?.staminaUpgrades ?? 0);
		const shape = spWarmShape(stamUpg, warmGenes);
		const wu = apiProfile?.warmup || data?.warmup;
		const startMin = wu?.live && Number.isFinite(wu?.minutes) ? Number(wu.minutes) : shape.minutesAtBar(0.5);
		return {
			ruleset: data?.ruleset || "mania7k",
			shape,
			warmGenes,
			startMin,
			safeSr: data?.passStats?.safeSr || 0,
			xpPace: data?.xpPace || null,
		};
	}, [liveState?.genetics, apiProfile, data, mergedSkills]);

	// Resolve ETA calculation engine: true sequential walk with Fatigue/Cold simulation for Queue / Saved Playlist, or real hourly pace for 1h/24h/session
	const paceInfo = React.useMemo(() => {
		const xpPace = data?.xpPace;
		if (!xpPace) return { mode: "rate", perHour: {}, gained: {}, label: "无数据", note: "", thermalSummary: null };
		if (paceSrc === "queue") {
			if (liveQueue?.entries?.length) {
				const proj = projectPlaylistHourlyXp(liveQueue.entries, skills, xpPace, liveQueue.delaySec, skillThermalCtx);
				return {
					mode: "walk",
					entries: liveQueue.entries,
					currentPlay: liveState?.play || null,
					delaySec: liveQueue.delaySec,
					loopOnce: liveQueue.once,
					perHour: proj.perHour,
					gained: xpPace.h1.gained,
					thermalSummary: proj.thermalSummary,
					label: `实时队列 (${liveQueue.entries.length}首 · ${liveQueue.loopMode})`,
					note: `逐曲顺序+热身/疲劳模拟（含 Fatigue 物理XP折损与 Cold fR 降效 · ${proj.matchedEntries}/${proj.totalEntries} 首已匹配 · 单轮 ${fmtTime(proj.totalSec)}）`,
				};
			}
			return {
				mode: "rate",
				perHour: xpPace.h1.perHour,
				gained: xpPace.h1.gained,
				thermalSummary: null,
				label: "近 1h 实测（队列未展开回退）",
				note: "当前界面未检测到展开的播放队列，已自动回退为最近 1 小时实测 XP/h",
			};
		}
		if (paceSrc === "playlist" && activePlForEta?.entries?.length) {
			const proj = projectPlaylistHourlyXp(activePlForEta.entries, skills, xpPace, 3, skillThermalCtx);
			return {
				mode: "walk",
				entries: activePlForEta.entries,
				currentPlay: null,
				delaySec: 3,
				loopOnce: false,
				perHour: proj.perHour,
				gained: xpPace.h24.gained,
				thermalSummary: proj.thermalSummary,
				label: `歌单「${activePlForEta.name}」`,
				note: `按所选歌单逐曲顺序+热身/疲劳稳态模拟（${proj.matchedEntries}/${proj.totalEntries} 首已匹配 · 单轮 ${fmtTime(proj.totalSec)}）`,
			};
		}
		if (paceSrc === "h24") {
			return {
				mode: "rate",
				perHour: xpPace.h24.perHour,
				gained: xpPace.h24.gained,
				thermalSummary: null,
				label: `近 24h 均值 (${xpPace.h24.plays}局)`,
				note: `基于近 24 小时实际结算（跨度 ${xpPace.h24.spanHours.toFixed(1)}h）`,
			};
		}
		if (paceSrc === "session") {
			return {
				mode: "rate",
				perHour: xpPace.session.perHour,
				gained: xpPace.session.gained,
				thermalSummary: null,
				label: `本次会话 (${xpPace.session.plays}局)`,
				note: `自本次打开游戏起累计 ${xpPace.session.plays} 局实测收益`,
			};
		}
		return {
			mode: "rate",
			perHour: xpPace.h1.perHour,
			gained: xpPace.h1.gained,
			thermalSummary: null,
			label: `近 1h 实测 (${xpPace.h1.plays}局)`,
			note: `基于最近 1 小时实际结算（跨度 ${(xpPace.h1.spanHours * 60).toFixed(0)}m）`,
		};
	}, [paceSrc, liveQueue, liveState?.play, activePlForEta, data?.xpPace, skills, skillThermalCtx]);

	const targetLvNum = clamp(parseInt(targetLvStr, 10) || 100, 1, 5000);

	const activeGeneticsForSu = liveState?.genetics || apiProfile?.genetics || null;

	const etaRows = React.useMemo(() => {
		return skills.map((sk) => {
			const s = mergedSkills[sk] || { level: 0, xp: 0, prestige: 0, upgrades: 0, overdrive: 0, lifetimeXp: 0 };
			const reqPrestLv = spPrestigeReqLevel(s.prestige);
			const canPrest = s.level >= reqPrestLv;
			const odBonus = spGetSkillOverdriveBonus(activeGeneticsForSu, sk);
			const su = spSmartUpgradeAdvise(s, odBonus, smartAlgo);
			const goalLv = goalMode === "next"
				? (s.level + 1)
				: goalMode === "prestige"
					? reqPrestLv
					: goalMode === "smart"
						? su.targetLevel
						: targetLvNum;
			const curAbsXp = spXpBelow(s.level) + Math.max(0, s.xp);
			const goalAbsXp = goalMode === "smart" ? spXpAtFloatLevel(goalLv) : spXpBelow(goalLv);
			const needXp = (goalMode === "smart" && (su.buyNow || su.prestigeReady)) ? 0 : Math.max(0, goalAbsXp - curAbsXp);
			const gained = Number(paceInfo.gained?.[sk] || 0);

			let rateH = Number(paceInfo.perHour?.[sk] || 0);
			let etaH = Infinity;
			let etaSub = "";
			let etaTip = "";
			let etaStatus = needXp <= 0 ? "done" : "none";
			let thermalRatio = 1;

			if (needXp <= 0) {
				etaH = 0;
				etaStatus = "done";
			} else if (paceInfo.mode === "walk" && paceInfo.entries?.length && data?.xpPace) {
				const sim = simulatePlaylistSequentialEta({
					entries: paceInfo.entries,
					currentPlay: paceInfo.currentPlay,
					delaySec: paceInfo.delaySec,
					loopOnce: paceInfo.loopOnce,
					skill: sk,
					needXp,
					xpPace: data.xpPace,
					thermalCtx: { ...skillThermalCtx, playLevel: s.level || 100 },
				});
				rateH = sim.perHour || 0;
				etaStatus = sim.status;
				thermalRatio = sim.thermalRatio ?? 1;
				const lossPct = Math.round((1 - thermalRatio) * 100);
				const debuffTag = (sim.fatiguedPct > 0 && spIsPhysicalSkill(skillThermalCtx.ruleset, sk) && lossPct >= 3)
					? ` · 疲劳折损-${lossPct}%`
					: (sim.coldPct >= 20 && lossPct >= 3)
						? ` · 冷手折损-${lossPct}%`
						: "";
				if (sim.status === "ok" && Number.isFinite(sim.ms)) {
					etaH = sim.ms / 3600000;
					const waitMin = sim.firstHitMs != null ? Math.round(sim.firstHitMs / 60000) : 0;
					if (sim.withCurrentMap) {
						etaSub = "本局结束后达成";
					} else if (sim.rounds === 0) {
						etaSub = `${waitMin >= 2 ? `本轮达成 · ${fmtTime(waitMin * 60)}后轮到` : `本轮第 ${sim.mapsWalked} 局达成`}${debuffTag}`;
					} else {
						etaSub = `第 ${sim.rounds + 1} 轮${waitMin >= 2 ? ` · ${fmtTime(waitMin * 60)}后首产` : ""}${debuffTag}`;
					}
					etaTip = `单轮实效 +${fmtXP(sim.roundXp)}${sim.rawRoundXp > sim.roundXp * 1.02 ? `（无debuff原值 +${fmtXP(sim.rawRoundXp)}）` : ""} · 稳态热身 ${Math.round((sim.steadyBar ?? 0.5) * 100)}% ${sim.steadyStage?.label || ""} · 触发曲：${sim.hitTitle}`;
				} else if (sim.status === "once_short") {
					etaSub = `单轮仅 +${fmtXP(sim.onceGained || 0)}${debuffTag}`;
					etaTip = "当前队列开启了 Play Once（单轮停止），走完本轮仍不足以达成目标";
				} else if (sim.status === "overflow") {
					etaSub = `超过 1 年${debuffTag}`;
				} else {
					etaSub = "队列无产出";
				}
			} else {
				etaH = rateH > 0 ? needXp / rateH : Infinity;
				etaStatus = Number.isFinite(etaH) ? "ok" : "no_output";
			}

			return {
				...s,
				reqPrestLv,
				canPrest,
				su,
				goalLv,
				needXp,
				rateH,
				gained,
				etaH,
				etaSub,
				etaTip,
				etaStatus,
				thermalRatio,
			};
		}).sort((a, b) => {
			const aDone = a.needXp <= 0;
			const bDone = b.needXp <= 0;
			if ((goalMode === "prestige" || goalMode === "smart") && aDone !== bDone) return aDone ? -1 : 1;
			if (goalMode !== "prestige" && goalMode !== "smart" && aDone !== bDone) return aDone ? 1 : -1;
			if (Number.isFinite(a.etaH) !== Number.isFinite(b.etaH)) return Number.isFinite(a.etaH) ? -1 : 1;
			return (a.etaH - b.etaH) || (b.rateH - a.rateH) || (b.level - a.level);
		});
	}, [skills, mergedSkills, goalMode, smartAlgo, activeGeneticsForSu, targetLvNum, paceInfo, data?.xpPace, skillThermalCtx]);

	// Genes analysis (reads host.state.current().genes / genetics, with fallback to apiProfile.genetics)
	const genesAnalysis = React.useMemo(() => {
		const genetics = liveState?.genetics || null;
		const affordableRaw = Array.isArray(liveState?.genes) ? liveState.genes : [];
		const affordable = affordableRaw
			.map((gene, idx) => ({ gene, idx, gain: spCalcGeneGain(genetics, gene) }))
			.sort((a, b) => (b.gain?.perClimaxx ?? -1) - (a.gain?.perClimaxx ?? -1) || a.idx - b.idx);

		// Build per-tree summary from liveState.genetics OR fallback to apiProfile.genetics
		const trees = [];
		if (genetics && Array.isArray(genetics.skills)) {
			const ring = genetics.skills.map((x) => x?.skill);
			const picks = Array.isArray(genetics.picks) ? genetics.picks.map((p) => (typeof p === "string" ? p : p?.skill)).filter(Boolean) : [];
			const heldArr = Array.isArray(genetics.genes) ? genetics.genes : [];
			for (let i = 0; i < ring.length; i++) {
				const sk = ring[i];
				if (!sk) continue;
				const beside = [ring[(i + 1) % ring.length], ring[(i + ring.length - 1) % ring.length]];
				const strength = picks.reduce((sum, p) => sum + (p === sk ? 1 : beside.includes(p) ? 0.5 : 0), 0);
				const heldTiers = heldArr.reduce((sum, g) => sum + (g?.skill === sk ? Number(g.tier || 0) : 0), 0);
				const nextCost = spTierPrice(heldTiers);
				const skInfo = genetics.skills[i] || {};
				const climaxx = Number(skInfo.climaxx ?? skInfo.available ?? 0);
				const st = mergedSkills[sk] || {};
				const playLv = Math.max(st.level || 0, Math.floor(spLevelFromLifetimeXp(st.lifetimeXp || 0))) + (st.prestige || 0);
				const nextMilestone = SP_GENE_MILESTONES.find((m) => m > playLv) ?? null;
				const convSigma = Number(apiProfile?.genetics?.converted?.[sk] || 0);
				const curOvd = Number(st.overdrive || 0);
				const potentialGainClimaxx = Math.max(0, spOverdriveToClimaxx(convSigma + curOvd) - spOverdriveToClimaxx(convSigma));
				trees.push({
					skill: sk,
					strength,
					heldTiers,
					nextCost,
					climaxx,
					shortfall: Math.max(0, nextCost - climaxx),
					overdrive: curOvd,
					potentialGainClimaxx,
					playLv,
					nextMilestone,
				});
			}
		} else if (apiProfile?.genetics) {
			const gObj = apiProfile.genetics;
			const picks = Array.isArray(gObj.picks) ? gObj.picks.map((p) => p?.skill || p) : [];
			for (const sk of skills) {
				const st = mergedSkills[sk] || {};
				const convSigma = Number(gObj.converted?.[sk] || 0);
				const curOvd = Number(st.overdrive || 0);
				const potentialGainClimaxx = Math.max(0, spOverdriveToClimaxx(convSigma + curOvd) - spOverdriveToClimaxx(convSigma));
				const playLv = Math.max(st.level || 0, Math.floor(spLevelFromLifetimeXp(st.lifetimeXp || 0))) + (st.prestige || 0);
				const nextMilestone = SP_GENE_MILESTONES.find((m) => m > playLv) ?? null;
				trees.push({
					skill: sk,
					strength: picks.includes(sk) ? 1 : 0,
					heldTiers: null,
					nextCost: null,
					climaxx: null,
					shortfall: null,
					overdrive: curOvd,
					potentialGainClimaxx,
					playLv,
					nextMilestone,
				});
			}
		}
		trees.sort((a, b) => (b.strength - a.strength) || (b.potentialGainClimaxx - a.potentialGainClimaxx));
		return { affordable, trees, hasLiveGenetics: Boolean(genetics) };
	}, [liveState, apiProfile, skills, mergedSkills]);

	const readyPrestCnt = etaRows.filter((r) => r.canPrest).length;
	const totalHourlyXp = etaRows.reduce((s, r) => s + r.rateH, 0);
	const fastestEta = etaRows.filter((r) => r.needXp > 0 && Number.isFinite(r.etaH)).sort((a, b) => a.etaH - b.etaH)[0];
	const activeGenetics = liveState?.genetics || apiProfile?.genetics || null;
	const liveRingPicks = React.useMemo(() => {
		const raw = Array.isArray(activeGenetics?.picks) ? activeGenetics.picks : [];
		return raw.map((p) => (typeof p === "string" ? p : p?.skill)).filter(Boolean);
	}, [activeGenetics]);
	const [simPicksState, setSimPicksState] = React.useState(null);
	const [simSlotCap, setSimSlotCap] = React.useState(0);
	const [showRingSim, setShowRingSim] = React.useState(true);
	React.useEffect(() => {
		setSimPicksState(null);
		setSimSlotCap(0);
	}, [data?.ruleset, data?.characterId]);
	const effectiveSlotCap = simSlotCap > 0 ? simSlotCap : Math.max(1, liveRingPicks.length || 1);
	const effectiveSimPicks = simPicksState !== null ? simPicksState : liveRingPicks;
	const ringSim = React.useMemo(
		() => spSimulateGeneticsRing(
			activeGenetics,
			skills,
			effectiveSimPicks,
			Number(mergedSkills?.stamina?.upgrades || 0),
			Array.isArray(liveState?.genes) ? liveState.genes : [],
		),
		[activeGenetics, skills, effectiveSimPicks, mergedSkills?.stamina?.upgrades, liveState?.genes],
	);
	const toggleSimRingPick = (sk) => {
		setSimPicksState((prev) => {
			const base = prev !== null ? prev.slice() : liveRingPicks.slice();
			const idx = base.indexOf(sk);
			if (idx >= 0) {
				base.splice(idx, 1);
				return base;
			}
			const cap = Math.max(1, effectiveSlotCap);
			while (base.length >= cap) base.shift();
			base.push(sk);
			return base;
		});
	};
	const accDiag = React.useMemo(
		() => spDiagnoseAccBottleneck({
			ruleset: data?.ruleset || "mania7k",
			skills,
			mergedSkills,
			warmup: liveWarmup?.live ? liveWarmup : (apiProfile?.warmup || data?.warmup),
			warmProfile: { shape: skillThermalCtx.shape, warmGenes: skillThermalCtx.warmGenes },
		}),
		[data?.ruleset, skills, mergedSkills, liveWarmup, apiProfile?.warmup, data?.warmup, skillThermalCtx],
	);

	const selRow = etaRows.find((r) => r.skill === inspSkill) || etaRows[0] || null;
	const selEt = selRow ? spEtTierInfo(spEffectiveLevelOf(selRow)) : null;
	const selAdv = selRow ? spPrestigeAdvice(selRow.skill, selRow, { ruleset: "mania7k", immuneSet: data?.immuneSet, genetics: activeGenetics }) : null;
	const selMult = selRow ? (data?.xpMultState?.bySkill?.[selRow.skill]?.curMult ?? spCalcOfficialXpMult(selRow.upgrades, selRow.overdrive, selRow.prestige)) : 1;

	const heldGeneMap = React.useMemo(() => {
		const m = new Map();
		const rawG = activeGenetics?.genes;
		if (Array.isArray(rawG)) {
			for (const g of rawG) if (g?.id) m.set(g.id, Number(g.tier ?? g.level ?? g.rank ?? 0));
		} else if (rawG && typeof rawG === "object") {
			for (const [k, v] of Object.entries(rawG)) if (Number.isFinite(Number(v))) m.set(k, Number(v));
		}
		return m;
	}, [activeGenetics]);

	const ringOrder = ["accuracy", "ln", "independence", "speed", "stamina", "jacks", "technical", "sv", "memory", "focus"];

	const renderAstrolabeSvg = () => {
		const CX = 150, CY = 150, R = 106;
		const pts = ringOrder.map((sk, idx) => {
			const ang = (idx / ringOrder.length) * Math.PI * 2 - Math.PI / 2;
			const ndSim = ringSim.nodes.find((n) => n.skill === sk);
			const str = simRingMode ? (ndSim?.simStr ?? 0) : spGetGeneStrength(activeGenetics, sk);
			return {
				sk,
				idx,
				x: CX + Math.cos(ang) * R,
				y: CY + Math.sin(ang) * R,
				str,
				isFocusTree: treeSkill === sk,
				deltaPct: ndSim?.xpDeltaPct ?? 0,
			};
		});
		return h(
			"svg",
			{ viewBox: "0 0 300 300", className: "c7-astro-svg" },
			h("circle", { cx: CX, cy: CY, r: R, fill: "none", stroke: "rgba(180, 208, 240, 0.14)", strokeWidth: 1.2 }),
			h("circle", { cx: CX, cy: CY, r: 52, fill: "rgba(15, 20, 29, 0.9)", stroke: "rgba(56, 232, 214, 0.22)", strokeWidth: 1 }),
			// Highlight active radiation arcs
			pts.map((p, i) => {
				const nxt = pts[(i + 1) % pts.length];
				const lit = p.str > 0 && nxt.str > 0;
				return h("line", {
					key: `arc-${p.sk}`,
					x1: p.x, y1: p.y, x2: nxt.x, y2: nxt.y,
					stroke: lit ? "rgba(56, 232, 214, 0.55)" : "rgba(180, 208, 240, 0.08)",
					strokeWidth: lit ? 2.2 : 1,
				});
			}),
			// Center readout
			h("text", { x: CX, y: CY - 7, textAnchor: "middle", fill: "#eef4fb", fontSize: "12.5", fontWeight: "800" }, SKILL_SHORT[treeSkill]?.[0] || treeSkill),
			h("text", { x: CX, y: CY + 11, textAnchor: "middle", fill: "#38e8d6", fontSize: "10.5", fontWeight: "700" }, simRingMode ? "预演切树模式" : `环效 ×${(pts.find((x) => x.sk === treeSkill)?.str ?? 0).toFixed(1)}`),
			// 10 Skill Nodes
			pts.map((p) => {
				const [en, zh] = SKILL_SHORT[p.sk] || [p.sk, ""];
				const fill = p.str >= 1 ? "rgba(56, 232, 214, 0.24)" : p.str > 0 ? "rgba(44, 212, 164, 0.16)" : "#121823";
				const stroke = p.isFocusTree ? "#f5a524" : p.str >= 1 ? "#38e8d6" : p.str > 0 ? "#2cd4a4" : "rgba(180, 208, 240, 0.22)";
				return h(
					"g",
					{
						key: p.sk,
						style: { cursor: "pointer" },
						onClick: () => {
							setTreeSkill(p.sk);
							setTreeQuery("");
							setTreeTag("all");
							if (simRingMode) toggleSimRingPick(p.sk);
						},
					},
					p.isFocusTree && h("circle", { cx: p.x, cy: p.y, r: 26, fill: "none", stroke: "rgba(245, 165, 36, 0.45)", strokeWidth: 1.5, strokeDasharray: "3 2" }),
					h("circle", { cx: p.x, cy: p.y, r: 22, fill, stroke, strokeWidth: p.str >= 1 || p.isFocusTree ? 2 : 1.2 }),
					h("text", { x: p.x, y: p.y - 2, textAnchor: "middle", fill: "#eef4fb", fontSize: "9.5", fontWeight: "750" }, en.slice(0, 5)),
					h("text", { x: p.x, y: p.y + 10, textAnchor: "middle", fill: p.str >= 1 ? "#38e8d6" : p.str > 0 ? "#6ee7b7" : "#64758c", fontSize: "8.8", fontWeight: "700" }, p.str > 0 ? `×${p.str}` : zh),
				);
			}),
		);
	};

	return h(
		"div",
		{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
		h(
			"div",
			{ className: "c7-subbar" },
			h(
				"div",
				{ className: "seg" },
				[
					["eta", "10技仪表卡"],
					["tree", `7K 基因星盘 (115)`],
				].map(([id, lbl]) => h("button", { key: id, className: subView === id || (id === "tree" && subView === "genes") ? "on" : "", onClick: () => setSubView(id) }, lbl)),
			),
			subView === "eta" &&
				h(
					"div",
					{ className: "seg" },
					[["prestige", "转生"], ["smart", "SmartUp"], ["next", "下一级"], ["target", "目标"]].map(([id, lbl]) =>
						h("button", { key: id, className: goalMode === id ? "on" : "", onClick: () => setGoalMode(id) }, lbl),
					),
				),
			subView === "eta" && goalMode === "smart" &&
				h(
					"div",
					{ className: "seg", title: "联动 SmartUpgrades 两种升级规划算法：FarmHelper 实时搜索 vs Optimal Prestige Routes 查表" },
					[["farmhelper", "FarmHelper"], ["optimal_routes", "最优路线"]].map(([id, lbl]) =>
						h("button", { key: id, className: smartAlgo === id ? "on" : "", onClick: () => setSmartAlgo(id) }, lbl),
					),
				),
			subView === "eta" && goalMode === "target" &&
				h("input", { className: "inp", style: { width: "62px", padding: "3px 7px" }, type: "number", min: 1, max: 5000, value: targetLvStr, onMouseDown: grabFocus, onChange: (e) => setTargetLvStr(e.target.value) }),
			subView === "eta" &&
				h(
					"div",
					{ className: "seg" },
					[["queue", "实时队列"], ["h1", "近1h"], ["h24", "近24h"], ["playlist", "已存歌单"]].map(([id, lbl]) =>
						h("button", { key: id, className: paceSrc === id ? "on" : "", onClick: () => setPaceSrc(id) }, lbl),
					),
				),
			subView === "eta" && paceSrc === "playlist" && playlists.length > 0 &&
				h(
					"select",
					{ value: String(selPlId), onMouseDown: grabFocus, onChange: (e) => setSelPlId(e.target.value), style: { maxWidth: "180px", padding: "3px 8px" } },
					playlists.map((p) => h("option", { key: String(p.id), value: String(p.id) }, p.name)),
				),
			h("span", { className: "spacer" }),
			h("span", { className: "stat-plain" }, `总速 ${fmtXP(totalHourlyXp)}/h · 可转 ${readyPrestCnt}`),
			h("button", { className: "btn btn-xs", disabled: syncing, onClick: doSyncApi }, syncing ? "同步中..." : "同步角色"),
		),
		subView === "eta"
			? h(
					"div",
					{ className: "c7-split" },
					// ── 2x5 Clean Skill Instrument Cards (Zero 7-Col Table!) ──
					h(
						"div",
						{ className: "c7-sk-cards" },
						etaRows.map((r) => {
							const [en, zh] = SKILL_SHORT[r.skill] || [r.skill, ""];
							const isImm = Boolean(data?.immuneSet?.has(r.skill));
							const adv = spPrestigeAdvice(r.skill, r, { ruleset: "mania7k", immuneSet: data?.immuneSet, genetics: activeGenetics });
							const progPct = clamp(Math.round(spLevelProgress(r.level, r.xp) * 100), 0, 100);
							const etaTxt = goalMode === "smart"
								? (r.su?.prestigeReady ? "可转生" : r.su?.buyNow ? `⚡ 立升 U${r.su.nextStep.upgrade}` : r.needXp <= 0 ? "已达成" : Number.isFinite(r.etaH) ? spFmtEta(r.etaH) : "待排程")
								: (r.needXp <= 0 ? (r.canPrest ? "已满可转" : "已达成") : Number.isFinite(r.etaH) ? spFmtEta(r.etaH) : "待排程");
							const smartBadge = goalMode === "smart" && r.su?.nextStep
								? `U${r.su.nextStep.upgrade} @ Lv.${spSuFmtLv(r.su.nextStep.level)}`
								: null;
							const mult = data?.xpMultState?.bySkill?.[r.skill]?.curMult ?? spCalcOfficialXpMult(r.upgrades, r.overdrive, r.prestige);
							return h(
								"div",
								{
									key: r.skill,
									className: `c7-sk-card ${selRow?.skill === r.skill ? "sel" : ""}`,
									onClick: () => setInspSkill(r.skill),
								},
								h(
									"div",
									{ className: "c7-sk-top" },
									h(
										"span",
										{ className: "c7-sk-title" },
										h("span", { className: `sdot ${isImm ? "sdot-imm" : "sdot-mb"}` }),
										`${en} ${zh}`,
									),
									smartBadge
										? h("span", { className: `pill ${r.su?.buyNow ? "pill-pass" : "pill-xp"}` }, smartBadge)
										: adv
											? h("span", { className: `pill ${adv.cls}` }, adv.tag)
											: h("span", { className: "stat-mult" }, `×${mult.toFixed(2)}`),
								),
								h(
									"div",
									{ className: "c7-sk-mid" },
									h(
										"span",
										null,
										h("span", { className: "c7-sk-lv" }, `Lv.${r.level}`),
										h("span", { className: "xp-sub", style: { marginLeft: "6px" } }, `P${r.prestige} · U${r.upgrades}`),
									),
									h(
										"span",
										{ style: { textAlign: "right" } },
										h("div", { className: "c7-sk-eta", style: r.needXp <= 0 ? { color: "var(--mint)" } : undefined }, etaTxt),
										h("div", { className: "xp-sub" }, r.rateH > 0 ? `${fmtXP(r.rateH)}/h` : "0/h"),
									),
								),
								h("div", { className: "c7-sk-track" }, h("div", { className: `c7-sk-fill ${r.canPrest ? "ready" : ""}`, style: { width: `${r.canPrest ? 100 : progPct}%` } })),
							);
						}),
					),
					// ── Right Tactical Skill Inspector ──
					h(
						"aside",
						{ className: "c7-side" },
						selRow &&
							h(
								"div",
								{ className: "c7-pod" },
								h(
									"div",
									{ className: "c7-pod-head" },
									h("span", { className: "c7-pod-title" }, h("span", { className: "brand-pip" }), SKILL_LABELS[selRow.skill] || selRow.skill),
									h("span", { className: "stat-mult" }, `×${selMult.toFixed(2)} XP`),
								),
								h(
									"div",
									{ className: "ctrl-row", style: { justifyContent: "space-between" } },
									h("span", { className: "stat-plain" }, `有效级 ${spEffectiveLevelOf(selRow).toFixed(1)}`),
									selEt && h("span", { className: `pill ${selEt.cls}` }, selEt.shortLabel),
								),
								h(
									"div",
									{ className: "ctrl-row", style: { justifyContent: "space-between" } },
									h("span", { className: "xp-sub" }, `Overdrive: ${(selRow.overdrive || 0).toFixed(1)} σ`),
									h("span", { className: "xp-sub" }, selRow.needXp > 0 ? `距 Lv.${spSuFmtLv(selRow.goalLv)} 差 ${fmtXP(selRow.needXp)}` : `已达 Lv.${spSuFmtLv(selRow.goalLv)}`),
								),
								selRow.su &&
									h(
										"div",
										{ style: { fontSize: "11px", color: "var(--fg-2)", background: "rgba(56, 232, 214, 0.06)", border: "1px solid rgba(56, 232, 214, 0.18)", borderRadius: "6px", padding: "6px 8px", display: "flex", flexDirection: "column", gap: "3px" } },
										h(
											"div",
											{ className: "ctrl-row", style: { justifyContent: "space-between" } },
											h("span", { style: { color: "var(--ice)", fontWeight: 700 } }, `SmartUp · ${smartAlgo === "optimal_routes" ? "最优路线" : "FarmHelper"}`),
											h("span", { style: { color: selRow.su.buyNow ? "var(--mint)" : "var(--gold)", fontWeight: 700 } }, selRow.su.prestigeReady ? "可转生" : selRow.su.nextStep ? `${selRow.su.buyNow ? "⚡ 立升 " : ""}U${selRow.su.nextStep.upgrade} @ Lv.${spSuFmtLv(selRow.su.nextStep.level)}` : `直冲转生 Lv.${selRow.reqPrestLv}`),
										),
										selRow.su.plan?.length > 1 &&
											h("div", { className: "xp-sub", style: { lineHeight: 1.4 } }, `后续: ${selRow.su.plan.slice(1, 5).map((p) => `U${p.upgrade}@${spSuFmtLv(p.level)}`).join(" → ")}${selRow.su.plan.length > 5 ? " …" : ""}`),
									),
								selRow.etaSub && h("div", { className: "xp-sub" }, selRow.etaSub),
								selAdv && h("div", { style: { fontSize: "11.5px", color: "var(--fg-2)", lineHeight: 1.5, paddingTop: "6px", borderTop: "1px solid var(--line)" } }, selAdv.tip),
								onFocusSkillPlanner &&
									h(
										"button",
										{
											className: "btn btn-primary",
											style: { width: "100%", justifyContent: "center", marginTop: "4px" },
											onClick: () => onFocusSkillPlanner(selRow.skill),
										},
										`生成 ${SKILL_SHORT[selRow.skill]?.[0] || selRow.skill} 专属编排`,
									),
							),
						accDiag?.text &&
							h(
								"div",
								{ className: "c7-pod" },
								h("div", { className: "c7-pod-head" }, h("span", { className: "c7-pod-title" }, "7K 准度瓶颈诊断")),
								h("div", { style: { fontSize: "11.5px", color: "var(--fg-2)", lineHeight: 1.5 } }, accDiag.text),
							),
						syncErr && h("div", { className: "status-err", style: { fontSize: "11px" } }, syncErr),
					),
			  )
			: (() => {
					const q = treeQuery.trim().toLowerCase();
					const allTagOpts = ["all", "准度", "热身控温", "防暴死", "防断连", "防漂移", "挂机XP", "LN", "交互", "高速", "耐力", "纵连", "读谱", "SV", "记谱"];
					const searchingAll = Boolean(q) || treeTag !== "all";
					const curTrees = searchingAll ? ringOrder : [treeSkill];
					const rows = [];
					for (const sk of curTrees) {
						const ndSim = ringSim.nodes.find((n) => n.skill === sk);
						const str = simRingMode ? (ndSim?.simStr ?? 0) : spGetGeneStrength(activeGenetics, sk);
						const list = SP_7K_GENETICS_CATALOG[sk] || [];
						const byId = new Map(list.map((x) => [x.id, x]));
						for (const nd of list) {
							if (treeTag !== "all" && nd.tag !== treeTag) continue;
							if (q) {
								const hay = `${nd.id} ${nd.name} ${nd.zh} ${nd.tag} ${nd.desc} ${sk} ${SKILL_LABELS[sk] || ""}`.toLowerCase();
								if (!hay.includes(q)) continue;
							}
							const lv = Number(heldGeneMap.get(nd.id) || 0);
							const pNode = nd.p ? byId.get(nd.p) : null;
							rows.push({ sk, str, nd, lv, pLabel: pNode ? pNode.zh : (nd.base ? "基础" : "根") });
						}
					}
					const activeTreeSummary = genesAnalysis.trees.find((t) => t.skill === treeSkill);
					return h(
						"div",
						{ className: "c7-astro-layout" },
						// ── Left: Real Circular 10-Node SVG 7K Gene Astrolabe ──
						h(
							"div",
							{ className: "c7-astro-pane" },
							h(
								"div",
								{ className: "ctrl-row", style: { width: "100%", justifyContent: "space-between" } },
								h("span", { className: "c7-pod-title" }, h("span", { className: "brand-pip" }), "7K 基因星盘"),
								h(
									"button",
									{
										className: `btn btn-xs ${simRingMode ? "btn-active" : ""}`,
										onClick: () => {
											setSimRingMode((v) => !v);
											if (simRingMode) { setSimPicksState(null); setSimSlotCap(0); }
										},
									},
									simRingMode ? "退出切树预演" : "切树预演",
								),
							),
							renderAstrolabeSvg(),
							simRingMode &&
								h(
									"div",
									{ className: "c7-pod", style: { width: "100%" } },
									h(
										"div",
										{ className: "ctrl-row", style: { justifyContent: "space-between" } },
										h("span", { className: "xp-sub" }, "点击星盘节点切换主位"),
										h("div", { className: "seg" }, [1, 2, 3].map((n) => h("button", { key: n, className: effectiveSlotCap === n ? "on" : "", onClick: () => setSimSlotCap(n) }, `${n}槽`))),
									),
									ringSim.nodes.filter((n) => Math.abs(n.xpDeltaPct) >= 0.1).slice(0, 4).map((n) =>
										h("div", { key: n.skill, className: "ctrl-row", style: { justifyContent: "space-between", fontSize: "11px" } },
											h("span", null, SKILL_SHORT[n.skill]?.[0] || n.skill),
											h("span", { style: { color: n.xpDeltaPct > 0 ? "var(--mint)" : "var(--danger)", fontWeight: 700 } }, `${n.xpDeltaPct > 0 ? "+" : ""}${n.xpDeltaPct.toFixed(1)}% XP`),
										),
									),
								),
							activeTreeSummary &&
								h(
									"div",
									{ className: "c7-pod", style: { width: "100%" } },
									h(
										"div",
										{ className: "ctrl-row", style: { justifyContent: "space-between" } },
										h("span", { className: "c7-pod-title" }, `${SKILL_SHORT[treeSkill]?.[0] || treeSkill} 树储量`),
										activeTreeSummary.climaxx != null && h("span", { className: "stat-mult" }, `${activeTreeSummary.climaxx} / ${activeTreeSummary.nextCost} λ`),
									),
									h(
										"div",
										{ className: "ctrl-row", style: { justifyContent: "space-between" } },
										h("span", { className: "xp-sub" }, `Overdrive: ${(activeTreeSummary.overdrive || 0).toFixed(1)} σ`),
										activeTreeSummary.potentialGainClimaxx > 0 && h("span", { style: { color: "var(--mint)", fontSize: "11px", fontWeight: 700 } }, `可转 +${activeTreeSummary.potentialGainClimaxx} λ`),
									),
								),
							genesAnalysis.affordable.length > 0 &&
								h(
									"div",
									{ className: "c7-pod", style: { width: "100%" } },
									h("div", { className: "c7-pod-head" }, h("span", { className: "c7-pod-title" }, `当前可购最优 ROI (${genesAnalysis.affordable.length})`)),
									genesAnalysis.affordable.slice(0, 3).map(({ gene, gain }) =>
										h("div", { key: `${gene.skill}-${gene.id}`, className: "ctrl-row", style: { justifyContent: "space-between", fontSize: "11.5px" } },
											h("span", null, gene.name || gene.id),
											h("span", { className: "stat-mult" }, `${gene.price}λ${gain ? ` · +${gain.xpPct.toFixed(1)}%` : ""}`),
										),
									),
								),
						),
						// ── Right: Clean 4/5-Col 115-Gene Tree Browser ──
						h(
							"div",
							{ className: "c7-main" },
							h(
								"div",
								{ className: "ctrl-bar" },
								h(
									"div",
									{ className: "ctrl-row" },
									h("input", {
										className: "inp",
										style: { width: "200px" },
										type: "text",
										value: treeQuery,
										onMouseDown: grabFocus,
										onChange: (e) => setTreeQuery(e.target.value),
										placeholder: "搜基因 / 作用（如 热身、LN、断连）",
									}),
									(treeQuery || treeTag !== "all") &&
										h("button", { className: "btn btn-xs", onClick: () => { setTreeQuery(""); setTreeTag("all"); } }, "重置"),
									h("span", { className: "spacer" }),
									h("span", { className: "xp-sub" }, searchingAll ? `跨树命中 ${rows.length} 项` : `${SKILL_LABELS[treeSkill] || treeSkill} (${rows.length} 节点)`),
								),
								h(
									"div",
									{ className: "ctrl-row", style: { gap: "4px" } },
									allTagOpts.map((tg) =>
										h("button", {
											key: tg,
											className: `btn btn-xs ${treeTag === tg ? "btn-active" : ""}`,
											style: { padding: "2px 7px", fontSize: "10.5px" },
											onClick: () => setTreeTag(tg),
										}, tg === "all" ? "全部" : tg),
									),
								),
							),
							h(
								"div",
								{ className: "table-wrap" },
								h(
									"table",
									null,
									h(
										"thead",
										null,
										h(
											"tr",
											null,
											searchingAll && h("th", null, "树"),
											h("th", null, "基因点"),
											h("th", { className: "ctr" }, "前置"),
											h("th", { className: "ctr" }, "档位"),
											h("th", null, "实际作用与数值换算"),
										),
									),
									h(
										"tbody",
										null,
										rows.map(({ sk, str, nd, lv, pLabel }) =>
											h(
												"tr",
												{ key: `${sk}:${nd.id}` },
												searchingAll && h("td", { className: "xp-sub" }, SKILL_SHORT[sk]?.[0] || sk),
												h(
													"td",
													null,
													h("div", { className: "map-name" }, nd.zh, lv > 0 && h("span", { className: "pill pill-pass", style: { marginLeft: "6px" } }, "已激活")),
													h("div", { className: "map-ver" }, `${nd.name} · ${nd.tag}`),
												),
												h("td", { className: "ctr xp-sub" }, pLabel),
												h("td", { className: "ctr stat-plain" }, `${lv}/${nd.max}`),
												h("td", { style: { fontSize: "12px", color: lv > 0 ? "var(--fg-1)" : "var(--fg-2)" } }, spRenderGeneDesc(nd, lv, str)),
											),
										),
									),
								),
							),
						),
					);
				})(),
	);
}
// ─── Read-Only Live Canvas Judgement Reader & Floating HUD Engine ───────────
let liveScoreTrack = null; // { canvas, ref, lookedAt }

function spScoreObjIn(game) {
	const s = game?.score;
	return s && typeof s === "object" && typeof s.counts?.MARVELOUS === "number" ? s : null;
}

function spFindPlayScoreRef(canvas) {
	try {
		const fk = Object.keys(canvas).find((k) => k.startsWith("__reactFiber$"));
		let fiber = fk ? canvas[fk] : null;
		for (let up = 0; fiber && up < 25; up++, fiber = fiber.return) {
			let hook = fiber.memoizedState;
			for (let n = 0; hook && typeof hook === "object" && n < 80; n++, hook = hook.next) {
				const ref = hook.memoizedState;
				if (ref && typeof ref === "object" && "current" in ref && spScoreObjIn(ref.current)) return ref;
			}
		}
	} catch {
		// ignore read-only probe error
	}
	return null;
}

function readLiveCanvasScore() {
	try {
		const canvas = document.querySelector(".play__canvas");
		if (!canvas) {
			liveScoreTrack = null;
			return null;
		}
		if (!liveScoreTrack || liveScoreTrack.canvas !== canvas) {
			liveScoreTrack = { canvas, ref: null, lookedAt: 0 };
		}
		let score = spScoreObjIn(liveScoreTrack.ref?.current);
		if (!score && Date.now() - liveScoreTrack.lookedAt >= 1000) {
			liveScoreTrack.lookedAt = Date.now();
			liveScoreTrack.ref = spFindPlayScoreRef(canvas);
			score = spScoreObjIn(liveScoreTrack.ref?.current);
		}
		if (!score) return null;
		const counts = {};
		let judged = 0;
		for (const name of HUD_JUDGEMENTS) {
			const v = Number(score.counts?.[name]);
			counts[name] = Number.isFinite(v) && v >= 0 ? Math.round(v) : 0;
			judged += counts[name];
		}
		let accPct = null;
		try {
			const a = Number(score.accuracy);
			if (Number.isFinite(a) && judged > 0) accPct = a > 1.01 ? a : a * 100;
		} catch {
			// getter before first note
		}
		if (accPct == null && judged > 0) {
			const earned = 320 * (counts.DIVINE + counts.MARVELOUS) + 300 * counts.PERFECT + 200 * counts.GREAT + 100 * counts.GOOD + 50 * counts.BAD;
			accPct = (earned / (320 * judged)) * 100;
		}
		const maxCombo = Number.isFinite(Number(score.maxCombo)) ? Math.round(Number(score.maxCombo)) : 0;
		const combo = Number.isFinite(Number(score.combo)) ? Math.round(Number(score.combo)) : 0;
		const maxObjects = Number.isFinite(Number(score.maxObjects)) ? Math.round(Number(score.maxObjects)) : 0;
		return { live: true, counts, judged, accuracy: accPct, combo, maxCombo, maxObjects };
	} catch {
		return null;
	}
}

const hudBeatmapMetaPending = new Map(); // bid -> { sr, loved, objects, title } | Promise

function spResolveLiveManiaEffSr(bid, baseSr, rate, modsStr, ppData) {
	const r = Math.round(Number(rate || 1) * 100) / 100;
	const cleanMods = normalizeMods(modsStr || "", false);
	const key = `${Number(bid || 0)}|${r}|${cleanMods}`;
	const exactSr = ppData?.exactSrByCombo?.get?.(key);
	if (exactSr > 0) return exactSr;
	// Rate- and LN-aware Mania clockRate SR (rosu-pp Mania HR=1.0x SR, EZ applies 0.5x PP directly; NO double kNM penalty!)
	const chart = bid ? chartCache.get(Number(bid)) : null;
	const meta = bid ? metaCache.get(Number(bid)) : null;
	const lnRatio = Number(chart?.lnRatio ?? meta?.lnRatio ?? 0);
	const rateExp = lnRatio >= 0.30 ? 0.86 : 0.94;
	const rawRateSr = Number(baseSr || 0) * Math.pow(clamp(r, 0.5, 2.0), rateExp);
	return rawRateSr > 0 ? Math.max(0.2, rawRateSr) : 0;
}

function calcLiveManiaPp(effStars, counts, objects, modsStr = "") {
	if (!(Number(effStars) > 0) || !counts || typeof counts !== "object") return null;
	let total = 0;
	for (const name of HUD_JUDGEMENTS) total += Math.max(0, Number(counts[name] || 0));
	if (total <= 0) return null;
	// Exact rosu-pp Mania classic (lazer: false) custom_accuracy: 320*(DIVINE+MARV) + 300*PERF + 200*GREAT + 100*GOOD + 50*BAD
	const earned = 320 * ((counts.DIVINE || 0) + (counts.MARVELOUS || 0))
		+ 300 * (counts.PERFECT || 0)
		+ 200 * (counts.GREAT || 0)
		+ 100 * (counts.GOOD || 0)
		+ 50 * (counts.BAD || 0);
	const acc01 = earned / (320 * total);
	const cleanMods = normalizeMods(modsStr || "", false);
	const mul = 8.0 * (cleanMods.includes("NF") ? 0.75 : 1) * (cleanMods.includes("EZ") ? 0.5 : 1);
	const notes = Math.max(total, Number(objects || 0));
	const val = mul * Math.pow(Math.max(Number(effStars) - 0.15, 0.05), 2.2) * Math.max(0, 5 * acc01 - 4) * (1 + 0.1 * Math.min(1, notes / 1500));
	return Number.isFinite(val) ? val : null;
}

let onHudMetaResolved = null;

function resolveHudBeatmapInfo(host, bid) {
	const id = Number(bid || 0);
	if (!(id > 0)) return null;
	const cached = metaCache.get(id);
	const extra = hudBeatmapMetaPending.get(id);
	if (extra && !(extra instanceof Promise)) {
		return {
			sr: Number(extra.sr || cached?.sr || 0),
			loved: Boolean(extra.loved),
			objects: Number(extra.objects || cached?.objects || 0),
			title: cached?.title || extra.title || "",
		};
	}
	if (cached?.sr > 0) {
		return { sr: Number(cached.sr), loved: false, objects: Number(cached.objects || 0), title: cached.title || "" };
	}
	if (!extra && host?.api) {
		const getFn = host.api.getBeatmap || host.api.beatmap;
		if (typeof getFn === "function") {
			const p = Promise.resolve(getFn.call(host.api, id))
				.then((bm) => {
					const sr = Number(bm?.difficulty_rating ?? bm?.star_rating ?? bm?.sr ?? 0);
					const loved = (bm?.status ?? bm?.beatmapset?.status) === "loved";
					const objects = Number(bm?.count_circles || 0) + Number(bm?.count_sliders || 0) + Number(bm?.count_spinners || 0);
					const title = bm?.beatmapset?.title || bm?.title || "";
					hudBeatmapMetaPending.set(id, { sr: Number.isFinite(sr) ? sr : 0, loved, objects, title });
					if (typeof onHudMetaResolved === "function") onHudMetaResolved(id);
				})
				.catch(() => {
					hudBeatmapMetaPending.set(id, { sr: 0, loved: false, objects: 0, title: "" });
				});
			hudBeatmapMetaPending.set(id, p);
		}
	}
	return cached ? { sr: Number(cached.sr || 0), loved: false, objects: Number(cached.objects || 0), title: cached.title || "" } : null;
}

function computeHudNextLevels({ data, host, liveWarmup, mode = "next", count = 3 }) {
	if (!data) return { items: [], sourceNote: "正在同步战绩数据..." };
	const ruleset = "mania7k";
	const skills = SKILLS_7K;
	const mergedSkills = {};
	for (const sk of skills) {
		const a = data.skillDetails?.[sk] || {};
		const b = data.liveProfile?.skills?.[sk] || {};
		mergedSkills[sk] = {
			level: typeof b.level === "number" && (b.level > 0 || b.prestige > 0 || !a.level) ? b.level : Number(a.level || 0),
			xp: typeof b.xp === "number" && (b.xp > 0 || b.level > 0) ? b.xp : Number(a.xp || 0),
			prestige: Number(b.prestige ?? a.prestige ?? 0),
			upgrades: Number(b.upgrades ?? a.upgrades ?? 0),
		};
	}

	const liveState = (() => { try { return host?.state?.current?.() || null; } catch { return null; } })();
	const liveQueue = readLiveQueueReadOnly(ruleset);
	const activePl = data.nativePlaylists?.find((p) => p.id === data.activePlaylistId) || data.nativePlaylists?.[0] || null;
	const warmShape = data.warmProfile?.shape || spWarmShape(Number(mergedSkills?.stamina?.upgrades || 0), data.warmProfile?.warmGenes || {});
	const warmGenes = data.warmProfile?.warmGenes || {};
	const curBar = clamp((liveWarmup?.bar ?? data.warmup?.bar) ?? 0.5, 0, 1);
	const startMin = (liveWarmup?.minutes > 0 ? liveWarmup.minutes : data.warmup?.minutes > 0 ? data.warmup.minutes : warmShape.minutesAtBar(curBar));

	let walkEntries = null;
	let delaySec = 3;
	let loopOnce = false;
	let sourceNote = "按当前 1h 实测均速估算";
	if (liveQueue?.entries?.length) {
		walkEntries = liveQueue.entries;
		delaySec = liveQueue.delaySec ?? 3;
		loopOnce = Boolean(liveQueue.once);
		sourceNote = "按当前播放队列热身稳态推算";
	} else if (activePl?.entries?.length) {
		walkEntries = activePl.entries.map((e) => {
			const m = metaCache.get(e.bid);
			const orig = Math.max(20, normalizeDurSec(m?.dur || 0) || Number(estDurCache.get(e.bid) || 150));
			return {
				bid: e.bid,
				title: m?.title || `Beatmap #${e.bid}`,
				rate: e.rate || 1,
				mods: e.mods || "",
				repeat: Math.max(1, Number(e.repeat || 1)),
				left: Math.max(1, Number(e.repeat || 1)),
				effSec: Math.max(15, orig / (e.rate || 1)),
			};
		});
		sourceNote = `按歌单「${activePl.name.slice(0, 16)}」稳态推算`;
	}

	const rows = [];
	for (const sk of skills) {
		const s = mergedSkills[sk];
		const reqPrestLv = spPrestigeReqLevel(s.prestige);
		const goalLv = mode === "prestige" ? reqPrestLv : (s.level + 1);
		const curAbsXp = spXpBelow(s.level) + Math.max(0, s.xp);
		const needXp = Math.max(0, spXpBelow(goalLv) - curAbsXp);
		const shortName = SKILL_SHORT[sk]?.[0] || sk;

		if (needXp <= 0) {
			if (mode === "prestige") {
				rows.push({ skill: sk, label: shortName, level: s.level, goalLv, ms: 0, text: "可转生", isThisMap: false, isReady: true });
			}
			continue;
		}

		let ms = Infinity;
		let isThisMap = false;
		if (walkEntries && data.xpPace) {
			const sim = simulatePlaylistSequentialEta({
				entries: walkEntries,
				currentPlay: liveState?.play || null,
				delaySec,
				loopOnce,
				skill: sk,
				needXp,
				xpPace: data.xpPace,
				thermalCtx: { ruleset, startMin, shape: warmShape, warmGenes, playLevel: s.level || 100 },
			});
			if (sim.status === "ok" && Number.isFinite(sim.ms)) {
				ms = sim.ms;
				isThisMap = Boolean(sim.withCurrentMap);
			}
		} else if (data.xpPace?.h1?.perHour?.[sk] > 0) {
			ms = (needXp / data.xpPace.h1.perHour[sk]) * 3600000;
		}
		if (!Number.isFinite(ms)) continue;

		const mins = Math.max(1, Math.round(ms / 60000));
		let text;
		if (isThisMap) text = "this map";
		else if (mins < 60) text = `${mins}m`;
		else if (mins < 24 * 60) text = `${Math.floor(mins / 60)}h ${mins % 60}m`;
		else text = `${Math.floor(mins / 1440)}d ${Math.floor((mins % 1440) / 60)}h`;

		rows.push({ skill: sk, label: shortName, level: s.level, goalLv, ms, text, isThisMap, isReady: false });
	}

	rows.sort((a, b) => a.ms - b.ms);
	return { items: rows.slice(0, clamp(Number(count || 3), 3, 5)), sourceNote };
}

function fmtClockFromNow(nowMs, offsetMs) {
	const dNow = new Date(nowMs);
	const dTgt = new Date(nowMs + Math.max(0, offsetMs));
	const hh = String(dTgt.getHours()).padStart(2, "0");
	const mm = String(dTgt.getMinutes()).padStart(2, "0");
	const dayDiff = Math.floor((new Date(dTgt.getFullYear(), dTgt.getMonth(), dTgt.getDate()) - new Date(dNow.getFullYear(), dNow.getMonth(), dNow.getDate())) / DAY_MS);
	if (dayDiff === 1) return `${hh}:${mm} tomorrow`;
	if (dayDiff > 1) return `${hh}:${mm} +${dayDiff}d`;
	return `${hh}:${mm}`;
}

function computeHudThermalPace({ data, host, liveWarmup, now = Date.now() }) {
	const ruleset = "mania7k";
	const stamUpg = Number(data?.liveProfile?.skills?.stamina?.upgrades ?? data?.skillDetails?.stamina?.upgrades ?? data?.warmProfile?.staminaUpgrades ?? 0);
	const warmGenes = data?.warmProfile?.warmGenes || {};
	const warmShape = data?.warmProfile?.shape || spWarmShape(stamUpg, warmGenes);
	const hasLiveWu = Boolean(liveWarmup?.live || data?.warmup?.live);
	const curBar = clamp((liveWarmup?.bar ?? data?.warmup?.bar) ?? 0.5, 0, 1);
	const startMin = (liveWarmup?.minutes > 0 ? liveWarmup.minutes : data?.warmup?.minutes > 0 ? data.warmup.minutes : warmShape.minutesAtBar(curBar));
	const curStage = warmupStageOf(curBar);
	const curFatigue = curBar < 0.78 ? 0 : spFatigueOf(startMin);
	const xpKeptPct = Math.round(spXpKept(curFatigue) * 100);

	const liveState = (() => { try { return host?.state?.current?.() || null; } catch { return null; } })();
	const liveQueue = readLiveQueueReadOnly(ruleset);
	const activePl = data?.nativePlaylists?.find((p) => p.id === data.activePlaylistId) || data?.nativePlaylists?.[0] || null;

	let walkEntries = null;
	let delaySec = 3;
	let loopOnce = false;
	let sourceNote = "等待队列或歌单数据";
	if (liveQueue?.entries?.length) {
		walkEntries = liveQueue.entries;
		delaySec = liveQueue.delaySec ?? 3;
		loopOnce = Boolean(liveQueue.once);
		sourceNote = "按当前播放队列推演";
	} else if (activePl?.entries?.length) {
		walkEntries = activePl.entries.map((e) => {
			const m = metaCache.get(e.bid);
			const orig = Math.max(20, normalizeDurSec(m?.dur || 0) || Number(estDurCache.get(e.bid) || 150));
			return {
				bid: e.bid,
				title: m?.title || `Beatmap #${e.bid}`,
				rate: e.rate || 1,
				mods: e.mods || "",
				repeat: Math.max(1, Number(e.repeat || 1)),
				left: Math.max(1, Number(e.repeat || 1)),
				effSec: Math.max(15, orig / (e.rate || 1)),
			};
		});
		sourceNote = `按歌单「${activePl.name.slice(0, 14)}」推演`;
	}

	if (!walkEntries?.length) {
		return {
			hasLiveWu,
			bar: curBar,
			barPct: Math.round(curBar * 100),
			stage: curStage,
			xpKeptPct,
			peakLabel: "Peak until",
			peakValue: "-",
			fatigueValue: "-",
			sourceNote,
		};
	}

	const thermalCtx = {
		ruleset,
		shape: warmShape,
		warmGenes,
		safeSr: data?.passStats?.safeSr || 0,
		xpPace: data?.xpPace || null,
	};
	const gapMin = Math.max(0.05, (delaySec || 3) / 60);
	const maxSimMs = DAY_MS; // 24h forward horizon
	let simMin = startMin;
	let elapsedMs = 0;

	const startedInPeak = curBar >= 0.40 && curBar <= 0.62;
	const startedBelowPeak = curBar < 0.40;
	const startedFatigued = curBar >= 0.78 || startMin >= SP_FATIGUE_FROM;
	let peakExitMs = null;
	let peakEnterMs = null;
	let fatigueAtMs = startedFatigued ? 0 : null;

	const stepOne = (bid, rate, mods, effSec) => {
		const durMin = Math.max(0.2, effSec / 60);
		const { strainShare } = resolveEntryStrainForSim(bid, rate, mods, effSec, data?.xpPace, thermalCtx);
		const prevMin = simMin;
		const stp = stepWarmupMinutes(simMin, strainShare, durMin, gapMin, warmShape, warmGenes);
		simMin = stp.nextMin;
		const stepMs = (durMin + gapMin) * 60000;
		const prevBar = warmShape.barAt(prevMin);
		const nextBar = warmShape.barAt(simMin);
		if (startedInPeak && peakExitMs == null && (nextBar < 0.39 || nextBar > 0.63)) {
			peakExitMs = elapsedMs + stepMs * 0.5;
		}
		if (startedBelowPeak && peakEnterMs == null && nextBar >= 0.40) {
			peakEnterMs = elapsedMs + stepMs * 0.5;
		}
		if (fatigueAtMs == null && (simMin >= SP_FATIGUE_FROM || nextBar >= 0.78)) {
			const frac = prevMin < SP_FATIGUE_FROM && simMin > prevMin
				? clamp((SP_FATIGUE_FROM - prevMin) / (simMin - prevMin), 0, 1)
				: 0.5;
			fatigueAtMs = elapsedMs + stepMs * frac;
		}
		elapsedMs += stepMs;
	};

	const curPlay = liveState?.play;
	if (curPlay?.beatmapId && typeof curPlay.endsAt === "number" && curPlay.endsAt > now) {
		const remSec = Math.max(5, (curPlay.endsAt - now) / 1000);
		const mods = Array.isArray(curPlay.mods) ? curPlay.mods.join(",") : String(curPlay.mods || "");
		stepOne(Number(curPlay.beatmapId), Number(curPlay.rate || 1), mods, remSec);
	}

	let loops = 0;
	let steps = 0;
	while (elapsedMs < maxSimMs && steps < 900) {
		for (const e of walkEntries) {
			const reps = loops === 0 ? Math.max(1, Number(e.left || e.repeat || 1)) : Math.max(1, Number(e.repeat || 1));
			for (let r = 0; r < reps && elapsedMs < maxSimMs && steps < 900; r++) {
				stepOne(e.bid, e.rate || 1, e.mods || "", e.effSec || 120);
				steps++;
			}
			if (elapsedMs >= maxSimMs || steps >= 900) break;
		}
		loops++;
		if (loopOnce) break;
	}

	let peakLabel = "Peak until";
	let peakValue;
	if (startedInPeak) {
		peakValue = peakExitMs != null ? fmtClockFromNow(now, peakExitMs) : (loopOnce ? "队列结束前稳态" : "24h+ 稳定保持");
	} else if (startedBelowPeak) {
		peakLabel = "Enter Peak";
		peakValue = peakEnterMs != null ? `${fmtClockFromNow(now, peakEnterMs)} (${Math.max(1, Math.round(peakEnterMs / 60000))}m)` : "当前节奏难升温";
	} else {
		peakValue = "已在 Peak 上方";
	}

	const fatigueValue = startedFatigued
		? "已进入疲劳"
		: fatigueAtMs != null
			? fmtClockFromNow(now, fatigueAtMs)
			: "Not at this pace";

	return {
		hasLiveWu,
		bar: curBar,
		barPct: Math.round(curBar * 100),
		stage: curStage,
		xpKeptPct,
		peakLabel,
		peakValue,
		fatigueValue,
		sourceNote,
	};
}

function fmtCompactInt(n) {
	const v = Math.round(Number(n) || 0);
	return v.toLocaleString("en-US");
}

function HudCard({ id, title, liveDot, pos, vpSize, locked, opacity, scale, collapsed, miniSummary, snapEnabled, allPositions, getCardMetrics, cardRef, onToggleCollapse, onMoveEnd, onClose, children }) {
	const [dragging, setDragging] = React.useState(false);
	const [dragPos, setDragPos] = React.useState(null);
	const dragRef = React.useRef(null);
	const sc = clamp(Number(scale || 100), 80, 120) / 100;
	const op = clamp(Number(opacity ?? 92), 50, 100) / 100;
	const cardW = Math.round(236 * sc);
	const winW = vpSize?.w || (typeof window !== "undefined" ? window.innerWidth : 1280) || 1280;
	const winH = vpSize?.h || (typeof window !== "undefined" ? window.innerHeight : 720) || 720;

	const resolveSnapped = (rawX, rawY) => {
		if (!snapEnabled) {
			return {
				x: clamp(Math.round(rawX), 6, Math.max(6, winW - cardW - 6)),
				y: clamp(Math.round(rawY), 6, Math.max(6, winH - 56)),
				snappedX: false,
				snappedY: false,
			};
		}
		const metrics = getCardMetrics ? getCardMetrics() : {};
		return snapHudPosition(id, rawX, rawY, allPositions, metrics, winW, winH, sc, 10);
	};

	const onPointerDown = (e) => {
		if (locked || e.button !== 0) return;
		if (e.target && e.target.closest && e.target.closest("button")) return;
		e.stopPropagation();
		const curX = clamp(Math.round(pos?.x ?? (winW - cardW - 16)), 6, Math.max(6, winW - cardW - 6));
		const curY = clamp(Math.round(pos?.y ?? 54), 6, Math.max(6, winH - 56));
		dragRef.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, bx: curX, by: curY, moved: false };
		try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
	};
	const onPointerMove = (e) => {
		const d = dragRef.current;
		if (!d || d.id !== e.pointerId) return;
		const dx = e.clientX - d.sx;
		const dy = e.clientY - d.sy;
		if (!d.moved && Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
		d.moved = true;
		setDragging(true);
		const res = resolveSnapped(d.bx + dx, d.by + dy);
		setDragPos(res);
	};
	const finish = (e) => {
		const d = dragRef.current;
		if (!d || d.id !== e.pointerId) return;
		dragRef.current = null;
		setDragging(false);
		setDragPos(null);
		if (!d.moved) return;
		const res = resolveSnapped(d.bx + (e.clientX - d.sx), d.by + (e.clientY - d.sy));
		onMoveEnd?.(id, { x: res.x, y: res.y });
	};
	const onDoubleClick = (e) => {
		if (e.target && e.target.closest && e.target.closest("button")) return;
		e.stopPropagation();
		onToggleCollapse?.(id);
	};

	const safeX = dragPos ? dragPos.x : clamp(Math.round(pos?.x ?? (winW - cardW - 16)), 6, Math.max(6, winW - cardW - 6));
	const safeY = dragPos ? dragPos.y : clamp(Math.round(pos?.y ?? 54), 6, Math.max(6, winH - 56));
	const isSnapped = Boolean(dragging && dragPos && (dragPos.snappedX || dragPos.snappedY));

	return h(
		"div",
		{
			ref: cardRef,
			className: `hud-card${dragging ? " dragging" : ""}${isSnapped ? " snapped" : ""}${collapsed ? " is-collapsed" : ""}`,
			style: {
				left: `${safeX}px`,
				top: `${safeY}px`,
				opacity: op,
				transform: sc !== 1 ? `scale(${sc})` : undefined,
			},
		},
		h(
			"div",
			{
				className: `hud-head${locked ? " locked" : ""}`,
				onPointerDown,
				onPointerMove,
				onPointerUp: finish,
				onPointerCancel: finish,
				onDoubleClick,
				title: locked
					? "已锁定拖拽 · 双击标题栏可折叠/展开迷你态"
					: "按住拖动（支持边缘与卡片磁性吸附）· 双击标题栏折叠/展开迷你态",
			},
			h(
				"span",
				{ className: "hud-title-wrap" },
				liveDot ? h("span", { className: "hud-live-dot" }) : h("span", { className: "hud-pip" }),
				h("span", { className: "hud-title" }, title),
			),
			h(
				"button",
				{
					className: "hud-close",
					onClick: (e) => { e.stopPropagation(); onClose?.(); },
					title: "关闭此悬浮窗（可在「设置与悬浮窗」随时重新开启）",
				},
				h(Icon, { name: "close", size: 11 }),
			),
		),
		collapsed
			? h("div", { className: "hud-mini-line", title: miniSummary }, miniSummary || "等待数据...")
			: h("div", { className: "hud-body" }, children),
	);
}

function HudOverlayStack({ data, host, liveWarmup, refreshCfg, hudPosVer, onUpdateRefreshCfg }) {
	const masterHidden = Boolean(refreshCfg?.hudMasterHide);
	const showJ = !masterHidden && Boolean(refreshCfg?.hudJudgements);
	const showNP = !masterHidden && Boolean(refreshCfg?.hudNowPlaying);
	const showNL = !masterHidden && Boolean(refreshCfg?.hudNextLevel);
	const showTP = !masterHidden && Boolean(refreshCfg?.hudThermalPace);
	const anyVisible = showJ || showNP || showNL || showTP;

	const [positions, setPositions] = React.useState(() => loadHudPositions());
	const [collapsedMap, setCollapsedMap] = React.useState(() => loadHudCollapsed());
	const cardRefs = React.useRef({});
	const hudRef = React.useRef(null);
	const dragRef = React.useRef(null);
	const [dragPos, setDragPos] = React.useState(null);
	const [snappedEdge, setSnappedEdge] = React.useState(false);
	const [vpSize, setVpSize] = React.useState(() => ({
		w: typeof window !== "undefined" ? (window.innerWidth || 1280) : 1280,
		h: typeof window !== "undefined" ? (window.innerHeight || 720) : 720,
	}));
	const [liveJudge, setLiveJudge] = React.useState(null);
	const [apiLastJudge, setApiLastJudge] = React.useState(null);
	const [nowPlaySnap, setNowPlaySnap] = React.useState(null);
	const lastPlayBidRef = React.useRef(0);
	const lastSnapLiveRef = React.useRef(null);

	React.useEffect(() => {
		setPositions(loadHudPositions());
		setCollapsedMap(loadHudCollapsed());
	}, [hudPosVer]);

	// Keep HUD widgets clamped inside viewport on window resize
	React.useEffect(() => {
		if (!anyVisible || typeof window === "undefined") return undefined;
		const onResize = () => setVpSize({ w: window.innerWidth || 1280, h: window.innerHeight || 720 });
		window.addEventListener("resize", onResize);
		return () => window.removeEventListener("resize", onResize);
	}, [anyVisible]);

	// Clear cached judgements on character or ruleset switch to prevent 4K/7K cross-mode stale display
	React.useEffect(() => {
		setApiLastJudge(null);
		lastSnapLiveRef.current = null;
	}, [data?.characterId, data?.ruleset]);

	// Poll live judgements (4Hz on play screen, 1Hz idle) + Now Playing progress bar (2Hz)
	React.useEffect(() => {
		if (!anyVisible) return undefined;
		let alive = true;
		let timer = null;

		const tick = () => {
			if (!alive) return;
			if (!document.hidden) {
				let onPlayScreen = false;
				if (showJ) {
					const lv = readLiveCanvasScore();
					if (lv) {
						onPlayScreen = true;
						const stCur = (() => { try { return host?.state?.current?.() || null; } catch { return null; } })();
						const stPlay = stCur?.play || null;
						const bid = Number(stPlay?.beatmapId || 0);
						const bmInfo = resolveHudBeatmapInfo(host, bid);
						const meta = bid ? metaCache.get(bid) : null;
						const rate = Number(stPlay?.rate || 1);
						const mods = Array.isArray(stPlay?.mods) ? stPlay.mods.join(",") : String(stPlay?.mods || "");
						const baseSr = Number(bmInfo?.sr || meta?.sr || stPlay?.starRating || stPlay?.sr || 0);
						let estPp = null;
						let fcPp = null;
						if (lv.judged > 0) {
							if (bmInfo?.loved) {
								estPp = 0;
								fcPp = 0;
							} else if (baseSr > 0) {
								const effSr = spResolveLiveManiaEffSr(bid, baseSr, rate, mods, data?.ppData);
								const chart = bid ? chartCache.get(bid) : null;
								const notes = Math.max(chart?.totalObjs || 0, bmInfo?.objects || meta?.objects || 0, lv.maxObjects || 0, lv.judged);
								estPp = calcLiveManiaPp(effSr, lv.counts, notes, mods);
								if ((lv.counts?.MISS || 0) > 0) {
									fcPp = calcLiveManiaPp(effSr, { ...lv.counts, MISS: 0 }, notes, mods);
								}
							}
						}
						const snap = {
							...lv,
							bid,
							title: meta?.title || bmInfo?.title || stPlay?.title || (bid ? `Beatmap #${bid}` : "Playing"),
							rate,
							mods: normalizeMods(mods, false),
							pp: estPp,
							fcPp,
						};
						lastSnapLiveRef.current = snap;
						setLiveJudge((prev) => (
							prev && prev.bid === snap.bid && prev.judged === snap.judged && prev.maxCombo === snap.maxCombo
								? prev
								: snap
						));
					} else {
						setLiveJudge((prev) => (prev === null ? null : null));
					}
				}
				if (showNP) {
					try {
						const play = host?.state?.current?.()?.play;
						const now = Date.now();
						if (play && play.beatmapId && typeof play.startedAt === "number" && typeof play.endsAt === "number" && play.endsAt > now - 1500) {
							const bid = Number(play.beatmapId);
							lastPlayBidRef.current = bid;
							const meta = metaCache.get(bid);
							const rate = Number(play.rate || 1);
							const mods = normalizeMods(Array.isArray(play.mods) ? play.mods.join(",") : String(play.mods || ""), false);
							const totalMs = Math.max(1000, play.endsAt - play.startedAt);
							const leftMs = Math.max(0, play.endsAt - now);
							const leftSec = Math.ceil(leftMs / 1000);
							const pct = Math.round(clamp(((totalMs - leftMs) / totalMs) * 100, 0, 100) * 5) / 5;
							const pred = refreshCfg?.hudShowPassBadge ? predictLivePlay(host) : null;
							setNowPlaySnap((prev) => {
								if (
									prev && prev.active && prev.bid === bid && prev.leftSec === leftSec &&
									prev.pct === pct && prev.rate === rate && prev.mods === mods &&
									(prev.pred?.status || "") === (pred?.status || "")
								) {
									return prev;
								}
								return {
									active: true,
									bid,
									title: meta?.title || play.title || `Beatmap #${bid}`,
									version: meta?.version || "",
									sr: meta?.sr ? calcEffSr(meta.sr, rate, mods) : 0,
									rate,
									mods,
									leftSec,
									pct,
									pred,
								};
							});
						} else {
							setNowPlaySnap((prev) => (prev && !prev.active ? prev : { active: false }));
						}
					} catch {
						setNowPlaySnap((prev) => (prev && !prev.active ? prev : { active: false }));
					}
				}
				timer = setTimeout(tick, onPlayScreen ? 250 : 600);
			} else {
				timer = setTimeout(tick, 1200);
			}
		};

		tick();
		return () => {
			alive = false;
			if (timer) clearTimeout(timer);
		};
	}, [anyVisible, showJ, showNP, host, data?.ppData, refreshCfg?.hudShowPassBadge]);

	// Fallback: fetch recent score statistics via host.api.characterScores (immediate + 6.5s post-play retry after score upload)
	React.useEffect(() => {
		if (!showJ || !data?.characterId) return undefined;
		if (data?.latestScoreDetail?.hasCounts) return undefined;
		if (typeof host?.api?.characterScores !== "function") return undefined;
		let cancelled = false;
		const pull = () => {
			host.api.characterScores(data.characterId, "recent", { ruleset: data.ruleset || "mania7k", limit: 1 })
				.then((list) => {
					if (cancelled || !Array.isArray(list) || !list[0]?.statistics) return;
					const sc = list[0];
					const counts = {};
					let nonMiss = 0;
					for (const name of HUD_JUDGEMENTS) {
						const v = Number(sc.statistics[name.toLowerCase()]);
						counts[name] = Number.isFinite(v) && v >= 0 ? Math.round(v) : 0;
						if (name !== "MISS") nonMiss += counts[name];
					}
					if (nonMiss <= 0 && (counts.MISS || 0) <= 0) return;
					const bid = Number(sc.beatmap_id || 0);
					const meta = metaCache.get(bid);
					const rawAcc = Number(sc.accuracy || 0);
					setApiLastJudge({
						live: false,
						bid,
						title: meta?.title || sc.beatmap?.title || `Beatmap #${bid}`,
						rate: Number(sc.rate || 1),
						mods: normalizeMods(Array.isArray(sc.mods) ? sc.mods.join(",") : String(sc.mods || ""), false),
						accuracy: rawAcc > 1.01 ? rawAcc : rawAcc * 100,
						maxCombo: Number(sc.max_combo || 0),
						pp: Number(sc.pp || 0),
						counts,
						hasCounts: true,
					});
				})
				.catch(() => {});
		};
		pull();
		const retryTimer = setTimeout(pull, 6500);
		return () => {
			cancelled = true;
			clearTimeout(retryTimer);
		};
	}, [showJ, data?.characterId, data?.ruleset, data?.latestPlay?.playedAt, data?.latestScoreDetail?.hasCounts, host]);

	// Compute Next Level / Prestige list (memoized — zero re-compute on 250ms tick!)
	const nextLevelData = React.useMemo(() => {
		if (!showNL) return { items: [], sourceNote: "" };
		return computeHudNextLevels({
			data,
			host,
			liveWarmup,
			mode: refreshCfg?.hudNextMode || "next",
			count: refreshCfg?.hudNextCount || 3,
		});
	}, [showNL, data, host, liveWarmup?.bar, refreshCfg?.hudNextMode, refreshCfg?.hudNextCount, nowPlaySnap?.bid]);

	// Compute optional 4th Thermal Pace card (memoized)
	const thermalPaceData = React.useMemo(() => {
		if (!showTP) return null;
		return computeHudThermalPace({ data, host, liveWarmup });
	}, [showTP, data, host, liveWarmup?.bar, liveWarmup?.minutes, nowPlaySnap?.bid]);

	if (!anyVisible) return null;

	const snapEnabled = refreshCfg?.hudSnap !== false;
	const sc = clamp(Number(refreshCfg?.hudScale || 100), 80, 120) / 100;
	const visMap = { judgements: showJ, nowPlaying: showNP, nextLevel: showNL, thermalPace: showTP };
	const getCardMetrics = () => {
		const out = {};
		for (const cid of HUD_CARD_IDS) {
			const el = cardRefs.current[cid];
			const rect = el && typeof el.getBoundingClientRect === "function" ? el.getBoundingClientRect() : null;
			out[cid] = {
				visible: Boolean(visMap[cid]),
				w: rect && rect.width > 40 ? rect.width : Math.round(236 * sc),
				h: rect && rect.height > 20 ? rect.height : Math.round((collapsedMap[cid] ? 54 : 112) * sc),
			};
		}
		return out;
	};
	const bindCardRef = (cid) => (el) => {
		if (el) cardRefs.current[cid] = el;
		else delete cardRefs.current[cid];
	};
	const handleToggleCollapse = (cid) => {
		setCollapsedMap((prev) => {
			const next = { ...prev, [cid]: !prev[cid] };
			saveHudCollapsed(next);
			return next;
		});
	};
	const handleMoveEnd = (id, xy) => {
		setPositions((prev) => {
			const next = { ...prev, [id]: xy };
			saveHudPositions(next);
			return next;
		});
	};

	// Resolve active Judgements data source: Live canvas > fresh live-end snapshot > SQLite detail > API recent
	const freshLiveSnap = lastSnapLiveRef.current && (!data?.latestPlay?.bid || lastSnapLiveRef.current.bid === data.latestPlay.bid)
		? { ...lastSnapLiveRef.current, live: false }
		: null;
	const judgeData = liveJudge
		|| (data?.latestScoreDetail?.hasCounts ? { live: false, ...data.latestScoreDetail } : null)
		|| freshLiveSnap
		|| apiLastJudge
		|| (lastSnapLiveRef.current ? { ...lastSnapLiveRef.current, live: false } : null)
		|| (data?.latestScoreDetail ? { live: false, ...data.latestScoreDetail } : null);

	// Resolve reliable PP for both Live & Last-Map HUD footer (never stuck at "--pp" when score/result/formula has PP)
	const resolvedJudgePp = (() => {
		if (!judgeData) return null;
		if (judgeData.live) return Number.isFinite(judgeData.pp) ? judgeData.pp : null;
		if (Number.isFinite(judgeData.pp) && judgeData.pp > 0) return judgeData.pp;
		const stRes = (() => { try { return host?.state?.current?.()?.result || null; } catch { return null; } })();
		if (stRes && Number(stRes.beatmapId) === Number(judgeData.bid) && Number.isFinite(Number(stRes.pp))) {
			return Number(stRes.pp);
		}
		if (data?.latestPlay && Number(data.latestPlay.bid) === Number(judgeData.bid) && Number.isFinite(Number(data.latestPlay.pp))) {
			return Number(data.latestPlay.pp);
		}
		if (data?.latestScoreDetail && Number(data.latestScoreDetail.bid) === Number(judgeData.bid) && Number.isFinite(Number(data.latestScoreDetail.pp))) {
			return Number(data.latestScoreDetail.pp);
		}
		if (judgeData.counts && judgeData.bid) {
			const bmInfo = resolveHudBeatmapInfo(host, judgeData.bid);
			if (bmInfo?.loved) return 0;
			if (bmInfo?.sr > 0) {
				const effSr = spResolveLiveManiaEffSr(judgeData.bid, bmInfo.sr, judgeData.rate || 1, judgeData.mods || "", data?.ppData);
				const chart = judgeData.bid ? chartCache.get(judgeData.bid) : null;
				const p = calcLiveManiaPp(effSr, judgeData.counts, chart?.totalObjs || bmInfo.objects || 0, judgeData.mods || "");
				if (Number.isFinite(p)) return p;
			}
		}
		return Number.isFinite(judgeData.pp) ? judgeData.pp : null;
	})();

	const hasFullJudgeCounts = Boolean(judgeData && (judgeData.live || judgeData.hasCounts));
	const judgeRows = hasFullJudgeCounts && judgeData?.counts
		? HUD_JUDGEMENTS.filter((k) => k !== "DIVINE" || (judgeData.counts.DIVINE || 0) > 0)
		: [];
	const totalJudgeNotes = judgeRows.reduce((s, k) => s + (judgeData?.counts?.[k] || 0), 0);
	const maCnt = (judgeData?.counts?.DIVINE || 0) + (judgeData?.counts?.MARVELOUS || 0);
	const paCnt = judgeData?.counts?.PERFECT || 0;
	const mapaText = hasFullJudgeCounts && maCnt > 0 ? (paCnt > 0 ? `${(maCnt / paCnt).toFixed(1)}:1` : `${maCnt}:0`) : "";

	const miniJudge = judgeData
		? `${judgeData.accuracy != null ? `${judgeData.accuracy.toFixed(2)}%` : "--%"}${refreshCfg?.hudShowMapa && mapaText ? ` · MA ${mapaText}` : ""}${resolvedJudgePp != null ? ` · ${Math.round(resolvedJudgePp)}pp` : ""}`
		: "等待战绩同步...";
	const miniNowPlay = nowPlaySnap?.active
		? `${nowPlaySnap.title} · ${fmtTime(nowPlaySnap.leftSec)} left`
		: (data?.latestPlay ? `Idle · 上局 ${data.latestPlay.title}` : "Idle · 等待排程");
	const firstNl = nextLevelData.items[0];
	const miniNextLv = firstNl
		? `${firstNl.label} Lv${firstNl.level} · ${firstNl.text}`
		: "队列暂无产出";
	const miniThermal = thermalPaceData
		? `${thermalPaceData.stage.label.split(" ")[0]} ${thermalPaceData.barPct}% · XP ${thermalPaceData.xpKeptPct}%`
		: "待同步热身...";

	const sharedCardProps = {
		vpSize,
		locked: Boolean(refreshCfg?.hudLocked),
		opacity: refreshCfg?.hudOpacity,
		scale: refreshCfg?.hudScale,
		snapEnabled,
		allPositions: positions,
		getCardMetrics,
		onToggleCollapse: handleToggleCollapse,
		onMoveEnd: handleMoveEnd,
	};

	const tpStage = thermalPaceData?.stage;
	const tpSegActiveCls = tpStage?.id === "cold" ? "active-cold" : tpStage?.id === "warming" ? "active-warm" : tpStage?.id === "peak" ? "active-peak" : tpStage?.id === "pushing" ? "active-push" : "active-fat";
	const tpSegIdx = tpStage?.id === "cold" ? 0 : tpStage?.id === "warming" ? 1 : tpStage?.id === "peak" ? 2 : 3;

	const stripPos = positions.nowPlaying || positions.judgements || { x: Math.max(16, vpSize.w - 420), y: 16 };
	const activeStripPos = dragPos || stripPos;
	const stripExpanded = !Boolean(collapsedMap.nowPlaying);
	const locked = Boolean(refreshCfg?.hudLocked);
	const op = clamp(Number(refreshCfg?.hudOpacity ?? 95), 35, 100) / 100;

	const computeStripClamped = (rawX, rawY, w, h) => {
		const pad = 8;
		const effW = Math.max(140, Math.round(w || 340));
		const effH = Math.max(34, Math.round(h || 36));
		const maxX = Math.max(pad, vpSize.w - effW - pad);
		const maxY = Math.max(pad, vpSize.h - effH - pad);
		let nx = clamp(Math.round(rawX), pad, maxX);
		let ny = clamp(Math.round(rawY), pad, maxY);
		let snapped = false;
		if (snapEnabled) {
			const thr = 20;
			if (nx - pad <= thr) { nx = pad; snapped = true; }
			else if (maxX - nx <= thr) { nx = maxX; snapped = true; }
			if (ny - pad <= thr) { ny = pad; snapped = true; }
			else if (maxY - ny <= thr) { ny = maxY; snapped = true; }
		}
		return { x: nx, y: ny, snapped };
	};

	const onStripDown = (e) => {
		if (locked || e.button !== 0 || e.target.closest("button")) return;
		e.stopPropagation();
		e.preventDefault();
		try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
		const rect = hudRef.current?.getBoundingClientRect?.();
		const w = rect?.width || 340;
		const h = rect?.height || 36;
		dragRef.current = {
			pointerId: e.pointerId,
			startX: e.clientX,
			startY: e.clientY,
			origX: stripPos.x,
			origY: stripPos.y,
			w,
			h,
			moved: false,
			lastPos: null,
		};
		setDragPos({ x: stripPos.x, y: stripPos.y });
		setSnappedEdge(false);
	};

	const onStripMove = (e) => {
		const d = dragRef.current;
		if (!d || d.pointerId !== e.pointerId) return;
		e.stopPropagation();
		const dx = e.clientX - d.startX;
		const dy = e.clientY - d.startY;
		if (!d.moved && Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
		const res = computeStripClamped(d.origX + dx, d.origY + dy, d.w, d.h);
		d.moved = true;
		d.lastPos = { x: res.x, y: res.y };
		setDragPos(d.lastPos);
		setSnappedEdge(res.snapped);
	};

	const finishStripDrag = (e) => {
		const d = dragRef.current;
		if (!d) return;
		dragRef.current = null;
		try {
			if (e?.currentTarget?.hasPointerCapture?.(d.pointerId)) {
				e.currentTarget.releasePointerCapture(d.pointerId);
			}
		} catch { /* ignore */ }
		if (d.moved && d.lastPos) {
			handleMoveEnd("nowPlaying", d.lastPos);
		}
		setDragPos(null);
		setSnappedEdge(false);
	};

	const wuPct = thermalPaceData ? thermalPaceData.barPct : Math.round(((liveWarmup?.bar ?? data?.warmup?.bar) ?? 0.5) * 100);
	const wuWord = (tpStage?.label || "Peak").split(" ")[0];
	const wuCol = tpStage?.id === "peak" ? "var(--gold)" : tpStage?.id === "cold" ? "var(--cyan)" : tpStage?.id === "fatigued" ? "var(--danger)" : "var(--ice)";

	return h(
		"div",
		{
			ref: hudRef,
			className: `c7-hud ${dragPos ? "dragging" : ""} ${snappedEdge ? "snapped" : ""}`,
			style: {
				left: `${clamp(activeStripPos.x, 8, Math.max(16, vpSize.w - 180))}px`,
				top: `${clamp(activeStripPos.y, 8, Math.max(16, vpSize.h - 42))}px`,
				opacity: op,
				transform: `scale(${sc})`,
			},
		},
		h(
			"div",
			{
				className: `c7-hud-bar ${locked ? "locked" : ""}`,
				onPointerDown: onStripDown,
				onPointerMove: onStripMove,
				onPointerUp: finishStripDrag,
				onPointerCancel: finishStripDrag,
				onLostPointerCapture: finishStripDrag,
				onDoubleClick: () => handleToggleCollapse("nowPlaying"),
				title: "CHRONO-7 遥测条 · 拖拽移动（靠边自动磁吸），双击或点右侧箭头展开明细",
			},
			h(Brand7Key, null),
			showNP && h("span", { style: { color: nowPlaySnap?.active ? "var(--ice)" : "var(--fg-3)", fontWeight: 800 } }, nowPlaySnap?.active ? fmtTime(nowPlaySnap.leftSec) : "IDLE"),
			showTP && h(React.Fragment, null, h("span", { className: "c7-hud-sep" }), h("span", { style: { color: wuCol, fontWeight: 750 } }, `${wuPct}% ${wuWord}`)),
			showJ && judgeData && h(
				React.Fragment,
				null,
				h("span", { className: "c7-hud-sep" }),
				h("span", null, `${judgeData.accuracy != null ? `${judgeData.accuracy.toFixed(2)}%` : "--%"}${resolvedJudgePp != null ? ` · ${Math.round(resolvedJudgePp)}pp` : ""}`),
			),
			showNL && firstNl && h(
				React.Fragment,
				null,
				h("span", { className: "c7-hud-sep" }),
				h("span", { style: { color: "var(--mint)" } }, `${firstNl.label} ${firstNl.text}`),
			),
			h(
				"button",
				{
					className: "btn-ghost",
					style: { padding: "2px 5px", marginLeft: "2px", fontSize: "11px" },
					onClick: () => handleToggleCollapse("nowPlaying"),
					title: stripExpanded ? "收起遥测抽屉" : "展开三格遥测明细",
				},
				stripExpanded ? "▴" : "▾",
			),
		),
		stripExpanded &&
			h(
				"div",
				{
					className: "c7-hud-drawer",
					style: (() => {
						const cols = (showJ ? 1 : 0) + ((showNP || showTP) ? 1 : 0) + (showNL ? 1 : 0);
						if (cols <= 1) return { width: "188px", minWidth: "176px", gridTemplateColumns: "1fr" };
						if (cols === 2) return { minWidth: "300px", gridTemplateColumns: "1fr 1fr" };
						return { minWidth: "420px", gridTemplateColumns: "repeat(3, minmax(128px, 1fr))" };
					})(),
				},
				showJ &&
					h(
						"div",
						{ style: { display: "flex", flexDirection: "column", gap: "3px" } },
						h("div", { className: "xp-sub", style: { fontWeight: 700, color: "var(--ice)" } }, judgeData?.live ? "实时判定" : "上局判定"),
						judgeRows.length > 0
							? judgeRows.map((name) =>
									h("div", { key: name, style: { display: "flex", justifyContent: "space-between", fontFamily: "var(--mono)" } },
										h("span", { style: { color: HUD_JUDGE_COLORS[name], fontSize: "10.5px", fontWeight: 700 } }, name.slice(0, 4)),
										h("span", null, fmtCompactInt(judgeData.counts[name] || 0)),
									),
							  )
							: h("div", { className: "xp-sub" }, "等待游玩数据"),
						mapaText && h("div", { className: "xp-sub" }, `彩黄比 ${mapaText}`),
					),
				(showNP || showTP) &&
					h(
						"div",
						{ style: { display: "flex", flexDirection: "column", gap: "4px", minWidth: 0 } },
						h("div", { className: "xp-sub", style: { fontWeight: 700, color: "var(--gold)" } }, "曲目与温区"),
						h("div", { style: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontWeight: 700 } }, nowPlaySnap?.active ? nowPlaySnap.title : (data?.latestPlay?.title || "空闲待命")),
						thermalPaceData && h("div", { className: "xp-sub" }, `物理XP保留 ${thermalPaceData.xpKeptPct}% · ${thermalPaceData.peakValue}`),
						thermalPaceData && h("div", { className: "xp-sub" }, `疲劳预期: ${thermalPaceData.fatigueValue}`),
					),
				showNL &&
					h(
						"div",
						{ style: { display: "flex", flexDirection: "column", gap: "3px" } },
						h("div", { className: "xp-sub", style: { fontWeight: 700, color: "var(--mint)" } }, refreshCfg?.hudNextMode === "prestige" ? "最近转生" : "最近升级"),
						nextLevelData.items.length
							? nextLevelData.items.map((it) =>
									h("div", { key: it.skill, style: { display: "flex", justifyContent: "space-between", gap: "6px", fontFamily: "var(--mono)" } },
										h("span", null, `${it.label} L${it.level}`),
										h("span", { style: { color: "var(--ice)", fontWeight: 700 } }, it.text),
									),
							  )
							: h("div", { className: "xp-sub" }, "队列无产出"),
					),
			),
	);
}
// ─── Dedicated Settings & Preferences Center Tab ────────────────────────────
function SettingsTab({ refreshCfg, chartStats, onUpdateRefreshCfg, onRebuildCharts, onClearCharts, onResetHudPos, onResetLauncherPos, onResetAllPrefs, onImportBundle, onOpenGuide }) {
	const [confirmReset, setConfirmReset] = React.useState(false);
	const [toastMsg, setToastMsg] = React.useState("");
	const [toastErr, setToastErr] = React.useState(false);
	const [showImportBox, setShowImportBox] = React.useState(false);
	const [importText, setImportText] = React.useState("");
	const fileInputRef = React.useRef(null);
	const flashTimerRef = React.useRef(null);

	React.useEffect(() => {
		return () => {
			if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
		};
	}, []);

	const flash = (msg, isErr = false) => {
		if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
		setToastMsg(msg);
		setToastErr(isErr);
		flashTimerRef.current = setTimeout(() => {
			flashTimerRef.current = null;
			setToastMsg("");
			setToastErr(false);
		}, 3200);
	};

	const handleExportJson = () => {
		const bundle = exportSkillPilotBundle();
		const text = JSON.stringify(bundle, null, 2);
		downloadJsonFile(`skillpilot-config-${new Date().toISOString().slice(0, 10)}.json`, text);
		flash(`已导出全局配置迁移包（含偏好、HUD 坐标、${bundle.data.playlistBackups.length} 条歌单备份与 ${bundle.data.offlineHistory.length} 条离线战报）。`);
	};

	const handleCopyJson = async () => {
		const bundle = exportSkillPilotBundle();
		const ok = await copyText(JSON.stringify(bundle));
		flash(ok ? "已将完整配置与备份箱 JSON 复制到剪贴板。" : "剪贴板写入受限，请改用「导出 JSON 文件」。", !ok);
	};

	const applyImportedJson = (raw) => {
		const res = validateAndImportSkillPilotBundle(raw);
		if (!res.ok) {
			flash(res.error || "导入失败：配置包格式无效。", true);
			return;
		}
		onImportBundle?.(res);
		setShowImportBox(false);
		setImportText("");
		const parts = [];
		if (res.applied.prefs) parts.push("偏好设置");
		if (res.applied.hudPositions) parts.push("HUD 布局");
		if (res.applied.backupsCount != null) parts.push(`${res.applied.backupsCount} 条歌单备份`);
		if (res.applied.historyCount != null) parts.push(`${res.applied.historyCount} 条离线战报`);
		if (res.applied.snapshotsCount != null) parts.push(`${res.applied.snapshotsCount} 天演进快照`);
		flash(`配置迁入成功并已实时生效：${parts.join("、") || "已同步"}。`);
	};

	const handleFilePick = (e) => {
		const file = e.target?.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			applyImportedJson(String(reader.result || ""));
			if (fileInputRef.current) fileInputRef.current.value = "";
		};
		reader.onerror = () => flash("读取本地 JSON 文件失败。", true);
		reader.readAsText(file);
	};

	const renderSwitch = (on, onClick, onLbl = "已开启", offLbl = "已关闭") =>
		h("button", { className: `switch-btn ${on ? "on" : ""}`, onClick }, on ? onLbl : offLbl);

	const enabledHudCnt = [refreshCfg.hudJudgements, refreshCfg.hudNowPlaying, refreshCfg.hudNextLevel, refreshCfg.hudThermalPace].filter(Boolean).length;
	const masterHidden = Boolean(refreshCfg.hudMasterHide);

	return h(
		"div",
		{ className: "settings-page" },
		toastMsg &&
			h(
				"div",
				{
					className: "settings-toast",
					style: toastErr ? { background: "rgb(248 113 113 / 12%)", borderColor: "rgb(248 113 113 / 38%)", color: "#fca5a5" } : undefined,
				},
				h("span", { className: `sdot ${toastErr ? "sdot-fail" : "sdot-pass"}` }),
				h("span", null, toastMsg),
			),
		h(
			"div",
			{ className: "settings-banner" },
			h(
				"div",
				{ style: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" } },
				h("span", { className: "badge" }, masterHidden ? "HUD 总开关: 暂时隐藏" : `HUD 运行中: ${enabledHudCnt}/4`),
				h("span", { style: { fontSize: "12px", color: "var(--fg-2)" } }, "悬浮卡支持磁性吸附拖拽与「双击标题栏」折叠单行迷你胶囊，全部偏好实时落盘。"),
			),
			h(
				"div",
				{ style: { display: "flex", alignItems: "center", gap: "6px" } },
				h(
					"button",
					{
						className: `btn btn-xs ${!masterHidden ? "btn-active" : ""}`,
						onClick: () => onUpdateRefreshCfg({ hudMasterHide: !masterHidden }),
					},
					masterHidden ? "恢复显示 HUD" : "一键暂隐全部 HUD",
				),
				enabledHudCnt < 4 &&
					h(
						"button",
						{
							className: "btn btn-xs",
							onClick: () => onUpdateRefreshCfg({ hudMasterHide: false, hudJudgements: true, hudNowPlaying: true, hudNextLevel: true, hudThermalPace: true }),
						},
						"全部开启 (4/4)",
					),
				h("button", { className: "btn btn-xs", onClick: () => { onResetHudPos?.(); flash("已重置 HUD 悬浮窗位置并展开全部折叠状态。"); } }, "重置悬浮窗布局"),
			),
		),
		h(
			"div",
			{ className: "settings-grid" },
			// ── Card 1: Floating In-Game HUD Widgets ──
			h(
				"section",
				{ className: "settings-card" },
				h(
					"div",
					{ className: "settings-card-head" },
					h("span", { className: "settings-card-title" }, h("span", { className: "brand-pip" }), "常驻 HUD 悬浮窗（四张独立组件）"),
					h("span", { className: "settings-card-sub" }, "双击标题栏折叠迷你态 · 拖拽磁性吸附"),
				),
				h(
					"div",
					{ className: "settings-card-body" },
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "JUDGEMENTS（判定分布悬浮卡）"), h("span", { className: "setting-desc" }, "游玩界面 4Hz 只读实时统计，其余界面自动回退显示上局判定、最大连击与 PP")),
						renderSwitch(Boolean(refreshCfg.hudJudgements), () => onUpdateRefreshCfg({ hudJudgements: !refreshCfg.hudJudgements })),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "NOW PLAYING（曲目进度悬浮卡）"), h("span", { className: "setting-desc" }, "实时显示当前曲目名、冰青进度条、剩余倒计时、倍速/Mods 与星数")),
						renderSwitch(Boolean(refreshCfg.hudNowPlaying), () => onUpdateRefreshCfg({ hudNowPlaying: !refreshCfg.hudNowPlaying })),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "NEXT LEVEL（队列升级倒计时悬浮卡）"), h("span", { className: "setting-desc" }, "基于 SkillPilot 热身稳态队列引擎，列出最快升级/转生的技能（含 this map 提示）")),
						renderSwitch(Boolean(refreshCfg.hudNextLevel), () => onUpdateRefreshCfg({ hudNextLevel: !refreshCfg.hudNextLevel })),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "THERMAL PACE（热身与疲劳节拍卡 · 默认关）"), h("span", { className: "setting-desc" }, "独立显示热身进度段、物理 XP 留存、预计 Peak 持续至几点与是否会进入疲劳")),
						renderSwitch(Boolean(refreshCfg.hudThermalPace), () => onUpdateRefreshCfg({ hudThermalPace: !refreshCfg.hudThermalPace })),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "NEXT LEVEL 目标 & 附加标识"), h("span", { className: "setting-desc" }, "追踪下一级/转生条数，以及 MA:PA 黄彩比与 PASS 预测角标")),
						h(
							"div",
							{ style: { display: "flex", gap: "5px", flexWrap: "wrap", justifyContent: "flex-end" } },
							h(
								"div",
								{ className: "seg" },
								[["next", "下一级"], ["prestige", "转生"]].map(([id, lbl]) =>
									h("button", { key: id, className: (refreshCfg.hudNextMode || "next") === id ? "on" : "", onClick: () => onUpdateRefreshCfg({ hudNextMode: id }) }, lbl),
								),
							),
							h(
								"div",
								{ className: "seg" },
								[3, 4, 5].map((n) =>
									h("button", { key: n, className: (refreshCfg.hudNextCount || 3) === n ? "on" : "", onClick: () => onUpdateRefreshCfg({ hudNextCount: n }) }, `${n}条`),
								),
							),
							h("button", { className: `btn btn-xs ${refreshCfg.hudShowMapa ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ hudShowMapa: !refreshCfg.hudShowMapa }) }, "MA:PA"),
							h("button", { className: `btn btn-xs ${refreshCfg.hudShowPassBadge ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ hudShowPassBadge: !refreshCfg.hudShowPassBadge }) }, "PASS标"),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "悬浮窗外观（透明度 & 缩放）"), h("span", { className: "setting-desc" }, "按屏幕分辨率与个人偏好微调悬浮卡大小与背景通透度")),
						h(
							"div",
							{ style: { display: "flex", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end" } },
							h(
								"div",
								{ className: "seg" },
								[65, 80, 92, 100].map((v) =>
									h("button", { key: v, className: (refreshCfg.hudOpacity ?? 92) === v ? "on" : "", onClick: () => onUpdateRefreshCfg({ hudOpacity: v }) }, `${v}%`),
								),
							),
							h(
								"div",
								{ className: "seg" },
								[85, 95, 100, 110].map((v) =>
									h("button", { key: v, className: (refreshCfg.hudScale || 100) === v ? "on" : "", onClick: () => onUpdateRefreshCfg({ hudScale: v }) }, `${v}%`),
								),
							),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "布局交互（磁性吸附 / 锁定 / 开面板隐藏）"), h("span", { className: "setting-desc" }, "磁性吸附自动对齐屏幕边缘与相邻卡片（8px 间距）；双击任意标题栏可折叠")),
						h(
							"div",
							{ style: { display: "flex", gap: "5px", flexWrap: "wrap", justifyContent: "flex-end" } },
							h("button", { className: `btn btn-xs ${refreshCfg.hudSnap !== false ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ hudSnap: refreshCfg.hudSnap === false }) }, "磁性吸附"),
							h("button", { className: `btn btn-xs ${refreshCfg.hudLocked ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ hudLocked: !refreshCfg.hudLocked }) }, refreshCfg.hudLocked ? "已锁定" : "允许拖拽"),
							h("button", { className: `btn btn-xs ${refreshCfg.hudHideInPanel ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ hudHideInPanel: !refreshCfg.hudHideInPanel }) }, "开面板隐藏"),
							h("button", { className: "btn btn-xs", onClick: () => { onResetHudPos?.(); flash("已重置 HUD 悬浮窗坐标并展开全部卡片。"); } }, "重置"),
						),
					),
				),
			),

			// ── Card 2: Peak Planner Default Parameters ──
			h(
				"section",
				{ className: "settings-card" },
				h(
					"div",
					{ className: "settings-card-head" },
					h("span", { className: "settings-card-title" }, "Peak 智能编排默认参数"),
					h("span", { className: "settings-card-sub" }, "新打开编排页时的默认排程约束"),
				),
				h(
					"div",
					{ className: "settings-card-body" },
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "默认挂机排程时长"), h("span", { className: "setting-desc" }, "控制 Peak 智能编排默认生成的歌单目标总时长")),
						h(
							"div",
							{ className: "seg" },
							[4, 8, 12, 24].map((hr) =>
								h("button", { key: hr, className: (refreshCfg.defaultPlanHours || 12) === hr ? "on" : "", onClick: () => onUpdateRefreshCfg({ defaultPlanHours: hr }) }, `${hr}h`),
							),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "默认启用 Peak 对称恒温闭环"), h("span", { className: "setting-desc" }, "自动交替穿插物理升温图与慢速/非物理降温图，将热身锚定在 40%–60% 中心腹地，防冷手亦防 Pushing")),
						renderSwitch(refreshCfg.defaultKeepPeak !== false, () => onUpdateRefreshCfg({ defaultKeepPeak: refreshCfg.defaultKeepPeak === false })),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "非免疫技能单曲连刷上限"), h("span", { className: "setting-desc" }, "限制 Accuracy / Focus / SV / Memory 等吃衰减谱面的单曲最大出现次数")),
						h(
							"div",
							{ className: "seg" },
							[3, 6, 8].map((n) =>
								h("button", { key: n, className: (refreshCfg.defaultMaxNonImm || 6) === n ? "on" : "", onClick: () => onUpdateRefreshCfg({ defaultMaxNonImm: n }) }, `≤${n}次`),
							),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "免疫技能单曲连刷上限"), h("span", { className: "setting-desc" }, "限制 Speed / Jacks / LN / Stamina 等免疫衰减谱面的单曲最大出现次数")),
						h(
							"div",
							{ className: "seg" },
							[5, 10, 15, 20].map((n) =>
								h("button", { key: n, className: (refreshCfg.defaultMaxImm || 10) === n ? "on" : "", onClick: () => onUpdateRefreshCfg({ defaultMaxImm: n }) }, `≤${n}次`),
							),
						),
					),
				),
			),

			// ── Card 3: Sync Strategy, Launcher & Offline Reports ──
			h(
				"section",
				{ className: "settings-card" },
				h(
					"div",
					{ className: "settings-card-head" },
					h("span", { className: "settings-card-title" }, "数据同步、悬浮球与离线战报"),
					h("span", { className: "settings-card-sub" }, "快捷键始终为 Ctrl + Shift + K / Esc"),
				),
				h(
					"div",
					{ className: "settings-card-body" },
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "每局结算自动刷新"), h("span", { className: "setting-desc" }, "完曲后自动同步本地 SQLite 战绩与实时 Warm-up（面板收起时按 30s 节流防卡顿）")),
						renderSwitch(Boolean(refreshCfg.onPlayEnd), () => onUpdateRefreshCfg({ onPlayEnd: !refreshCfg.onPlayEnd })),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "#maps 新下载 7K 谱面后台巡检"), h("span", { className: "setting-desc" }, "每 2 分钟轻量检查新下载的 7K 谱面并在悬浮球提示 +N 新图")),
						renderSwitch(Boolean(refreshCfg.watchMaps), () => onUpdateRefreshCfg({ watchMaps: !refreshCfg.watchMaps })),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "定时全量刷新间隔"), h("span", { className: "setting-desc" }, "默认关闭以保持零性能开销；如需长时挂机自动刷新可选 5m/15m")),
						h(
							"div",
							{ className: "seg" },
							[[0, "关闭"], [60, "1m"], [300, "5m"], [900, "15m"]].map(([sec, lbl]) =>
								h("button", { key: sec, className: refreshCfg.intervalSec === sec ? "on" : "", onClick: () => onUpdateRefreshCfg({ intervalSec: sec }) }, lbl),
							),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "挂机哨兵轻提醒（4h 同项防打扰冷却）"), h("span", { className: "setting-desc" }, "在逼近疲劳红线（≥285m）、连败 ≥3 局、智能推荐转生或出现高 ROI 可购基因时给出可静音轻提醒")),
						h(
							"div",
							{ style: { display: "flex", gap: "5px", flexWrap: "wrap", justifyContent: "flex-end", flexShrink: 0 } },
							renderSwitch(refreshCfg.sentinelEnabled !== false, () => onUpdateRefreshCfg({ sentinelEnabled: refreshCfg.sentinelEnabled === false })),
							refreshCfg.sentinelEnabled !== false &&
								h(
									React.Fragment,
									null,
									h("button", { className: `btn btn-xs ${refreshCfg.sentinelFatigue !== false ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ sentinelFatigue: refreshCfg.sentinelFatigue === false }) }, "疲劳预警"),
									h("button", { className: `btn btn-xs ${refreshCfg.sentinelFailStreak !== false ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ sentinelFailStreak: refreshCfg.sentinelFailStreak === false }) }, "连败熔断"),
									h("button", { className: `btn btn-xs ${refreshCfg.sentinelPrestige ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ sentinelPrestige: !refreshCfg.sentinelPrestige }) }, "可转生"),
									h("button", { className: `btn btn-xs ${refreshCfg.sentinelGene ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ sentinelGene: !refreshCfg.sentinelGene }) }, "高ROI基因"),
								),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "离线收益弹窗提醒与位置"), h("span", { className: "setting-desc" }, "重开游戏时自动汇总离线期间总 XP 进账并弹出战报卡片")),
						h(
							"div",
							{ style: { display: "flex", gap: "6px", flexShrink: 0 } },
							renderSwitch(Boolean(refreshCfg.offlinePopup), () => onUpdateRefreshCfg({ offlinePopup: !refreshCfg.offlinePopup })),
							h(
								"div",
								{ className: "seg" },
								[["top-right", "右上角"], ["center", "居中"]].map(([pos, lbl]) =>
									h("button", { key: pos, className: (refreshCfg.popupPos || "top-right") === pos ? "on" : "", onClick: () => onUpdateRefreshCfg({ popupPos: pos }) }, lbl),
								),
							),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "屏幕边缘贴边悬浮球（SkillPilot 胶囊）"), h("span", { className: "setting-desc" }, "隐藏后仍可随时按 Ctrl + Shift + K 呼出战术控制台")),
						h(
							"div",
							{ style: { display: "flex", gap: "6px", flexShrink: 0 } },
							renderSwitch(refreshCfg.showLauncher !== false, () => onUpdateRefreshCfg({ showLauncher: refreshCfg.showLauncher === false })),
							h("button", { className: "btn btn-xs", onClick: () => { onResetLauncherPos?.(); flash("悬浮球已归位至左侧屏幕边缘 78%。"); } }, "归位"),
						),
					),
				),
			),

			// ── Card 4: Dedicated .osu Physics Cache & Maintenance ──
			h(
				"section",
				{ className: "settings-card" },
				h(
					"div",
					{ className: "settings-card-head" },
					h("span", { className: "settings-card-title" }, "本地 .osu 物理缓存库 & 系统维护"),
					h("span", { className: "settings-card-sub" }, "独立 IndexedDB · 支撑体检/冲榜/雷达"),
				),
				h(
					"div",
					{ className: "settings-card-body" },
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "缓存容量上限（重启游戏生效）"), h("span", { className: "setting-desc" }, "7K 曲库推荐 64MB；全库超 2000 首谱面可调至 128MB / 256MB")),
						h(
							"div",
							{ className: "seg" },
							[16, 32, 64, 128, 256].map((mb) =>
								h("button", { key: mb, className: (refreshCfg.cacheCapMb || 64) === mb ? "on" : "", onClick: () => onUpdateRefreshCfg({ cacheCapMb: mb }) }, `${mb}MB`),
							),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h(
							"div",
							{ className: "setting-info" },
							h("span", { className: "setting-title" }, "当前建模覆盖率与空间占用"),
							h(
								"span",
								{ className: "setting-desc" },
								chartStats
									? `已用 ${chartStats.mb.toFixed(2)} / ${chartStats.capMb} MB · 已建模 ${chartStats.modeledLocal}/${chartStats.totalLocal} 首${chartStats.building ? " (后台建模中...)" : ""}`
									: "独立缓存库就绪",
							),
						),
						h(
							"div",
							{ style: { display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 } },
							(refreshCfg.cacheCapMb || 64) !== ACTIVE_CACHE_CAP_MB &&
								h("span", { className: "pill pill-risk" }, `${refreshCfg.cacheCapMb}MB 重启生效`),
							h("button", { className: "btn btn-xs btn-primary", disabled: chartStats?.building, onClick: onRebuildCharts }, chartStats?.building ? "建模中..." : "立即全库建模"),
							h("button", { className: "btn btn-xs", onClick: () => { onClearCharts?.(); flash("已清空独立 .osu 物理缓存库。"); } }, "清空缓存"),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "全局配置与备份箱迁移（JSON）"), h("span", { className: "setting-desc" }, "一键打包导出偏好、HUD 坐标、悬浮球位置、歌单备份箱与离线战报，换机秒级恢复")),
						h(
							"div",
							{ style: { display: "flex", gap: "5px", flexWrap: "wrap", justifyContent: "flex-end", flexShrink: 0 } },
							h("input", { ref: fileInputRef, type: "file", accept: ".json,application/json", style: { display: "none" }, onChange: handleFilePick }),
							h("button", { className: "btn btn-xs btn-primary", onClick: handleExportJson }, "导出 JSON"),
							h("button", { className: "btn btn-xs", onClick: handleCopyJson }, "复制"),
							h("button", { className: `btn btn-xs ${showImportBox ? "btn-active" : ""}`, onClick: () => setShowImportBox((v) => !v) }, showImportBox ? "收起导入" : "导入 JSON"),
						),
					),
					showImportBox &&
						h(
							"div",
							{ className: "cfg-import-box" },
							h("textarea", {
								className: "cfg-import-area",
								value: importText,
								onMouseDown: grabFocus,
								onChange: (e) => setImportText(e.target.value),
								placeholder: "在此粘贴 SkillPilotConfigBundle JSON，或点击下方「选择 .json 文件」直接导入...",
							}),
							h(
								"div",
								{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" } },
								h("button", { className: "btn btn-xs", onClick: () => fileInputRef.current?.click() }, "选择 .json 文件"),
								h(
									"div",
									{ style: { display: "flex", gap: "6px" } },
									h("button", { className: "btn btn-xs", onClick: () => { setShowImportBox(false); setImportText(""); } }, "取消"),
									h("button", { className: "btn btn-xs btn-primary", onClick: () => applyImportedJson(importText) }, "校验并立即应用"),
								),
							),
						),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "快速上手指南与出厂重置"), h("span", { className: "setting-desc" }, "随时重温核心功能指引，或将所有偏好设置与悬浮窗坐标恢复默认")),
						h(
							"div",
							{ style: { display: "flex", gap: "6px", flexShrink: 0 } },
							h("button", { className: "btn btn-xs", onClick: onOpenGuide }, "打开使用指南"),
							!confirmReset
								? h("button", { className: "btn btn-xs", onClick: () => setConfirmReset(true) }, "恢复默认设置")
								: h(
										"button",
										{
											className: "btn btn-xs btn-primary",
											onClick: () => {
												setConfirmReset(false);
												onResetAllPrefs?.();
												flash("已恢复全部设置与悬浮窗布局至出厂默认值。");
											},
										},
										"确认恢复默认？",
									),
						),
					),
				),
			),
		),
	);
}

function mapLegacyTabToDeck(tabId) {
	if (tabId === "passcheck" || tabId === "planner" || tabId === "autopilot") return { deck: "autopilot", sub: tabId === "passcheck" ? "check" : "plan" };
	if (tabId === "skills" || tabId === "progression") return { deck: "progression", sub: "eta" };
	if (tabId === "bppush" || tabId === "top10" || tabId === "newmaps" || tabId === "radar") {
		return { deck: "radar", sub: tabId === "top10" ? "top10" : tabId === "newmaps" ? "newmaps" : "bppush" };
	}
	if (tabId === "share" || tabId === "offline" || tabId === "settings" || tabId === "vault") {
		return { deck: "vault", sub: tabId === "offline" ? "offline" : tabId === "settings" ? "settings" : "share" };
	}
	return { deck: "autopilot", sub: "plan" };
}

function Panel({ data, host, liveWarmup, loading, error, refreshCfg, chartVersion, chartStats, offlineHistory, initialTab, onUpdateRefreshCfg, onRebuildCharts, onClearCharts, onResetHudPos, onResetLauncherPos, onResetAllPrefs, onImportBundle, onProfileSynced, onRefresh, onPlaylistsChanged, onScanMaps, onPreviewPopup, onClearHistory, onNotifyAction, onOpenGuide, onClose }) {
	const skills = data?.skills || SKILLS_7K;
	const initRoute = mapLegacyTabToDeck(initialTab || "planner");
	const [deck, setDeck] = React.useState(initRoute.deck); // autopilot | progression | radar | vault
	const [radarSub, setRadarSub] = React.useState(initRoute.deck === "radar" ? initRoute.sub : "bppush"); // bppush | top10 | newmaps
	const [vaultSub, setVaultSub] = React.useState(initRoute.deck === "vault" ? initRoute.sub : "share"); // share | offline | settings
	const [focusSkillReq, setFocusSkillReq] = React.useState(null);

	const jumpToLegacy = React.useCallback((legacyId) => {
		const r = mapLegacyTabToDeck(legacyId);
		setDeck(r.deck);
		if (r.deck === "radar") setRadarSub(r.sub);
		if (r.deck === "vault") setVaultSub(r.sub);
	}, []);

	React.useEffect(() => {
		if (initialTab) jumpToLegacy(initialTab);
	}, [initialTab, jumpToLegacy]);

	const handleFocusSkillPlanner = (sk) => {
		setFocusSkillReq({ skill: sk, ts: Date.now() });
		setDeck("autopilot");
	};

	const [activeSkill, setActiveSkill] = React.useState(skills[0]);
	const [sortMode, setSortMode] = React.useState("median");
	const [dedupe, setDedupe] = React.useState(true);
	const panelRef = React.useRef(null);

	React.useEffect(() => { panelRef.current?.focus({ preventScroll: true }); }, []);
	React.useEffect(() => {
		if (data?.skills?.length && !data.skills.includes(activeSkill)) setActiveSkill(data.skills[0]);
	}, [data, activeSkill]);

	const top10Items = data ? getSortedTop10(data.rankings[activeSkill] || [], sortMode, dedupe, true) : [];
	const wuBar = clamp((liveWarmup?.bar ?? data?.warmup?.bar) ?? 0.5, 0, 1);
	const wu = warmupStageOf(wuBar);
	const hudEnabledCnt = [refreshCfg?.hudJudgements, refreshCfg?.hudNowPlaying, refreshCfg?.hudNextLevel, refreshCfg?.hudThermalPace].filter(Boolean).length;
	const hudMuted = Boolean(refreshCfg?.hudMasterHide);
	const newMapCnt = data?.newMaps?.length || 0;

	const DECKS = [
		{ id: "autopilot", icon: "planner", label: "编排舱", badge: data?.nativePlaylists?.length ? String(data.nativePlaylists.length) : null },
		{ id: "progression", icon: "skills", label: "成长舱", badge: null },
		{ id: "radar", icon: "bppush", label: "冲榜舱", badge: newMapCnt > 0 ? `+${newMapCnt}` : null, hot: newMapCnt > 0 },
		{ id: "vault", icon: "share", label: "档案库", badge: null },
	];

	return h(
		"div",
		null,
		h("div", { className: "backdrop", onClick: onClose }),
		h(
			"div",
			{ ref: panelRef, tabIndex: -1, className: "panel", role: "dialog", "aria-label": "SkillPilot CHRONO-7" },
			// ── Top Flight Bar (Replaces 216px Left Sidebar!) ──
			h(
				"header",
				{ className: "c7-topbar" },
				h(
					"div",
					{ className: "c7-brand" },
					h(Brand7Key, null),
					h("span", { className: "c7-brand-title" }, "SKILLPILOT"),
					h("span", { className: "c7-brand-ver", title: "7K Mania 专属航电控制台" }, "7K · 3.0"),
					data && h("span", { className: "c7-char-tag" }, `${data.characterName || `#${data.characterId || 1}`} · ${data.totalPlays}局`),
				),
				h(
					"nav",
					{ className: "c7-decks", "aria-label": "四大战术舱" },
					DECKS.map((d) =>
						h(
							"button",
							{
								key: d.id,
								className: `c7-deck-btn ${deck === d.id ? "on" : ""}`,
								onClick: () => setDeck(d.id),
							},
							h(Icon, { name: d.icon, size: 13 }),
							h("span", null, d.label),
							d.badge && h("span", { className: `c7-deck-badge ${d.hot ? "hot" : ""}` }, d.badge),
						),
					),
				),
				h("span", { className: "spacer" }),
				data &&
					h(
						"div",
						{ className: "c7-top-wu", title: "实时热身光谱（40%–60% 为黄金 Peak）" },
						h("span", { style: { color: wu.id === "peak" ? "var(--gold)" : wu.id === "cold" ? "var(--cyan)" : "var(--ice)", fontWeight: 800 } }, `${Math.round(wuBar * 100)}% ${wu.label.split(" ")[0]}`),
						h(
							"div",
							{ className: "c7-wu-mini-bar" },
							h("span", { className: "c7-wu-mini-zone" }),
							h("span", { className: "c7-wu-mini-pin", style: { left: `${clamp(Math.round(wuBar * 100), 3, 97)}%` } }),
						),
					),
				h(
					"button",
					{
						className: `btn btn-xs ${!hudMuted && hudEnabledCnt > 0 ? "btn-active" : ""}`,
						onClick: () => {
							if (hudEnabledCnt === 0) { setDeck("vault"); setVaultSub("settings"); }
							else onUpdateRefreshCfg?.({ hudMasterHide: !hudMuted });
						},
						title: "切换局内单条遥测 HUD 显示/隐藏",
					},
					hudEnabledCnt === 0 ? "HUD关" : (hudMuted ? "HUD隐" : "HUD"),
				),
				h("button", { className: "btn btn-xs", onClick: onRefresh, disabled: loading, title: "同步数据库" }, h(Icon, { name: "refresh", size: 12 }), loading ? "..." : "刷新"),
				h("button", { className: "btn-ghost", onClick: onOpenGuide, title: "快速指南" }, h(Icon, { name: "help", size: 14 })),
				h("button", { className: "close-btn", onClick: onClose, title: "关闭 (Esc)" }, h(Icon, { name: "close", size: 14 })),
			),

			// ── Main Deck Body ──
			h(
				"main",
				{ className: "workspace" },
				deck === "vault" && vaultSub === "settings"
					? h(
							React.Fragment,
							null,
							h(
								"div",
								{ className: "c7-subbar" },
								h(
									"div",
									{ className: "seg" },
									[["share", "歌单与分享码"], ["offline", "战报与演进"], ["settings", "系统设置"]].map(([id, lbl]) =>
										h("button", { key: id, className: vaultSub === id ? "on" : "", onClick: () => setVaultSub(id) }, lbl),
									),
								),
							),
							h(SettingsTab, {
								refreshCfg, chartStats, onUpdateRefreshCfg, onRebuildCharts, onClearCharts,
								onResetHudPos, onResetLauncherPos, onResetAllPrefs, onImportBundle, onOpenGuide,
							}),
					  )
					: error
						? h("div", { className: "empty" }, h("div", { className: "empty-title" }, "数据库读取失败"), h("div", { className: "empty-desc" }, String(error)))
						: !data
							? h("div", { className: "empty" }, h("div", { className: "empty-title" }, "正在载入 7K 航电数据..."))
							: deck === "autopilot"
								? h(PlannerTab, {
										data, refreshCfg, chartVersion, focusSkillReq,
										onClearFocusSkill: () => setFocusSkillReq(null),
										onPlaylistsChanged: onPlaylistsChanged || onRefresh,
										onNotifyAction, onJumpTab: jumpToLegacy,
								  })
								: deck === "progression"
									? h(SkillsGenesTab, {
											data, host, liveWarmup,
											onFocusSkillPlanner: handleFocusSkillPlanner,
											onProfileSynced,
									  })
									: deck === "radar"
										? h(
												"div",
												{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
												h(
													"div",
													{ className: "c7-subbar" },
													h(
														"div",
														{ className: "seg" },
														[
															["bppush", "PP / Acc 冲分"],
															["top10", "单技效率 Top10"],
															["newmaps", `新图与宝藏${newMapCnt > 0 ? ` (+${newMapCnt})` : ""}`],
														].map(([id, lbl]) => h("button", { key: id, className: radarSub === id ? "on" : "", onClick: () => setRadarSub(id) }, lbl)),
													),
													h("span", { className: "spacer" }),
													radarSub === "top10" &&
														h(
															"div",
															{ className: "ctrl-row" },
															h("div", { className: "seg" }, [["median", "实时区间"], ["peak", "峰值"], ["xpm", "XP/m"]].map(([id, l]) => h("button", { key: id, className: sortMode === id ? "on" : "", onClick: () => setSortMode(id) }, l))),
															h("button", { className: `btn btn-xs ${dedupe ? "btn-active" : ""}`, onClick: () => setDedupe((v) => !v) }, dedupe ? "去重" : "全速率"),
															h("button", { className: "btn btn-xs", onClick: () => exportCsv(data, sortMode) }, "CSV"),
														),
													radarSub === "newmaps" &&
														h("button", { className: "btn btn-xs btn-primary", onClick: onScanMaps }, "扫描新图"),
												),
												radarSub === "bppush"
													? h(BpPushTab, { data, host, chartVersion, chartStats, onPlaylistsChanged: onPlaylistsChanged || onRefresh, onNotifyAction, onJumpTab: jumpToLegacy })
													: radarSub === "newmaps"
														? h(NewMapsTab, { data, chartVersion, onPlaylistsChanged: onPlaylistsChanged || onRefresh, onNotifyAction })
														: h(
																"div",
																{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
																h(
																	"div",
																	{ className: "ctrl-bar" },
																	h(
																		"div",
																		{ className: "skill-grid" },
																		skills.map((sk) => {
																			const isImm = data.immuneSet.has(sk);
																			const validCnt = (data.rankings[sk] || []).filter((it) => !it.outdated && it.medXp > 0).length;
																			const [en, zh] = SKILL_SHORT[sk] || [sk, ""];
																			return h(
																				"button",
																				{ key: sk, className: `skill-chip ${sk === activeSkill ? "on" : ""}`, onClick: () => setActiveSkill(sk) },
																				h("span", { className: "skill-chip-main" }, h("span", { className: "skill-en" }, en), h("span", { className: "skill-zh" }, zh)),
																				h("span", { className: "skill-meta" }, h("span", { className: "skill-cnt" }, validCnt), h("span", { className: `sdot ${isImm ? "sdot-imm" : "sdot-mb"}` })),
																			);
																		}),
																	),
																),
																h(
																	"div",
																	{ className: "table-wrap" },
																	!top10Items.length
																		? h("div", { className: "empty" }, h("div", { className: "empty-title" }, "暂无该技能有效记录"))
																		: h(
																				"table",
																				null,
																				h(
																					"thead",
																					null,
																					h(
																						"tr",
																						null,
																						h("th", { className: "ctr" }, "#"),
																						h("th", null, "谱面"),
																						h("th", { className: "ctr" }, "配置"),
																						h("th", { className: "num" }, "实时 XP / 效率"),
																						h("th", { className: "ctr" }, "温向 · 衰减"),
																					),
																				),
																				h(
																					"tbody",
																					null,
																					top10Items.map((it, i) =>
																						h(
																							"tr",
																							{ key: `${it.bid}-${it.rate}-${it.mods}`, title: it.others ? `副产出: ${it.others}` : undefined },
																							h("td", { className: `ctr rank ${i < 3 ? `rank-${i + 1}` : ""}` }, i + 1),
																							h(
																								"td",
																								null,
																								h("div", { className: "map-name" }, it.title),
																								h("div", { className: "map-ver" }, `${it.version || `ID:${it.bid}`} · ${fmtTime(it.effDur)} · ${it.avgAcc.toFixed(1)}%`),
																							),
																							h("td", { className: "ctr" }, h("span", { className: "pill" }, `${it.rate.toFixed(2)}x ${it.mods || "NM"}`)),
																							h(
																								"td",
																								{ className: "num" },
																								h("div", { className: "xp-main" }, it.liveXpHi > it.liveXpLo ? `${fmtXP(it.liveXpLo)}–${fmtXP(it.liveXpHi)}` : fmtXP(it.medXp)),
																								h("div", { className: "xp-sub" }, `${fmtXP(it.medXpm)}/m · 峰 ${fmtXP(it.peakXp)}`),
																							),
																							h(
																								"td",
																								{ className: "ctr" },
																								h("span", { className: `tag-mb mb-${it.mbLevel}` }, `${it.heatTag} · ${it.mbLabel}`),
																							),
																						),
																					),
																				),
																		  ),
																),
														  ),
										  )
										: h(
												"div",
												{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
												h(
													"div",
													{ className: "c7-subbar" },
													h(
														"div",
														{ className: "seg" },
														[["share", "歌单与分享码"], ["offline", "战报与演进"], ["settings", "系统设置"]].map(([id, lbl]) =>
															h("button", { key: id, className: vaultSub === id ? "on" : "", onClick: () => setVaultSub(id) }, lbl),
														),
													),
												),
												vaultSub === "offline"
													? h(OfflineHistoryTab, { history: offlineHistory, data, refreshCfg, onUpdateRefreshCfg, onPreviewPopup, onClearHistory })
													: h(ShareCodeTab, { data, onPlaylistsChanged: onPlaylistsChanged || onRefresh, onNotifyAction }),
										  ),
			),
		),
	);
}

// Draggable edge-docking auto-tuck floating launcher with 7-Key Emblem
function FloatingLauncher({ host, newCnt, hasSentinel, posVer, onToggle }) {
	const [pos, setPos] = React.useState(() => loadLauncherPos());
	React.useEffect(() => { setPos(loadLauncherPos()); }, [posVer]);
	const [dragging, setDragging] = React.useState(false);
	const [dragOffset, setDragOffset] = React.useState({ x: 0, y: 0 });
	const [leftText, setLeftText] = React.useState("");
	const dragRef = React.useRef(null);

	React.useEffect(() => {
		const tick = () => {
			try {
				const play = host?.state?.current?.()?.play;
				if (play && typeof play.endsAt === "number" && play.endsAt > Date.now()) {
					setLeftText(fmtTime(Math.max(0, Math.ceil((play.endsAt - Date.now()) / 1000))));
					return;
				}
			} catch { /* ignore */ }
			setLeftText("");
		};
		tick();
		const iv = setInterval(tick, 1000);
		return () => clearInterval(iv);
	}, [host]);

	const onPointerDown = (e) => {
		if (e.button !== 0) return;
		e.stopPropagation();
		const rect = typeof e.currentTarget?.getBoundingClientRect === "function" ? e.currentTarget.getBoundingClientRect() : null;
		dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, startTop: rect ? rect.top : pos.topPct * (window.innerHeight || 720), moved: false };
		try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
	};
	const onPointerMove = (e) => {
		const d = dragRef.current;
		if (!d || d.id !== e.pointerId) return;
		const dx = e.clientX - d.x, dy = e.clientY - d.y;
		if (!d.moved && Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
		d.moved = true; setDragging(true); setDragOffset({ x: dx, y: dy });
	};
	const finishDrag = (e) => {
		const d = dragRef.current;
		if (!d || d.id !== e.pointerId) return;
		dragRef.current = null; setDragging(false); setDragOffset({ x: 0, y: 0 });
		if (!d.moved) { onToggle?.(); return; }
		const w = Math.max(1, window.innerWidth || 1280), hWin = Math.max(1, window.innerHeight || 720);
		const next = { side: e.clientX > w / 2 ? "right" : "left", topPct: clamp((d.startTop + (e.clientY - d.y)) / hWin, 0.05, 0.91) };
		setPos(next); saveLauncherPos(next);
	};
	const cancelDrag = () => { dragRef.current = null; setDragging(false); setDragOffset({ x: 0, y: 0 }); };

	return h(
		"button",
		{
			className: `launcher side-${pos.side}${leftText ? " is-playing" : ""}${dragging ? " dragging" : ""}${newCnt > 0 ? " expanded" : ""}`,
			style: { top: `${(pos.topPct * 100).toFixed(1)}vh`, ...(dragging ? { transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)` } : {}) },
			onPointerDown, onPointerMove, onPointerUp: finishDrag, onPointerCancel: cancelDrag,
			onClick: (e) => { if (e.detail === 0) onToggle?.(); },
			title: "SKILLPILOT CHRONO-7 · 单击打开，拖拽贴边 (Ctrl+Shift+K)",
		},
		h(Brand7Key, null),
		hasSentinel && h("span", { className: "sentinel-dot" }),
		leftText
			? h(React.Fragment, null, h("span", { className: "launcher-time" }, leftText), h("span", { className: "launcher-sep" }), h("span", { className: "launcher-sub" }, "PILOT"))
			: h("span", null, "SKILLPILOT"),
		newCnt > 0 && h("span", { className: "badge" }, `+${newCnt}`),
	);
}

function App({ open, initialTab, launcher, data, host, liveWarmup, loading, error, refreshCfg, hudPosVer, launcherPosVer, chartVersion, chartStats, offlineHistory, toastSummary, actionNotice, sentinelAlert, showGuide, onUpdateRefreshCfg, onRebuildCharts, onClearCharts, onResetHudPos, onResetLauncherPos, onResetAllPrefs, onImportBundle, onProfileSynced, onRefresh, onPlaylistsChanged, onScanMaps, onPreviewPopup, onClearHistory, onDismissToast, onNotifyAction, onDismissNotice, onJumpSentinel, onDismissSentinel, onOpenGuide, onCloseGuide, onOpenHistory, onToggle }) {
	const newCnt = data?.newMaps?.length || 0;
	const showHudNow = !(open && refreshCfg?.hudHideInPanel !== false);

	return h(
		React.Fragment,
		null,
		showHudNow &&
			h(HudOverlayStack, {
				data,
				host,
				liveWarmup,
				refreshCfg,
				hudPosVer,
				onUpdateRefreshCfg,
			}),
		open
			? h(Panel, {
					data, host, liveWarmup, loading, error, refreshCfg, chartVersion, chartStats, offlineHistory, initialTab,
					onUpdateRefreshCfg, onRebuildCharts, onClearCharts, onResetHudPos, onResetLauncherPos, onResetAllPrefs, onImportBundle, onProfileSynced, onRefresh, onPlaylistsChanged, onScanMaps, onPreviewPopup, onClearHistory, onNotifyAction, onOpenGuide,
					onClose: onToggle,
				})
			: launcher && refreshCfg?.showLauncher !== false && h(FloatingLauncher, { host, newCnt, hasSentinel: Boolean(sentinelAlert), posVer: launcherPosVer, onToggle }),
		showGuide && h(GuideModal, { onClose: onCloseGuide }),
		toastSummary &&
			h(OfflineToast, {
				summary: toastSummary,
				pos: refreshCfg.popupPos,
				onOpenHistory,
				onDismiss: onDismissToast,
			}),
		actionNotice &&
			h(ActionNoticeToast, {
				notice: actionNotice,
				pos: refreshCfg.popupPos,
				onDismiss: onDismissNotice,
			}),
		!toastSummary && !actionNotice && sentinelAlert &&
			h(SentinelToast, {
				alert: sentinelAlert,
				pos: refreshCfg.popupPos,
				onJump: onJumpSentinel,
				onDismiss: onDismissSentinel,
			}),
	);
}

// ─── Overlay & Lifecycle ────────────────────────────────────────────────────
const ISOLATED_EVENTS = ["keydown", "keyup", "keypress", "wheel", "pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick"];
const FOCUS_EVENTS = ["focusin", "focusout", "focus", "blur"];

let session;

function createOverlay() {
	document.getElementById(OVERLAY_ID)?.remove();
	const hostEl = document.createElement("div");
	hostEl.id = OVERLAY_ID;
	hostEl.style.cssText = "position:fixed;inset:0;z-index:50010;pointer-events:none;";
	const shadow = hostEl.attachShadow({ mode: "open" });
	const style = document.createElement("style");
	style.textContent = CSS;
	const mountPoint = document.createElement("div");
	mountPoint.className = "root";
	shadow.append(style, mountPoint);
	document.body.appendChild(hostEl);

	const stop = (e) => e.stopPropagation();
	const inPanel = (n) => !!n && (n === hostEl || (typeof n.getRootNode === "function" && (hostEl.contains(n) || n.getRootNode() === shadow)));
	const guardFocus = (e) => {
		if (inPanel(e.target) || inPanel(e.relatedTarget)) e.stopPropagation();
	};
	const keepFocus = (e) => {
		const path = e.composedPath();
		const inner = path[0];
		if (path.includes(hostEl) && document.activeElement !== hostEl && inner instanceof HTMLElement) {
			inner.focus({ preventScroll: true });
		}
	};
	ISOLATED_EVENTS.forEach((t) => hostEl.addEventListener(t, stop));
	FOCUS_EVENTS.forEach((t) => window.addEventListener(t, guardFocus, true));
	window.addEventListener("keydown", keepFocus, true);

	return {
		mountPoint,
		dispose() {
			ISOLATED_EVENTS.forEach((t) => hostEl.removeEventListener(t, stop));
			FOCUS_EVENTS.forEach((t) => window.removeEventListener(t, guardFocus, true));
			window.removeEventListener("keydown", keepFocus, true);
			hostEl.remove();
		},
	};
}

export const mount = (meta, host) => {
	unmount();
	const R = host?.react ?? globalThis.ossIdle?.react;
	React = R?.createElement ? R : R?.react;
	const client = R?.["react-dom/client"] ?? (R?.createRoot ? R : undefined);
	if (!React?.createElement || !client?.createRoot) {
		console.error("[SkillPilot] React host not found.");
		return;
	}

	loadLocalMetaCache();
	loadChartCache();
	const overlay = createOverlay();
	const root = client.createRoot(overlay.mountPoint);

	const detectHostLiveRuleset = () => {
		try {
			const rs = host?.ruleset?.current?.();
			return typeof rs === "string" && rs ? rs : "mania7k";
		} catch {
			return "mania7k";
		}
	};
	let clientLiveRuleset = detectHostLiveRuleset();
	const host7k = host
		? {
				...host,
				ruleset: {
					...(host.ruleset || {}),
					current: () => "mania7k",
				},
				clientLiveRuleset: detectHostLiveRuleset,
			}
		: { ruleset: { current: () => "mania7k" }, clientLiveRuleset: detectHostLiveRuleset };

	let open = false;
	let initialTab = "planner";
	let launcher = true;
	let data = null;
	let liveWarmup = null;
	let loading = false;
	let dirty = false;
	let lastRefreshAt = 0;
	let error = null;
	let lastResultKey = "";
	let bgFailStreak = 0;
	let lastBgSentinelSyncAt = 0;
	let refreshTimer = null;
	let intervalHandle = null;
	let mapWatchHandle = null;
	let heartbeatHandle = null;
	let bootSyncTimers = [];
	let unwatchState = null;
	let unwatchRuleset = null;

	const launchAt = Date.now();
	SP_LAUNCH_AT = launchAt;
	const prevClock = readSessionClock();
	const sessionPrevClosedAt = prevClock?.lastSeenAt || 0;
	const offlineGapMs = sessionPrevClosedAt > 0 ? Math.max(0, launchAt - sessionPrevClosedAt) : 0;
	const hasOfflineWindow = sessionPrevClosedAt > 0 && offlineGapMs >= MIN_OFFLINE_GAP_MS;
	const offlineWindow = hasOfflineWindow ? { closedAt: sessionPrevClosedAt, openedAt: launchAt } : null;

	let offlineHistory = loadOfflineHistory();
	let toastSummary = null;
	let toastDismissed = false;
	let actionNotice = null;
	let sentinelAlert = null;
	let sentinelSeen = loadSentinelSeen();
	let showGuide = false;
	let guideAutoShown = false;
	try { guideAutoShown = localStorage.getItem(GUIDE_SEEN_KEY) === "1"; } catch { /* ignore */ }
	let refreshCfg = loadPrefs();
	let hudPosVer = 0;
	let launcherPosVer = 0;
	let chartUiVersion = 0;
	let lastChartBatchRenderAt = 0;
	ACTIVE_CACHE_CAP_MB = clamp(Number(refreshCfg.cacheCapMb || 64), 16, 256);
	let chartBuildTimer = null;
	const anyHudActive = () => !refreshCfg.hudMasterHide && Boolean(refreshCfg.hudJudgements || refreshCfg.hudNowPlaying || refreshCfg.hudNextLevel || refreshCfg.hudThermalPace);

	const touchClock = () => writeSessionClock(Date.now(), { ruleset: "mania7k" });
	touchClock();

	const startChartBuild = () => {
		runBackgroundChartBuild(7, {
			onBatch: () => {
				// Strictly throttle background .osu build UI updates (>=3.5s) to prevent re-render storms in Monitoring/Push tabs!
				const nowTs = Date.now();
				if (open && nowTs - lastChartBatchRenderAt >= 3500) {
					lastChartBatchRenderAt = nowTs;
					chartUiVersion = chartCacheVersion;
					render();
				}
			},
			onDone: (parsed) => {
				chartUiVersion = chartCacheVersion;
				if (parsed > 0 && data?.passStats) {
					data = { ...data, passStats: { ...data.passStats, empCaps: calibratePhysicalCaps(data.passStats) } };
				}
				if (open) render();
			},
		});
	};

	const checkSentinel = () => {
		if (!data || !refreshCfg?.sentinelEnabled) {
			if (sentinelAlert) {
				sentinelAlert = null;
				render();
			}
			return;
		}
		const { alerts } = evaluateSentinelAlerts({
			data,
			host: host7k,
			liveWarmup,
			prefs: refreshCfg,
			seenMap: sentinelSeen,
		});
		const next = alerts[0] || null;
		if ((next?.id || "") !== (sentinelAlert?.id || "")) {
			sentinelAlert = next;
			render();
		}
	};

	const render = () => {
		const chartStats = getChartCacheStats(7);
		root.render(h(App, {
			open, initialTab, launcher, data, host: host7k, liveWarmup, loading, error, refreshCfg,
			hudPosVer, launcherPosVer,
			chartVersion: chartUiVersion,
			chartStats,
			offlineHistory, toastSummary, actionNotice, sentinelAlert, showGuide,
			onUpdateRefreshCfg: updateRefreshCfg,
			onRebuildCharts: () => {
				startChartBuild();
				if (open) render();
			},
			onClearCharts: async () => {
				chartBuildAborted = true;
				await clearChartCacheIdb();
				chartUiVersion = chartCacheVersion;
				if (open) render();
			},
			onResetHudPos: () => {
				resetHudPositionsStorage();
				hudPosVer++;
				render();
			},
			onResetLauncherPos: () => {
				resetLauncherPosStorage();
				launcherPosVer++;
				render();
			},
			onResetAllPrefs: () => {
				refreshCfg = { ...DEFAULT_PREFS };
				savePrefs(refreshCfg);
				resetHudPositionsStorage();
				resetLauncherPosStorage();
				hudPosVer++;
				launcherPosVer++;
				restartTimers();
				render();
			},
			onImportBundle: () => {
				refreshCfg = loadPrefs();
				offlineHistory = loadOfflineHistory();
				if (data) {
					data = { ...data, progressSnapshots: loadProgressSnapshots() };
				}
				hudPosVer++;
				launcherPosVer++;
				restartTimers();
				checkSentinel();
				render();
			},
			onProfileSynced: (snap) => {
				if (snap?.warmup) liveWarmup = snap.warmup;
				if (data && snap) {
					const mergedDetails = { ...(data.skillDetails || {}) };
					if (snap.skills) {
						for (const [k, v] of Object.entries(snap.skills)) {
							if (v && typeof v.level === "number" && (v.level > 0 || v.prestige > 0 || v.xp > 0 || v.upgrades > 0)) {
								mergedDetails[k] = { ...mergedDetails[k], ...v };
							}
						}
					}
					const liveGen = host?.state?.current?.()?.genetics || snap.genetics || null;
					const warmGenes = liveGen ? spExtractWarmGenes(liveGen) : (data.warmProfile?.warmGenes || {});
					const staminaUpgrades = Number(mergedDetails?.stamina?.upgrades ?? data.warmProfile?.staminaUpgrades ?? 0);
					const shape = spWarmShape(staminaUpgrades, warmGenes);
					const nextWarmup = snap.warmup ? { ...snap.warmup } : data.warmup;
					if (nextWarmup?.live && !(nextWarmup.minutes > 0) && nextWarmup.bar > 0) {
						nextWarmup.minutes = shape.minutesAtBar(nextWarmup.bar);
					}
					data = {
						...data,
						liveProfile: snap,
						warmup: nextWarmup,
						warmProfile: { staminaUpgrades, warmGenes, shape },
						skillDetails: mergedDetails,
					};
				}
				render();
			},
			onRefresh: () => refreshNow({ manual: true }),
			onPlaylistsChanged: refreshPlaylistsOnly,
			onScanMaps: () => scanMapsNow(true),
			onPreviewPopup: (rec) => {
				if (!rec) return;
				toastSummary = rec;
				render();
			},
			onClearHistory: () => {
				offlineHistory = [];
				saveOfflineHistory([]);
				render();
			},
			onDismissToast: () => {
				toastDismissed = true;
				toastSummary = null;
				render();
			},
			onNotifyAction: (notice) => {
				actionNotice = notice;
				render();
			},
			onDismissNotice: () => {
				actionNotice = null;
				render();
			},
			onDismissSentinel: (alertId) => {
				if (alertId) {
					sentinelSeen = { ...sentinelSeen, [alertId]: Date.now() };
					saveSentinelSeen(sentinelSeen);
				}
				sentinelAlert = null;
				render();
			},
			onJumpSentinel: (targetTab, alertId) => {
				if (alertId) {
					sentinelSeen = { ...sentinelSeen, [alertId]: Date.now() };
					saveSentinelSeen(sentinelSeen);
				}
				sentinelAlert = null;
				if (targetTab) initialTab = targetTab;
				open = true;
				render();
				if (!data) refreshNow();
			},
			onOpenGuide: () => {
				showGuide = true;
				render();
			},
			onCloseGuide: () => {
				showGuide = false;
				guideAutoShown = true;
				try { localStorage.setItem(GUIDE_SEEN_KEY, "1"); } catch { /* ignore */ }
				render();
			},
			onOpenHistory: () => {
				toastDismissed = true;
				toastSummary = null;
				initialTab = "offline";
				open = true;
				render();
				if (!data) refreshNow();
			},
			onToggle: toggle,
		}));
	};

	const refreshPlaylistsOnly = async () => {
		if (!data) return;
		try {
			const { playlists: nativePlaylists, activeId: activePlaylistId } = await loadNativePlaylists(
				data.characterId, "mania7k", host7k, [],
			);
			data = { ...data, nativePlaylists, activePlaylistId };
			render();
		} catch {
			// ignore
		}
	};

	const refreshNow = async ({ manual = false, forceLib = false, forceProfile = false } = {}) => {
		if (loading) return;
		// Enforce 30s cooldown on automatic refreshes to prevent UI stutter
		if (!manual && lastRefreshAt > 0 && Date.now() - lastRefreshAt < 30000) {
			dirty = true;
			return;
		}
		loading = true;
		dirty = false;
		error = null;
		// Only render loading state on manual refresh or initial empty load (avoid extra flicker/re-renders!)
		if (manual || !data) render();
		try {
			if (forceLib) lastLibScanAt = 0;
			const next = await analyzeDatabase(host7k, offlineWindow, { forceProfile: manual || forceProfile });
			data = next;
			liveWarmup = next.warmup;
			lastRefreshAt = Date.now();
			if (next.offlineSummary && (next.offlineSummary.plays > 0 || next.offlineSummary.durationSec >= 300)) {
				offlineHistory = upsertOfflineHistory(next.offlineSummary);
				if (refreshCfg.offlinePopup && !toastDismissed && next.offlineSummary.plays > 0) {
					toastSummary = next.offlineSummary;
				}
				// Cancel redundant boot sync retries once offline plays are captured
				if (next.offlineSummary.plays > 0 && bootSyncTimers.length) {
					for (const t of bootSyncTimers) clearTimeout(t);
					bootSyncTimers = [];
				}
			}
			if (next.allTopBids.length) {
				const enriched = await fetchMissingMeta(host7k, next.allTopBids);
				if (enriched) {
					data = await analyzeDatabase(host7k, offlineWindow);
					liveWarmup = data.warmup;
					if (data.offlineSummary && (data.offlineSummary.plays > 0 || data.offlineSummary.durationSec >= 300)) {
						offlineHistory = upsertOfflineHistory(data.offlineSummary);
						if (refreshCfg.offlinePopup && !toastDismissed && data.offlineSummary.plays > 0) {
							toastSummary = data.offlineSummary;
						}
					}
				}
			}
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			loading = false;
			render();
			checkSentinel();
		}
	};

	const scanMapsNow = async (manual = false) => {
		if (!manual && document.hidden) return;
		const { added } = await scanDesktopLibrary(7, manual);
		// Only refresh DB if new maps were actually detected (or user clicked manual scan)
		if (added.length) {
			if (open) await refreshNow({ manual: true });
			else {
				dirty = true;
				render(); // update launcher badge "(+N新图)"
			}
		} else if (manual && open) {
			render();
		}
	};

	const restartTimers = () => {
		if (intervalHandle) { clearInterval(intervalHandle); intervalHandle = null; }
		if (mapWatchHandle) { clearInterval(mapWatchHandle); mapWatchHandle = null; }
		if (refreshCfg.intervalSec > 0) {
			intervalHandle = setInterval(() => {
				if (document.hidden) return;
				if (open) refreshNow({ manual: false });
				else dirty = true;
			}, Math.max(30, refreshCfg.intervalSec) * 1000);
		}
		if (refreshCfg.watchMaps) {
			mapWatchHandle = setInterval(() => {
				scanMapsNow(false);
			}, 120000); // lightweight local library check every 2 minutes (was 25s!)
		}
	};

	const updateRefreshCfg = (patch) => {
		const wasHudActive = anyHudActive();
		refreshCfg = { ...refreshCfg, ...patch };
		savePrefs(refreshCfg);
		restartTimers();
		checkSentinel();
		render();
		if (!wasHudActive && anyHudActive() && (!data || dirty)) {
			refreshNow({ manual: false });
		}
	};

	const syncWarmupLive = async (force = false) => {
		try {
			const cid = data?.characterId || 0;
			const snap = await fetchCharacterFullSnapshot(host7k, cid, "mania7k", force);
			if (snap?.warmup) {
				const liveGen = host?.state?.current?.()?.genetics || snap.genetics || null;
				const warmGenes = liveGen ? spExtractWarmGenes(liveGen) : (data?.warmProfile?.warmGenes || {});
				const staminaUpgrades = Number(snap.skills?.stamina?.upgrades ?? data?.skillDetails?.stamina?.upgrades ?? data?.warmProfile?.staminaUpgrades ?? 0);
				const shape = data?.warmProfile?.shape || spWarmShape(staminaUpgrades, warmGenes);
				const nextWarmup = { ...snap.warmup };
				if (nextWarmup.live && !(nextWarmup.minutes > 0) && nextWarmup.bar > 0) {
					nextWarmup.minutes = shape.minutesAtBar(nextWarmup.bar);
				}
				const barChanged = !liveWarmup || Math.abs((liveWarmup.bar ?? -1) - (nextWarmup.bar ?? -1)) >= 0.004;
				liveWarmup = nextWarmup;
				// Do NOT shallow-clone `data` on routine play-start warmup polls — preserves all heavy useMemo caches while panel is open!
				if (data && force) {
					data = {
						...data,
						liveProfile: snap,
						warmup: nextWarmup,
						warmProfile: { staminaUpgrades, warmGenes, shape },
					};
				}
				if (open && (force || barChanged)) render();
			}
		} catch {
			// ignore when offline
		}
	};

	const toggle = () => {
		open = !open;
		if (open && !guideAutoShown) {
			showGuide = true;
		}
		render();
		if (open && (!data || dirty)) refreshNow({ manual: !data });
		else if (open) syncWarmupLive(false);
	};

	onHudMetaResolved = () => {
		if (anyHudActive()) render();
	};

	let lastPlayKey = "";
	let lastSpeedGateKey = "";
	let activeStrainRec = null;
	try {
		const checkState = () => {
			const st = host?.state?.current?.();
			const isClient7k = detectHostLiveRuleset() === "mania7k";
			// Instant zero-lag Speed upgrade / prestige watcher (handles both Array & Object host.state.skills!)
			const spSt = spReadLiveStateSkillsMap(host).get("speed");
			if (isClient7k && spSt && (typeof spSt.upgrades === "number" || typeof spSt.prestige === "number")) {
				const sKey = `${Math.round(Number(spSt.prestige || 0))}:${Math.round(Number(spSt.upgrades || 0))}`;
				if (lastSpeedGateKey && sKey !== lastSpeedGateKey) {
					charApiCache.at = 0; // bust 30s cache immediately on upgrade/prestige
					if (open) {
						if (refreshTimer) clearTimeout(refreshTimer);
						refreshTimer = setTimeout(() => { refreshNow({ manual: false, forceProfile: true }); }, 250);
					} else {
						dirty = true;
					}
				}
				lastSpeedGateKey = sKey;
			}
			// Update lightweight liveWarmup WITHOUT cloning `data` (keeps React.useMemo intact & zero lag!)
			const pl = st?.play;
			const pKey = pl ? `${pl.beatmapId}:${pl.startedAt}:${pl.endsAt}` : "";
			if (pKey !== lastPlayKey) {
				const isNewPlayStart = Boolean(pKey);
				lastPlayKey = pKey;
				if (isNewPlayStart && isClient7k && data) {
					const curW = liveWarmup?.live ? liveWarmup : data.warmup;
					if (curW?.live && Number.isFinite(curW.minutes) && data.characterId > 0) {
						activeStrainRec = {
							play: { beatmapId: pl.beatmapId, rate: pl.rate, mods: pl.mods, startedAt: pl.startedAt, endsAt: pl.endsAt },
							startMin: Number(curW.minutes),
							charId: data.characterId,
							band: spPhysicalBandKey(data.skillDetails),
						};
					}
					if (open) syncWarmupLive(false);
				}
			}
			const res = st?.result;
			if (!res) return;
			const key = `${res.beatmapId}:${res.endedAt}`;
			if (key !== lastResultKey) {
				lastResultKey = key;
				touchClock();
				if (!isClient7k) return;
				// Self-learn real per-map physical strainShare once play settles (Credit: @/OxalicAcid)
				if (activeStrainRec && activeStrainRec.play?.beatmapId === res.beatmapId && data?.warmProfile?.shape) {
					const recCopy = activeStrainRec;
					activeStrainRec = null;
					setTimeout(async () => {
						try {
							const wSnap = await fetchLiveWarmupSnapshot(true);
							if (wSnap?.live && data?.skillDetails) {
								spLearnLivePlayStrain(recCopy, wSnap, data.characterId, data.skillDetails, data.warmProfile.shape, data.warmProfile.warmGenes);
							}
						} catch { /* ignore */ }
					}, 1200);
				}
				const resGrade = String(res.grade || "").toUpperCase();
				const isFail = res.passed === false || resGrade === "F" || resGrade === "FAIL";
				bgFailStreak = isFail ? (bgFailStreak + 1) : 0;
				if (refreshCfg.onPlayEnd) {
					if (!open && !anyHudActive()) {
						dirty = true;
						if (refreshCfg.sentinelEnabled) {
							const hitFailAlert = refreshCfg.sentinelFailStreak !== false && bgFailStreak >= 3;
							const duePeriodicSentinel = Date.now() - lastBgSentinelSyncAt >= 180000;
							if (hitFailAlert || duePeriodicSentinel) {
								lastBgSentinelSyncAt = Date.now();
								if (refreshTimer) clearTimeout(refreshTimer);
								refreshTimer = setTimeout(() => {
									refreshNow({ manual: false, forceProfile: false });
								}, 1800);
							}
						}
					} else {
						if (refreshTimer) clearTimeout(refreshTimer);
						refreshTimer = setTimeout(() => {
							refreshNow({ manual: false, forceProfile: open });
						}, 1800);
					}
				}
			}
		};
		if (typeof host?.state?.watch === "function") {
			unwatchState = host.state.watch(checkState);
		}
		if (typeof host?.ruleset?.watch === "function") {
			unwatchRuleset = host.ruleset.watch((rs) => {
				const nextLive = typeof rs === "string" && rs ? rs : "mania7k";
				if (nextLive !== clientLiveRuleset) {
					clientLiveRuleset = nextLive;
					if (open || anyHudActive()) render();
				}
			});
		}
		checkState();
	} catch {
		// watch optional
	}

	const onKey = (e) => {
		const hit =
			(e.code === HOTKEY.code || (e.key || "").toLowerCase() === HOTKEY.key) &&
			e.ctrlKey === HOTKEY.ctrl &&
			e.shiftKey === HOTKEY.shift &&
			!e.altKey &&
			!e.metaKey;
		if (hit && !e.repeat) {
			e.preventDefault();
			e.stopImmediatePropagation();
			toggle();
		} else if (open && e.key === "Escape") {
			e.preventDefault();
			e.stopImmediatePropagation();
			toggle();
		}
	};
	const onBeforeUnload = () => touchClock();
	const onVisChange = () => {
		if (document.visibilityState === "hidden") touchClock();
	};
	window.addEventListener("keydown", onKey, true);
	window.addEventListener("beforeunload", onBeforeUnload);
	window.addEventListener("pagehide", onBeforeUnload);
	document.addEventListener("visibilitychange", onVisChange);

	heartbeatHandle = setInterval(touchClock, 20000);
	if (hasOfflineWindow) {
		// Re-check after async server score_sync finishes on cold boot (auto-cancelled once plays > 0)
		bootSyncTimers.push(setTimeout(() => refreshNow({ manual: true }), 4500));
		bootSyncTimers.push(setTimeout(() => refreshNow({ manual: true }), 11000));
	}

	restartTimers();
	render();
	// Hydrate dedicated IndexedDB .osu physics cache on startup, then kick off non-blocking background builder!
	loadChartCacheFromIdb().then(() => {
		chartUiVersion = chartCacheVersion;
		if (open) render();
		chartBuildTimer = setTimeout(async () => {
			try {
				await scanDesktopLibrary(7, false);
				startChartBuild();
			} catch {
				// ignore
			}
		}, 3500);
	});
	if (hasOfflineWindow) refreshNow({ manual: true });
	else if (anyHudActive() || refreshCfg?.sentinelEnabled) {
		bootSyncTimers.push(setTimeout(() => refreshNow({ manual: false }), 2400));
	} else dirty = true;
	console.log(`[SkillPilot] v3.0.0 ready — 7K Mania Exclusive · CHRONO-7 Flight Deck UI (${ACTIVE_CACHE_CAP_MB}MB .osu Cache)`);

	session = {
		dispose() {
			touchClock();
			onHudMetaResolved = null;
			chartBuildAborted = true;
			if (chartBuildTimer) clearTimeout(chartBuildTimer);
			if (refreshTimer) clearTimeout(refreshTimer);
			if (intervalHandle) clearInterval(intervalHandle);
			if (mapWatchHandle) clearInterval(mapWatchHandle);
			if (heartbeatHandle) clearInterval(heartbeatHandle);
			for (const t of bootSyncTimers) clearTimeout(t);
			bootSyncTimers = [];
			if (typeof unwatchState === "function") { try { unwatchState(); } catch {} }
			if (typeof unwatchRuleset === "function") { try { unwatchRuleset(); } catch {} }
			window.removeEventListener("keydown", onKey, true);
			window.removeEventListener("beforeunload", onBeforeUnload);
			window.removeEventListener("pagehide", onBeforeUnload);
			document.removeEventListener("visibilitychange", onVisChange);
			try { root.unmount(); } catch {}
			overlay.dispose();
		},
	};
};

export const unmount = () => {
	session?.dispose();
	session = undefined;
};
