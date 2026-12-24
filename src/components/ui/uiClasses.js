/**
 * Class Tailwind dùng chung cho toàn app — NGUỒN DUY NHẤT cho kiểu nút, ô nhập, thẻ, badge.
 * Component (`Button`, `IconButton`, `Card`, `Badge`, `Input`…) đọc từ đây; chỗ nào buộc phải dùng
 * thẻ HTML thường (vd thư viện ngoài cấp sẵn `<button>`) thì gọi hàm ở đây thay vì tự viết class.
 * Quy ước: xem DESIGN.md → "Quy ước thành phần".
 */

/** Ghép class, bỏ giá trị rỗng / false. */
export function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900";

const BUTTON_BASE = cx(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold",
  "transition-all duration-150 ease-out motion-safe:hover:-translate-y-px motion-safe:active:translate-y-0 motion-safe:active:scale-[0.98]",
  "disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none",
  "[&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0",
  FOCUS_RING,
);

export const BUTTON_VARIANTS = Object.freeze({
  /** Một nút chính mỗi vùng — xanh thương hiệu, nền chuyển nhẹ, bóng cùng màu. */
  primary: cx(
    "bg-gradient-to-b from-brand-500 to-brand-600 text-white ring-1 ring-inset ring-white/15",
    "shadow-md shadow-brand-600/30 hover:from-brand-600 hover:to-brand-700 hover:shadow-lg hover:shadow-brand-600/35",
  ),
  /** Nút viền — mọi nút phụ; rê chuột thì nhuộm xanh nhạt. */
  secondary: cx(
    "border border-slate-300 bg-white text-slate-700 shadow-sm",
    "hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700",
    "dark:border-slate-600 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:border-brand-500/50 dark:hover:bg-brand-500/15 dark:hover:text-brand-200",
  ),
  /** Lưu / hoàn tất có ý nghĩa "thành công" (vd duyệt, xác nhận chấm công). */
  success: cx(
    "bg-gradient-to-b from-emerald-500 to-emerald-600 text-white ring-1 ring-inset ring-white/15",
    "shadow-md shadow-emerald-600/30 hover:from-emerald-600 hover:to-emerald-700 hover:shadow-lg hover:shadow-emerald-600/35",
    "focus-visible:ring-emerald-500",
  ),
  /** Xác nhận xoá — chỉ trong hộp xác nhận. */
  danger: cx(
    "bg-gradient-to-b from-red-500 to-red-600 text-white ring-1 ring-inset ring-white/15",
    "shadow-md shadow-red-600/30 hover:from-red-600 hover:to-red-700 hover:shadow-lg hover:shadow-red-600/35",
    "focus-visible:ring-red-500",
  ),
  /** Xoá / gỡ ngay trên trang hoặc trong bảng (chưa phải bước xác nhận) — viền đỏ nhạt. */
  dangerSoft: cx(
    "border border-red-200 bg-white text-red-600 shadow-sm hover:border-red-300 hover:bg-red-50",
    "dark:border-red-500/40 dark:bg-slate-800/60 dark:text-red-300 dark:hover:bg-red-500/15",
    "focus-visible:ring-red-500",
  ),
  /** Nút trơn trên thanh công cụ / trong thẻ. */
  ghost:
    "text-slate-600 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-300 dark:hover:bg-brand-500/15 dark:hover:text-brand-200",
});

export const BUTTON_SIZES = Object.freeze({
  /** Mặc định — cao 40px. */
  md: "h-10 px-4 text-sm",
  /** Thanh công cụ dày đặc, trong bảng — cao 32px. */
  sm: "h-8 px-3 text-sm",
});

/**
 * @param {{ variant?: keyof typeof BUTTON_VARIANTS, size?: keyof typeof BUTTON_SIZES, block?: boolean, className?: string }} [options]
 */
export function buttonClass({
  variant = "secondary",
  size = "md",
  block = false,
  className = "",
} = {}) {
  return cx(
    BUTTON_BASE,
    BUTTON_VARIANTS[variant] ?? BUTTON_VARIANTS.secondary,
    BUTTON_SIZES[size] ?? BUTTON_SIZES.md,
    block && "w-full",
    className,
  );
}

