/**
 * Cảnh canvas cho từng trạng thái thời tiết. Mỗi cảnh: `create(w, h)` → state, `draw(ctx, state, w, h, dt, opts)`.
 * `dt` chuẩn hoá theo 60 fps (1 = một khung 16.7 ms) để tốc độ không đổi khi FPS dao động.
 * Trang chủ luôn nền tối: hạt dùng màu sáng, alpha thấp — thẻ kính phía trên làm mờ thêm.
 */

const rand = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

/** Số hạt theo diện tích, có trần để giữ FPS trên màn lớn. */
const countFor = (w, h, perPx, max) =>
  Math.min(max, Math.max(12, Math.round((w * h) / perPx)));

const DROP_ALPHAS = [0.2, 0.3, 0.4];

function makeDrops(w, h, heavy) {
  const n = countFor(w, h, heavy ? 5200 : 8000, heavy ? 260 : 180);
  return Array.from({ length: n }, () => ({
    x: rand(0, w),
    y: rand(-h, h),
    len: rand(12, heavy ? 24 : 20),
    speed: rand(heavy ? 11 : 8, heavy ? 16 : 13),
    // 3 mức độ đậm — vẽ gộp mỗi mức một lần stroke thay vì mỗi hạt một lần.
    band: Math.floor(rand(0, DROP_ALPHAS.length)),
  }));
}

function drawDrops(ctx, drops, w, h, dt, slant) {
  ctx.lineWidth = 1;
  ctx.lineCap = "round";
  for (const d of drops) {
    d.y += d.speed * dt;
    d.x += slant * d.speed * dt;
    if (d.y - d.len > h) {
      d.y = rand(-60, -10);
      d.x = rand(-40, w);
    }
  }
  for (let b = 0; b < DROP_ALPHAS.length; b += 1) {
    ctx.strokeStyle = `rgba(186, 230, 253, ${DROP_ALPHAS[b]})`;
    ctx.beginPath();
    for (const d of drops) {
      if (d.band !== b) continue;
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - slant * d.len, d.y - d.len);
    }
    ctx.stroke();
  }
}

function makeClouds(w, h, n, alphaMax) {
  return Array.from({ length: n }, () => {
    const r = rand(90, 180);
    return {
      x: rand(-r, w + r),
      y: rand(h * 0.02, h * 0.55),
      r,
      speed: rand(0.08, 0.28),
      alpha: rand(alphaMax * 0.5, alphaMax),
      puffs: Array.from({ length: 4 }, () => ({
        dx: rand(-r * 0.9, r * 0.9),
        dy: rand(-r * 0.25, r * 0.25),
        k: rand(0.55, 1),
      })),
    };
  });
}

