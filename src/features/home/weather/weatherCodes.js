/**
 * Mã thời tiết WMO (Open-Meteo `weather_code`) → trạng thái hiệu ứng + nhãn hiển thị.
 * https://open-meteo.com/en/docs (bảng "WMO Weather interpretation codes").
 */

/** @typedef {"clear" | "cloudy" | "rain" | "storm" | "fog" | "snow"} WeatherCondition */

/**
 * @param {unknown} code
 * @returns {WeatherCondition}
 */
export function weatherConditionFromCode(code) {
  // Number(null) === 0 ("trời quang") — thiếu mã thì coi là mây.
  if (code === null || code === undefined || code === "") return "cloudy";
  const c = Number(code);
  if (!Number.isFinite(c)) return "cloudy";
  if (c === 0 || c === 1) return "clear";
  if (c === 2 || c === 3) return "cloudy";
  if (c === 45 || c === 48) return "fog";
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return "rain";
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "snow";
  if (c >= 95 && c <= 99) return "storm";
  return "cloudy";
}

/**
 * Khoá nhãn chi tiết (i18n `homeDashboard.weather.desc.<key>`).
 * @param {unknown} code
 * @returns {string}
 */
export function weatherDescriptionKey(code) {
  const c = Number(code);
  if (c === 0) return "clear";
  if (c === 1) return "mainlyClear";
  if (c === 2) return "partlyCloudy";
  if (c === 3) return "overcast";
  if (c === 45 || c === 48) return "fog";
  if (c >= 51 && c <= 57) return "drizzle";
  if (c >= 61 && c <= 67) return "rain";
  if (c >= 80 && c <= 82) return "showers";
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "snow";
  if (c >= 95 && c <= 99) return "storm";
  return "unknown";
}

/** Nhãn tiếng Việt dự phòng khi thiếu bản dịch. */
export const WEATHER_DESCRIPTION_FALLBACK_VI = Object.freeze({
  clear: "Trời quang",
  mainlyClear: "Ít mây",
  partlyCloudy: "Mây rải rác",
  overcast: "U ám",
  fog: "Sương mù",
  drizzle: "Mưa phùn",
  rain: "Mưa",
  showers: "Mưa rào",
  snow: "Tuyết",
  storm: "Dông",
  unknown: "Không rõ",
});

/**
 * Màu mood theo trạng thái — trang chủ luôn nền xanh đêm (DESIGN.md), nên lớp phủ rất nhẹ
 * (≤ 0.08) hoặc làm tối thêm (mưa / dông) để chữ trắng vẫn đủ tương phản.
 * `--weather-accent`: icon + viền chip thời tiết. `--weather-overlay`: lớp phủ cả trang.
 */
export const WEATHER_THEMES = Object.freeze({
  clearDay: { accent: "#fbbf24", overlay: "rgba(251, 191, 36, 0.07)" },
  clearNight: { accent: "#c7d2fe", overlay: "rgba(129, 140, 248, 0.05)" },
  cloudy: { accent: "#cbd5e1", overlay: "rgba(148, 163, 184, 0.07)" },
  rain: { accent: "#7dd3fc", overlay: "rgba(2, 6, 23, 0.18)" },
  storm: { accent: "#c4b5fd", overlay: "rgba(2, 6, 23, 0.26)" },
  fog: { accent: "#e2e8f0", overlay: "rgba(203, 213, 225, 0.08)" },
  snow: { accent: "#e0f2fe", overlay: "rgba(224, 242, 254, 0.06)" },
});

/**
 * @param {WeatherCondition} condition
 * @param {boolean} isDay
 * @returns {{ accent: string, overlay: string }}
 */
export function weatherTheme(condition, isDay) {
  if (condition === "clear")
    return isDay ? WEATHER_THEMES.clearDay : WEATHER_THEMES.clearNight;
  return WEATHER_THEMES[condition] ?? WEATHER_THEMES.cloudy;
}
