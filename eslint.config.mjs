// ESLint (flat config) cho Pavonine Assembly — chạy: npm run lint  /  npm run lint:fix
import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default [
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "android/**",
      "ios/**",
      "public/**",
      "functions/node_modules/**",
      "coverage/**",
      ".agents/**",
      ".claude/**",
    ],
  },

  js.configs.recommended,

  // Mã chung: ES module, cú pháp JSX.
  {
    files: ["**/*.{js,jsx,mjs}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    linterOptions: {
      reportUnusedDisableDirectives: "warn",
    },
    rules: {
      "no-unused-vars": [
        "error",
        {
          args: "none",
          caughtErrors: "none",
          ignoreRestSiblings: true,
          varsIgnorePattern: "^_",
        },
      ],
      "no-empty": ["error", { allowEmptyCatch: true }],
      eqeqeq: ["error", "always", { null: "ignore" }],
      "prefer-const": "error",
      "no-var": "error",
    },
  },

  // Ứng dụng React chạy trên trình duyệt.
  {
    files: ["src/**/*.{js,jsx}"],
    languageOptions: {
      globals: { ...globals.browser },
    },
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      // Log tạm phải gỡ trước khi commit; cảnh báo / lỗi thật dùng console.warn / console.error.
      "no-console": ["error", { allow: ["warn", "error"] }],
      // exceljs (~1 MB) chỉ nạp lười qua một cửa — `loadExcelJS()` trong utils/excelLibs.js.
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "exceljs",
              message: "Dùng `await loadExcelJS()` từ @/utils/excelLibs (nạp lười, một cách duy nhất).",
            },
          ],
        },
      ],
    },
  },

  // Ranh giới tầng: phần dùng chung không phụ thuộc vào feature cụ thể.
  {
    files: [
      "src/components/ui/**/*.{js,jsx}",
      "src/hooks/**/*.{js,jsx}",
      "src/utils/**/*.{js,jsx}",
      "src/services/**/*.{js,jsx}",
      "src/domain/**/*.{js,jsx}",
    ],
    ignores: ["**/*.test.{js,jsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "exceljs",
              message: "Dùng `await loadExcelJS()` từ @/utils/excelLibs (nạp lười, một cách duy nhất).",
            },
          ],
          patterns: [
            {
              group: ["@/features/*", "@/features/**", "../features/*", "../../features/*", "../../../features/*"],
              message:
                "components/ui, hooks, utils, services, domain là tầng dùng chung — không import từ features. Chuyển phần dùng chung xuống tầng này (logic nghiệp vụ thuần: src/domain).",
            },
          ],
        },
      ],
    },
  },

  // Test (Vitest) — import rõ từ "vitest", chỉ cần thêm global của Node.
  {
    files: ["**/*.test.{js,jsx,mjs}", "src/features/**/__testHelpers__/**"],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      // Test đọc lại file Excel bằng exceljs trên Node.
      "no-restricted-imports": "off",
    },
  },

  // Cloud Functions, script, rules và file cấu hình chạy bằng Node.
  {
    files: [
      "scripts/**/*.mjs",
      "firebase/**/*.mjs",
      "functions/**/*.{js,mjs}",
      "*.config.{js,mjs}",
    ],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
];