function drawClouds(ctx, clouds, w, dt, tint) {
  for (const c of clouds) {
    c.x += c.speed * dt;
    if (c.x - c.r * 2 > w) c.x = -c.r * 2;
    for (const p of c.puffs) {
      const rr = c.r * p.k;
      const g = ctx.createRadialGradient(
        c.x + p.dx,
        c.y + p.dy,
        0,
        c.x + p.dx,
        c.y + p.dy,
        rr,
      );
      g.addColorStop(0, `rgba(${tint}, ${c.alpha})`);
      g.addColorStop(1, `rgba(${tint}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c.x + p.dx, c.y + p.dy, rr, 0, TAU);
      ctx.fill();
    }
  }
}

const GLOW_RES = 256;
const RAY_RES = 512;

/**
 * Canvas phụ vuông `size`×`size`, vẽ một lần. Trả null khi không có DOM (test/SSR) — cảnh bỏ qua lớp đó.
 * @param {number} size
 * @param {(g: CanvasRenderingContext2D, size: number) => void} paint
 * @returns {HTMLCanvasElement | null}
 */
function makeLayer(size, paint) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext("2d");
  if (!g) return null;
  paint(g, size);
  return canvas;
}

export const WEATHER_SCENES = {
  clearDay: {
    // Quầng sáng và tia nắng là gradient mềm: vẽ sẵn một lần ở độ phân giải thấp lên canvas phụ,
    // mỗi khung chỉ drawImage (phóng to + xoay). Tạo gradient mỗi khung trên vùng lớn làm tụt FPS.
    create: (w, h) => {
      const R = Math.max(w, h) * 0.9;
      const glowR = R * 0.6;
      const glowLayer = makeLayer(GLOW_RES, (g, size) => {
        const c = size / 2;
        const grad = g.createRadialGradient(c, c, 0, c, c, c);
        grad.addColorStop(0, "rgba(253, 224, 140, 0.26)");
        grad.addColorStop(0.35, "rgba(251, 191, 36, 0.09)");
        grad.addColorStop(1, "rgba(251, 191, 36, 0)");
        g.fillStyle = grad;
        g.fillRect(0, 0, size, size);
      });
      const rayLayer = makeLayer(RAY_RES, (g, size) => {
        const c = size / 2;
        g.translate(c, c);
        for (let i = 0; i < 9; i += 1) {
          const a = (i / 9) * TAU;
          const grad = g.createLinearGradient(
            0,
            0,
            Math.cos(a) * c,
            Math.sin(a) * c,
          );
          grad.addColorStop(0, "rgba(253, 230, 160, 0.07)");
          grad.addColorStop(1, "rgba(253, 230, 160, 0)");
          g.fillStyle = grad;
          g.beginPath();
          g.moveTo(0, 0);
          g.arc(0, 0, c, a - 0.05, a + 0.05);
          g.closePath();
          g.fill();
        }
      });
      return { angle: 0, R, glowR, glowLayer, rayLayer };
    },
    draw(ctx, s, w, h, dt) {
      s.angle += 0.0009 * dt;
      const cx = w * 0.86;
      const cy = -h * 0.08;
      if (s.glowLayer) {
        ctx.drawImage(
          s.glowLayer,
          cx - s.glowR,
          cy - s.glowR,
          s.glowR * 2,
          s.glowR * 2,
        );
      }
      if (s.rayLayer) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(s.angle);
        ctx.drawImage(s.rayLayer, -s.R, -s.R, s.R * 2, s.R * 2);
        ctx.restore();
      }
    },
  },

  clearNight: {
    create: (w, h) => ({
      stars: Array.from({ length: countFor(w, h, 14000, 90) }, () => ({
        x: rand(0, w),
        y: rand(0, h * 0.8),
        r: rand(0.5, 1.4),
        phase: rand(0, TAU),
        speed: rand(0.01, 0.03),
      })),
    }),
    draw(ctx, s, w, h, dt) {
      const glow = ctx.createRadialGradient(
        w * 0.85,
        h * 0.05,
        0,
        w * 0.85,
        h * 0.05,
        Math.max(w, h) * 0.4,
      );
      glow.addColorStop(0, "rgba(199, 210, 254, 0.12)");
      glow.addColorStop(1, "rgba(199, 210, 254, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      for (const st of s.stars) {
        st.phase += st.speed * dt;
        ctx.fillStyle = `rgba(226, 232, 255, ${0.25 + 0.35 * (0.5 + 0.5 * Math.sin(st.phase))})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, TAU);
        ctx.fill();
      }
    },
  },

  cloudy: {
    create: (w, h) => ({
      clouds: makeClouds(w, h, Math.min(9, Math.ceil(w / 220)), 0.075),
    }),
    draw(ctx, s, w, h, dt) {
      drawClouds(ctx, s.clouds, w, dt, "203, 213, 225");
    },
  },

  rain: {
    create: (w, h) => ({
      drops: makeDrops(w, h, false),
      clouds: makeClouds(w, h, 5, 0.05),
    }),
    draw(ctx, s, w, h, dt) {
      drawClouds(ctx, s.clouds, w, dt * 0.6, "148, 163, 184");
      drawDrops(ctx, s.drops, w, h, dt, 0.12);
    },
  },

  storm: {
    create: (w, h) => ({
      drops: makeDrops(w, h, true),
      clouds: makeClouds(w, h, 6, 0.06),
      flash: 0,
      nextFlash: rand(240, 520), // khung hình (~4–9 s)
      flicker: 0,
    }),
    draw(ctx, s, w, h, dt, opts) {
      drawClouds(ctx, s.clouds, w, dt * 0.8, "148, 163, 184");
      drawDrops(ctx, s.drops, w, h, dt, 0.2);
      if (opts.reducedMotion) return; // không chớp sáng khi người dùng giảm chuyển động
      s.nextFlash -= dt;
      if (s.nextFlash <= 0) {
        s.flash = 1;
        s.flicker = Math.random() < 0.55 ? 9 : 0; // đôi khi chớp hai nhịp
        s.nextFlash = rand(240, 540);
      }
      if (s.flicker > 0) {
        s.flicker -= dt;
        if (s.flicker <= 0) s.flash = Math.max(s.flash, 0.7);
      }
      if (s.flash > 0) {
        // Đỉnh 0.16 — đủ thấy, không loá; tắt dần trong ~15 khung.
        ctx.fillStyle = `rgba(226, 232, 255, ${0.16 * s.flash})`;
        ctx.fillRect(0, 0, w, h);
        s.flash = Math.max(0, s.flash - 0.07 * dt);
      }
    },
  },

  fog: {
    create: (w, h) => ({
      bands: Array.from({ length: 4 }, (_, i) => ({
        y: h * (0.15 + i * 0.2),
        x: rand(0, w),
        speed: rand(0.1, 0.25) * (i % 2 ? -1 : 1),
        alpha: rand(0.06, 0.1),
      })),
    }),
    draw(ctx, s, w, h, dt) {
      for (const b of s.bands) {
        b.x += b.speed * dt;
        if (b.x > w * 1.5) b.x = -w * 0.5;
        if (b.x < -w * 0.5) b.x = w * 1.5;
        const rx = w * 0.7;
        const ry = h * 0.16;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(1, ry / rx);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, `rgba(226, 232, 240, ${b.alpha})`);
        g.addColorStop(1, "rgba(226, 232, 240, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    },
  },

  snow: {
    create: (w, h) => ({
      flakes: Array.from({ length: countFor(w, h, 9000, 150) }, () => ({
        x: rand(0, w),
        y: rand(-h, h),
        r: rand(1, 2.6),
        speed: rand(0.4, 1.1),
        phase: rand(0, TAU),
        alpha: rand(0.35, 0.75),
      })),
    }),
    draw(ctx, s, w, h, dt) {
      for (const f of s.flakes) {
        f.y += f.speed * dt;
        f.phase += 0.02 * dt;
        f.x += Math.sin(f.phase) * 0.35 * dt;
        if (f.y - f.r > h) {
          f.y = rand(-40, -5);
          f.x = rand(0, w);
        }
        ctx.fillStyle = `rgba(241, 245, 255, ${f.alpha})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, TAU);
        ctx.fill();
      }
    },
  },
};

/**
 * @param {import("./weatherCodes").WeatherCondition} condition
 * @param {boolean} isDay
 */
export function sceneKeyFor(condition, isDay) {
  if (condition === "clear") return isDay ? "clearDay" : "clearNight";
  return condition;
}
