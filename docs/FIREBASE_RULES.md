# Firebase Realtime Database — luật phân quyền

File luật: `firebase/database.rules.json`. Test logic luật (không cần emulator): `src/features/employee/userRoleIndex.test.js`.

## Bảng quyền

| Nhánh | Đọc | Ghi |
| --- | --- | --- |
| `attendance`, `seasonalAttendance`, `attendanceMonthly`, `annualLeave`, `attendanceLeaveAgg`, `annualLeaveDailySync` | Đã đăng nhập | Admin / HR / Manager |
| `userDepartments`, `userRoleIndex`, `performanceData`, `formLibrary` | Đã đăng nhập | Admin / HR |
| `s90d`, `s95h`, `r9j`, `bar`, `ng`, `details`, `areas`, `temperature_monitor`, `molds`, `warehouseInventoryDashboard`, `mcDefectReport`, `userPreferences` | Đã đăng nhập | Đã đăng nhập |
| `logs` | Admin / HR | Chỉ thêm mới (không sửa, không xoá) |
| Dữ liệu cũ app không dùng (`ap5*`, `inventoryAudit`, `koreanAttendance`, `seasonalEmployees`, `usageGuides`, `r95d`, `r95h`, …) | Admin / HR | Admin / HR |
| Nhánh không có trong file | Chặn | Chặn |

Đọc: giữ đúng hành vi app hiện tại (mọi tài khoản đã đăng nhập đều xem được mọi trang). Ghi: khớp các hàm
`can…` trong `src/config/authRoles.js`.

**Admin / HR** = email trong `ADMIN_OR_HR_EMAILS` (`authRoles.js`, chép cứng trong rules — test báo lỗi nếu hai
nơi lệch nhau) hoặc `role` = `admin` / `hr` trong `userRoleIndex`. **Manager** = `role` = `manager`.

## `userRoleIndex` — vì sao cần

`userDepartments` khoá theo id `Date.now()`, rules không tìm được theo email. `userRoleIndex/{emailKey} = { role }`
là bản sao khoá theo email (chữ thường, `.` → `,`). Trang **Phân quyền User** (`/user-department`) tự giữ bản sao
này khớp `userDepartments` mỗi khi Admin mở trang hoặc thêm / sửa / xoá mapping (`useUserRoleIndexSync`).

## Thứ tự triển khai (bắt buộc đúng thứ tự)

1. **Deploy bản app mới** (có `useUserRoleIndexSync`) như mọi lần.
2. **Đăng nhập `admin@gmail.com` hoặc `hr@pavonine.net`, mở `/user-department` một lần.** Kiểm trong Firebase
   Console → Realtime Database: có nhánh `userRoleIndex`, số khoá bằng số email trong bảng mapping.
   Bỏ bước này thì sau bước 3 mọi Manager mất quyền sửa điểm danh.
3. Deploy luật:
   ```bash
   npx firebase-tools login
   npx firebase-tools deploy --only database --project pavoassembly
   ```
4. Kiểm: `curl "https://pavoassembly-default-rtdb.firebaseio.com/.json?shallow=true"` phải trả
   `"Permission denied"`. Đăng nhập tài khoản Manager, sửa thử một dòng điểm danh trong bộ phận của mình.

**Hoàn tác:** Firebase Console → Realtime Database → Rules → lịch sử phiên bản → khôi phục bản trước.

## Rủi ro còn lại (cần quyết định riêng)

- **Đăng ký công khai + email chưa xác minh:** ai tự tạo tài khoản cũng **đọc** được mọi dữ liệu (như app hiện tại).
  Và nếu một email có trong bảng mapping chưa từng đăng ký, người khác có thể đăng ký trước bằng email đó để nhận
  vai trò. Cách chặn: bắt xác minh email (`auth.token.email_verified`) hoặc chỉ cho đọc dữ liệu nhân sự khi có
  trong `userRoleIndex`.
- **Manager theo bộ phận:** rules chặn theo vai trò, chưa chặn theo bộ phận (app chặn ở giao diện). Manager gọi API
  trực tiếp vẫn sửa được nhân viên bộ phận khác.
- `userPreferences` (thứ tự biểu đồ) cho mọi user đăng nhập ghi — dữ liệu không nhạy cảm.
