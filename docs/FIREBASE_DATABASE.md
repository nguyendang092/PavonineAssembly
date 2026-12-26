# Firebase Realtime Database — cấu trúc & security rules

## Security rules

Bảng quyền, nguồn rules và thứ tự deploy: xem `docs/FIREBASE_RULES.md`.
Nguồn: `firebase/databaseRules.mjs` → sinh `firebase/database.rules.json` bằng `npm run rules:build`.

## Cây dữ liệu (theo code app)

```
/
├── attendance/{yyyy-MM-dd}/
│   ├── _meta/                    # OFF / lễ / nghỉ bù (AttendanceOffDaysModal)
│   └── {empKey}/                 # Bản ghi NV ngày (emp_{mnv} hoặc legacy key)
├── seasonalAttendance/           # Cùng cấu trúc — NV thời vụ
├── userDepartments/{mappingId}/  # email, role, departments[], description, …
├── internalAnnouncements/{id}/   # title, body, visibility, authorEmail, …
├── performanceData/{year}/       # Biểu đồ cải tiến
├── bar/{workplace}/{week}/{rework}/{day}/{shift}/  # Sản lượng tổng
├── ng/{workplace}/{week}/{rework}/{day}/{model}/Day/  # NG chi tiết
├── mcDefectReport/
│   ├── byDate/{date}/{recordKey}/
│   └── a3ManualEmployees/{month}/{department}/{employeeKey}/
├── areas/{area}/                 # Danh sách máy (TemperatureMonitor)
├── temperature_monitor/{area}/{machine}/{yyyy-MM}/
├── details/{area}/               # Chi tiết sản lượng (DetailedModal)
├── molds/{id}/
├── warehouseInventoryDashboard/latestSnapshot/
├── logs/{pushId}/                # userLog — append only
└── userPreferences/{safeEmail}/chartOrder_v1/{kind}/
```

### `attendance` / `seasonalAttendance` — ô NV (ví dụ)

- `hoVaTen`, `mnv`, `boPhan`, `gioVao`, `gioRa`, `caLamViec`, `loaiPhep`, …
- `id`: id bản ghi (trùng key con)
- Không ghi đè mất field ẩn: app dùng merge (`mergeAttendanceDayNodeForPersist`)

### `userDepartments`

```json
{
  "email": "user@company.com",
  "role": "manager",
  "departments": ["Lắp ráp"],
  "description": "",
  "updatedAt": "ISO-8601",
  "updatedBy": "admin@gmail.com"
}
```

Role: `admin` | `hr` | `manager` | `staff` (khớp `authRoles.js`).

Email hệ thống full quyền (không cần dòng mapping): `admin@gmail.com`, `hr@pavonine.net`.

## Quyền trên rules (tóm tắt)

Bảng quyền đầy đủ (nguồn duy nhất): `docs/FIREBASE_RULES.md`.

**Manager chỉ sửa bộ phận mình:** app chặn ở giao diện (`canEditAttendanceForEmployee`), rules chặn ở server theo
`boPhan` của từng dòng và `userRoleIndex/{emailKey}/departments`. Chi tiết và bảng quyền đầy đủ: `docs/FIREBASE_RULES.md`.

## Triển khai rules

```bash
# Cần Firebase CLI + đăng nhập
npm run deploy:rules
```

Trước khi bật production: dùng **Rules Playground** trên Firebase Console — test path `attendance/2026-05-19`, `userDepartments`, user chưa auth (phải bị từ chối).

## Hạn chế & bước tiếp theo (khuyến nghị)

1. **Phân quyền theo BP trên attendance** — đã làm qua `userRoleIndex/{emailKey}/departments`.

2. **Custom claims**  
   Cloud Function sau login set `admin` / `hr` / `manager` → rules gọn, không hard-code email.

3. **App Check**  
   Giảm abuse REST API dù đã có rules.

4. **Không dùng session chỉ localStorage**  
   App đã gọi `signInWithEmailAndPassword`; mọi request RTDB phải có `auth` (SDK tự gắn). User giả trong `localStorage` không qua được rules mới.

5. **Đồng bộ email Admin/HR**  
   Đã gộp về một file `src/config/adminEmails.json` (app và rules dùng chung).

6. **`userPreferences` safe key**  
   Rules chỉ cho chủ tài khoản đọc/ghi, so khoá với email (`.` → `_`). Email có ký tự lạ (sau `replace(/[^a-z0-9@._-]/g,'_')` trong JS) có thể lệch — nên chuẩn hóa email công ty hoặc dùng `auth.uid` làm key.

## Kiểm tra sau deploy

- [ ] Đăng nhập → mở điểm danh / lương (đọc `attendance`)
- [ ] Manager sửa được NV đúng BP, sửa NV bộ phận khác bị `PERMISSION_DENIED`
- [ ] User thường không vào `/user-department` ghi mapping (rules chặn)
- [ ] Chưa login: không đọc được `attendance` (Postman / REST)
- [ ] Xuất Excel / upload Excel vẫn OK (cùng path `attendance`)
