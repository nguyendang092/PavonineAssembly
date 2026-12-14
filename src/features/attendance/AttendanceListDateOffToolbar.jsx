import React, { memo } from "react";
import { createPortal } from "react-dom";
import { canManageAttendanceOffHolidayDays } from "@/config/authRoles";

function AttendanceListDateOffToolbar({
  user,
  userRole,
  selectedDate,
  setSelectedDate,
  isOffDay,
  isHolidayDay,
  isCompensatoryDay,
  dayOffToolbarButtonTitle,
  offHolidayDropdownOpen,
  setOffHolidayDropdownOpen,
  offHolidayDropdownRef,
  offHolidayDropdownAnchorRef,
  offHolidayDropdownPanelRef,
  offHolidayDropdownPlacement,
  navbarMobileMenuOpen,
  monthOffAndHoliday,
  monthOffDaysLoading,
  setOffDaysModalOpen,
  showDateInput = true,
  tl,
}) {
  const canManageOffDays = canManageAttendanceOffHolidayDays(user, userRole);

  const offDayTriggerLabel = tl(
    "dayOffHolidayDropdownTrigger",
    "Ngày OFF / LỄ / NGHỈ BÙ",
  );

  const dayStatusBadge = isHolidayDay ? (
    <span
      className="absolute -right-1 -top-1 flex h-3.5 min-w-[1.1rem] items-center justify-center rounded-full border border-amber-200 bg-amber-500 px-0.5 text-[8px] font-black leading-none text-white shadow-sm"
      title={tl("dayKindHolidayBadge", "Lễ")}
    >
      L
    </span>
  ) : isCompensatoryDay ? (
    <span
      className="absolute -right-1 -top-1 flex h-3.5 min-w-[1.1rem] items-center justify-center rounded-full border border-teal-200 bg-teal-600 px-0.5 text-[8px] font-black leading-none text-white shadow-sm"
      title="Nghỉ bù"
    >
      B
    </span>
  ) : isOffDay ? (
    <span
      className="absolute -right-1 -top-1 flex h-3.5 min-w-[1.1rem] items-center justify-center rounded-full border border-rose-200 bg-rose-600 px-0.5 text-[8px] font-black leading-none text-white shadow-sm"
      title="OFF"
    >
      O
    </span>
  ) : null;

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1.5 px-0.5 sm:gap-1 sm:px-0">
      {user ? (
        <div
          className="relative shrink-0"
          ref={offHolidayDropdownRef}
        >
          <button
            ref={offHolidayDropdownAnchorRef}
            type="button"
            aria-expanded={offHolidayDropdownOpen}
            aria-haspopup="menu"
            aria-label={offDayTriggerLabel}
            onClick={() => setOffHolidayDropdownOpen((open) => !open)}
            className={`relative inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center overflow-visible rounded-md border text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-500/30 ${
              offHolidayDropdownOpen
                ? "border-brand-500 bg-brand-600 text-white shadow-sm"
                : "border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-500"
            }`}
            title={dayOffToolbarButtonTitle || offDayTriggerLabel}
          >
            <svg
              className="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M3 10h18M8 3v4M16 3v4" />
              <path d="M8 14h2M14 14h2" />
            </svg>
            {dayStatusBadge}
          </button>
          {!navbarMobileMenuOpen &&
            offHolidayDropdownOpen &&
            offHolidayDropdownPlacement &&
            createPortal(
              <div
                ref={offHolidayDropdownPanelRef}
                role="menu"
                className="fixed flex max-w-[calc(100vw-1rem)] origin-top flex-col overflow-hidden rounded-lg border border-brand-500/70 bg-white text-left shadow-2xl shadow-brand-800/20 ring-4 ring-brand-500/15 backdrop-blur-sm animate-fadeIn dark:border-brand-500/50 dark:bg-slate-900 dark:shadow-black/50 dark:ring-brand-500/20"
                style={{
                  zIndex: "var(--z-modal-backdrop, 1200)",
                  top: offHolidayDropdownPlacement.top,
                  left: offHolidayDropdownPlacement.left,
                  width: offHolidayDropdownPlacement.width,
                  maxHeight: offHolidayDropdownPlacement.maxHeight,
                }}
              >
                <div className="shrink-0 border-b border-brand-200/80 bg-brand-600 px-4 py-3 dark:border-brand-500/40 dark:bg-brand-700 ">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-white/90">
                    {tl("dayOffDropdownSelectedLabel", "Ngày đang xem")}
                  </p>
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-sm leading-snug text-white">
                    <span className="rounded-lg bg-black/20 px-2 py-1 font-mono text-sm font-bold tabular-nums tracking-tight">
                      {selectedDate}
                    </span>
                    <span className="text-white/70">—</span>
                    {isHolidayDay ? (
                      <span className="rounded-lg border border-amber-300/60 bg-amber-500/95 px-2.5 py-1 text-xs font-black uppercase tracking-wide text-white shadow-inner">
                        HOLIDAY
                      </span>
                    ) : isCompensatoryDay ? (
                      <span className="rounded-lg border border-teal-300/60 bg-teal-600 px-2.5 py-1 text-xs font-black uppercase tracking-wide text-white shadow-inner">
                        NB
                      </span>
                    ) : isOffDay ? (
                      <span className="rounded-lg border border-rose-300/60 bg-rose-600 px-2.5 py-1 text-xs font-black uppercase tracking-wide text-white shadow-inner">
                        OFF
                      </span>
                    ) : (
                      <span className="rounded-lg bg-white/20 px-2.5 py-1 text-xs font-semibold">
                        {tl("dayKindNormal", "Ngày bình thường")}
                      </span>
                    )}
                  </p>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-slate-50/90 px-4 py-3 dark:bg-slate-950/80">
                  {monthOffDaysLoading ? (
                    <p className="rounded-lg border border-brand-200/80 bg-white px-3 py-4 text-center text-xs font-medium text-brand-800 dark:border-brand-700/60 dark:bg-slate-900 dark:text-brand-200">
                      {tl(
                        "dayOffToolbarLoading",
                        "Đang tải danh sách ngày off trong tháng…",
                      )}
                    </p>
                  ) : (
                    <div className="space-y-4 text-xs">
                      <div className="rounded-xl border border-rose-200/90 bg-white p-3 shadow-sm dark:border-rose-900/60 dark:bg-slate-900">
                        <p className="flex items-center gap-2 border-l-4 border-rose-500 pl-2 text-[13px] font-extrabold uppercase tracking-wide text-rose-800 dark:border-rose-400 dark:text-rose-100">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-100 text-[11px] font-black text-rose-700 dark:bg-rose-950 dark:text-rose-200">
                            O
                          </span>
                          {tl("dayOffDropdownSectionOff", "Ngày off")}
                        </p>
                        {monthOffAndHoliday.off.length === 0 ? (
                          <p className="mt-2 rounded-lg bg-rose-50/80 px-2 py-2 italic text-rose-700/90 dark:bg-rose-950/40 dark:text-rose-200/90">
                            {tl(
                              "dayOffDropdownEmptyOff",
                              "Chưa có ngày off trong tháng này.",
                            )}
                          </p>
                        ) : (
                          <ul className="mt-2.5 flex flex-wrap gap-1.5">
                            {monthOffAndHoliday.off.map((k) => (
                              <li key={k}>
                                <span className="inline-flex items-center rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 font-mono text-[11px] font-bold tabular-nums text-rose-950 shadow-sm dark:border-rose-800 dark:bg-rose-950/70 dark:text-rose-50">
                                  {k}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <div className="rounded-xl border border-amber-200/90 bg-white p-3 shadow-sm dark:border-amber-900/60 dark:bg-slate-900">
                        <p className="flex items-center gap-2 border-l-4 border-amber-500 pl-2 text-[13px] font-extrabold uppercase tracking-wide text-amber-950 dark:border-amber-400 dark:text-amber-50">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-[11px] dark:bg-amber-950">
                            ★
                          </span>
                          {tl("dayOffDropdownSectionHoliday", "Ngày lễ")}
                        </p>
                        {monthOffAndHoliday.holiday.length === 0 ? (
                          <p className="mt-2 rounded-lg bg-amber-50/90 px-2 py-2 italic text-amber-900/90 dark:bg-amber-950/40 dark:text-amber-100/90">
                            {tl(
                              "dayOffDropdownEmptyHoliday",
                              "Chưa có ngày lễ trong tháng này.",
                            )}
                          </p>
                        ) : (
                          <ul className="mt-2.5 flex flex-wrap gap-1.5">
                            {monthOffAndHoliday.holiday.map((k) => (
                              <li key={k}>
                                <span className="inline-flex items-center rounded-lg border border-amber-300/80 bg-amber-50 px-2 py-1 font-mono text-[11px] font-bold tabular-nums text-amber-950 shadow-sm dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-50">
                                  {k}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <div className="rounded-xl border border-teal-200/90 bg-white p-3 shadow-sm dark:border-teal-900/60 dark:bg-slate-900">
                        <p className="flex items-center gap-2 border-l-4 border-teal-500 pl-2 text-[13px] font-extrabold uppercase tracking-wide text-teal-900 dark:border-teal-400 dark:text-teal-50">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-100 text-[10px] font-black text-teal-800 dark:bg-teal-950 dark:text-teal-100">
                            B
                          </span>
                          {tl("dayOffDropdownSectionCompensatory", "Nghỉ bù")}
                        </p>
                        {monthOffAndHoliday.compensatory.length === 0 ? (
                          <p className="mt-2 rounded-lg bg-teal-50/90 px-2 py-2 italic text-teal-900/90 dark:bg-teal-950/40 dark:text-teal-100/90">
                            {tl(
                              "dayOffDropdownEmptyCompensatory",
                              "Chưa có ngày nghỉ bù trong tháng này.",
                            )}
                          </p>
                        ) : (
                          <ul className="mt-2.5 flex flex-wrap gap-1.5">
                            {monthOffAndHoliday.compensatory.map((k) => (
                              <li key={k}>
                                <span className="inline-flex items-center rounded-lg border border-teal-300/80 bg-teal-50 px-2 py-1 font-mono text-[11px] font-bold tabular-nums text-teal-950 shadow-sm dark:border-teal-700 dark:bg-teal-950/70 dark:text-teal-50">
                                  {k}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                {canManageOffDays ? (
                  <div className="shrink-0 border-t border-brand-200/80 bg-brand-50/90 px-3 py-3 dark:border-brand-800/80 dark:bg-slate-900 ">
                    <button
                      type="button"
                      role="menuitem"
                      className="w-full rounded-lg bg-brand-600 py-2.5 text-center text-xs font-extrabold uppercase tracking-wide text-white shadow-lg shadow-brand-600/40 transition hover:bg-brand-500 hover:shadow-xl hover:shadow-brand-500/45 active:scale-[0.99] dark:shadow-brand-800/50"
                      onClick={() => {
                        setOffHolidayDropdownOpen(false);
                        setOffDaysModalOpen(true);
                      }}
                    >
                      {tl(
                        "dayOffDropdownOpenModal",
                        "Chỉnh sửa ngày OFF / LỄ / NGHỈ BÙ",
                      )}
                    </button>
                  </div>
                ) : (
                  <div className="shrink-0 border-t border-slate-200/80 bg-slate-50 px-3 py-3 text-center text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                    {tl(
                      "dayOffDropdownViewOnlyHint",
                      "Chỉ Admin/HR được chỉnh sửa ngày OFF / LỄ / NGHỈ BÙ.",
                    )}
                  </div>
                )}
              </div>,
              document.body,
            )}
        </div>
      ) : null}
      {showDateInput ? (
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="h-8 w-full min-w-0 shrink rounded-md border border-slate-300 bg-white px-2.5 text-sm font-semibold text-blue-700 outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-blue-300 sm:w-auto"
        />
      ) : null}
    </div>
  );
}

export default memo(AttendanceListDateOffToolbar);
