/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      /** Đồng bộ với `src/styles/tokens.css`. */
      colors: {
        brand: {
          50: "#eef5fc",
          100: "#d7e7f8",
          200: "#b0cff0",
          500: "#2f7fd0",
          600: "#1d64b5",
          700: "#174f91",
          800: "#133f72",
        },
        leaf: { 500: "#5fa833" },
      },
      fontFamily: {
        sans: [
          "Inter",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "system-ui",
          "sans-serif",
        ],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        card: "0 1px 3px rgba(15, 23, 42, 0.08), 0 1px 2px rgba(15, 23, 42, 0.04)",
        pop: "0 16px 40px -12px rgba(15, 23, 42, 0.22)",
      },
      animation: {
        fadeIn: "fadeIn 0.3s ease-out",
        slideDown: "slideDown 0.3s ease-out",
        slideUp: "slideUp 0.3s ease-out",
        /** Popup bật lên — UnifiedModal, hộp xác nhận. */
        popIn: "popIn 0.22s cubic-bezier(0.16, 1, 0.3, 1)",
        backdropIn: "backdropIn 0.18s ease-out",
      },
      keyframes: {
        popIn: {
          "0%": { opacity: 0, transform: "translateY(10px) scale(0.96)" },
          "100%": { opacity: 1, transform: "translateY(0) scale(1)" },
        },
        backdropIn: {
          "0%": { opacity: 0 },
          "100%": { opacity: 1 },
        },
        fadeIn: {
          "0%": { opacity: 0, transform: "scale(0.95)" },
          "100%": { opacity: 1, transform: "scale(1)" },
        },
        slideDown: {
          "0%": { opacity: 0, transform: "translateY(-8px)" },
          "100%": { opacity: 1, transform: "translateY(0)" },
        },
        slideUp: {
          "0%": { opacity: 0, transform: "translateY(30px) scale(0.95)" },
          "100%": { opacity: 1, transform: "translateY(0) scale(1)" },
        },
      },
    },
  },
  plugins: [],
};
