import "./assemblyLineScene.css";

const ROLLERS = [26, 58, 90, 122, 154, 186];
const BOXES = 3;
const SIZE_CLASS = {
  sm: "al-scene--sm",
  md: "al-scene--md",
  lg: "al-scene--lg",
  xl: "al-scene--xl",
};

/**
 * Hình minh hoạ đang tải dùng chung toàn app: băng chuyền chở ba hộp (màu ba mã hàng) vào thùng
 * carton mặt cười. Chỉ SVG + CSS; màu theo token (`--app-*`) nên chạy được ở nền sáng lẫn `html.dark`,
 * vùng có nền riêng ghi đè biến `--al-*`. `prefers-reduced-motion` → đứng yên.
 * Chỉ là hình (aria-hidden) — chữ trạng thái do nơi dùng (thường là `LoadingBlock`) hiển thị.
 *
 * @param {{ size?: "sm" | "md" | "lg" | "xl", className?: string }} props
 */
export default function AssemblyLineScene({ size = "md", className = "" }) {
  return (
    <svg
      className={`al-scene ${SIZE_CLASS[size] ?? SIZE_CLASS.md} ${className}`}
      viewBox="0 0 280 124"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="al-belt" x="10" y="80" width="196" height="14" rx="7" />
      <line className="al-track" x1="18" y1="80.5" x2="198" y2="80.5" />
      {ROLLERS.map((x) => (
        <g key={x} className="al-roller">
          <circle cx={x} cy="87" r="4.5" />
          <line x1={x - 3} y1="87" x2={x + 3} y2="87" />
        </g>
      ))}
      <rect className="al-leg" x="30" y="94" width="4" height="22" rx="2" />
      <rect className="al-leg" x="182" y="94" width="4" height="22" rx="2" />

      {Array.from({ length: BOXES }, (_, i) => (
        <g
          key={i}
          className={`al-box al-box--${i + 1}`}
          style={
            /** @type {any} */ ({ animationDelay: `${i * 1.2}s`, "--i": i })
          }
        >
          <rect x="12" y="60" width="22" height="19" rx="4" />
          <rect className="al-box__tape" x="12" y="66" width="22" height="3" />
        </g>
      ))}

      <g className="al-carton">
        <path className="al-flap" d="M216 78 L206 68 L232 68 L238 78 Z" />
        <path className="al-flap" d="M270 78 L280 68 L254 68 L248 78 Z" />
        <rect
          className="al-carton__body"
          x="216"
          y="78"
          width="54"
          height="38"
          rx="5"
        />
        <circle className="al-face" cx="234" cy="93" r="2.4" />
        <circle className="al-face" cx="252" cy="93" r="2.4" />
        <path className="al-smile" d="M235 101 Q243 108 251 101" />
      </g>

      <g className="al-sparkles">
        <path d="M226 52 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" />
        <path d="M258 46 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5z" />
        <path d="M246 34 l1 3 3 1 -3 1 -1 3 -1 -3 -3 -1 3 -1z" />
      </g>
    </svg>
  );
}
