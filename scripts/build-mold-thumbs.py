"""Tạo ảnh khuôn tối ưu từ ảnh gốc, rồi cất ảnh gốc ra khỏi public/.

Ảnh gốc là ảnh chụp 2560x1920, 4–10 MB/tấm (PNG). App chỉ dùng hai bản nhỏ:
  public/picture/molds/thumbs/<tên>.webp  — 800px,  bảng và popup chi tiết khuôn
  public/picture/molds/large/<tên>.jpg    — 1920px, lightbox phóng to và file Excel

Sau khi tạo xong, ảnh gốc được chuyển sang assets-src/molds/ (không nằm trong
public/ nên không bị chép vào bản build web / app điện thoại). Tên file trong dữ
liệu khuôn (vd "BN61-15104A_nameplate.png") giữ nguyên: app tự đổi sang bản nhỏ.

Quy trình khi có ảnh mới:
  1. Chép ảnh vào public/picture/molds/ (đúng tên app gợi ý).
  2. Chạy:  python scripts/build-mold-thumbs.py
Ảnh chưa chạy script thì app vẫn hiện ảnh gốc trong public/picture/molds/.
Thêm --keep để tạo bản nhỏ mà không chuyển ảnh gốc đi.
"""

import shutil
import sys
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public" / "picture" / "molds"
ARCHIVE = ROOT / "assets-src" / "molds"
THUMBS = SRC / "thumbs"
LARGE = SRC / "large"
EXTS = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif"}

VARIANTS = (
    # (thư mục, đuôi, cạnh dài tối đa, định dạng, tham số lưu)
    (THUMBS, ".webp", 800, "WEBP", {"quality": 78, "method": 6}),
    (LARGE, ".jpg", 1920, "JPEG", {"quality": 82, "optimize": True, "progressive": True}),
)


def _flatten(im: Image.Image, fmt: str) -> Image.Image:
    """JPEG không có kênh trong suốt: đặt lên nền trắng."""
    if fmt == "JPEG":
        if im.mode in ("RGBA", "LA", "P"):
            im = im.convert("RGBA")
            bg = Image.new("RGB", im.size, (255, 255, 255))
            bg.paste(im, mask=im.getchannel("A"))
            return bg
        return im.convert("RGB") if im.mode != "RGB" else im
    if im.mode not in ("RGB", "RGBA"):
        return im.convert("RGBA" if "A" in im.getbands() else "RGB")
    return im


def build_variants(src: Path) -> list[str]:
    made = []
    with Image.open(src) as opened:
        base = ImageOps.exif_transpose(opened)
        base.load()
    for folder, ext, max_side, fmt, opts in VARIANTS:
        dst = folder / f"{src.stem}{ext}"
        if dst.exists() and dst.stat().st_mtime >= src.stat().st_mtime:
            continue
        im = base.copy()
        im.thumbnail((max_side, max_side), Image.LANCZOS)
        _flatten(im, fmt).save(dst, fmt, **opts)
        made.append(f"{folder.name}/{dst.name} {dst.stat().st_size // 1024} KB")
    return made


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    keep = "--keep" in sys.argv[1:]
    for folder, *_ in VARIANTS:
        folder.mkdir(parents=True, exist_ok=True)
    if not keep:
        ARCHIVE.mkdir(parents=True, exist_ok=True)

    made = moved = 0
    for src in sorted(SRC.iterdir()):
        if not src.is_file() or src.suffix.lower() not in EXTS:
            continue
        out = build_variants(src)
        if out:
            made += 1
            print(f"{src.name} ({src.stat().st_size // 1024} KB) -> {', '.join(out)}")
        if not keep:
            target = ARCHIVE / src.name
            if target.exists():
                target.unlink()
            shutil.move(str(src), str(target))
            moved += 1
    print(f"Tạo bản nhỏ cho {made} ảnh; chuyển {moved} ảnh gốc sang {ARCHIVE.relative_to(ROOT)}.")


if __name__ == "__main__":
    main()
