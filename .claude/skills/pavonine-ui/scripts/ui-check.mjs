#!/usr/bin/env node
/**
 * Kiểm nhanh quy ước giao diện Pavonine trên các file vừa sửa.
 *
 *   node .claude/skills/pavonine-ui/scripts/ui-check.mjs            # file đang thay đổi (git)
 *   node .claude/skills/pavonine-ui/scripts/ui-check.mjs src/a.jsx  # file chỉ định
 *   node .claude/skills/pavonine-ui/scripts/ui-check.mjs --all      # cả src/
 *
 * Mặc định chỉ soi DÒNG VỪA THÊM (git diff so với HEAD + file mới) — code cũ không bị bắt lỗi.
 * `--all` soi toàn bộ dòng của cả src/ (để xem nợ cũ), mọi phát hiện chỉ là cảnh báo.
 *
 * LỖI (exit 1): khoá dịch vừa thêm thiếu ở vi.js hoặc ko.js, dùng window.alert/confirm/prompt.
 * CẢNH BÁO: mã màu cứng trong JSX, spinner tự dựng, emoji, IN HOA + giãn chữ, gradient,
 *           icon ngoài bộ Lucide. Cảnh báo không chặn, nhưng phải có lý do nếu giữ.
 */
import { execSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = resolve(process.cwd());
const args = process.argv.slice(2);

/** Vùng ngoại lệ đã duyệt trong DESIGN.md — không cảnh báo màu / gradient ở đây. */
const STYLE_EXCEPTIONS = [
  "src/components/ui/uiClasses.js",
  "src/features/home/",
  "src/features/attendance/stats/",
  "src/features/productionReport/",
  "src/components/ui/AssemblyLineScene.jsx",
  "src/components/ui/LoadingSpinner.jsx",
];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function changedFiles() {
  try {
    const out = execSync("git status --porcelain --untracked-files=all", {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return out
      .split("\n")
      .filter((l) => l && !l.startsWith(" D") && !l.startsWith("D "))
      .map((l) => l.slice(3).trim().replace(/^"|"$/g, ""))
      .map((l) => (l.includes(" -> ") ? l.split(" -> ")[1] : l));
  } catch {
    return [];
  }
}

const ALL = args.includes("--all");
const fileArgs = args.filter((a) => !a.startsWith("--"));

/** Số dòng vừa thêm của một file (null = soi cả file: file mới / không có git). */
function addedLines(file) {
  if (ALL || fileArgs.length) return null;
  try {
    const tracked = execSync(`git ls-files -- "${file}"`, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    if (!tracked) return null;
    const diff = execSync(`git diff -U0 HEAD -- "${file}"`, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const set = new Set();
    for (const m of diff.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
      const start = Number(m[1]);
      const count = m[2] == null ? 1 : Number(m[2]);
      for (let n = start; n < start + count; n += 1) set.add(n);
    }
    return set;
  } catch {
    return null;
  }
}

let files;
if (ALL) files = walk(join(root, "src"));
else if (fileArgs.length) files = fileArgs.map((a) => resolve(root, a));
else if (args.length) files = args.map((a) => resolve(root, a));
else files = changedFiles().map((f) => resolve(root, f));

files = files
  .filter((f) => existsSync(f) && /\.(jsx?|css)$/.test(f))
  .filter((f) => !/\.test\.jsx?$/.test(f))
  .filter((f) => !relative(root, f).replaceAll("\\", "/").startsWith("src/config/locales/"))
  .filter((f) => relative(root, f).replaceAll("\\", "/").startsWith("src/"));

const errors = [];
const warnings = [];

const RULES = [
  {
    level: "error",
    test: /\bwindow\.(alert|confirm|prompt)\(|(^|[^.\w])(alert|confirm)\(\s*["'`t]/,
    jsOnly: true,
    msg: "Không dùng alert/confirm của trình duyệt — thông báo dùng toast, xác nhận dùng UnifiedModal (variant danger).",
  },
  {
    level: "warn",
    test: /className="[^"]*\bbg-(brand|blue|sky|indigo|violet|emerald|green|teal)-[4-7]00\b[^"]*\bhover:bg-[^"]*\b(px-|py-|h-(8|9|10))|className="[^"]*\bborder-slate-300\b[^"]*\bbg-white\b[^"]*\bhover:bg-slate-50\b/,
    jsOnly: true,
    skipStyleExceptions: true,
    msg: "Nút / ô tự viết class — dùng <Button> / <IconButton> hoặc buttonClass() / inputClass từ components/ui/uiClasses.js.",
  },
  {
    level: "warn",
    test: /animate-spin/,
    jsOnly: true,
    skipStyleExceptions: true,
    msg: "Spinner tự dựng — dùng <LoadingSpinner size=\"xs\" /> trong nút, <LoadingBlock /> cho khối / trang.",
  },
  {
    level: "warn",
    test: /(className|style)=.*#[0-9a-fA-F]{3,8}\b|\[#[0-9a-fA-F]{3,8}\]/,
    jsOnly: true,
    skipStyleExceptions: true,
    msg: "Mã màu cứng — dùng token (--app-*, --brand-*, --ink-*) hoặc class brand/ink/slate. Màu gắn dữ liệu thì ghi vào DESIGN.md.",
  },
  {
    level: "warn",
    test: /bg-gradient-to-|linear-gradient\(|radial-gradient\(/,
    skipStyleExceptions: true,
    msg: "Gradient — mặc định Sắc Neutral, không gradient trừ vùng ngoại lệ trong DESIGN.md.",
  },
  {
    level: "warn",
    test: /\buppercase\b[^"'`]*\btracking-(wide|wider|widest)\b|\btracking-(wide|wider|widest)\b[^"'`]*\buppercase\b/,
    jsOnly: true,
    skipStyleExceptions: true,
    msg: "IN HOA + giãn chữ — nhãn dùng chữ thường câu (sentence case).",
  },
  {
    level: "warn",
    test: /from\s+["']react-icons\/(?!lu["'])[a-z0-9]+["']/,
    jsOnly: true,
    msg: "Icon ngoài bộ Lucide — dùng react-icons/lu cho đồng nhất.",
  },
  {
    level: "warn",
    test: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u,
    jsOnly: true,
    skipStyleExceptions: true,
    msg: "Emoji trong giao diện — dùng icon Lucide.",
  },
];

for (const file of files) {
  const rel = relative(root, file).replaceAll("\\", "/");
  const isJs = /\.jsx?$/.test(file);
  const inException = STYLE_EXCEPTIONS.some((p) => rel.startsWith(p));
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  const onlyLines = addedLines(file);
  lines.forEach((line, i) => {
    if (onlyLines && !onlyLines.has(i + 1)) return;
    const trimmed = line.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) return;
    for (const rule of RULES) {
      if (rule.jsOnly && !isJs) continue;
      if (rule.skipStyleExceptions && inException) continue;
      if (rule.test.test(line)) {
        (rule.level === "error" && !ALL ? errors : warnings).push(`${rel}:${i + 1}  ${rule.msg}`);
      }
    }
  });
}

/* Khoá dịch: vi.js và ko.js phải có cùng bộ khoá. */
function flatKeys(obj, prefix = "", out = new Set()) {
  for (const [k, v] of Object.entries(obj ?? {})) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) flatKeys(v, key, out);
    else out.add(key);
  }
  return out;
}

async function loadLocale(name) {
  const p = join(root, "src/config/locales", `${name}.js`);
  const mod = await import(pathToFileURL(p).href);
  return mod.default ?? mod[name] ?? mod;
}

let missing = { ko: [], vi: [] };
try {
  const [vi, ko] = await Promise.all([loadLocale("vi"), loadLocale("ko")]);
  const vk = flatKeys(vi);
  const kk = flatKeys(ko);
  missing.ko = [...vk].filter((k) => !kk.has(k));
  missing.vi = [...kk].filter((k) => !vk.has(k));
} catch (e) {
  warnings.push(`Không đọc được file locale để so khoá: ${e.message}`);
}
/* Tên khoá xuất hiện trên dòng vừa thêm của hai file locale → khoá mới của lượt này. */
function newLocaleLeafNames() {
  try {
    const diff = execSync("git diff -U0 HEAD -- src/config/locales/vi.js src/config/locales/ko.js", {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const names = new Set();
    for (const m of diff.matchAll(/^\+\s+["']?([A-Za-z0-9_]+)["']?\s*:/gm)) names.add(m[1]);
    return names;
  } catch {
    return new Set();
  }
}
const fresh = ALL ? new Set() : newLocaleLeafNames();
let oldDebt = 0;
for (const [k, side] of [
  ...missing.ko.map((k) => [k, "ko.js"]),
  ...missing.vi.map((k) => [k, "vi.js"]),
]) {
  const msg = `locales: khoá "${k}" thiếu trong ${side}`;
  if (fresh.has(k.split(".").pop())) errors.push(msg);
  else if (ALL) warnings.push(msg);
  else oldDebt += 1;
}

console.log(
  `ui-check: ${files.length} file giao diện được soi${ALL ? " (toàn bộ, chỉ cảnh báo)" : " (chỉ dòng vừa thêm)"}.`,
);
if (oldDebt) console.log(`(Nợ cũ: ${oldDebt} khoá dịch lệch giữa vi.js / ko.js — xem bằng --all.)`);
if (warnings.length) {
  console.log(`\nCẢNH BÁO (${warnings.length}):`);
  for (const w of warnings) console.log(`  - ${w}`);
}
if (errors.length) {
  console.log(`\nLỖI (${errors.length}):`);
  for (const e of errors) console.log(`  - ${e}`);
  process.exit(1);
}
console.log(warnings.length ? "\nKhông có lỗi chặn." : "Sạch.");
