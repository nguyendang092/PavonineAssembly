import {
  buildCodeSlotScopedMonthDailySummaries,
  buildGrandTotalSummaryFromManual,
  buildProductScopedMonthDailySummaries,
  buildViewGroupScopedMonthDailySummaries,
} from "../s90d/lib/buildS90dFromManual";
import { filterSpecsBySummaryViewGroup } from "../s90d/lib/s90dManualEntryReportConfig";

export function pickVisibleSummarySpecs({
  typeSlotSpecs = [],
  productBoardSpecs = [],
  summaryViewGroups = [],
  activeSummaryViewGroup = "",
  usesSummaryBoardSpecs = false,
} = {}) {
  const hasViewFilter =
    summaryViewGroups.length >= 2 && Boolean(activeSummaryViewGroup);

  if (typeSlotSpecs.length >= 2) {
    if (!hasViewFilter) return typeSlotSpecs;
    const bySlot = typeSlotSpecs.filter(
      (spec) => String(spec.codeSlot ?? "") === String(activeSummaryViewGroup),
    );
    return bySlot.length ? bySlot : typeSlotSpecs;
  }

  if (productBoardSpecs.length < 2) return [];

  if (!hasViewFilter) return productBoardSpecs;

  if (usesSummaryBoardSpecs) {
    const byView = productBoardSpecs.filter(
      (spec) => String(spec.viewGroup ?? "") === String(activeSummaryViewGroup),
    );
    if (byView.length) return byView;
  }

  const allowed = filterSpecsBySummaryViewGroup(
    productBoardSpecs,
    activeSummaryViewGroup,
  );
  return allowed.length ? allowed : productBoardSpecs;
}

function buildSectionFromScopedDailies({
  productCode,
  label,
  extra,
  scopedDailies,
  manualEntryConfig,
}) {
  return {
    productCode,
    label,
    ...extra,
    monthDailySummaries: scopedDailies,
    grandTotalSummary: buildGrandTotalSummaryFromManual(
      scopedDailies,
      productCode,
      manualEntryConfig,
    ),
  };
}

/** Chỉ dựng section đang hiển thị — không scope sẵn mọi loại xem. */
export function buildVisibleProductSummarySections({
  typeSlotSpecs = [],
  productBoardSpecs = [],
  summaryViewGroups = [],
  activeSummaryViewGroup = "",
  monthDailySummaries,
  manualEntryConfig,
  enabled = true,
} = {}) {
  if (!enabled) return null;

  const usesSummaryBoardSpecs = Boolean(
    manualEntryConfig?.summaryBoardSpecs?.length,
  );
  const specs = pickVisibleSummarySpecs({
    typeSlotSpecs,
    productBoardSpecs,
    summaryViewGroups,
    activeSummaryViewGroup,
    usesSummaryBoardSpecs,
  });

  if (!specs.length) return null;

  if (typeSlotSpecs.length >= 2) {
    return specs.map((spec) =>
      buildSectionFromScopedDailies({
        productCode: spec.productCode,
        label: spec.label,
        extra: { codeSlot: spec.codeSlot },
        scopedDailies: buildCodeSlotScopedMonthDailySummaries(
          monthDailySummaries,
          spec.codeSlot,
          manualEntryConfig,
        ),
        manualEntryConfig,
      }),
    );
  }

  if (usesSummaryBoardSpecs) {
    return specs.map((spec) =>
      buildSectionFromScopedDailies({
        productCode: spec.productCode,
        label: spec.label ?? spec.productCode,
        extra: { viewGroup: spec.viewGroup },
        scopedDailies: buildViewGroupScopedMonthDailySummaries(
          monthDailySummaries,
          spec.viewGroup,
          manualEntryConfig,
        ),
        manualEntryConfig,
      }),
    );
  }

  return specs.map((spec) =>
    buildSectionFromScopedDailies({
      productCode: spec.productCode,
      label: spec.label ?? spec.productCode,
      extra: {},
      scopedDailies: buildProductScopedMonthDailySummaries(
        monthDailySummaries,
        spec.productCode,
        manualEntryConfig,
      ),
      manualEntryConfig,
    }),
  );
}

/**
 * Các danh sách spec mà tab Tổng / Theo ngày dùng để chia "loại xem".
 * Dùng chung cho trang báo cáo và xuất Excel để hai nơi luôn khớp nhau.
 */
