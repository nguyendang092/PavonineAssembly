import { useTranslation } from "react-i18next";
import AttendanceList from "../list/AttendanceList";

export default function SeasonalStaffAttendance() {
  const { t } = useTranslation();
  return (
    <AttendanceList
      attendanceRootPath="seasonalAttendance"
      headerTitle={t("attendanceList.seasonalActiveEmployeesTitle")}
      headerSubtitle={t("attendanceList.seasonalActiveEmployeesSubtitle")}
      counterpartLinkTo="/attendance-list"
      counterpartLinkLabelKey="activeEmployeesTitleShort"
      counterpartLinkLabelDefault="Điểm danh nhân viên chính thức"
    />
  );
}
