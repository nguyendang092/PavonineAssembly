import {
  lazy,
  Suspense,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { format, parseISO } from "date-fns";
import {
  LuArrowUpRight,
  LuCircleCheck,
  LuCircleX,
  LuFactory,
  LuPercent,
  LuRefreshCw,
  LuTrendingDown,
  LuTrendingUp,
} from "react-icons/lu";
import { useUserIdentity } from "@/contexts/UserContext";
import { getNavbarUserDisplayName } from "@/components/layout/appShell/userDisplay";
import {
  orderedProcessRows,
  percentChange,
  rankDefects,
  ratePct,
} from "./homeDashboardData";
import {
  HOME_DASHBOARD_PRODUCTS,
  useHomeDashboardData,
} from "./useHomeDashboardData";
import { useWeatherEffect } from "./weather/useWeatherEffect";
import WeatherBackdrop from "./weather/WeatherBackdrop";
import WeatherSummary from "./weather/WeatherSummary";
import HomeLoadingScene from "./HomeLoadingScene";
import "./homeDashboard.css";

// recharts (~370 kB) tách khỏi chunk trang chủ; bắt đầu tải ngay khi trang nạp,
// song song với dữ liệu Firebase — trang không phải chờ thư viện biểu đồ mới hiện.
const chartsModule = import("./HomeDashboardCharts");
const Sparkline = lazy(() =>
  chartsModule.then((m) => ({ default: m.Sparkline })),
);
const TrendChart = lazy(() =>
  chartsModule.then((m) => ({ default: m.TrendChart })),
);

/** Giữ chỗ cho sparkline trong lúc thư viện biểu đồ đang tải. */
function SparkSlot(props) {
  return (
    <Suspense fallback={<div className="hd-kpi__spark" aria-hidden />}>
      <Sparkline {...props} />
    </Suspense>
  );
}

const RANGE_OPTIONS = [
  // "Hôm qua" = ngày liền trước ngày đang chọn (mặc định hôm nay → hôm qua).
  { days: 1, labelKey: "homeDashboard.rangeYesterday", fallback: "Hôm qua" },
  { days: 7, labelKey: "homeDashboard.range7", fallback: "7 ngày" },
  { days: 30, labelKey: "homeDashboard.range30", fallback: "30 ngày" },
];

const TOP_DEFECT_LIMIT = 8;
/** Từ ngần này điểm trở xuống thì ghi số ở mọi điểm; nhiều hơn chỉ ghi điểm cao nhất và điểm cuối. */
const LABEL_ALL_POINTS_MAX = 7;
const ALL_PRODUCTS = "all";
/** R9J gọi công đoạn này là CNC (areas.CNC đang dịch là "MC"). */
const PROCESS_LABEL_OVERRIDES = { CNC: "CNC" };

/** Màn hẹp (< 640px): biểu đồ không đủ chỗ ghi số ở mọi điểm. */
function useIsNarrowScreen() {
  const query = "(max-width: 639px)";
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setNarrow(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return narrow;
}

function todayKey() {
  return format(new Date(), "yyyy-MM-dd");
}

function useFormatters(locale) {
  return useMemo(() => {
    const int = new Intl.NumberFormat(locale);
    const pct = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    const compact = new Intl.NumberFormat(locale, {
      notation: "compact",
      maximumFractionDigits: 1,
    });
    return {
      int: (n) => int.format(Math.round(n ?? 0)),
      pct: (n) => (n == null ? "—" : `${pct.format(n)}%`),
      compact: (n) => compact.format(n ?? 0),
    };
  }, [locale]);
}

/* ------------------------------------------------------------------ */

function Delta({ value, unit = "%", goodWhenDown = false, fmt, caption }) {
  if (value == null || !Number.isFinite(value)) {
    return <span className="hd-delta hd-delta--flat">{caption}</span>;
  }
  const up = value > 0;
  const flat = Math.abs(value) < 0.05;
  const good = flat ? null : goodWhenDown ? !up : up;
  const Icon = up ? LuTrendingUp : LuTrendingDown;
  const tone = good == null ? "flat" : good ? "good" : "bad";
  return (
    <span className={`hd-delta hd-delta--${tone}`}>
      {!flat ? <Icon aria-hidden className="hd-delta__icon" /> : null}
      <span className="tabular-nums">
        {up ? "+" : ""}
        {fmt(value)}
        {unit}
      </span>
      <span className="hd-delta__caption">{caption}</span>
    </span>
  );
}

function KpiCard({ tone, icon: Icon, label, value, sub, delta, spark }) {
  return (
    <article className={`hd-kpi hd-kpi--${tone}`}>
      <header className="hd-kpi__head">
        <span className="hd-kpi__icon">
          <Icon aria-hidden />
        </span>
        <h2 className="hd-kpi__label">{label}</h2>
      </header>
      <div className="hd-kpi__body">
        <div className="hd-kpi__numbers">
          <p className="hd-kpi__value tabular-nums">{value}</p>
          {sub ? <p className="hd-kpi__sub">{sub}</p> : null}
          {delta}
        </div>
        {spark}
      </div>
    </article>
  );
}

function Panel({ title, actions, children, className = "" }) {
  return (
    <section className={`hd-panel ${className}`}>
      <header className="hd-panel__head">
        <h2 className="hd-panel__title">{title}</h2>
        {actions ? <div className="hd-panel__actions">{actions}</div> : null}
      </header>
      {children}
    </section>
  );
}

function Segmented({ options, value, onChange, label }) {
  return (
    <div className="hd-seg" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="hd-seg__btn"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.color ? (
            <span
              className="hd-dot"
              style={{ background: option.color }}
              aria-hidden
            />
          ) : null}
          {option.label}
        </button>
      ))}
    </div>
  );
}

