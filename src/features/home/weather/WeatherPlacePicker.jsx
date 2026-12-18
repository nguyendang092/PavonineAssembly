import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { LuLocateFixed, LuMapPin } from "react-icons/lu";
import DebouncedSearchInput from "@/components/ui/DebouncedSearchInput";
import { searchPlaces } from "./weatherService";

/**
 * Bảng chọn khu vực xem thời tiết, mở ngay dưới chip thời tiết.
 * Gõ tên tỉnh / thành phố → chọn một dòng; hoặc quay về vị trí tự động.
 *
 * @param {{
 *   lang: string,
 *   source: string,
 *   hasSavedPlace: boolean,
 *   onSelect: (place: { name: string, lat: number, lon: number } | null) => void,
 *   onClose: () => void,
 * }} props
 */
export default function WeatherPlacePicker({
  lang,
  source,
  hasSavedPlace,
  onSelect,
  onClose,
}) {
  const { t } = useTranslation();
  const tw = (key, fallback) =>
    t(`homeDashboard.weather.${key}`, { defaultValue: fallback });
  const panelRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState({
    status: "idle",
    results: /** @type {Awaited<ReturnType<typeof searchPlaces>>} */ ([]),
  });

  // Đóng khi bấm ra ngoài hoặc nhấn Esc.
  useEffect(() => {
    const onPointer = (e) => {
      const host = panelRef.current?.parentElement;
      if (host && !host.contains(/** @type {Node} */ (e.target))) onClose();
    };
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSearch({ status: "idle", results: [] });
      return undefined;
    }
    let cancelled = false;
    setSearch((prev) => ({ status: "loading", results: prev.results }));
    searchPlaces(q, lang)
      .then((results) => {
        if (!cancelled) setSearch({ status: "done", results });
      })
      .catch(() => {
        if (!cancelled) setSearch({ status: "error", results: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [query, lang]);

  const handleQuery = useCallback((value) => setQuery(value), []);

  const note =
    source === "default"
      ? tw(
          "placeDefaultNote",
          "Đang hiện thời tiết tại nhà máy (KCN Mỹ Xuân B1 – Tiến Hùng). Ở nơi khác thì chọn khu vực của bạn.",
        )
      : null;

  return (
    <div
      ref={panelRef}
      className="hd-place"
      role="dialog"
      aria-label={tw("placeTitle", "Chọn khu vực xem thời tiết")}
    >
      <p className="hd-place__title">
        {tw("placeTitle", "Chọn khu vực xem thời tiết")}
      </p>
      {note ? <p className="hd-place__note">{note}</p> : null}
      <DebouncedSearchInput
        onDebouncedChange={handleQuery}
        delayMs={300}
        autoFocus
        className="hd-place__input"
        placeholder={tw("placeSearch", "Tìm tỉnh, thành phố…")}
        aria-label={tw("placeSearch", "Tìm tỉnh, thành phố…")}
      />
      <div className="hd-place__results" aria-live="polite">
        {search.status === "loading" && search.results.length === 0 ? (
          <p className="hd-place__msg">{tw("placeSearching", "Đang tìm…")}</p>
        ) : null}
        {search.status === "error" ? (
          <p className="hd-place__msg">
            {tw("placeError", "Chưa tìm được, thử lại sau.")}
          </p>
        ) : null}
        {search.status === "done" && search.results.length === 0 ? (
          <p className="hd-place__msg">
            {tw("placeEmpty", "Không tìm thấy khu vực phù hợp.")}
          </p>
        ) : null}
        {search.results.length > 0 ? (
          <ul className="hd-place__list">
            {search.results.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  className="hd-place__option"
                  onClick={() =>
                    onSelect({ name: r.name, lat: r.lat, lon: r.lon })
                  }
                >
                  <LuMapPin aria-hidden className="hd-place__option-icon" />
                  <span className="hd-place__option-text">
                    <span className="hd-place__option-name">{r.name}</span>
                    {r.detail ? (
                      <span className="hd-place__option-detail">
                        {r.detail}
                      </span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {hasSavedPlace ? (
        <button
          type="button"
          className="hd-place__auto"
          onClick={() => onSelect(null)}
        >
          <LuLocateFixed aria-hidden />
          {tw("placeAuto", "Dùng vị trí tự động")}
        </button>
      ) : null}
    </div>
  );
}
