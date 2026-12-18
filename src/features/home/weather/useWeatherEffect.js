import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  loadWeatherSnapshot,
  placeKeyOf,
  readSavedPlace,
  readWeatherCache,
  WEATHER_CACHE_TTL_MS,
  writeSavedPlace,
  writeWeatherCache,
} from "./weatherService";
import {
  weatherConditionFromCode,
  weatherDescriptionKey,
  weatherTheme,
} from "./weatherCodes";

const FX_STORAGE_KEY = "pavonine.weatherFx";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const safeStorage = () =>
  typeof window !== "undefined" ? window.localStorage : undefined;

function readFxPreference() {
  try {
    return safeStorage()?.getItem(FX_STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia?.(REDUCED_MOTION_QUERY).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia?.(REDUCED_MOTION_QUERY);
    if (!mq) return undefined;
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return Boolean(reduced);
}

/**
 * Thời tiết hiện tại + trạng thái hiệu ứng cho trang chủ.
 * - Cache localStorage 30 phút (theo ngôn ngữ, vì tên khu vực dịch theo ngôn ngữ).
 * - Tab quay lại sau khi cache hết hạn → tự lấy lại.
 * - `effectsEnabled` lưu localStorage; `reducedMotion` theo `prefers-reduced-motion`.
 * - `place`: khu vực người dùng tự chọn (lưu localStorage), ưu tiên hơn dò vị trí; `setPlace(null)` quay về tự động.
 *
 * @param {{ lang?: string }} [options]
 */
export function useWeatherEffect({ lang = "vi" } = {}) {
  const [place, setPlaceState] = useState(() => readSavedPlace(safeStorage()));
  const placeKey = placeKeyOf(place);
  const [state, setState] = useState(() => {
    const cached = readWeatherCache(
      safeStorage(),
      lang,
      Date.now(),
      placeKeyOf(readSavedPlace(safeStorage())),
    );
    return cached
      ? { status: "ready", snapshot: cached }
      : { status: "loading", snapshot: null };
  });
  const [effectsEnabled, setEffectsEnabled] = useState(readFxPreference);
  const reducedMotion = usePrefersReducedMotion();
  const requestRef = useRef(0);

  const load = useCallback(
    async ({ force = false } = {}) => {
      if (!force) {
        const cached = readWeatherCache(
          safeStorage(),
          lang,
          Date.now(),
          placeKey,
        );
        if (cached) {
          setState({ status: "ready", snapshot: cached });
          return;
        }
      }
      const myRequest = ++requestRef.current;
      setState((prev) => ({
        status: prev.snapshot ? "ready" : "loading",
        snapshot: prev.snapshot,
      }));
      try {
        const snapshot = await loadWeatherSnapshot(lang, place);
        if (myRequest !== requestRef.current) return;
        writeWeatherCache(safeStorage(), snapshot);
        setState({ status: "ready", snapshot });
      } catch (err) {
        if (myRequest !== requestRef.current) return;
        console.warn("[weather] không lấy được thời tiết", err);
        setState((prev) =>
          prev.snapshot ? prev : { status: "error", snapshot: null },
        );
      }
    },
    // `place` đổi → load chạy lại, cache cũ khác `placeKey` nên lấy mới.
    [lang, place, placeKey],
  );

  useEffect(() => {
    load();
  }, [load]);

  // Quay lại tab sau khi cache hết hạn → cập nhật.
  useEffect(() => {
    const onVisible = () => {
      if (document.hidden) return;
      const fetchedAt = state.snapshot?.fetchedAt ?? 0;
      if (Date.now() - fetchedAt > WEATHER_CACHE_TTL_MS) load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load, state.snapshot?.fetchedAt]);

  const toggleEffects = useCallback(() => {
    setEffectsEnabled((on) => {
      const next = !on;
      try {
        safeStorage()?.setItem(FX_STORAGE_KEY, next ? "on" : "off");
      } catch {
        /* bỏ qua */
      }
      return next;
    });
  }, []);

  const setPlace = useCallback((/** @type {any} */ next) => {
    writeSavedPlace(safeStorage(), next ?? null);
    setPlaceState(next ?? null);
  }, []);

  const weather = useMemo(() => {
    const snap = state.snapshot;
    if (!snap) return null;
    const condition = weatherConditionFromCode(snap.weatherCode);
    return {
      condition,
      descriptionKey: weatherDescriptionKey(snap.weatherCode),
      temperature: Math.round(snap.temperature),
      isDay: snap.isDay,
      locationName: snap.locationName,
      source: snap.source,
      theme: weatherTheme(condition, snap.isDay),
    };
  }, [state.snapshot]);

  return {
    status: state.status,
    weather,
    effectsEnabled,
    toggleEffects,
    reducedMotion,
    place,
    setPlace,
    reload: () => load({ force: true }),
  };
}
