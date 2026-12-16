import React from "react";

/**
 * Chân trang gọn cho ứng dụng nội bộ: tên công ty, MST, liên hệ — một dòng,
 * không chiếm chỗ của nội dung làm việc.
 */
const Footer = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="w-full border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 md:px-6">
      <div className="mx-auto flex max-w-screen-2xl flex-col gap-1.5 md:flex-row md:items-center md:justify-between">
        <span>
          © {year}{" "}
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Công ty TNHH Pavonine Vina
          </span>{" "}
          · MST 3502305184
        </span>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>KCN Mỹ Xuân B1 – Tiến Hùng, Phú Mỹ, TP.HCM</span>
          <a
            href="tel:+842546504369"
            className="inline-block py-1 hover:text-brand-600 dark:hover:text-brand-200"
          >
            02546 504 369
          </a>
          <a
            href="mailto:hr.pavonine@gmail.com"
            className="inline-block py-1 hover:text-brand-600 dark:hover:text-brand-200"
          >
            hr.pavonine@gmail.com
          </a>
        </span>
      </div>
    </footer>
  );
};

export default Footer;
