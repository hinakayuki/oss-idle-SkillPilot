# SkillPilot One-Click Installer & Updater for oss!idle (Windows)
# Usage:
#   Stable:     irm https://raw.githubusercontent.com/hinakayuki/oss-idle-SkillPilot/main/scripts/install.ps1 | iex
#   Pre-release: & ([scriptblock]::Create((irm https://raw.githubusercontent.com/hinakayuki/oss-idle-SkillPilot/main/scripts/install.ps1))) -Channel prerelease
[CmdletBinding()]
param(
	[ValidateSet("stable", "prerelease")]
	[string]$Channel = "stable",
	[string]$AddonsDir = "",
	[switch]$ResetPath,
	[switch]$DryRun
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Repo = "hinakayuki/oss-idle-SkillPilot"
$StateDir = Join-Path $env:LOCALAPPDATA "SkillPilot"
$PathCacheFile = Join-Path $StateDir "addons_path.txt"

function Write-Step([string]$Msg, [string]$Color = "Cyan") {
	Write-Host "[SkillPilot] $Msg" -ForegroundColor $Color
}

function Resolve-AddonsFromBase([string]$BaseDir) {
	if (-not $BaseDir -or -not (Test-Path $BaseDir)) { return $null }
	$norm = $BaseDir.TrimEnd('\', '/')
	if ((Split-Path -Leaf $norm) -ieq "SkillPilot") {
		$parent = Split-Path -Parent $norm
		if ((Split-Path -Leaf $parent) -ieq "addons") { return $parent }
	}
	if ((Split-Path -Leaf $norm) -ieq "addons") { return $norm }
	$direct = Join-Path $norm "addons"
	if (Test-Path $direct) { return $direct }
	$desk = Join-Path $norm "@oss-idledesktop\addons"
	if (Test-Path $desk) { return $desk }
	return $null
}

function Find-OssIdleAddonsDir {
	# 1. Explicit param
	if ($AddonsDir) {
		$r = Resolve-AddonsFromBase $AddonsDir
		if ($r) { return $r }
		if (Test-Path $AddonsDir) { return $AddonsDir }
	}

	# 2. Cached path from previous run
	if (-not $ResetPath -and (Test-Path $PathCacheFile)) {
		$cached = (Get-Content -Path $PathCacheFile -Raw -ErrorAction SilentlyContinue).Trim()
		$r = Resolve-AddonsFromBase $cached
		if ($r) { return $r }
	}

	# 3. Running oss!idle desktop process
	try {
		$procs = Get-Process -ErrorAction SilentlyContinue | Where-Object {
			$_.ProcessName -match "oss.?idle" -or ($_.MainWindowTitle -and $_.MainWindowTitle -match "oss!idle")
		}
		foreach ($p in $procs) {
			$exePath = $null
			try { $exePath = $p.Path } catch {}
			if ($exePath) {
				$dir = Split-Path -Parent $exePath
				$r = Resolve-AddonsFromBase $dir
				if ($r) { return $r }
			}
		}
	} catch {}

	# 4. Common installation directories
	$candidates = @(
		(Join-Path $env:LOCALAPPDATA "Programs\oss-idle"),
		(Join-Path $env:LOCALAPPDATA "Programs\@oss-idledesktop"),
		(Join-Path $env:LOCALAPPDATA "oss-idle"),
		(Join-Path $env:APPDATA "oss-idle")
	)
	foreach ($c in $candidates) {
		$r = Resolve-AddonsFromBase $c
		if ($r) { return $r }
	}

	# 5. Desktop / Start Menu shortcuts (.lnk)
	try {
		$shell = New-Object -ComObject WScript.Shell
		$lnkDirs = @(
			[Environment]::GetFolderPath("Desktop"),
			(Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs")
		)
		foreach ($ld in $lnkDirs) {
			if (-not (Test-Path $ld)) { continue }
			$lnks = Get-ChildItem -Path $ld -Filter "*oss*idle*.lnk" -Recurse -ErrorAction SilentlyContinue
			foreach ($lnk in $lnks) {
				$target = $shell.CreateShortcut($lnk.FullName).TargetPath
				if ($target) {
					$r = Resolve-AddonsFromBase (Split-Path -Parent $target)
					if ($r) { return $r }
				}
			}
		}
	} catch {}

	# 6. Native Windows FolderBrowserDialog fallback
	Write-Step "未自动探测到 oss!idle 目录，请在弹窗中选择 oss!idle 安装目录或 addons 文件夹..." "Yellow"
	try {
		Add-Type -AssemblyName System.Windows.Forms
		$dlg = New-Object System.Windows.Forms.FolderBrowserDialog
		$dlg.Description = "请选择 oss!idle 游戏目录（或 addons 文件夹）"
		$dlg.ShowNewFolderButton = $true
		if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK -and $dlg.SelectedPath) {
			$picked = $dlg.SelectedPath
			$r = Resolve-AddonsFromBase $picked
			if ($r) { return $r }
			$newAddons = Join-Path $picked "addons"
			if (-not (Test-Path $newAddons)) { New-Item -ItemType Directory -Path $newAddons -Force | Out-Null }
			return $newAddons
		}
	} catch {}

	$manual = Read-Host "请输入 oss!idle 的 addons 文件夹路径（例如 E:\ossidle\@oss-idledesktop\addons）"
	if ($manual) {
		$r = Resolve-AddonsFromBase $manual
		if ($r) { return $r }
		if (Test-Path $manual) { return $manual }
	}
	throw "未能确定 oss!idle 的 addons 目录，安装已取消。"
}

function Get-InstalledVersion([string]$TargetDir) {
	$addonFile = Join-Path $TargetDir "addon.js"
	if (-not (Test-Path $addonFile)) { return $null }
	$headLines = Get-Content -Path $addonFile -TotalCount 5 -ErrorAction SilentlyContinue
	foreach ($ln in $headLines) {
		if ($ln -match 'SkillPilot\s+(\d+\.\d+\.\d+)') { return $Matches[1] }
	}
	return "unknown"
}

Write-Host ""
Write-Host "  =============================================" -ForegroundColor Cyan
Write-Host "   SkillPilot One-Click Installer / Updater" -ForegroundColor White
Write-Host "   Channel: $Channel  |  Repo: $Repo" -ForegroundColor DarkGray
Write-Host "  =============================================" -ForegroundColor Cyan
Write-Host ""

$resolvedAddons = Find-OssIdleAddonsDir
if (-not (Test-Path $StateDir)) { New-Item -ItemType Directory -Path $StateDir -Force | Out-Null }
Set-Content -Path $PathCacheFile -Value $resolvedAddons -Encoding UTF8

$targetDir = Join-Path $resolvedAddons "SkillPilot"
$curVer = Get-InstalledVersion $targetDir
Write-Step "游戏插件目录: $resolvedAddons" "Green"
Write-Step "当前已装版本: $(if ($curVer) { "v$curVer" } else { '未安装' })" "Gray"

Write-Step "正在查询 GitHub Releases ($Channel 通道)..."
$headers = @{ "User-Agent" = "SkillPilot-Updater/1.0"; "Accept" = "application/vnd.github+json" }
$rel = $null
if ($Channel -eq "stable") {
	try {
		$rel = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/latest" -Headers $headers -TimeoutSec 20
	} catch {
		$releases = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases?per_page=30" -Headers $headers -TimeoutSec 20
		$rel = $releases | Where-Object { -not $_.draft -and -not $_.prerelease } | Select-Object -First 1
	}
} else {
	$releases = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases?per_page=12" -Headers $headers -TimeoutSec 20
	$rel = $releases | Where-Object { -not $_.draft } | Select-Object -First 1
}
if (-not $rel) { throw "未在 $Channel 通道找到可用版本。" }

$tag = [string]$rel.tag_name
$isPre = [bool]$rel.prerelease
$zipAsset = $rel.assets | Where-Object { $_.name -eq "SkillPilot-$tag.zip" } | Select-Object -First 1
if (-not $zipAsset) { $zipAsset = $rel.assets | Where-Object { $_.name -eq "SkillPilot-latest.zip" } | Select-Object -First 1 }
if (-not $zipAsset) { throw "Release $tag 尚未完成 ZIP 产物构建，请等待约 1 分钟后重试。" }
$shaAsset = $rel.assets | Where-Object { $_.name -eq "SHA256SUMS.txt" } | Select-Object -First 1

Write-Step "远端最新版本: $tag $(if ($isPre) { '[Pre-release]' } else { '[Stable]' })" "Cyan"
if ($DryRun) {
	Write-Step "[DryRun] 校验完成：目标目录=$targetDir，将下载 $($zipAsset.name)（不执行实际写入）。" "Yellow"
	exit 0
}

$tmpRoot = Join-Path ([IO.Path]::GetTempPath()) ("skillpilot-upd-" + [Guid]::NewGuid().ToString("N").Substring(0, 8))
New-Item -ItemType Directory -Path $tmpRoot -Force | Out-Null
try {
	$zipPath = Join-Path $tmpRoot $zipAsset.name
	Write-Step "正在下载 $($zipAsset.name)..."
	Invoke-WebRequest -Uri $zipAsset.browser_download_url -OutFile $zipPath -Headers $headers -TimeoutSec 45

	if ($shaAsset) {
		$shaPath = Join-Path $tmpRoot "SHA256SUMS.txt"
		Invoke-WebRequest -Uri $shaAsset.browser_download_url -OutFile $shaPath -Headers $headers -TimeoutSec 20
		$expectedLine = Get-Content -Path $shaPath | Where-Object { $_ -match [regex]::Escape($zipAsset.name) } | Select-Object -First 1
		if ($expectedLine -and ($expectedLine -match '^([0-9a-fA-F]{64})\s+')) {
			$expectedHash = $Matches[1].ToLowerInvariant()
			$actualHash = (Get-FileHash -Path $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
			if ($actualHash -ne $expectedHash) {
				throw "SHA-256 校验失败！期望 $expectedHash，实际 $actualHash"
			}
			Write-Step "SHA-256 完整性校验通过 ($($actualHash.Substring(0, 12))...)" "Green"
		}
	}

	$extractDir = Join-Path $tmpRoot "extract"
	Expand-Archive -Path $zipPath -DestinationPath $extractDir -Force
	$srcFolder = Join-Path $extractDir "SkillPilot"
	if (-not (Test-Path (Join-Path $srcFolder "addon.js"))) {
		throw "压缩包结构异常：缺少 SkillPilot/addon.js"
	}

	if (-not (Test-Path $targetDir)) { New-Item -ItemType Directory -Path $targetDir -Force | Out-Null }
	Copy-Item -Path (Join-Path $srcFolder "*") -Destination $targetDir -Recurse -Force
	$newVer = Get-InstalledVersion $targetDir
	Write-Host ""
	Write-Step "更新完成！$(if ($curVer) { "v$curVer -> " } else { '' })v$newVer ($tag)" "Green"
	Write-Step "已安装至: $targetDir" "Green"
	Write-Step "请重启一次 oss!idle 客户端以加载最新插件（原有配置、备份与物理缓存均已保留）。" "Yellow"
} finally {
	Remove-Item -Path $tmpRoot -Recurse -Force -ErrorAction SilentlyContinue
}