function EmptyNote({ children }) {
  return <p className="hd-empty">{children}</p>;
}

/* ------------------------------------------------------------------ */

export default function HomeDashboardPage() {
  const { t, i18n } = useTranslation();
  const { user } = useUserIdentity();
  const isKo = i18n.language?.startsWith("ko");
  const locale = isKo ? "ko-KR" : "vi-VN";
  const f = useFormatters(locale);
  const tl = (key, fallback, opts) =>
    t(`homeDashboard.${key}`, { defaultValue: fallback, ...opts });

  const [rangeDays, setRangeDays] = useState(1);
  const [endDateKey, setEndDateKey] = useState(todayKey);
  const [trendMetric, setTrendMetric] = useState("totalQty");
  const [defectScope, setDefectScope] = useState(ALL_PRODUCTS);
  const narrowScreen = useIsNarrowScreen();

  // "Hôm qua" lùi 1 ngày so với ngày đang chọn; cửa sổ dữ liệu vẫn neo ở ngày đang chọn
  // nên đổi tab không phải tải / tính lại.
  // Nút tab đổi ngay; số liệu + biểu đồ vẽ lại ở lượt sau, không chặn thao tác.
  const shownRangeDays = useDeferredValue(rangeDays);
  const endOffsetDays = shownRangeDays === 1 ? 1 : 0;
  const dash = useHomeDashboardData({
    anchorDateKey: endDateKey,
    rangeDays: shownRangeDays,
    endOffsetDays,
  });
  const { current, previous, products, trend, trendKeys, rangeKeys } = dash;
  const dataEndKey = rangeKeys[rangeKeys.length - 1] ?? endDateKey;
  const firstLoad = dash.loading && !dash.loadedAt;

  const name = getNavbarUserDisplayName(user);
  const weatherFx = useWeatherEffect({ lang: isKo ? "ko" : "vi" });
  const weatherTheme = weatherFx.weather?.theme;
  const fxOn = weatherFx.effectsEnabled && Boolean(weatherFx.weather);
  const compareCaption =
    shownRangeDays === 1
      ? tl("vsYesterday", "so với hôm trước")
      : tl("vsPrevious", "so với {{days}} ngày trước", {
          days: shownRangeDays,
        });

  const ngRate = ratePct(current.ngQty, current.totalQty);
  const prevNgRate = ratePct(previous.ngQty, previous.totalQty);
  const yieldRate = ratePct(current.okQty, current.totalQty);

  const sparkData = useMemo(
    () =>
      trend.daily.map((day) => ({
        ...day,
        ngRate: ratePct(day.ngQty, day.totalQty) ?? 0,
      })),
    [trend.daily],
  );

  const trendData = useMemo(
    () =>
      trendKeys.map((dateKey, i) => {
        const point = { dateKey };
        for (const { product, trend: productTrend } of products) {
          point[product.id] = productTrend.daily[i]?.[trendMetric] ?? 0;
        }
        return point;
      }),
    [trendKeys, products, trendMetric],
  );

  const scoped =
    defectScope === ALL_PRODUCTS
      ? null
      : products.find((p) => p.product.id === defectScope);
  const scopedSummary = scoped ? scoped.current : current;
  const topDefects = rankDefects(scopedSummary.defects, TOP_DEFECT_LIMIT);
  const defectTotal = rankDefects(scopedSummary.defects).reduce(
    (sum, d) => sum + d.count,
    0,
  );
  const maxDefect = topDefects[0]?.count ?? 0;
  const processRows = orderedProcessRows(
    scopedSummary.byProcess,
    scoped?.product.reportConfig.processes,
  );
  const maxProcessNg = Math.max(0, ...processRows.map((r) => r.ngQty));

  const processLabel = (process) =>
    PROCESS_LABEL_OVERRIDES[process] ??
    t(`areas.${process}`, { defaultValue: process });
  const defectLabel = (d) => (isKo ? d.ko : d.vi);
  const defectSecondary = (d) => (isKo ? d.vi : d.ko);

  const shortDate = (key) => format(parseISO(key), "dd/MM");
  const rangeText =
    shownRangeDays === 1
      ? format(parseISO(dataEndKey), "dd/MM/yyyy")
      : `${shortDate(rangeKeys[0] ?? dataEndKey)} – ${format(
          parseISO(dataEndKey),
          "dd/MM/yyyy",
        )}`;

  /** Điểm được ghi số trên biểu đồ, theo từng mã hàng. */
  const labeledPoints = useMemo(() => {
    const result = {};
    for (const p of HOME_DASHBOARD_PRODUCTS) {
      const values = trendData.map((point) => point[p.id] ?? 0);
      if (!narrowScreen && values.length <= LABEL_ALL_POINTS_MAX) {
        result[p.id] = new Set(values.map((_, i) => i));
        continue;
      }
      const peak = values.indexOf(Math.max(...values));
      result[p.id] = new Set([peak, values.length - 1]);
    }
    return result;
  }, [trendData, narrowScreen]);

  const productOptions = HOME_DASHBOARD_PRODUCTS.map((p) => ({
    value: p.id,
    label: p.code,
    color: p.color,
  }));
  const hasAnyData = current.totalQty > 0;

  return (
    <div
      className={`hd-page${fxOn ? " hd-page--fx" : ""}`}
      aria-busy={dash.loading}
      style={
        weatherTheme
          ? {
              "--weather-accent": weatherTheme.accent,
              "--weather-overlay": fxOn ? weatherTheme.overlay : "transparent",
            }
          : undefined
      }
    >
      <WeatherBackdrop
        condition={weatherFx.weather?.condition ?? null}
        isDay={weatherFx.weather?.isDay ?? true}
        enabled={weatherFx.effectsEnabled}
        reducedMotion={weatherFx.reducedMotion}
      />
      <div className="hd-inner">
        <header className="hd-top">
          <div className="hd-top__text">
            <h1 className="hd-title">
              {name
                ? tl("greeting", "Xin chào, {{name}}", { name })
                : tl("greetingNoName", "Xin chào")}
            </h1>
            <WeatherSummary
              status={weatherFx.status}
              weather={weatherFx.weather}
              effectsEnabled={weatherFx.effectsEnabled}
              lang={isKo ? "ko" : "vi"}
              hasSavedPlace={Boolean(weatherFx.place)}
              onToggleEffects={weatherFx.toggleEffects}
              onRetry={weatherFx.reload}
              onSelectPlace={weatherFx.setPlace}
            />
            <p className="hd-subtitle">
              {tl(
                "subtitle",
                "Sản lượng và lỗi của S90D, S95H, R9J, lấy từ báo cáo sản lượng.",
              )}
            </p>
          </div>
          <div className="hd-top__controls">
            <Segmented
              label={tl("rangeLabel", "Khoảng thời gian")}
              value={rangeDays}
              onChange={setRangeDays}
              options={RANGE_OPTIONS.map((o) => ({
                value: o.days,
                label: t(o.labelKey, { defaultValue: o.fallback }),
              }))}
            />
            <label className="hd-date">
              <span className="sr-only">{tl("endDate", "Đến ngày")}</span>
              <input
                type="date"
                value={endDateKey}
                max={todayKey()}
                onChange={(e) =>
                  e.target.value && setEndDateKey(e.target.value)
                }
              />
            </label>
            <button
              type="button"
              className="hd-icon-btn"
              onClick={dash.reload}
              aria-label={tl("refresh", "Tải lại")}
              title={tl("refresh", "Tải lại")}
            >
              <LuRefreshCw
                aria-hidden
                className={dash.loading ? "hd-spin" : undefined}
              />
            </button>
          </div>
        </header>

        {dash.failedCodes.length ? (
          <p className="hd-alert" role="alert">
            {tl(
              "loadError",
              "Không tải được dữ liệu {{codes}}. Bấm Tải lại để thử lần nữa.",
              { codes: dash.failedCodes.join(", ") },
            )}
          </p>
        ) : null}

        {firstLoad ? <HomeLoadingScene /> : null}
        <div className="hd-kpis">
          <KpiCard
            tone="blue"
            icon={LuFactory}
            label={tl("kpiTotal", "Tổng sản lượng")}
            value={f.int(current.totalQty)}
            sub={rangeText}
            delta={
              <Delta
                value={percentChange(current.totalQty, previous.totalQty)}
                fmt={f.compact}
                caption={compareCaption}
              />
            }
            spark={
              <SparkSlot data={sparkData} dataKey="totalQty" color="#60a5fa" />
            }
          />
          <KpiCard
            tone="teal"
            icon={LuCircleCheck}
            label={tl("kpiOk", "Hàng đạt")}
            value={f.int(current.okQty)}
            sub={tl("yieldRate", "Tỷ lệ đạt {{pct}}", {
              pct: f.pct(yieldRate),
            })}
            delta={
              <Delta
                value={percentChange(current.okQty, previous.okQty)}
                fmt={f.compact}
                caption={compareCaption}
              />
            }
            spark={
              <SparkSlot data={sparkData} dataKey="okQty" color="#2dd4bf" />
            }
          />
          <KpiCard
            tone="violet"
            icon={LuCircleX}
            label={tl("kpiNg", "Hàng lỗi")}
            value={f.int(current.ngQty)}
            sub={tl("defectKinds", "{{count}} loại lỗi", {
              count: rankDefects(current.defects).length,
            })}
            delta={
              <Delta
                value={percentChange(current.ngQty, previous.ngQty)}
                goodWhenDown
                fmt={f.compact}
                caption={compareCaption}
              />
            }
            spark={
              <SparkSlot data={sparkData} dataKey="ngQty" color="#c4a1ff" />
            }
          />
          <KpiCard
            tone="amber"
            icon={LuPercent}
            label={tl("kpiNgRate", "Tỷ lệ lỗi")}
            value={f.pct(ngRate)}
            sub={tl("ngOfTotal", "{{ng}} / {{total}} sản phẩm", {
              ng: f.int(current.ngQty),
              total: f.int(current.totalQty),
            })}
            delta={
              <Delta
                value={
                  ngRate != null && prevNgRate != null
                    ? ngRate - prevNgRate
                    : null
                }
                unit={tl("pointUnit", " điểm")}
                goodWhenDown
                fmt={(n) =>
                  new Intl.NumberFormat(locale, {
                    maximumFractionDigits: 2,
                  }).format(n)
                }
                caption={compareCaption}
              />
            }
            spark={
              <SparkSlot data={sparkData} dataKey="ngRate" color="#fbbf24" />
            }
          />
        </div>

        <div className="hd-grid">
          <Panel
            className="hd-col-7"
            title={tl("trendTitle", "Biểu đồ sản lượng")}
            actions={
              <Segmented
                label={tl("trendMetric", "Chỉ số")}
                value={trendMetric}
                onChange={setTrendMetric}
                options={[
                  {
                    value: "totalQty",
                    label: tl("metricQty", "Sản lượng"),
                  },
                  { value: "ngQty", label: tl("metricNg", "Hàng lỗi") },
                ]}
              />
            }
          >
            <ul className="hd-legend" aria-label={tl("legend", "Chú giải")}>
              {HOME_DASHBOARD_PRODUCTS.map((p) => (
                <li key={p.id}>
                  <span
                    className="hd-dot"
                    style={{ background: p.color }}
                    aria-hidden
                  />
                  {p.code}
                </li>
              ))}
            </ul>
            <div className="hd-trend">
              <Suspense fallback={null}>
                <TrendChart
                  trendData={trendData}
                  dotted={trendKeys.length <= 7}
                  labeledPoints={labeledPoints}
                  fmtInt={f.int}
                  shortDate={shortDate}
                />
              </Suspense>
            </div>
          </Panel>

          <Panel
            className="hd-col-5"
            title={tl("productsTitle", "Theo mã hàng")}
          >
            <ul className="hd-products">
              {products.map(({ product, current: pc }) => {
                const share = ratePct(pc.totalQty, current.totalQty) ?? 0;
                const pNgRate = ratePct(pc.ngQty, pc.totalQty);
                const top = rankDefects(pc.defects, 1)[0];
                return (
                  <li key={product.id} className="hd-product">
                    <div className="hd-product__head">
                      <Link
                        to={product.path}
                        className="hd-product__code"
                        aria-label={tl("openReport", "Mở báo cáo {{code}}", {
                          code: product.code,
                        })}
                      >
                        <span
                          className="hd-dot"
                          style={{ background: product.color }}
                          aria-hidden
                        />
                        {product.code}
                        <LuArrowUpRight
                          aria-hidden
                          className="hd-product__arrow"
                        />
                      </Link>
                      <span className="hd-product__qty tabular-nums">
                        {f.int(pc.totalQty)}
                      </span>
                      <span className="hd-product__share tabular-nums">
                        {f.pct(share)}
                      </span>
                    </div>
                    <div className="hd-bar" aria-hidden>
                      <span
                        className="hd-bar__fill"
                        style={{
                          width: `${share}%`,
                          background: product.color,
                        }}
                      />
                    </div>
                    <dl className="hd-product__stats">
                      <div>
                        <dt>{tl("kpiNg", "Hàng lỗi")}</dt>
                        <dd className="tabular-nums">{f.int(pc.ngQty)}</dd>
                      </div>
                      <div>
                        <dt>{tl("kpiNgRate", "Tỷ lệ lỗi")}</dt>
                        <dd className="tabular-nums">{f.pct(pNgRate)}</dd>
                      </div>
                      <div className="hd-product__top">
                        <dt>{tl("topDefect", "Lỗi nhiều nhất")}</dt>
                        <dd>
                          {top
                            ? `${defectLabel(top)} (${f.int(top.count)})`
                            : "—"}
                        </dd>
                      </div>
                    </dl>
                  </li>
                );
              })}
            </ul>
          </Panel>

          <Panel
            className="hd-col-7"
            title={tl("defectsTitle", "Lỗi theo loại")}
            actions={
              <Segmented
                label={tl("productFilter", "Mã hàng")}
                value={defectScope}
                onChange={setDefectScope}
                options={[
                  {
                    value: ALL_PRODUCTS,
                    label: tl("allProducts", "Tất cả"),
                  },
                  ...productOptions,
                ]}
              />
            }
          >
            {topDefects.length === 0 ? (
              <EmptyNote>
                {hasAnyData
                  ? tl("noDefects", "Không ghi nhận lỗi nào trong khoảng này.")
                  : tl(
                      "emptyRange",
                      "Chưa có số liệu trong khoảng này. Nhập sản lượng ở trang báo cáo S90D, S95H hoặc R9J.",
                    )}
              </EmptyNote>
            ) : (
              <ol className="hd-defects">
                {topDefects.map((d) => (
                  <li key={d.key} className="hd-defect">
                    <div className="hd-defect__label">
                      <span className="hd-defect__name">{defectLabel(d)}</span>
                      <span className="hd-defect__alt">
                        {defectSecondary(d)}
                      </span>
                    </div>
                    <div className="hd-defect__track">
                      <ul className="hd-defect__split">
                        {(scoped ? [scoped] : products).map(
                          ({ product, current: pc }) => {
                            const n = pc.defects[d.key] ?? 0;
                            if (!n) return null;
                            return (
                              <li key={product.id}>
                                <span
                                  className="hd-dot"
                                  style={{ background: product.color }}
                                  aria-hidden
                                />
                                <span className="hd-defect__split-code">
                                  {product.code}
                                </span>
                                <span className="tabular-nums">{f.int(n)}</span>
                              </li>
                            );
                          },
                        )}
                      </ul>
                      <div className="hd-bar hd-bar--stack" aria-hidden>
                        {(scoped ? [scoped] : products).map(
                          ({ product, current: pc }) => {
                            const n = pc.defects[d.key] ?? 0;
                            if (!n) return null;
                            return (
                              <span
                                key={product.id}
                                className="hd-bar__fill"
                                style={{
                                  width: `${(n / maxDefect) * 100}%`,
                                  background: product.color,
                                }}
                                title={`${product.code}: ${f.int(n)}`}
                              />
                            );
                          },
                        )}
                      </div>
                    </div>
                    <span className="hd-defect__count tabular-nums">
                      {f.int(d.count)}
                    </span>
                    <span className="hd-defect__share tabular-nums">
                      {f.pct(ratePct(d.count, defectTotal))}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <Panel
            className="hd-col-5"
            title={
              scoped
                ? tl("processesTitleScoped", "Lỗi theo công đoạn ({{code}})", {
                    code: scoped.product.code,
                  })
                : tl("processesTitle", "Lỗi theo công đoạn")
            }
          >
            {processRows.length === 0 ? (
              <EmptyNote>
                {tl(
                  "emptyRange",
                  "Chưa có số liệu trong khoảng này. Nhập sản lượng ở trang báo cáo S90D, S95H hoặc R9J.",
                )}
              </EmptyNote>
            ) : (
              <table className="hd-process-table">
                <thead>
                  <tr>
                    <th scope="col">{tl("process", "Công đoạn")}</th>
                    <th scope="col" className="hd-num">
                      {tl("metricQty", "Sản lượng")}
                    </th>
                    <th scope="col" className="hd-num">
                      {tl("kpiNg", "Hàng lỗi")}
                    </th>
                    <th scope="col" className="hd-num">
                      {tl("kpiNgRate", "Tỷ lệ lỗi")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {processRows.map((row) => (
                    <tr key={row.process}>
                      <th scope="row">
                        <span>{processLabel(row.process)}</span>
                        <span className="hd-bar hd-bar--thin" aria-hidden>
                          <span
                            className="hd-bar__fill"
                            style={{
                              width: `${maxProcessNg ? (row.ngQty / maxProcessNg) * 100 : 0}%`,
                            }}
                          />
                        </span>
                      </th>
                      <td className="hd-num tabular-nums">
                        {f.int(row.totalQty)}
                      </td>
                      <td className="hd-num tabular-nums">
                        {f.int(row.ngQty)}
                      </td>
                      <td className="hd-num tabular-nums">
                        {f.pct(ratePct(row.ngQty, row.totalQty))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </div>

        {dash.loadedAt ? (
          <p className="hd-footnote">
            {tl(
              "updatedAt",
              "Cập nhật lúc {{time}}. Tổng sản lượng cộng mọi công đoạn, giống dòng Tổng của báo cáo.",
              {
                time: dash.loadedAt.toLocaleTimeString(locale, {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              },
            )}
          </p>
        ) : null}
      </div>
    </div>
  );
}
