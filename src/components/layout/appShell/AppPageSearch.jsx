import { memo, useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LuSearch, LuX } from "react-icons/lu";
import useAppNavSections from "./useAppNavSections";
import { getAppNavIcon } from "./appNavIcons";

function fold(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

const IS_MAC =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform);

/**
 * Ô tìm trang trên header: lọc các mục menu theo tên (bỏ dấu), ↑ ↓ Enter để mở.
 * Ctrl/⌘ K để focus. Màn hẹp: header mở chế độ tìm (`open` / `onClose` do header giữ).
 * Tìm nhân viên chưa có nguồn dữ liệu — chỉ tìm trang.
 */
function AppPageSearch({ open, onClose }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const sections = useAppNavSections();
  const inputRef = useRef(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [cursor, setCursor] = useState(0);

  const items = useMemo(
    () =>
      sections.flatMap((section) =>
        section.items
          .filter((item) => item.to)
          .map((item) => ({ ...item, group: section.title, key: fold(item.label) })),
      ),
    [sections],
  );

  const results = useMemo(() => {
    const q = fold(query);
    if (!q) return [];
    return items.filter((item) => item.key.includes(q)).slice(0, 8);
  }, [items, query]);

  useEffect(() => setCursor(0), [query]);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const go = (item) => {
    if (!item) return;
    navigate(item.to);
    setQuery("");
    inputRef.current?.blur();
    onClose?.();
  };

  const handleKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCursor((c) => Math.min(c + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(results[cursor]);
    } else if (event.key === "Escape") {
      setQuery("");
      inputRef.current?.blur();
      onClose?.();
    }
  };

  const showList = focused && query.trim().length > 0;

  return (
    <div className={`app-search${open ? " is-open" : ""}`}>
      <label className="app-search__box">
        <LuSearch className="app-search__icon" aria-hidden />
        <input
          ref={inputRef}
          type="search"
          value={query}
          placeholder={t("appShell.searchPlaceholder", "Tìm trang…")}
          aria-label={t("appShell.search", "Tìm kiếm")}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            showList && results[cursor] ? `${listId}-${cursor}` : undefined
          }
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={handleKeyDown}
        />
        <kbd className="app-search__kbd">{IS_MAC ? "⌘ K" : "Ctrl K"}</kbd>
      </label>
      <button
        type="button"
        className="app-icon-btn app-search__close"
        aria-label={t("appShell.closeSearch", "Đóng tìm kiếm")}
        onClick={() => {
          setQuery("");
          onClose?.();
        }}
      >
        <LuX aria-hidden />
      </button>

      {showList ? (
        <div className="app-search__panel" role="listbox" id={listId}>
          {results.length === 0 ? (
            <p className="app-search__empty">
              {t("appShell.searchEmpty", "Không có trang nào khớp")}
            </p>
          ) : (
            results.map((item, index) => {
              const Icon = getAppNavIcon(item.id);
              return (
                <div
                  key={item.id}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === cursor}
                  className="app-search__option"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    go(item);
                  }}
                  onMouseEnter={() => setCursor(index)}
                >
                  <Icon aria-hidden />
                  <span className="app-search__option-label">{item.label}</span>
                  {item.group ? (
                    <span className="app-search__option-group">{item.group}</span>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}

export default memo(AppPageSearch);
