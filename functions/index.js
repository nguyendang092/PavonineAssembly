import { initializeApp } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { runScheduledAnnualLeaveRecalculate } from "./src/annualLeaveSync/scheduledRecalculate.mjs";

initializeApp();

/*
 * Trừ phép năm khi sửa điểm danh do TRÌNH DUYỆT làm (src/features/leave/annualLeaveClientSync.js).
 * Ở đây chỉ còn lần tính lại toàn bộ lúc 0h để sửa mọi sai lệch — không có trigger onWrite
 * nên phép năm không bao giờ bị trừ 2 lần.
 */

/**
 * 00:00 mỗi ngày (giờ VN) — rebuild aggregate + sync phép năm cả năm hiện tại.
 * Tương đương nút «Tính lại từ điểm danh» trên trang Quản lý phép năm.
 */
export const scheduledAnnualLeaveRecalculate = onSchedule(
  {
    schedule: "0 0 * * *",
    timeZone: "Asia/Ho_Chi_Minh",
    region: "asia-southeast1",
    timeoutSeconds: 540,
    memory: "512MiB",
  },
  async () => {
    const db = getDatabase();
    try {
      const result = await runScheduledAnnualLeaveRecalculate(db);
      console.log("scheduledAnnualLeaveRecalculate completed", result);
      return result;
    } catch (error) {
      console.error("scheduledAnnualLeaveRecalculate failed", error);
      throw error;
    }
  },
);
