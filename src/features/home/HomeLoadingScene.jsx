import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import LoadingBlock from "@/components/ui/LoadingBlock";

const TIP_INTERVAL_MS = 1800;
const TIP_KEYS = [
  ["tip1", "Đang gom sản lượng S90D, S95H, R9J…"],
  ["tip2", "Đang đếm hàng đạt và hàng lỗi…"],
  ["tip3", "Đang vẽ biểu đồ cho bạn…"],
  ["tip4", "Sắp xong rồi!"],
];

/**
 * Lần tải đầu của trang chủ: lớp phủ đang tải chung của app (`LoadingBlock`) với dòng phụ đổi dần
 * theo việc đang làm.
 */
export default function HomeLoadingScene() {
  const { t } = useTranslation();
  const tl = (key, fallback) =>
    t(`homeDashboard.loadingScene.${key}`, { defaultValue: fallback });
  const [tip, setTip] = useState(0);

  useEffect(() => {
    const id = setInterval(
      () => setTip((i) => Math.min(i + 1, TIP_KEYS.length - 1)),
      TIP_INTERVAL_MS,
    );
    return () => clearInterval(id);
  }, []);

  const [tipKey, tipFallback] = TIP_KEYS[tip];

  return (
    <LoadingBlock
      message={tl("title", "Bạn đợi một chút nhé")}
      subtitle={
        <span key={tipKey} className="app-loading-overlay__tip">
          {tl(tipKey, tipFallback)}
        </span>
      }
    />
  );
}
