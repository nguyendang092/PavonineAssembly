# Cloud Functions — tính lại phép năm

## Ai trừ phép năm?

- **Trình duyệt** trừ phép ngay khi lưu / xoá điểm danh hoặc upload Excel điểm danh
  (`src/features/leave/annualLeaveClientSync.js`, mặc định bật).
- **Cloud Function** không có trigger theo từng lần ghi — chỉ có lịch tính lại toàn bộ lúc 0h.
  Nhờ vậy phép năm không bao giờ bị trừ 2 lần.

## Lịch tự động

`scheduledAnnualLeaveRecalculate`

- **00:00 mỗi ngày** (múi giờ `Asia/Ho_Chi_Minh`), region `asia-southeast1`, Node 22
- Rebuild `attendanceLeaveAgg/{năm hiện tại}` từ toàn bộ điểm danh năm đó
- Sync `annualLeave/{năm hiện tại}` cho mọi NV (tương đương nút **Tính lại** trên trang Phép năm)
- Ghi `annualLeave/{year}/_meta.lastScheduledRecalculateAt`

## Cài đặt & deploy

```bash
npm run functions:install
firebase deploy --only functions
```

Nếu trước đây đã deploy `syncAnnualLeaveOnAttendanceEmpWrite`, Firebase CLI sẽ hỏi có xoá
function đó không — chọn **Yes** (function này đã được gỡ để tránh trừ phép 2 lần).

## Emulator (dev)

```bash
firebase emulators:start --only functions,database
```

## Tests

```bash
npm test -- functions
```