const ICON_BUTTON_TONES = Object.freeze({
  neutral:
    "text-slate-500 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-400 dark:hover:bg-brand-500/15 dark:hover:text-brand-200",
  danger:
    "text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-500/15 dark:hover:text-red-400",
  /** Trên nền đậm (đầu popup `emphasis="solid"`). */
  onDark:
    "text-white/80 hover:bg-white/15 hover:text-white focus-visible:ring-white focus-visible:ring-offset-0",
});

const ICON_BUTTON_SIZES = Object.freeze({
  /** 32px — sửa / xoá trong bảng, đóng modal. */
  md: "h-8 w-8",
  /** 40px — đứng cạnh nút 40px trên thanh công cụ. */
  lg: "h-10 w-10",
});

/**
 * @param {{ tone?: keyof typeof ICON_BUTTON_TONES, size?: keyof typeof ICON_BUTTON_SIZES, className?: string }} [options]
 */
export function iconButtonClass({
  tone = "neutral",
  size = "md",
  className = "",
} = {}) {
  return cx(
    "inline-flex shrink-0 items-center justify-center rounded-lg transition-colors duration-150 motion-safe:active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:h-4 [&_svg]:w-4",
    FOCUS_RING,
    ICON_BUTTON_TONES[tone] ?? ICON_BUTTON_TONES.neutral,
    ICON_BUTTON_SIZES[size] ?? ICON_BUTTON_SIZES.md,
    className,
  );
}

/** Phần nhìn chung của ô nhập (không gồm cao / rộng / padding). */
export const fieldBaseClass =
  "rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 aria-[invalid=true]:border-red-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:disabled:bg-slate-800";

const FIELD_SIZES = Object.freeze({
  /** 40px — form, thanh lọc của trang. */
  md: "h-10 px-3 text-sm",
  /** 32px, chữ 12px — thanh công cụ dày đặc, trong bảng, popup bảng chấm công. */
  sm: "h-8 px-2.5 text-xs",
});

/**
 * Ô nhập / ô chọn. `inline: true` thì không kéo rộng hết dòng (tự đặt `w-*` / `min-w-*` qua className).
 * Không ghép thêm `h-*` / `w-full` vào kết quả — đổi `size` / `inline` thay vì ghi đè.
 *
 * @param {{ size?: keyof typeof FIELD_SIZES, inline?: boolean, className?: string }} [options]
 */
export function fieldClass({
  size = "md",
  inline = false,
  className = "",
} = {}) {
  return cx(
    FIELD_SIZES[size] ?? FIELD_SIZES.md,
    !inline && "w-full",
    fieldBaseClass,
    className,
  );
}

/** Ô nhập, ô chọn — cao 40px, rộng hết dòng. */
export const inputClass = fieldClass();

/** Ô nhập / ô chọn cỡ nhỏ (32px) rộng hết dòng. */
export const inputSmClass = fieldClass({ size: "sm" });

/** Ô nhiều dòng. Cần cao hơn thì `cx("min-h-[…] w-full px-3 py-2 text-sm", fieldBaseClass)`. */
export const textareaClass = cx(
  "min-h-[5.5rem] w-full px-3 py-2 text-sm",
  fieldBaseClass,
);

export const labelClass =
  "mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300";

/** Nhãn nhỏ (12px, sát ô) — thanh lọc, form dày đặc. */
export const labelSmClass =
  "mb-0.5 block text-xs font-medium text-slate-600 dark:text-slate-300";

export const hintClass = "mt-1 text-xs text-slate-500 dark:text-slate-400";

export const errorTextClass = "mt-1 text-xs text-red-600 dark:text-red-400";

/** Đầu trang — tiêu đề h1 24px và dòng mô tả. Dùng qua `PageHeader`; trang có khung đầu riêng thì gắn class này cho h1 / p. */
export const pageTitleClass =
  "text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100";

/** Đầu trang gọn của trang bảng dày đặc (điểm danh, giờ công) — 18px. */
export const pageTitleCompactClass =
  "text-[15px] font-semibold leading-snug tracking-tight text-slate-900 md:text-lg dark:text-slate-50";

export const pageSubtitleClass =
  "mt-1 text-sm text-slate-500 dark:text-slate-400";

/** Thẻ / khối — bo 12px, viền 1px, không bóng. */
export const cardClass =
  "rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900";

const BADGE_TONES = Object.freeze({
  neutral: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  brand: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200",
  success:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  warning:
    "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  danger: "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300",
});

