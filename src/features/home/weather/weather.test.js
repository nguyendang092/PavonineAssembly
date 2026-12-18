import { afterEach, describe, expect, it, vi } from "vitest";
import {
  weatherConditionFromCode,
  weatherDescriptionKey,
  weatherTheme,
  WEATHER_THEMES,
} from "./weatherCodes";
import {
  loadWeatherSnapshot,
  placeKeyOf,
  readSavedPlace,
  readWeatherCache,
  searchPlaces,
  WEATHER_CACHE_KEY,
  WEATHER_PLACE_KEY,
  writeSavedPlace,
  WEATHER_CACHE_TTL_MS,
  writeWeatherCache,
} from "./weatherService";
import { sceneKeyFor, WEATHER_SCENES } from "./weatherScenes";

describe("weatherConditionFromCode (WMO)", () => {
  it.each([
    [0, "clear"],
    [1, "clear"],
    [2, "cloudy"],
    [3, "cloudy"],
    [45, "fog"],
    [48, "fog"],
    [51, "rain"],
    [65, "rain"],
    [81, "rain"],
    [71, "snow"],
    [86, "snow"],
    [95, "storm"],
    [99, "storm"],
    [null, "cloudy"],
    [42, "cloudy"],
  ])("%s → %s", (code, expected) => {
    expect(weatherConditionFromCode(code)).toBe(expected);
  });

  it("nhãn chi tiết tách mưa phùn / mưa / mưa rào", () => {
    expect(weatherDescriptionKey(53)).toBe("drizzle");
    expect(weatherDescriptionKey(63)).toBe("rain");
    expect(weatherDescriptionKey(80)).toBe("showers");
    expect(weatherDescriptionKey(1)).toBe("mainlyClear");
  });
});

describe("weatherTheme", () => {
  it("trời quang tách ngày / đêm, trạng thái lạ về cloudy", () => {
    expect(weatherTheme("clear", true)).toBe(WEATHER_THEMES.clearDay);
    expect(weatherTheme("clear", false)).toBe(WEATHER_THEMES.clearNight);
    expect(weatherTheme(/** @type {any} */ ("hail"), true)).toBe(
      WEATHER_THEMES.cloudy,
    );
  });

  it("mọi trạng thái đều có cảnh canvas", () => {
    for (const c of ["clear", "cloudy", "rain", "storm", "fog", "snow"]) {
      for (const day of [true, false]) {
        expect(
          WEATHER_SCENES[sceneKeyFor(/** @type {any} */ (c), day)],
        ).toBeTruthy();
      }
    }
  });
});

function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

describe("cache localStorage", () => {
  const snap = {
    lat: 10.82,
    lon: 106.63,
    source: "default",
    locationName: null,
    lang: "vi",
    temperature: 31.4,
    weatherCode: 0,
    isDay: true,
    fetchedAt: 1_000_000,
  };

  it("đọc lại trong 30 phút, hết hạn thì bỏ", () => {
    const s = memoryStorage();
    writeWeatherCache(/** @type {any} */ (s), snap);
    expect(
      readWeatherCache(/** @type {any} */ (s), "vi", snap.fetchedAt + 60_000),
    ).toEqual(snap);
    expect(
      readWeatherCache(
        /** @type {any} */ (s),
        "vi",
        snap.fetchedAt + WEATHER_CACHE_TTL_MS + 1,
      ),
    ).toBeNull();
  });

  it("đổi ngôn ngữ thì không dùng cache (tên khu vực theo ngôn ngữ)", () => {
    const s = memoryStorage();
    writeWeatherCache(/** @type {any} */ (s), snap);
    expect(
      readWeatherCache(/** @type {any} */ (s), "ko", snap.fetchedAt),
    ).toBeNull();
  });

  it("dữ liệu hỏng / không có storage → null, không ném", () => {
    const s = memoryStorage();
    s.setItem(WEATHER_CACHE_KEY, "{oops");
    expect(readWeatherCache(/** @type {any} */ (s), "vi")).toBeNull();
    expect(readWeatherCache(undefined, "vi")).toBeNull();
  });
});

