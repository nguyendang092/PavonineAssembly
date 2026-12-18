import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  LuChevronDown,
  LuCloud,
  LuCloudFog,
  LuCloudLightning,
  LuCloudOff,
  LuCloudRain,
  LuMoon,
  LuSnowflake,
  LuSparkles,
  LuSun,
} from "react-icons/lu";
import { WEATHER_DESCRIPTION_FALLBACK_VI } from "./weatherCodes";
import WeatherPlacePicker from "./WeatherPlacePicker";

const ICONS = {
  cloudy: LuCloud,
  rain: LuCloudRain,
  storm: LuCloudLightning,
  fog: LuCloudFog,
  snow: LuSnowflake,
};

/**
 * Dòng thời tiết ngay dưới lời chào: khu vực (bấm để đổi), nhiệt độ, trạng thái + nút bật/tắt hiệu ứng.
 * @param {{
 *   status: string, weather: any, effectsEnabled: boolean, lang: string, hasSavedPlace: boolean,
 *   onToggleEffects: () => void, onRetry: () => void,
 *   onSelectPlace: (place: { name: string, lat: number, lon: number } | null) => void,
 * }} props
 */
export default function WeatherSummary({
  status,
  weather,
  effectsEnabled,
  lang,
  hasSavedPlace,
  onToggleEffects,
  onRetry,
  onSelectPlace,
}) {
  const { t } = useTranslation();
  const [pickerOpen, setPickerOpen] = useState(false);
  const placeBtnRef = useRef(/** @type {HTMLButtonElement | null} */ (null));
  const closePicker = useCallback(() => {
    setPickerOpen(false);
    placeBtnRef.current?.focus();
  }, []);
  const handleSelect = useCallback(
    (place) => {
      onSelectPlace(place);
      closePicker();
    },
    [onSelectPlace, closePicker],
  );
  const tw = (key, fallback, opts) =>
    t(`homeDashboard.weather.${key}`, { defaultValue: fallback, ...opts });

  if (status === "loading" && !weather) {
    return (
      <p className="hd-weather hd-weather--muted" role="status">
        <LuCloud aria-hidden className="hd-weather__icon" />
        <span>{tw("loading", "Đang lấy thời tiết…")}</span>
      </p>
    );
  }

  if (!weather) {
    return (
      <p className="hd-weather hd-weather--muted" role="status">
        <LuCloudOff aria-hidden className="hd-weather__icon" />
        <span>{tw("error", "Chưa lấy được thời tiết.")}</span>
        <button type="button" className="hd-weather__link" onClick={onRetry}>
          {tw("retry", "Thử lại")}
        </button>
      </p>
    );
  }

  const Icon =
    weather.condition === "clear"
      ? weather.isDay
        ? LuSun
        : LuMoon
      : (ICONS[weather.condition] ?? LuCloud);
  const place =
    weather.locationName ||
    (weather.source === "default"
      ? tw("defaultCity", "KCN Mỹ Xuân B1, Phú Mỹ")
      : tw("currentArea", "Khu vực của bạn"));
  const description = tw(
    `desc.${weather.descriptionKey}`,
    WEATHER_DESCRIPTION_FALLBACK_VI[weather.descriptionKey] ?? "",
  );
  const sourceHint =
    weather.source === "default"
      ? tw(
          "sourceDefault",
          "Thời tiết tại nhà máy: Lô VII-1, VII-2 và một phần lô VII-3 KCN Mỹ Xuân B1 – Tiến Hùng, Phường Phú Mỹ, TP Hồ Chí Minh",
        )
      : weather.source === "manual"
        ? tw("sourceManual", "Khu vực bạn đã chọn")
        : undefined;
  const changeLabel = tw("changePlace", "Đổi khu vực");

  return (
    <div className="hd-weather-wrap">
      <div className="hd-weather" role="status" title={sourceHint}>
        <Icon aria-hidden className="hd-weather__icon" />
        <button
          ref={placeBtnRef}
          type="button"
          className="hd-weather__place"
          onClick={() => setPickerOpen((open) => !open)}
          aria-expanded={pickerOpen}
          aria-haspopup="dialog"
          title={`${place} — ${changeLabel}`}
        >
          <span className="hd-weather__place-name">{place}</span>
          <LuChevronDown aria-hidden className="hd-weather__chevron" />
        </button>
        <span className="hd-weather__divider" aria-hidden />
        <strong className="hd-weather__temp">{weather.temperature}°C</strong>
        <span className="hd-weather__desc">{description}</span>
        <button
          type="button"
          className="hd-weather__toggle"
          onClick={onToggleEffects}
          aria-pressed={effectsEnabled}
          aria-label={
            effectsEnabled
              ? tw("fxOff", "Tắt hiệu ứng thời tiết")
              : tw("fxOn", "Bật hiệu ứng thời tiết")
          }
          title={
            effectsEnabled
              ? tw("fxOff", "Tắt hiệu ứng thời tiết")
              : tw("fxOn", "Bật hiệu ứng thời tiết")
          }
        >
          <LuSparkles aria-hidden />
        </button>
      </div>
      {pickerOpen ? (
        <WeatherPlacePicker
          lang={lang}
          source={weather.source}
          hasSavedPlace={hasSavedPlace}
          onSelect={handleSelect}
          onClose={closePicker}
        />
      ) : null}
    </div>
  );
}