/** @param {keyof typeof BADGE_TONES} [tone] */
export function badgeClass(tone = "neutral", className = "") {
  return cx(
    "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium [&_svg]:h-3.5 [&_svg]:w-3.5",
    BADGE_TONES[tone] ?? BADGE_TONES.neutral,
    className,
  );
}

/* ── Popup / modal ─────────────────────────────────────────────────────────
 * Khung chung cho UnifiedModal và mọi popup tự dựng (`fixed inset-0`).
 * Màu theo loại chỉ ở thanh mép trên, đầu popup nhuộm nhạt và ô icon. */

/** Nền tối phủ màn hình. Thêm `style={{ zIndex }}`. */
/** Phần nhìn của nền tối — dùng riêng khi bố cục nền tối do CSS của tính năng lo. */
export const modalScrimClass =
  "bg-slate-900/55 backdrop-blur-sm motion-safe:animate-backdropIn";

export const modalBackdropClass = cx(
  "fixed inset-0 flex items-center justify-center p-3 sm:p-4",
  modalScrimClass,
);

/** Khung popup — bo 16px, bóng nổi, bật lên khi mở. Thêm `max-w-*`. */
/** Phần nhìn của khung popup — dùng riêng khi kích thước / bố cục do CSS của tính năng lo. */
export const modalSurfaceClass =
  "rounded-2xl bg-white shadow-2xl shadow-slate-900/25 ring-1 ring-slate-900/5 motion-safe:animate-popIn dark:bg-slate-900 dark:ring-white/10";

export const modalPanelClass = cx(
  "relative flex max-h-[90vh] w-full flex-col overflow-hidden",
  modalSurfaceClass,
);

/**
 * Khung popup có chiều cao riêng: `modalPanel("max-w-md max-h-[80vh]")` — bỏ `max-h` mặc định
 * khi className tự đặt `max-h-*` để hai class không giành nhau.
 */
export function modalPanel(className = "") {
  const base = /(^|\s)max-h-/.test(className)
    ? modalPanelClass.replace("max-h-[90vh] ", "")
    : modalPanelClass;
  return cx(base, className);
}

/** Chân popup — chứa nút. */
export const modalFooterClass =
  "flex flex-wrap items-center justify-end gap-2 border-t border-slate-200/80 bg-slate-50/80 px-5 py-3.5 dark:border-slate-700/80 dark:bg-slate-800/40";

export const MODAL_TONES = Object.freeze({
  info: {
    bar: "from-brand-500 to-sky-400",
    head: "from-brand-50 dark:from-brand-500/15",
    chip: "from-brand-500 to-brand-700 shadow-brand-600/30",
  },
  success: {
    bar: "from-emerald-500 to-teal-400",
    head: "from-emerald-50 dark:from-emerald-500/15",
    chip: "from-emerald-500 to-emerald-700 shadow-emerald-600/30",
  },
  warning: {
    bar: "from-amber-500 to-orange-400",
    head: "from-amber-50 dark:from-amber-500/15",
    chip: "from-amber-400 to-orange-500 shadow-amber-500/30",
  },
  danger: {
    bar: "from-red-500 to-rose-400",
    head: "from-red-50 dark:from-red-500/15",
    chip: "from-red-500 to-red-700 shadow-red-600/30",
  },
  /** Nghiệp vụ điểm danh / ngày nghỉ (đã quen màu tím). */
  violet: {
    bar: "from-violet-500 to-fuchsia-400",
    head: "from-violet-50 dark:from-violet-500/15",
    chip: "from-violet-500 to-violet-700 shadow-violet-600/30",
  },
});

/** Thanh màu mép trên popup. */
export function modalAccentBarClass(tone = "info") {
  return cx(
    "h-1 w-full shrink-0 bg-gradient-to-r",
    (MODAL_TONES[tone] ?? MODAL_TONES.info).bar,
  );
}

/** Nền nhuộm nhạt của đầu popup (ghép thêm padding / viền dưới). */
export function modalHeadTintClass(tone = "info") {
  return cx(
    "bg-gradient-to-b to-transparent",
    (MODAL_TONES[tone] ?? MODAL_TONES.info).head,
  );
}

/** Ô icon đầu popup — nền màu đậm, chữ / icon trắng. Ghép thêm cỡ (`h-10 w-10`). */
export function modalIconChipClass(tone = "info") {
  return cx(
    "inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md ring-1 ring-inset ring-white/20",
    (MODAL_TONES[tone] ?? MODAL_TONES.info).chip,
  );
}
