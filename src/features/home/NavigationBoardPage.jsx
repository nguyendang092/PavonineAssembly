import { memo, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useUserIdentity, useUserPermissions } from "@/contexts/UserContext";
import { isAdminAccess } from "@/config/authRoles";
import {
  NAVIGATION_BOARD_CATEGORIES,
  NAVIGATION_BOARD_TOOLS,
} from "@/config/navigationBoardTools";
import { LuArrowUpRight } from "react-icons/lu";
import { getAppNavIcon } from "@/components/layout/appShell/appNavIcons";
import "./navigationBoard.css";

const STATUS_STYLE = {
  active: {
    dot: "bg-emerald-500",
    labelKey: "navigationBoard.statusActive",
  },
  maintenance: {
    dot: "bg-amber-500",
    labelKey: "navigationBoard.statusMaintenance",
  },
  new: {
    dot: "bg-sky-500",
    labelKey: "navigationBoard.statusNew",
  },
};

/** Card trung tính, một màu nhấn thương hiệu; mỗi nhóm chỉ khác chấm màu nhỏ. */
const BASE_CARD_STYLE = {
  card:
    "border-slate-200 bg-white hover:border-brand-200 hover:shadow-card dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-500/50",
  categoryChip:
    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  title: "text-slate-900 dark:text-slate-50",
  desc: "text-slate-500 dark:text-slate-400",
  link: "text-brand-600 group-hover:text-brand-700 dark:text-brand-200 dark:group-hover:text-white",
  statusBadge:
    "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
  filterActive:
    "border border-brand-600 bg-brand-600 text-white shadow-sm dark:border-brand-500 dark:bg-brand-500",
  filterIdle:
    "border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-500",
};

const CATEGORY_DOT = {
  operations: "bg-amber-500",
  hr: "bg-brand-500",
  finance: "bg-leaf-500",
  documents: "bg-sky-500",
  system: "bg-slate-500",
};

const CATEGORY_CARD_STYLE = Object.fromEntries(
  Object.entries(CATEGORY_DOT).map(([id, dot]) => [
    id,
    { ...BASE_CARD_STYLE, accent: dot },
  ]),
);

function getCategoryStyle(categoryId) {
  return CATEGORY_CARD_STYLE[categoryId] ?? CATEGORY_CARD_STYLE.operations;
}

const CATEGORY_ORDER = NAVIGATION_BOARD_CATEGORIES.filter(
  (c) => c.id !== "all",
).map((c) => c.id);

function groupToolsByCategory(tools) {
  const byCategory = new Map();
  for (const tool of tools) {
    const list = byCategory.get(tool.category) ?? [];
    list.push(tool);
    byCategory.set(tool.category, list);
  }
  return CATEGORY_ORDER.filter((id) => byCategory.has(id)).map((id) => ({
    categoryId: id,
    tools: byCategory.get(id) ?? [],
  }));
}

function normalizeSearchText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function useLiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

const NavigationBoardToolCard = memo(function NavigationBoardToolCard({
  tool,
  title,
  description,
  statusLabel,
  categoryLabel,
}) {
  const status = STATUS_STYLE[tool.status ?? "active"] ?? STATUS_STYLE.active;
  const cat = getCategoryStyle(tool.category);
  const Icon = getAppNavIcon(tool.path);
  const showStatus = (tool.status ?? "active") !== "active";
  return (
    <Link
      to={tool.path}
      aria-label={categoryLabel ? `${title} — ${categoryLabel}` : title}
      className={`group relative flex min-h-[132px] flex-col rounded-xl border p-4 transition-[border-color,box-shadow,transform] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 motion-safe:hover:-translate-y-px ${cat.card}`}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-200">
          <Icon className="h-[18px] w-[18px]" aria-hidden />
        </span>
        {showStatus ? (
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${cat.statusBadge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} aria-hidden />
            {statusLabel}
          </span>
        ) : null}
      </div>
      <h2 className={`flex items-center gap-1 text-[15px] font-semibold leading-snug ${cat.title}`}>
        <span className="min-w-0">{title}</span>
        <LuArrowUpRight
          className="h-4 w-4 shrink-0 text-slate-400 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
          aria-hidden
        />
      </h2>
      <p className={`mt-1 flex-1 text-[13px] leading-relaxed ${cat.desc}`}>
        {description}
      </p>
    </Link>
  );
});

