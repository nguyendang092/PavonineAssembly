/**
 * Sao lưu toàn bộ Firebase Realtime Database ra backups/rtdb-YYYY-MM-DD_HHmm.json
 *   npm run backup:db
 * Cần Firebase CLI đã đăng nhập (`npx firebase-tools login`) bằng tài khoản có quyền trên project.
 * Thư mục backups/ nằm trong .gitignore — file chứa dữ liệu nhân sự, KHÔNG commit / chia sẻ.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";

const PROJECT_ID = "pavoassembly";
const pad = (n) => String(n).padStart(2, "0");
const now = new Date();
const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
const outFile = `backups/rtdb-${stamp}.json`;

mkdirSync("backups", { recursive: true });
const result = spawnSync(
  "npx",
  ["-y", "firebase-tools", "database:get", "/", "--project", PROJECT_ID, "--output", outFile],
  { stdio: "inherit", shell: process.platform === "win32" },
);

if (result.status !== 0) {
  console.error("Sao lưu thất bại. Đã đăng nhập Firebase CLI chưa? (npx firebase-tools login)");
  process.exit(result.status ?? 1);
}
console.log(`Đã sao lưu vào ${outFile}`);
