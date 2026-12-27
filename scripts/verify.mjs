import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const addonPath = path.join(root, "addon.js");

if (!fs.existsSync(addonPath)) {
	console.error("[verify] Missing addon.js at", addonPath);
	process.exit(1);
}

// 1. Node syntax check
execFileSync(process.execPath, ["--check", addonPath], { stdio: "inherit" });

const code = fs.readFileSync(addonPath, "utf8");

// 2. Extract & validate SemVer consistency
const headMatch = code.match(/^\/\/\s*SkillPilot\s+(\d+\.\d+\.\d+)/m);
if (!headMatch) {
	console.error("[verify] Failed to parse version from first-line header comment: // SkillPilot X.Y.Z");
	process.exit(1);
}
const version = headMatch[1];
const shortVer = version.split(".").slice(0, 2).join(".");

const guideVerMatch = code.match(/className:\s*"badge badge-new"\s*},\s*"v(\d+\.\d+\.\d+)"/);
if (!guideVerMatch) {
	console.error("[verify] Missing GuideModal version badge (`badge badge-new`)");
	process.exit(1);
}
if (guideVerMatch[1] !== version) {
	console.error(`[verify] Version mismatch: header=${version} vs GuideModal=v${guideVerMatch[1]}`);
	process.exit(1);
}

const logVerMatch = code.match(/\[SkillPilot\]\s+v(\d+\.\d+\.\d+)\s+ready/);
if (!logVerMatch) {
	console.error("[verify] Missing mount ready console.log version tag");
	process.exit(1);
}
if (logVerMatch[1] !== version) {
	console.error(`[verify] Version mismatch: header=${version} vs mount console.log=v${logVerMatch[1]}`);
	process.exit(1);
}

const constVerMatch = code.match(/const\s+SP_CURRENT_VERSION\s*=\s*"(\d+\.\d+\.\d+)"/);
if (!constVerMatch || constVerMatch[1] !== version) {
	console.error(`[verify] Version mismatch: header=${version} vs SP_CURRENT_VERSION=${constVerMatch?.[1] ?? "missing"}`);
	process.exit(1);
}

const pkgPath = path.join(root, "package.json");
if (fs.existsSync(pkgPath)) {
	const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
	if (pkg.version && pkg.version !== version) {
		console.error(`[verify] Version mismatch: header=${version} vs package.json=${pkg.version}`);
		process.exit(1);
	}
}

const readmePath = path.join(root, "README.md");
if (fs.existsSync(readmePath)) {
	const readme = fs.readFileSync(readmePath, "utf8");
	const badgeMatch = readme.match(/release-v(\d+\.\d+\.\d+)-/);
	if (badgeMatch && badgeMatch[1] !== version) {
		console.error(`[verify] Version mismatch: header=${version} vs README.md badge=v${badgeMatch[1]}`);
		process.exit(1);
	}
}

const railVerRe = new RegExp(`·\\s*${shortVer.replace(".", "\\.")}`);
if (!railVerRe.test(code)) {
	console.error(`[verify] Sidebar badge does not reflect minor version ${shortVer}`);
	process.exit(1);
}

// 3. Static safety gate aligned with oss!idle addonRules
const bannedPatterns = [
	{ name: "eval()", re: /\beval\s*\(/ },
	{ name: "new Function()", re: /\bnew\s+Function\s*\(/ },
	{ name: "document.cookie", re: /\bdocument\.cookie\b/ },
	{ name: "synthetic dispatchEvent", re: /\.dispatchEvent\s*\(/ },
];
for (const rule of bannedPatterns) {
	if (rule.re.test(code)) {
		console.error(`[verify] Safety violation detected: ${rule.name}`);
		process.exit(1);
	}
}

// 4. Required exports check
if (!/export\s+const\s+mount\s*=/.test(code) || !/export\s+const\s+unmount\s*=/.test(code)) {
	console.error("[verify] Missing required `export const mount` or `export const unmount`.");
	process.exit(1);
}

console.log(`[verify] PASS — SkillPilot v${version} (${(code.length / 1024).toFixed(1)} KB, syntax & safety checks OK)`);
