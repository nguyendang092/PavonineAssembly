import { useRef, useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { LuCopy, LuDownload, LuPrinter } from "react-icons/lu";
import QRCode from "qrcode";
import { toast } from "../../components/ui/toast";
import {
  buttonClass,
  cardClass,
  cx,
  fieldBaseClass,
} from "@/components/ui/uiClasses";
import PageHeader from "@/components/ui/PageHeader";

const QR_BTN_PRIMARY = buttonClass({ variant: "primary" });
const QR_BTN_SECONDARY = buttonClass();
const QR_SAMPLE_VALUE = "BN96-63323A DZ9M";

/**
 * Chuẩn hoá mã màu hex về dạng `#RRGGBB` (thêm `#`, mở rộng dạng 3 ký tự, đệm 0).
 * Ô nhập giữ nguyên chữ người dùng đang gõ; chỉ QR và ô màu xem trước dùng giá trị đã chuẩn hoá.
 */
function validateHexColor(raw) {
  if (!raw) return "#000000";
  let color = String(raw).trim();
  if (!color.startsWith("#")) color = "#" + color;
  const match = color.match(/#([0-9a-fA-F]*)/);
  if (!match || !match[1]) return "#000000";
  let hex = match[1].toUpperCase();
  if (hex.length === 3) {
    hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  }
  if (hex.length !== 6) hex = (hex + "000000").substring(0, 6);
  return "#" + hex;
}

function QRCodeGenerator() {
  const { t } = useTranslation();
  const [qrValue, setQrValue] = useState(QR_SAMPLE_VALUE);
  const [qrSize, setQrSize] = useState(200);
  const [fgColor, setFgColor] = useState("#000000");
  const [bgColor, setBgColor] = useState("#ffffff");
  const ERROR_LEVEL = "H";
  const canvasRef = useRef(null);

  const validFgColor = validateHexColor(fgColor);
  const validBgColor = validateHexColor(bgColor);

  useEffect(() => {
    if (!canvasRef.current) return;
    if (!qrValue) {
      const ctx =
        canvasRef.current.getContext && canvasRef.current.getContext("2d");
      if (ctx)
        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      return;
    }

    QRCode.toCanvas(canvasRef.current, qrValue, {
      width: qrSize,
      margin: 2,
      color: { dark: validFgColor, light: validBgColor },
      errorCorrectionLevel: ERROR_LEVEL,
    }).catch((err) => console.error(err));
  }, [qrValue, qrSize, validFgColor, validBgColor]);

  const showToast = (msg = "", type = "info") => {
    if (!msg) return;
    toast.show({ type, message: msg, duration: 1800 });
  };

  const handleDownloadQR = async (format = "png") => {
    if (!canvasRef.current || !qrValue)
      return showToast(t("qrCode.noQrToDownload"), "warning");
    try {
      if (format === "png") {
        const image = canvasRef.current.toDataURL("image/png");
        const link = document.createElement("a");
        link.href = image;
        link.download = `qrcode-${Date.now()}.png`;
        link.style.display = "none";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else if (format === "svg") {
        const svg = await QRCode.toString(qrValue, {
          width: qrSize,
          margin: 2,
          color: { dark: validFgColor, light: validBgColor },
          errorCorrectionLevel: ERROR_LEVEL,
          type: "image/svg+xml",
        });
        const blob = new Blob([svg], { type: "image/svg+xml" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `qrcode-${Date.now()}.svg`;
        link.style.display = "none";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }
      showToast(t("qrCode.downloaded"), "success");
    } catch (e) {
      console.error(e);
      showToast(t("qrCode.downloadFailed"), "error");
    }
  };

  const handlePrintQR = () => {
    if (!canvasRef.current || !qrValue)
      return showToast(t("qrCode.noQrToPrint"), "warning");
    try {
      const image = canvasRef.current.toDataURL("image/png");
      const w = window.open("", "_blank");
      if (!w) return showToast(t("qrCode.popupBlocked"), "warning");
      w.document.write(
        `<!doctype html><html><head><title>${t("qrCode.printTitle")}</title><style>body{margin:0;display:flex;align-items:center;justify-content:center;height:100vh}</style></head><body><img src="${image}" style="max-width:90%;height:auto" onload="window.print();setTimeout(()=>window.close(),200)"/></body></html>`,
      );
      w.document.close();
    } catch (e) {
      console.error(e);
      showToast(t("qrCode.printFailed"), "error");
    }
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(qrValue || "");
      showToast(t("qrCode.copied"), "success");
    } catch (e) {
      console.error(e);
      showToast(t("qrCode.copyFailed"), "error");
    }
  };

  return (
    <div className="min-h-full px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <PageHeader
          className="mb-6"
          title={t("qrCode.title")}
          subtitle={t("qrCode.subtitle")}
          actions={
            <button
              type="button"
              onClick={() => {
                setQrValue(QR_SAMPLE_VALUE);
                showToast(t("qrCode.resetSampleDone"), "success");
              }}
              className={QR_BTN_SECONDARY}
            >
              {t("qrCode.resetSample")}
            </button>
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Controls area (span 2 on large) */}
          <section className={cx(cardClass, "p-5 lg:col-span-2")}>
            <label
              htmlFor="qr-value"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              {t("qrCode.content")}
            </label>
            <textarea
              id="qr-value"
              value={qrValue}
              onChange={(e) => setQrValue(e.target.value)}
              placeholder={t("qrCode.contentPlaceholder")}
              className={cx(
                "min-h-[140px] w-full resize-y p-4 font-mono text-sm",
                fieldBaseClass,
              )}
            />

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="qr-size"
                  className="text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  {t("qrCode.size")}:{" "}
                  <span className="font-semibold">{qrSize}px</span>
                </label>
                <input
                  id="qr-size"
                  type="range"
                  min="50"
                  max="200"
                  step="10"
                  value={qrSize}
                  onChange={(e) => setQrSize(Number(e.target.value))}
                  className="mt-2 w-full accent-brand-600"
                />
                <div className="flex justify-between text-xs text-slate-400 mt-1">
                  <span>50</span>
                  <span>200</span>
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t("qrCode.color")}
                </p>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <div>
                    <label
                      htmlFor="qr-fg-hex"
                      className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                    >
                      {t("qrCode.fgColor")}
                    </label>
                    <div className="flex items-center">
                      <div className="flex w-full items-center overflow-hidden rounded-lg border border-slate-200 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/30 dark:border-slate-600">
                        <input
                          type="color"
                          value={validFgColor}
                          aria-label={t("qrCode.fgColor")}
                          onChange={(e) => setFgColor(e.target.value)}
                          className="w-12 h-10 p-0 appearance-none border-0 bg-transparent"
                        />
                        <input
                          id="qr-fg-hex"
                          value={fgColor}
                          spellCheck={false}
                          onChange={(e) => setFgColor(e.target.value)}
                          onBlur={() => setFgColor(validFgColor)}
                          className="h-10 min-w-0 flex-1 border-0 bg-transparent px-3 font-mono text-sm text-slate-900 focus:outline-none dark:text-slate-100"
                        />
                      </div>
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="qr-bg-hex"
                      className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                    >
                      {t("qrCode.bgColor")}
                    </label>
                    <div className="flex items-center">
                      <div className="flex w-full items-center overflow-hidden rounded-lg border border-slate-200 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/30 dark:border-slate-600">
                        <input
                          type="color"
                          value={validBgColor}
                          aria-label={t("qrCode.bgColor")}
                          onChange={(e) => setBgColor(e.target.value)}
                          className="w-12 h-10 p-0 appearance-none border-0 bg-transparent"
                        />
                        <input
                          id="qr-bg-hex"
                          value={bgColor}
                          spellCheck={false}
                          onChange={(e) => setBgColor(e.target.value)}
                          onBlur={() => setBgColor(validBgColor)}
                          className="h-10 min-w-0 flex-1 border-0 bg-transparent px-3 font-mono text-sm text-slate-900 focus:outline-none dark:text-slate-100"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleDownloadQR("png")}
                className={QR_BTN_PRIMARY}
              >
                <LuDownload className="h-4 w-4" aria-hidden />
                {t("qrCode.downloadPng")}
              </button>
              <button
                type="button"
                onClick={() => handleDownloadQR("svg")}
                className={QR_BTN_SECONDARY}
              >
                <LuDownload className="h-4 w-4" aria-hidden />
                {t("qrCode.downloadSvg")}
              </button>
              <button
                type="button"
                onClick={handlePrintQR}
                className={QR_BTN_SECONDARY}
              >
                <LuPrinter className="h-4 w-4" aria-hidden />
                {t("qrCode.print")}
              </button>
              <button
                type="button"
                onClick={copyToClipboard}
                className={QR_BTN_SECONDARY}
              >
                <LuCopy className="h-4 w-4" aria-hidden />
                {t("qrCode.copyContent")}
              </button>
              <div className="ml-auto text-xs text-slate-500 dark:text-slate-400">
                {t("qrCode.errorLevel")}{" "}
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {ERROR_LEVEL}
                </span>
              </div>
            </div>
          </section>

          {/* Preview sidebar */}
          <aside
            className={cx(cardClass, "flex flex-col items-center gap-4 p-5")}
          >
            <div className="w-full flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-full border bg-white flex items-center justify-center overflow-hidden p-0.5">
                  <div
                    className="w-full h-full rounded-full"
                    style={{ background: validFgColor }}
                  />
                </div>
                <span className="text-sm text-slate-600 dark:text-slate-300">
                  {t("qrCode.qrColor")}
                </span>
                <div className="w-6 h-6 rounded-full border bg-white flex items-center justify-center ml-3 overflow-hidden p-0.5">
                  <div
                    className="w-full h-full rounded-full"
                    style={{ background: validBgColor }}
                  />
                </div>
                <span className="text-sm text-slate-600 dark:text-slate-300">
                  {t("qrCode.background")}
                </span>
              </div>
              <div className="text-xs text-slate-400">
                {qrValue ? t("qrCode.preview") : t("qrCode.empty")}
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 bg-white p-4 dark:border-slate-700 dark:bg-slate-950">
              <div
                style={{
                  width: Math.min(qrSize, 320),
                  height: Math.min(qrSize, 320),
                }}
              >
                <canvas
                  ref={canvasRef}
                  style={{ width: "100%", height: "auto", display: "block" }}
                />
              </div>
            </div>

            <div className="w-full rounded-md bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-800/80 dark:text-slate-300">
              <div className="truncate font-mono text-xs">
                {qrValue || t("qrCode.noContent")}
              </div>
              <div className="text-xs text-slate-400 mt-1">
                {qrSize} x {qrSize}px
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default QRCodeGenerator;
