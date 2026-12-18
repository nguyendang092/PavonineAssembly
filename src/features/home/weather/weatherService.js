/**
 * Lấy thời tiết hiện tại cho trang chủ.
 * Vị trí: khu vực người dùng tự chọn → Geolocation trình duyệt → nhà máy (mặc định).
 * Không đoán theo IP: ở Việt Nam IP hay ra sai tỉnh (cổng nhà mạng đặt ở Hà Nội / TP.HCM).
 * Thời tiết: Open-Meteo (không cần API key). Tên khu vực: BigDataCloud reverse-geocode (bản client, miễn phí).
 * Toạ độ làm tròn 2 chữ số (~1 km) trước khi gửi đi và lưu cache.
 */

// v2: bỏ bước đoán theo IP — cache v1 có thể còn vị trí sai (Hà Nội) nên không đọc lại.
export const WEATHER_CACHE_KEY = "pavonine.weather.v2";
export const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000;
export const WEATHER_PLACE_KEY = "pavonine.weatherPlace";
const REQUEST_TIMEOUT_MS = 8000;

/**
 * Nhà máy: Lô VII-1, VII-2 và một phần lô VII-3 KCN Mỹ Xuân B1 – Tiến Hùng, Phường Phú Mỹ, TP Hồ Chí Minh
 * (OSM 10.6468, 107.0631). Dùng khi chưa tự chọn khu vực và trình duyệt không cấp vị trí.
 */
export const DEFAULT_WEATHER_LOCATION = Object.freeze({
  lat: 10.65,
  lon: 107.06,
});

/** @typedef {"manual" | "gps" | "default"} WeatherLocationSource */

/** Khu vực người dùng tự chọn. @typedef {{ name: string, lat: number, lon: number }} WeatherPlace */

/**
 * @typedef {{
 *   lat: number, lon: number, source: WeatherLocationSource, placeKey?: string,
 *   locationName: string | null, lang: string,
 *   temperature: number, weatherCode: number, isDay: boolean, fetchedAt: number,
 * }} WeatherSnapshot
 */

const roundCoord = (v) => Math.round(Number(v) * 100) / 100;

async function fetchJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** @returns {Promise<{ lat: number, lon: number } | null>} */
export function getBrowserPosition() {
  if (typeof navigator === "undefined" || !navigator.geolocation)
    return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: roundCoord(pos.coords.latitude),
          lon: roundCoord(pos.coords.longitude),
        }),
      () => resolve(null),
      {
        enableHighAccuracy: false,
        timeout: REQUEST_TIMEOUT_MS,
        maximumAge: WEATHER_CACHE_TTL_MS,
      },
    );
  });
}

/** @returns {Promise<string | null>} */
export async function reverseGeocode(lat, lon, lang) {
  try {
    const url =
      "https://api.bigdatacloud.net/data/reverse-geocode-client" +
      `?latitude=${lat}&longitude=${lon}&localityLanguage=${encodeURIComponent(lang)}`;
    const data = await fetchJson(url);
    return data?.city || data?.locality || data?.principalSubdivision || null;
  } catch {
    return null;
  }
}

/**
 * Tìm tỉnh / thành phố theo tên (Open-Meteo Geocoding, nhận cả có dấu và không dấu).
 * @param {string} query
 * @param {string} lang
 * @returns {Promise<Array<WeatherPlace & { id: string, detail: string }>>}
 */
export async function searchPlaces(query, lang) {
  const q = String(query || "").trim();
  if (q.length < 2) return [];
  const url =
    "https://geocoding-api.open-meteo.com/v1/search" +
    `?name=${encodeURIComponent(q)}&count=8&language=${encodeURIComponent(lang)}&format=json`;
  const data = await fetchJson(url);
  const results = Array.isArray(data?.results) ? data.results : [];
  return results
    .filter(
      (r) => Number.isFinite(r?.latitude) && Number.isFinite(r?.longitude),
    )
    .map((r) => ({
      id: String(r.id ?? `${r.latitude},${r.longitude}`),
      name: String(r.name || ""),
      detail: [r.admin1, r.country].filter(Boolean).join(", "),
      lat: roundCoord(r.latitude),
      lon: roundCoord(r.longitude),
    }));
}

