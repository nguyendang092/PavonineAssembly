# Firebase — luật phân quyền

- **Nguồn rules Database:** `firebase/databaseRules.mjs`. Không sửa tay `firebase/database.rules.json` — sửa nguồn rồi
  chạy `npm run rules:build`. Test `firebase/databaseRules.test.mjs` báo lỗi nếu file JSON lệch nguồn.
- **Email Admin/HR cứng:** `src/config/adminEmails.json` — app (`authRoles.js`) và rules đọc chung file này.
- **Storage:** `firebase/storage.rules` — chỉ còn `formLibrary/` (Thư viện biểu mẫu).
- Test logic rules (không cần emulator): `firebase/databaseRules.test.mjs`, `src/features/employee/userRoleIndex.test.js`.

## Bảng quyền

| Nhánh | Đọc | Ghi |
| --- | --- | --- |
| `attendance`, `seasonalAttendance` | Đã đăng nhập | Admin / HR: toàn bộ. Manager: chỉ từng dòng `{ngày}/{nhânViên}` có `boPhan` thuộc bộ phận mình (xem dưới) |
| `attendance/{ngày}/_meta` — xác nhận giấy tờ OT (`earlyOtPaperwork`, `lateOtPaperwork`, `nightOtPaperwork`) | Đã đăng nhập | Admin / HR: toàn bộ. Manager: chỉ ô của nhân viên bộ phận mình |
| `annualLeave/{năm}/{nhânViên}` | Đã đăng nhập | Admin / HR: toàn bộ. Manager: chỉ sửa bản ghi đã có, không đổi các trường HR (MNV, họ tên, ngày sinh, ngày vào làm, điều chỉnh / thưởng / nghỉ bù, phép HR đã dùng) |
| `attendanceLeaveAgg/{năm}/{nhânViên}`, `annualLeaveDailySync` | Đã đăng nhập | Admin / HR / Manager |
| `attendanceMonthly`, `userDepartments`, `userRoleIndex`, `performanceData`, `formLibrary` | Đã đăng nhập | Admin / HR |
| `s90d`, `s95h`, `r9j`, `bar`, `ng`, `details`, `areas`, `temperature_monitor`, `molds`, `warehouseInventoryDashboard`, `mcDefectReport` | Đã đăng nhập | Đã đăng nhập |
| `userPreferences/{emailKey}` | Chỉ chủ tài khoản | Chỉ chủ tài khoản |
| `logs` | Admin / HR | Chỉ thêm mới (không sửa, không xoá) |
| Mọi nhánh khác, gồm dữ liệu cũ app không còn dùng (`koreanAttendance`, `ap5*`, `inventoryAudit`, `seasonalEmployees`, `usageGuides`, `r95d`, `r95h`, …) | Chặn | Chặn |

**Admin / HR** = email trong `adminEmails.json` hoặc `role` = `admin` / `hr` trong `userRoleIndex`.
**Manager** = `role` = `manager`; bộ phận lấy từ `userRoleIndex/{emailKey}/departments`.

### Manager chỉ sửa bộ phận mình

Một lần ghi của Manager vào `attendance/{ngày}/{nhânViên}` chỉ được nhận khi:

- dữ liệu **sau khi ghi** có `boPhan` thuộc bộ phận của Manager, và
- nếu dòng đã tồn tại, `boPhan` **trước khi ghi** cũng thuộc bộ phận đó: không chuyển được nhân viên bộ phận
  khác về mình, cũng không đẩy nhân viên của mình sang bộ phận khác;
- không được xoá dòng. Xoá nhân viên, xoá tất cả, upload Excel, đánh dấu ngày nghỉ / lễ (`_meta`) là việc của Admin / HR.

So bộ phận không phân biệt hoa thường; `.` trong tên bộ phận được đổi thành `,` (RTDB không cho `.` trong khoá).
`boPhan` có khoảng trắng thừa ở đầu / cuối sẽ không khớp → rules chặn; sửa lại tên bộ phận của nhân viên đó.

Dữ liệu cũ bị chặn vẫn nằm trên Firebase; muốn xem/xuất thì dùng Firebase Console (quyền chủ project) hoặc
`npm run backup:db`. Muốn xoá hẳn: Console → Realtime Database → chọn nhánh → Delete (sao lưu trước).

## `userRoleIndex` — vì sao cần

`userDepartments` khoá theo id `Date.now()`, rules không tìm được theo email.
`userRoleIndex/{emailKey} = { role, departments: { "mc": true, "assy,komsa": true } }` là bản sao khoá theo email
(chữ thường, `.` → `,`); `departments` chỉ có ở Manager, khoá là tên bộ phận chữ thường, `.` → `,`. Trang **Phân quyền User** (`/user-department`) tự giữ bản sao
này khớp `userDepartments` mỗi khi Admin mở trang hoặc thêm / sửa / xoá mapping (`useUserRoleIndexSync`).

## Thứ tự triển khai (bắt buộc đúng thứ tự)

1. **Tắt tự đăng ký:** Firebase Console → Authentication → Settings → User actions → bỏ chọn
   **Enable create (sign-up)**. App đã bỏ nút Đăng ký; bước này chặn cả việc gọi API tạo tài khoản trực tiếp.
   Từ nay tạo tài khoản ở Console → Authentication → Users → Add user.
2. **Deploy bản app mới** như mọi lần.
3. **Đăng nhập `admin@gmail.com` hoặc `hr@pavonine.net`, mở `/user-department` một lần.** Kiểm trong Firebase
   Console → Realtime Database: có nhánh `userRoleIndex`, số khoá bằng số email trong bảng mapping, mỗi Manager
   có `departments`. Bỏ bước này thì sau bước 4 mọi Manager / HR được gán qua bảng mất quyền sửa điểm danh.
   Bản app cũ đã ghi `userRoleIndex` chưa có `departments` thì mở lại trang này: trang tự ghi bổ sung.
4. Deploy rules:
   ```bash
   npx firebase-tools login
   npm run deploy:rules        # = rules:build + firebase deploy --only database,storage
   ```
5. Kiểm: `curl "https://pavoassembly-default-rtdb.firebaseio.com/.json?shallow=true"` phải trả
   `"Permission denied"`. Đăng nhập tài khoản Manager, sửa thử một dòng điểm danh trong bộ phận của mình.

**Hoàn tác:** Firebase Console → Realtime Database → Rules → lịch sử phiên bản → khôi phục bản trước.

## Rủi ro còn lại

- **Tổng phép theo tháng (`attendanceLeaveAgg`) và `annualLeave` chưa chặn theo bộ phận:** hai nhánh này không lưu
  bộ phận nên rules chỉ chặn theo vai trò. Manager gọi API trực tiếp có thể sửa số phép đã dùng (do máy tính lại)
  của nhân viên bộ phận khác, nhưng không đổi được trường HR. Số liệu sai sửa được bằng nút **Tính lại** hoặc job
  0h của Cloud Function.
- **Email cứng không xác minh:** sau khi tắt tự đăng ký, không ai tạo được tài khoản mang email Admin/HR nữa.
  Nếu sau này bật lại đăng ký thì phải thêm điều kiện `auth.token.email_verified == true`.
