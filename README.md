# Pavonine Assembly

Hệ thống nội bộ của Pavonine Vina: báo cáo sản lượng, điểm danh – giờ công – phép năm, nhiệt độ, khuôn, kho, mã QR.

React 18 + Vite 6 + Tailwind 3, dữ liệu trên Firebase Realtime Database. Bản mobile đóng gói bằng Capacitor (xem `MOBILE_BUILD.md`).

## Lệnh thường dùng

| Lệnh | Việc |
|---|---|
| `npm run dev` | Chạy dev server |
| `npm run dev:reset` | Xoá cache Vite rồi chạy lại (khi gặp lỗi "Outdated Optimize Dep") |
| `npm test` | Chạy toàn bộ test (Vitest) |
| `npm run lint` | Kiểm tra code bằng ESLint (`npm run lint:fix` để tự sửa phần sửa được) |
| `npm run typecheck` | Kiểm kiểu JS qua JSDoc (`tsconfig.typecheck.json`, phạm vi mở rộng dần) |
| `npm run check` | Lint + typecheck + test — chạy trước khi commit |
| `npm run check:circular` | Tìm vòng phụ thuộc giữa các module (madge) |
| `npm run build` | Build production vào `dist/` |
| `npm run rules:build` | Sinh `firebase/database.rules.json` từ `firebase/databaseRules.mjs` |
| `npm run deploy:rules` | Sinh rules rồi deploy Database + Storage rules lên Firebase |
| `npm run backup:db` | Sao lưu toàn bộ Realtime Database ra `backups/` (cần `firebase login`) |
| `npm run build:all` | Build web rồi đồng bộ sang Android / iOS |

Biến môi trường (tuỳ chọn) đặt trong `.env`, xem `.env.example`.

## Cấu trúc thư mục

```
src/
├─ main.jsx, App.jsx        Điểm vào, router, khung app
├─ auth/                    Đăng nhập (kèm auth.css), ProtectedRoute, đổi mật khẩu
├─ components/
│  ├─ layout/
│  │  ├─ appShell/          Header: logo, tìm trang (Ctrl K), ngôn ngữ, giao diện, menu tài khoản
│  │  ├─ sidebar/           Sidebar + khung trang; navConfig.js = danh sách trang / menu
│  │  └─ Footer.jsx
│  └─ ui/                   Component dùng chung: UnifiedModal, toast, phân trang, loading…
├─ config/                  i18n + locales (vi, ko), quyền (authRoles, featurePermissions), route
├─ contexts/                UserContext (phiên đăng nhập, quyền), ThemeContext
├─ domain/hr/               Luật nghiệp vụ nhân sự thuần (không React, không Firebase): giờ công,
│                           ngày off/lễ/NB, chế độ NV, tăng ca sớm/đêm, bản ghi NV — dùng chung cho
│                           attendance, payroll, leave
├─ hooks/                   Hook dùng chung: useFirebaseValue / useFirebaseOnce, debounce, ngày…
├─ services/firebase.js     Khởi tạo Firebase
├─ styles/                  tokens.css (màu, bo góc, bóng), index.css, font, animation
├─ utils/                   Hàm thuần: ngày, Excel, xuất ảnh, mapWithConcurrency…
└─ features/                Mỗi nghiệp vụ một thư mục (trang + logic + CSS + test cạnh nhau)
   ├─ home/                 Trang chủ – dashboard sản lượng & lỗi S90D / S95H / R9J
   ├─ productionReport/     Báo cáo sản lượng S90D / S95H / R9J
   │  ├─ pages/             Trang của từng mã (chỉ khai báo config)
   │  └─ core/              Lõi dùng chung: nhập liệu, tính tỷ lệ đạt, bảng, Excel
   ├─ performance/          Báo cáo cải tiến
   ├─ mcDefectReport/       Báo cáo hàng lỗi MC
   ├─ temperature/          Quản lý nhiệt độ – độ ẩm
   ├─ inventory/            Khuôn (moldManager) + kiểm kê kho (warehouseInventory)
   ├─ qrCode/               Tạo mã QR
   ├─ formLibrary/          Thư viện biểu mẫu
   ├─ attendance/           Điểm danh: list/ (trang chính), dailyReport/, stats/, compare/,
   │                        form/, export/, upload/, seasonal/; gốc = phần dùng chung giữa chúng
   ├─ payroll/              Bảng lương, xuất Excel; timesheet/ = lưới giờ công theo tháng
   ├─ leave/                Phép năm
   ├─ employee/             Phân quyền user – bộ phận
   └─ admin/                Tra cứu danh mục quyền
functions/                  Firebase Cloud Functions (đồng bộ phép năm)
firebase/                   Rules: databaseRules.mjs (nguồn) → database.rules.json (sinh ra), storage.rules
scripts/                    Script: sinh rules, sao lưu database, ảnh khuôn
docs/                       Tài liệu luồng dữ liệu, cách tính giờ công, cấu trúc Firebase
```

## Quy ước

- Import trong `src` dùng alias `@/` khi khác thư mục nghiệp vụ; cùng thư mục thì dùng `./`.
- Thêm trang mới: route ở `config/routeConfig.js` + `config/routeChunkLoaders.js`, mục menu ở
  `components/layout/sidebar/navConfig.js`, quyền ở `config/featurePermissions.js`.
- Nhãn giao diện qua i18n: thêm khoá vào **cả** `config/locales/vi.js` và `ko.js`.
- Giao diện theo `DESIGN.md` (token, phong cách, ngoại lệ đã duyệt).
- Báo cáo sản lượng: khác biệt giữa các mã đi qua cờ config (`productionReport/productionReportConfigs.js`,
  `core/lib/s90dManualEntryReportConfig.js`), không rẽ nhánh theo tên mã trong component.
- Đọc Firebase: `useFirebaseValue` (realtime) hoặc `useFirebaseOnce` (một lần); node lớn như
  `attendance` luôn đọc theo ngày hoặc theo `query` giới hạn, không nghe cả node gốc.
- Ranh giới tầng (ESLint chặn): `components/ui`, `hooks`, `utils`, `services`, `domain` không import từ `features`. Luật nghiệp vụ dùng cho nhiều feature đặt ở `src/domain/`, không import chéo giữa feature.
- Firebase rules: `firebase/database.rules.json` — bảng quyền, `userRoleIndex` và thứ tự deploy ở `docs/FIREBASE_RULES.md`.
- Excel: xuất bằng `exceljs`, luôn nạp qua `loadExcelJS()` (`utils/excelLibs.js`); đọc file upload bằng `loadXLSX()`.
- Không để `console.log` trong `src` (ESLint chặn); dùng `console.warn` / `console.error` cho lỗi thật.
- Kiểm kiểu bằng JSDoc: code trong `utils`, `hooks`, `services`, `domain`, `productionReport/core/lib` phải qua `npm run typecheck`. Mở rộng phạm vi trong `tsconfig.typecheck.json` khi một vùng đã sạch lỗi.