/** Khoá cache theo khu vực: đổi khu vực thì cache cũ không dùng nữa. */
export const placeKeyOf = (/** @type {WeatherPlace | null} */ place) =>
  place ? `${place.lat},${place.lon}` : "auto";

/** @param {Storage | undefined} storage @returns {WeatherPlace | null} */
export function readSavedPlace(storage) {
  try {
    const raw = storage?.getItem(WEATHER_PLACE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    const lat = Number(p?.lat);
    const lon = Number(p?.lon);
    if (!p?.name || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return { name: String(p.name), lat: roundCoord(lat), lon: roundCoord(lon) };
  } catch {
    return null;
  }
}

/** @param {Storage | undefined} storage @param {WeatherPlace | null} place */
export function writeSavedPlace(storage, place) {
  try {
    if (place) {
      storage?.setItem(
        WEATHER_PLACE_KEY,
        JSON.stringify({ name: place.name, lat: place.lat, lon: place.lon }),
      );
    } else {
      storage?.removeItem(WEATHER_PLACE_KEY);
    }
  } catch {
    /* bỏ qua */
  }
}

/** @returns {Promise<{ temperature: number, weatherCode: number, isDay: boolean }>} */
export async function fetchCurrentWeather(lat, lon) {
  const url =
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,is_day&timezone=auto`;
  const data = await fetchJson(url);
  const cur = data?.current;
  const temperature = Number(cur?.temperature_2m);
  const weatherCode = Number(cur?.weather_code);
  if (!Number.isFinite(temperature) || !Number.isFinite(weatherCode)) {
    throw new Error("Open-Meteo: thiếu dữ liệu current");
  }
  return { temperature, weatherCode, isDay: cur?.is_day !== 0 };
}

/**
 * @param {Storage | undefined} storage
 * @param {string} lang
 * @param {number} [now]
 * @param {string} [placeKey] `placeKeyOf(khu vực đã chọn)`; mặc định "auto"
 * @returns {WeatherSnapshot | null}
 */
export function readWeatherCache(
  storage,
  lang,
  now = Date.now(),
  placeKey = "auto",
) {
  try {
    const raw = storage?.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw);
    if (!snap || typeof snap.fetchedAt !== "number") return null;
    if (now - snap.fetchedAt > WEATHER_CACHE_TTL_MS) return null;
    if (snap.lang !== lang) return null; // tên khu vực theo ngôn ngữ đang dùng
    if ((snap.placeKey ?? "auto") !== placeKey) return null;
    return snap;
  } catch {
    return null;
  }
}

/** @param {Storage | undefined} storage @param {WeatherSnapshot} snap */
export function writeWeatherCache(storage, snap) {
  try {
    storage?.setItem(WEATHER_CACHE_KEY, JSON.stringify(snap));
  } catch {
    /* hết quota / chế độ riêng tư — bỏ qua cache */
  }
}

/**
 * Vị trí → thời tiết + tên khu vực. Không ném lỗi vì vị trí (luôn có mặc định); chỉ ném khi
 * Open-Meteo lỗi.
 * @param {string} lang
 * @param {WeatherPlace | null} [savedPlace] khu vực người dùng đã chọn — dùng thay cho dò vị trí
 * @returns {Promise<WeatherSnapshot>}
 */
export async function loadWeatherSnapshot(lang, savedPlace = null) {
  /** @type {{ lat: number, lon: number, source: WeatherLocationSource, cityHint?: string | null }} */
  let loc = null;
  if (savedPlace) {
    loc = {
      lat: savedPlace.lat,
      lon: savedPlace.lon,
      source: "manual",
      cityHint: savedPlace.name,
    };
  }
  if (!loc) {
    const gps = await getBrowserPosition();
    if (gps) loc = { ...gps, source: "gps" };
  }
  if (!loc) loc = { ...DEFAULT_WEATHER_LOCATION, source: "default" };

  const [weather, name] = await Promise.all([
    fetchCurrentWeather(loc.lat, loc.lon),
    loc.source === "default" || loc.source === "manual"
      ? Promise.resolve(null)
      : reverseGeocode(loc.lat, loc.lon, lang),
  ]);

  return {
    lat: loc.lat,
    lon: loc.lon,
    source: loc.source,
    placeKey: placeKeyOf(savedPlace),
    locationName: name || loc.cityHint || null,
    lang,
    ...weather,
    fetchedAt: Date.now(),
  };
}