export function resolveSummarySpecInputs(manualEntryConfig) {
  let productBoardSpecs = [];
  if (manualEntryConfig?.summaryBoardSpecs?.length) {
    productBoardSpecs = manualEntryConfig.summaryBoardSpecs;
  } else if (
    manualEntryConfig?.fixedBoardSpecsAllProcesses &&
    manualEntryConfig?.fixedBoardSpecs?.length
  ) {
    productBoardSpecs = manualEntryConfig.fixedBoardSpecs;
  }

  const slots = manualEntryConfig?.codeSlots;
  let typeSlotSpecs = [];
  if (
    manualEntryConfig?.usesProductSubCodes &&
    manualEntryConfig?.codeSlotLabelPrefix === "" &&
    Array.isArray(slots) &&
    slots.length >= 2
  ) {
    typeSlotSpecs = slots.map((codeSlot) => {
      const slot = String(codeSlot);
      const productCode = `${String(
        manualEntryConfig.defaultProductCode ?? "",
      ).replace(/\s+/g, "")}${slot}`;
      return { productCode, label: productCode, codeSlot: slot };
    });
  }

  const summaryViewGroups = Array.isArray(manualEntryConfig?.summaryViewGroups)
    ? manualEntryConfig.summaryViewGroups
    : [];

  return { productBoardSpecs, typeSlotSpecs, summaryViewGroups };
}

/**
 * Dựng TẤT CẢ các loại (section) của một mã báo cáo — trên web chỉ hiện từng
 * loại một theo nút "Loại xem", còn xuất Excel cần đủ mọi loại trong một file.
 * Trả về [] nếu mã này không chia loại (khi đó dùng toàn bộ monthDailySummaries).
 */
export function buildAllProductSummarySections({
  monthDailySummaries,
  manualEntryConfig,
} = {}) {
  const { productBoardSpecs, typeSlotSpecs, summaryViewGroups } =
    resolveSummarySpecInputs(manualEntryConfig);

  const buildForGroup = (activeSummaryViewGroup) =>
    buildVisibleProductSummarySections({
      typeSlotSpecs,
      productBoardSpecs,
      summaryViewGroups,
      activeSummaryViewGroup,
      monthDailySummaries,
      manualEntryConfig,
      enabled: true,
    }) ?? [];

  const groupIds =
    summaryViewGroups.length >= 2
      ? summaryViewGroups.map((group) => group.id)
      : [""];

  const seen = new Set();
  const sections = [];
  groupIds.forEach((groupId) => {
    buildForGroup(groupId).forEach((section) => {
      if (seen.has(section.productCode)) return;
      seen.add(section.productCode);
      sections.push(section);
    });
  });
  return sections;
}

/**
 * Thu hẹp các section về đúng các ngày đã chọn: giữ ngày được chọn và TÍNH LẠI
 * bảng tổng bằng đúng hàm của web (`buildGrandTotalSummaryFromManual`), nên
 * "Tổng N ngày đã chọn" trên màn hình và trong Excel luôn trùng nhau.
 */
export function restrictSectionsToDateKeys(
  sections = [],
  dateKeys = [],
  manualEntryConfig,
) {
  const wanted = new Set(dateKeys);
  return sections.map((section) => {
    const monthDailySummaries = (section.monthDailySummaries ?? []).filter(
      (daily) => wanted.has(daily.dateKey),
    );
    return {
      ...section,
      monthDailySummaries,
      grandTotalSummary: buildGrandTotalSummaryFromManual(
        monthDailySummaries,
        section.productCode,
        manualEntryConfig,
      ),
    };
  });
}

/**
 * Sections dùng cho xuất Excel: mọi loại (sheet) của mã báo cáo; mã không chia
 * loại thì một section duy nhất. Có `dateKeys` → chỉ các ngày đó.
 */
export function buildExportSummarySections({
  monthDailySummaries,
  grandTotalSummary,
  manualEntryConfig,
  dateKeys = null,
} = {}) {
  let sections = buildAllProductSummarySections({
    monthDailySummaries,
    manualEntryConfig,
  });
  if (!sections.length) {
    const code = manualEntryConfig?.defaultProductCode || "Summary";
    sections = [
      {
        productCode: code,
        label: code,
        monthDailySummaries: monthDailySummaries ?? [],
        grandTotalSummary,
      },
    ];
  }
  return dateKeys
    ? restrictSectionsToDateKeys(sections, dateKeys, manualEntryConfig)
    : sections;
}
