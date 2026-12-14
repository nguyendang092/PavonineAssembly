import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const LANGUAGE_STORAGE_KEY = "appLanguage";
const FALLBACK_LANGUAGE = "vi";

/**
 * Mỗi bản dịch là một chunk riêng: người dùng tiếng Việt không phải tải
 * tiếng Hàn và ngược lại (tiếng Hàn vẫn cần "vi" làm fallback cho key thiếu).
 */
const LOCALE_LOADERS = {
  vi: () => import("./locales/vi"),
  ko: () => import("./locales/ko"),
};

const getBrowserLanguage = () => {
  const browserLang = String(
    navigator.language || navigator.userLanguage || "",
  ).toLowerCase();
  return browserLang.startsWith("ko") ? "ko" : FALLBACK_LANGUAGE;
};

const getInitialLanguage = () => {
  const savedLanguage = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (savedLanguage === "vi" || savedLanguage === "ko") {
    return savedLanguage;
  }
  return getBrowserLanguage();
};

const loadingBundles = new Map();
function ensureLanguageBundle(lang) {
  if (i18n.hasResourceBundle(lang, "translation")) return Promise.resolve();
  if (!loadingBundles.has(lang)) {
    loadingBundles.set(
      lang,
      LOCALE_LOADERS[lang]().then((mod) => {
        i18n.addResourceBundle(lang, "translation", mod.default, true, true);
      }),
    );
  }
  return loadingBundles.get(lang);
}

/** Đổi ngôn ngữ sau khi đã nạp bản dịch (tránh nháy key thô). */
export async function changeAppLanguage(lang) {
  const next = LOCALE_LOADERS[lang] ? lang : FALLBACK_LANGUAGE;
  await ensureLanguageBundle(next);
  localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
  return i18n.changeLanguage(next);
}

const initialLanguage = getInitialLanguage();

i18n.use(initReactI18next).init({
  resources: {},
  partialBundledLanguages: true,
  lng: initialLanguage,
  fallbackLng: FALLBACK_LANGUAGE,
  /** Tắt dòng console.info quảng cáo Locize (i18next v25). */
  showSupportNotice: false,
  interpolation: {
    escapeValue: false,
  },
});

/** main.jsx chờ promise này trước khi render để lần vẽ đầu đã có chữ. */
export const i18nReady = Promise.all([
  ensureLanguageBundle(FALLBACK_LANGUAGE),
  initialLanguage !== FALLBACK_LANGUAGE
    ? ensureLanguageBundle(initialLanguage)
    : null,
]).then(() => i18n);

export default i18n;