export default function NavigationBoardPage() {
  const { t, i18n } = useTranslation();
  const { user } = useUserIdentity();
  const { userRole } = useUserPermissions();
  const now = useLiveClock();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");

  const showAdminTools = isAdminAccess(user, userRole);

  const visibleTools = useMemo(() => {
    return NAVIGATION_BOARD_TOOLS.filter((tool) => {
      if (tool.adminOnly && !showAdminTools) return false;
      return true;
    });
  }, [showAdminTools]);

  const filteredTools = useMemo(() => {
    const q = normalizeSearchText(query);
    return visibleTools.filter((tool) => {
      if (category !== "all" && tool.category !== category) return false;
      if (!q) return true;
      const title = normalizeSearchText(t(tool.titleKey));
      const desc = normalizeSearchText(t(tool.descriptionKey));
      return title.includes(q) || desc.includes(q) || tool.id.toLowerCase().includes(q);
    });
  }, [visibleTools, category, query, t]);

  const toolGroups = useMemo(
    () => groupToolsByCategory(filteredTools),
    [filteredTools],
  );

  const locale = i18n.language?.startsWith("ko") ? "ko-KR" : "vi-VN";
  const timeText = now.toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const dateText = now.toLocaleDateString(locale, {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return (
    <div className="navigation-board-page min-h-full w-full">
      <div className="w-full px-4 py-4 sm:px-6 lg:px-8">
        <header className="navigation-board-top border-b border-slate-200/80 pb-3 dark:border-slate-700">
          <div className="navigation-board-top-main">
            <div className="navigation-board-brand">
              <div className="navigation-board-title-block">
                <h1 className="navigation-board-title">
                  {t("navigationBoard.title")}
                </h1>
              </div>
            </div>
            <div className="navigation-board-clock">
              <div className="navigation-board-clock-time">{timeText}</div>
              <div className="navigation-board-clock-date">{dateText}</div>
            </div>
          </div>
          <p className="navigation-board-subtitle">
            {t("navigationBoard.subtitle")}
          </p>
        </header>

        <section className="mb-5 mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative block w-full sm:max-w-md lg:max-w-xl">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden
              >
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3-3" />
              </svg>
            </span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("navigationBoard.searchPlaceholder")}
              className="w-full rounded-md border border-slate-300 bg-white py-2 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {NAVIGATION_BOARD_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              const catStyle =
                cat.id === "all" ? null : getCategoryStyle(cat.id);
              const btnClass =
                cat.id === "all"
                  ? active
                    ? BASE_CARD_STYLE.filterActive
                    : BASE_CARD_STYLE.filterIdle
                  : active
                    ? catStyle.filterActive
                    : catStyle.filterIdle;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${btnClass}`}
                >
                  {t(cat.labelKey)}
                </button>
              );
            })}
          </div>
        </section>

        {filteredTools.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-600 dark:bg-slate-900/50">
            <p className="text-base font-medium text-slate-700 dark:text-slate-300">
              {t("navigationBoard.emptyResults")}
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {toolGroups.map((group) => {
              const catMeta = NAVIGATION_BOARD_CATEGORIES.find(
                (c) => c.id === group.categoryId,
              );
              const catStyle = getCategoryStyle(group.categoryId);
              return (
                <section key={group.categoryId} aria-label={t(catMeta?.labelKey ?? "")}>
                  <div className="mb-3 flex items-center gap-2.5 border-b border-slate-200 pb-2 dark:border-slate-700">
                    <span className={`h-2.5 w-2.5 rounded-sm ${catStyle.accent}`} aria-hidden />
                    <h2 className={`text-base font-semibold ${catStyle.title}`}>
                      {t(catMeta?.labelKey ?? "")}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${catStyle.categoryChip}`}
                    >
                      {group.tools.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
                    {group.tools.map((tool) => (
                      <NavigationBoardToolCard
                        key={tool.id}
                        tool={tool}
                        title={t(tool.titleKey)}
                        description={t(tool.descriptionKey)}
                        categoryLabel={t(catMeta?.labelKey ?? "")}
                        statusLabel={t(
                          (
                            STATUS_STYLE[tool.status ?? "active"] ??
                            STATUS_STYLE.active
                          ).labelKey,
                        )}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
