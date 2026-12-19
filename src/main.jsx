import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { LoadingProvider } from "./contexts/LoadingContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import ToastViewport from "./components/ui/ToastViewport";
import ConfirmDialogHost from "./components/ui/ConfirmDialogHost";
import ErrorBoundary from "./components/ui/ErrorBoundary";
import { initThemeFromStorage } from "./utils/theme";
import { i18nReady } from "./config/i18n";
import "./styles/index.css";

initThemeFromStorage();

// Chờ bản dịch của ngôn ngữ đang dùng (chunk nhỏ, tải song song với App).
i18nReady.finally(() => {
  ReactDOM.createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <ErrorBoundary fullPage>
        <ThemeProvider>
          <LoadingProvider>
            <App />
            <ToastViewport />
            <ConfirmDialogHost />
          </LoadingProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </React.StrictMode>,
  );
});
