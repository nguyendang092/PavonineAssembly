import { Component } from "react";
import { useTranslation } from "react-i18next";
import { LuRefreshCw, LuTriangleAlert } from "react-icons/lu";
import { isChunkLoadError } from "@/utils/lazyImport";

/**
 * Màn báo lỗi thay cho vùng bị hỏng. Không dùng context (theme, router, user) để vẫn
 * hiển thị được khi chính các provider đó lỗi.
 */
function ErrorFallback({ error, onRetry, fullPage }) {
  const { t } = useTranslation();
  const chunk = isChunkLoadError(error);
  const detail = String(error?.message ?? error ?? "").slice(0, 400);

  return (
    <div
      role="alert"
      className={`mx-auto flex max-w-lg flex-col items-center justify-center px-4 py-16 text-center ${
        fullPage ? "min-h-screen" : "min-h-[50vh]"
      }`}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
        <LuTriangleAlert className="h-6 w-6" aria-hidden />
      </span>
      <h1 className="mt-4 text-xl font-semibold text-slate-800 dark:text-slate-100">
        {t(
          chunk
            ? "common.errorBoundaryChunkTitle"
            : "common.errorBoundaryTitle",
        )}
      </h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        {t(
          chunk ? "common.errorBoundaryChunkHint" : "common.errorBoundaryHint",
        )}
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
        {!chunk && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-900"
          >
            {t("common.errorBoundaryRetry")}
          </button>
        )}
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
        >
          <LuRefreshCw className="h-4 w-4" aria-hidden />
          {t("common.errorBoundaryReload")}
        </button>
      </div>
      {detail && !chunk && (
        <details className="mt-6 w-full text-left text-xs text-slate-500 dark:text-slate-400">
          <summary className="cursor-pointer select-none text-center">
            {t("common.errorBoundaryDetails")}
          </summary>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-slate-100 p-3 font-mono dark:bg-slate-800">
            {detail}
          </pre>
        </details>
      )}
    </div>
  );
}

/**
 * Chặn lỗi render để một trang hỏng không làm trắng cả app.
 * - `resetKey`: đổi giá trị (vd. pathname) thì tự xoá lỗi — chuyển trang là thoát màn lỗi.
 * - `fullPage`: màn lỗi phủ cả màn hình (boundary gốc ngoài cùng).
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, errorKey: props.resetKey };
    this.handleRetry = this.handleRetry.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  static getDerivedStateFromProps(props, state) {
    if (props.resetKey !== state.errorKey) {
      return { error: null, errorKey: props.resetKey };
    }
    return null;
  }

  componentDidCatch(error, info) {
    console.error("[ErrorBoundary]", error, info?.componentStack);
  }

  handleRetry() {
    this.setState({ error: null });
  }

  render() {
    if (this.state.error) {
      return (
        <ErrorFallback
          error={this.state.error}
          onRetry={this.handleRetry}
          fullPage={this.props.fullPage}
        />
      );
    }
    return this.props.children;
  }
}