describe("khu vực tự chọn", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("lưu / đọc / xoá khu vực, dữ liệu hỏng → null", () => {
    const s = memoryStorage();
    writeSavedPlace(/** @type {any} */ (s), {
      name: "Vũng Tàu",
      lat: 10.34599,
      lon: 107.08426,
    });
    expect(readSavedPlace(/** @type {any} */ (s))).toEqual({
      name: "Vũng Tàu",
      lat: 10.35,
      lon: 107.08,
    });
    writeSavedPlace(/** @type {any} */ (s), null);
    expect(readSavedPlace(/** @type {any} */ (s))).toBeNull();
    s.setItem(WEATHER_PLACE_KEY, JSON.stringify({ name: "X", lat: "a" }));
    expect(readSavedPlace(/** @type {any} */ (s))).toBeNull();
  });

  it("cache theo khu vực: đổi khu vực thì không dùng cache cũ", () => {
    const s = memoryStorage();
    const place = { name: "Vũng Tàu", lat: 10.35, lon: 107.08 };
    const snap = {
      lat: 21.03,
      lon: 105.85,
      source: "gps",
      placeKey: "auto",
      locationName: "Hà Nội",
      lang: "vi",
      temperature: 20,
      weatherCode: 3,
      isDay: true,
      fetchedAt: 1_000_000,
    };
    writeWeatherCache(/** @type {any} */ (s), /** @type {any} */ (snap));
    const at = snap.fetchedAt + 1000;
    expect(readWeatherCache(/** @type {any} */ (s), "vi", at)).not.toBeNull();
    expect(
      readWeatherCache(/** @type {any} */ (s), "vi", at, placeKeyOf(place)),
    ).toBeNull();
  });

  it("có khu vực tự chọn thì không dò GPS", async () => {
    const fetchMock = vi.fn(async (url) => ({
      ok: true,
      json: async () =>
        String(url).includes("api.open-meteo.com")
          ? { current: { temperature_2m: 30.6, weather_code: 61, is_day: 1 } }
          : {},
    }));
    vi.stubGlobal("fetch", fetchMock);
    const geo = vi.fn();
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: geo } });
    const snap = await loadWeatherSnapshot("vi", {
      name: "Vũng Tàu",
      lat: 10.35,
      lon: 107.08,
    });
    expect(geo).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain(
      "latitude=10.35&longitude=107.08",
    );
    expect(snap).toMatchObject({
      source: "manual",
      placeKey: "10.35,107.08",
      locationName: "Vũng Tàu",
      temperature: 30.6,
      weatherCode: 61,
    });
  });

  it("searchPlaces: chuẩn hoá kết quả Open-Meteo, chuỗi ngắn không gọi mạng", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        results: [
          {
            id: 1,
            name: "Vũng Tàu",
            admin1: "Thành phố Hồ Chí Minh",
            country: "Việt Nam",
            latitude: 10.34599,
            longitude: 107.08426,
          },
          { id: 2, name: "Hỏng" },
        ],
      }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await searchPlaces("v", "vi")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await searchPlaces("Vũng Tàu", "vi")).toEqual([
      {
        id: "1",
        name: "Vũng Tàu",
        detail: "Thành phố Hồ Chí Minh, Việt Nam",
        lat: 10.35,
        lon: 107.08,
      },
    ]);
  });
});

describe("vị trí mặc định", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("trình duyệt không cấp vị trí → nhà máy KCN Mỹ Xuân B1, không gọi dịch vụ IP", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        current: { temperature_2m: 29, weather_code: 2, is_day: 1 },
      }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("navigator", {
      geolocation: {
        getCurrentPosition: (_ok, fail) => fail(new Error("denied")),
      },
    });
    const snap = await loadWeatherSnapshot("vi");
    expect(snap).toMatchObject({ source: "default", lat: 10.65, lon: 107.06 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain("api.open-meteo.com");
  });
});
