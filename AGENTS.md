# SkillPilot Workspace Rules

## 1. Upstream `oss!idle` Parity (Do Not "Fix" Upstream Quirks)
- `LocalMania` (embedded official `oss!idle` engine at top of `addon.js`) and `notePressure` intentionally mirror upstream `oss!idle` server/client behavior, including its 4K-inherited quirks on 7K:
  - `Stamina.analyze` checks columns `[0, 1, 2, 3]` only.
  - `Speed.weightedGroups` calls `hand(note.column)` with default `keyCount = 4`.
  - `Coordination.HELD_MULT` zeroes strain at `>= 4` simultaneous holds.
  - `Bot7k` `tireSkill` fatigues `coordination` rather than `release`.
- Never alter these behaviors unless upstream `oss!idle` itself updates them.

## 2. Skill Representation (`charSkills` Compatibility)
- Live runtime `passStats.charSkills` stores numeric Et-mapped levels (`{ [skill]: number }`), whereas unit tests or callers may pass skill detail objects (`{ [skill]: { level, xp, prestige, ... } }`).
- All readers and scalers (`simulateChartPass`, `evaluatePlaylistPassFail`, `buildOptimalSchedule`, etc.) must normalize via `spNumSkillLv(val, fallback)` so `number | object` inputs never produce `NaN`.

## 3. Product Guardrails & Verification
- Do not redesign the CHRONO-7 Flight Deck UI layout without explicit approval.
- In Peak AFK planning, never include `HR` maps unless `accuracy` is an active target skill.
- Every change must pass `node scripts/verify.mjs && node scripts/thermal.mjs` (zero `eval`/`new Function`/`document.cookie`/`dispatchEvent`) and sync to the local game directory via `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/sync-game.ps1 -Direction to-game`.
