param(
	[ValidateSet("to-game", "from-game")]
	[string]$Direction = "to-game",
	[string]$GameAddonDir = "E:\osusus\ossidle\@oss-idledesktop\addons\SkillPilot",
	[switch]$SkipVerify
)

$ErrorActionPreference = "Stop"
$RepoDir = Split-Path -Parent $PSScriptRoot

if (-not (Test-Path $GameAddonDir)) {
	if ($Direction -eq "to-game") {
		New-Item -ItemType Directory -Force -Path $GameAddonDir | Out-Null
	} else {
		throw "Game addon directory not found: $GameAddonDir"
	}
}

$Files = @("addon.js", "README.md", ".oss-idle.json")

if ($Direction -eq "to-game") {
	if (-not $SkipVerify) {
		node (Join-Path $RepoDir "scripts\verify.mjs")
		if ($LASTEXITCODE -ne 0) { throw "verify.mjs failed; aborting sync to game." }
	}
	foreach ($f in $Files) {
		$src = Join-Path $RepoDir $f
		if (Test-Path $src) {
			Copy-Item $src (Join-Path $GameAddonDir $f) -Force
			Write-Host "[to-game] Synced $f -> $GameAddonDir"
		}
	}
} else {
	foreach ($f in $Files) {
		$src = Join-Path $GameAddonDir $f
		if (Test-Path $src) {
			Copy-Item $src (Join-Path $RepoDir $f) -Force
			Write-Host "[from-game] Synced $f -> $RepoDir"
		}
	}
	if (-not $SkipVerify) {
		node (Join-Path $RepoDir "scripts\verify.mjs")
		if ($LASTEXITCODE -ne 0) { throw "verify.mjs failed on pulled files." }
	}
}

Write-Host "[sync-game] Done ($Direction)."
