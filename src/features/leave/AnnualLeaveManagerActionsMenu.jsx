import { memo, useCallback, useEffect } from "react";
import { createPortal } from "react-dom";
import { useAttendanceFilterDropdownPlacement } from "@/features/attendance/useAttendanceToolbarDropdownPlacement";
import { useCloseDropdownOnScroll } from "@/hooks/useCloseDropdownOnScroll";
import { LuDownload, LuRefreshCw, LuTrash2, LuUpload } from "react-icons/lu";
import {
  ToolsMenuHeader,
  ToolsMenuItem,
  ToolsMenuSection,
  ToolsMenuTrigger,
  toolsMenuPanelClass,
} from "@/components/ui/ToolsMenu";

function AnnualLeaveManagerActionsMenu({
  t,
  canManage,
  actionsOpen,
  setActionsOpen,
  actionsAnchorRef,
  actionsPanelRef,
  fileInputRef,
  syncing,
  uploading,
  deleting,
  hasEntries,
  onRecalculate,
  onUpload,
  onDelete,
  onExport,
}) {
  const closeActionsMenu = useCallback(
    () => setActionsOpen(false),
    [setActionsOpen],
  );
  const actionsPlacement = useAttendanceFilterDropdownPlacement(
    actionsOpen,
    actionsAnchorRef,
  );
  useCloseDropdownOnScroll(actionsOpen, actionsPanelRef, closeActionsMenu);

  useEffect(() => {
    if (!actionsOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") closeActionsMenu();
    };
    const onClickOutside = (event) => {
      if (event.button != null && event.button !== 0) return;
      const raw = event.target;
      const target =
        raw instanceof Element
          ? raw
          : raw instanceof Node && raw.parentElement
            ? raw.parentElement
            : null;
      if (!target) return;
      if (
        actionsAnchorRef.current?.contains(target) ||
        actionsPanelRef.current?.contains(target)
      ) {
        return;
      }
      closeActionsMenu();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClickOutside);
    };
  }, [actionsOpen, actionsAnchorRef, actionsPanelRef, closeActionsMenu]);

  const toolsLabel = t("attendanceList.toolsMenu", { defaultValue: "Công cụ" });

  return (
    <div className="annual-leave-actions-menu relative shrink-0">
      <ToolsMenuTrigger
        ref={actionsAnchorRef}
        open={actionsOpen}
        onClick={() => setActionsOpen((open) => !open)}
        busy={syncing}
        label={
          syncing
            ? t("annualLeave.recalculating", { defaultValue: "Đang tính lại…" })
            : toolsLabel
        }
      />

      {canManage ? (
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            setActionsOpen(false);
            onUpload(e);
          }}
        />
      ) : null}

      {actionsOpen && actionsPlacement
        ? createPortal(
            <div
              ref={actionsPanelRef}
              role="menu"
              className={toolsMenuPanelClass}
              style={{
                zIndex: 1210,
                top: actionsPlacement.top,
                left: actionsPlacement.left,
                width: Math.max(actionsPlacement.width, 280),
                maxHeight: actionsPlacement.maxHeight,
              }}
            >
              <ToolsMenuHeader>{toolsLabel}</ToolsMenuHeader>
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden">
                <ToolsMenuSection
                  first
                  label={t("attendanceList.toolsSectionExport", {
                    defaultValue: "Xuất Excel",
                  })}
                />
                <ToolsMenuItem
                  role="menuitem"
                  icon={LuDownload}
                  title={t("annualLeave.exportExcel")}
                  disabled={!hasEntries}
                  onClick={() => {
                    setActionsOpen(false);
                    onExport();
                  }}
                />
                {canManage ? (
                  <>
                    <ToolsMenuSection
                      label={t("attendanceList.toolsSectionActions", {
                        defaultValue: "Chức năng",
                      })}
                    />
                    <ToolsMenuItem
                      role="menuitem"
                      icon={LuRefreshCw}
                      disabled={syncing}
                      title={
                        syncing
                          ? t("annualLeave.recalculating", {
                              defaultValue: "Đang tính lại…",
                            })
                          : t("annualLeave.recalculate", {
                              defaultValue: "Tính toán lại",
                            })
                      }
                      onClick={() => {
                        setActionsOpen(false);
                        onRecalculate();
                      }}
                    />
                    <ToolsMenuItem
                      role="menuitem"
                      icon={LuUpload}
                      disabled={uploading}
                      title={
                        uploading
                          ? t("annualLeave.uploading")
                          : t("annualLeave.uploadExcel")
                      }
                      onClick={() => fileInputRef.current?.click()}
                    />
                    <ToolsMenuItem
                      role="menuitem"
                      icon={LuTrash2}
                      danger
                      disabled={deleting || !hasEntries}
                      title={
                        deleting
                          ? t("annualLeave.deletingYearData", {
                              defaultValue: "Đang xóa…",
                            })
                          : t("annualLeave.deleteYearData", {
                              defaultValue: "Xóa dữ liệu phép năm",
                            })
                      }
                      onClick={() => {
                        setActionsOpen(false);
                        onDelete();
                      }}
                    />
                  </>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

export default memo(AnnualLeaveManagerActionsMenu);
