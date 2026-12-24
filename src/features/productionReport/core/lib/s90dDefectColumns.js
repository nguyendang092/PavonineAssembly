/** Công đoạn cố định trên báo cáo S90D (theo mẫu Excel). */
export const S90D_PROCESSES = Object.freeze([
  "PRESS",
  "HAIRLINE",
  "ANODIZING",
  "ASSEMBLY",
]);

/** Cột lỗi chi tiết — nhãn song ngữ theo mẫu Excel mới nhất. */
export const S90D_DEFECT_COLUMNS = Object.freeze([
  {
    key: "rawMaterial",
    ko: "원자재 불량",
    vi: "Lỗi nguyên liệu",
    shortVi: "NL",
  },
  { key: "pressDefect", ko: "PRESS 불량", vi: "Lỗi dập", shortVi: "Dập" },
  { key: "burr", ko: "칩눌림 불량", vi: "Lỗi ấn Bavia", shortVi: "Bavia" },
  { key: "scratch", ko: "스크 러치", vi: "Trầy, xước", shortVi: "Trầy" },
  { key: "dent", ko: "찍힘", vi: "Cấn", shortVi: "Cấn" },
  { key: "breakage", ko: "파손 불량", vi: "Lỗi gãy", shortVi: "Gãy" },
  { key: "bendWarp", ko: "휨 불량", vi: "Lỗi cong, vênh", shortVi: "Cong" },
  { key: "hole", ko: "홀 불량", vi: "Lỗi hole", shortVi: "Hole" },
  { key: "sanding", ko: "사상 불량", vi: "Lỗi chà", shortVi: "Chà" },
  { key: "stain", ko: "얼룩 불량", vi: "Lỗi loang màu", shortVi: "Loang" },
  { key: "gap", ko: "GAP 불량", vi: "Lỗi GAP", shortVi: "GAP" },
  { key: "corrosion", ko: "부식", vi: "Ăn mòn", shortVi: "Mòn" },
  { key: "color", ko: "컬러 불량", vi: "Lỗi sai màu", shortVi: "Sai màu" },
  { key: "paintPeel", ko: "박리", vi: "Lỗi tróc sơn", shortVi: "Tróc sơn" },
  { key: "whiteSpot", ko: "백점 불량", vi: "Lỗi chấm trắng", shortVi: "Chấm" },
  {
    key: "assemblyDefect",
    ko: "조립 불량",
    vi: "Lỗi Lắp ráp",
    shortVi: "L ráp",
  },
  { key: "bending", ko: "벤딩불량", vi: "Lỗi bending", shortVi: "Bend" },
  {
    key: "hairlineDefect",
    ko: "헤어라인 불량",
    vi: "Lỗi Hairline",
    shortVi: "Hair",
  },
  // Thêm 12/2026 — đặt cuối danh sách để Excel cũ (đọc theo vị trí / tiêu đề) vẫn nhập đúng.
  {
    key: "settingDefect",
    ko: "세팅 불량",
    vi: "Lỗi setting",
    shortVi: "Setting",
  },
  { key: "machineDefect", ko: "설비 불량", vi: "Lỗi máy", shortVi: "Máy" },
  {
    key: "diaSurface",
    ko: "DIA 표면 불량",
    vi: "Lỗi bề mặt DIA",
    shortVi: "Bề mặt DIA",
  },
]);

const DEFECT_KEYS = Object.freeze(S90D_DEFECT_COLUMNS.map(({ key }) => key));
const EMPTY_DEFECT_COUNTS = Object.freeze(
  Object.fromEntries(DEFECT_KEYS.map((key) => [key, 0])),
);

/** Bản sao mới mỗi lần gọi (người gọi được phép sửa). */
export function createEmptyDefectCounts() {
  return { ...EMPTY_DEFECT_COUNTS };
}

/** Số nguyên ≥ 0 từ số / chuỗi có dấu phẩy nghìn; giá trị không hợp lệ → 0. */
export function parseNonNegativeInt(value) {
  // Đường nhanh cho số (dữ liệu Firebase phần lớn là number) — cùng kết quả với nhánh chuỗi.
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
  }
  const n = Number(String(value ?? "").replace(/,/g, ""));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

/** Gộp cột cũ `tape` (lỗi nhuộm) vào `stain` (lỗi loang màu). */
export function normalizeDefectCounts(raw) {
  const counts = createEmptyDefectCounts();
  if (!raw || typeof raw !== "object") return counts;

  for (const key of DEFECT_KEYS) {
    counts[key] = parseNonNegativeInt(raw[key]);
  }
  counts.stain += parseNonNegativeInt(raw.tape);
  return counts;
}

/**
 * Cộng số lỗi thô (chưa chuẩn hoá) vào `target` — cùng kết quả với
 * `target[key] += normalizeDefectCounts(raw)[key]` nhưng không tạo object trung gian.
 */
export function addRawDefectCountsInto(target, raw) {
  if (!raw || typeof raw !== "object") return target;
  for (const key of DEFECT_KEYS) {
    target[key] += parseNonNegativeInt(raw[key]);
  }
  target.stain += parseNonNegativeInt(raw.tape);
  return target;
}

export function normalizeS90dProcess(workplaceName) {
  const upper = String(workplaceName ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
  if (upper.includes("PRESS") || upper.includes("FRÉ") || upper === "프레스") {
    return "PRESS";
  }
  if (upper === "GE") return "GE";
  if (upper === "MC" || upper.includes("MACHINING")) {
    return "MC";
  }
  if (upper.includes("HAIRLINE") || upper.includes("HAIR LINE")) {
    return "HAIRLINE";
  }
  if (upper.includes("ANODIZ")) return "ANODIZING";
  if (upper.includes("ASSEMBLY") || upper.includes("조립")) return "ASSEMBLY";
  if (S90D_PROCESSES.includes(upper)) return upper;
  return null;
}

export function sumDefectCounts(defects) {
  let sum = 0;
  for (const key of DEFECT_KEYS) sum += defects[key] ?? 0;
  return sum;
}
