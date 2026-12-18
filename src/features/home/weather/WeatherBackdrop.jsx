import { memo, useEffect, useRef } from "react";
import { sceneKeyFor, WEATHER_SCENES } from "./weatherScenes";

/** Trần mật độ điểm ảnh — hiệu ứng mờ nhẹ, không cần 2x/3x; giữ FPS trên màn retina. */
const MAX_DPR = 1.5;

/**
 * Lớp nền thời tiết: lớp phủ màu (`--weather-overlay`) + canvas hiệu ứng.
 * Đặt trong phần tử `position: relative`; không nhận chuột, nằm dưới nội dung.
 * - Dừng vẽ khi tab ẩn (`document.hidden`) hoặc canvas cuộn khỏi màn hình.
 * - `reducedMotion`: vẽ một khung tĩnh, không chớp sáng.
 *
 * @param {{
 *   condition: import("./weatherCodes").WeatherCondition | null,
 *   isDay: boolean,
 *   enabled: boolean,
 *   reducedMotion: boolean,
 * }} props
 */
function WeatherBackdrop({ condition, isDay, enabled, reducedMotion }) {
  const canvasRef = useRef(null);
  const active = Boolean(enabled && condition);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!active || !canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const scene = WEATHER_SCENES[sceneKeyFor(condition, isDay)];
    let w = 0;
    let h = 0;
    let state = null;
    let raf = 0;
    let last = 0;
    let onScreen = true;

    const frame = (dt) => {
      ctx.clearRect(0, 0, w, h);
      scene.draw(ctx, state, w, h, dt, { reducedMotion });
    };

    const loop = (t) => {
      const dt = last ? Math.min(3, (t - last) / (1000 / 60)) : 1;
      last = t;
      frame(dt);
      raf = requestAnimationFrame(loop);
    };

    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    };
    const start = () => {
      if (reducedMotion || raf || document.hidden || !onScreen || !w) return;
      raf = requestAnimationFrame(loop);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      state = scene.create(w, h);
      if (reducedMotion) frame(0);
      else start();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) start();
      else stop();
    });
    io.observe(canvas);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [active, condition, isDay, reducedMotion]);

  return (
    <div
      className={`hd-weather-fx${active ? " is-on" : ""}`}
      aria-hidden="true"
    >
      <div className="hd-weather-fx__tint" />
      {active ? (
        <canvas ref={canvasRef} className="hd-weather-fx__canvas" />
      ) : null}
    </div>
  );
}

export default memo(WeatherBackdrop);
