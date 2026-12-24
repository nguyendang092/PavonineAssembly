"""Tạo ảnh thu nhỏ WebP cho ảnh khuôn (public/picture/molds -> public/picture/molds/thumbs).

Ảnh gốc là ảnh chụp 5–10 MB/tấm; bảng và popup chi tiết khuôn chỉ cần bản nhỏ.
Ảnh gốc giữ nguyên (lightbox phóng to và file Excel vẫn dùng ảnh gốc).

Chạy lại mỗi khi chép ảnh mới vào public/picture/molds:
    python scripts/build-mold-thumbs.py
Ảnh chưa có bản thu nhỏ thì giao diện tự dùng ảnh gốc.
"""

from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public" / "picture" / "molds"
OUT = SRC / "thumbs"
MAX_SIDE = 800
QUALITY = 78
EXTS = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif"}


def main() -> None:
    OUT.mkdir(exist_ok=True)
    made = skipped = 0
    for src in sorted(SRC.iterdir()):
        if not src.is_file() or src.suffix.lower() not in EXTS:
            continue
        dst = OUT / f"{src.stem}.webp"
        if dst.exists() and dst.stat().st_mtime >= src.stat().st_mtime:
            skipped += 1
            continue
        with Image.open(src) as im:
            im = ImageOps.exif_transpose(im)
            im.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
            if im.mode not in ("RGB", "RGBA"):
                im = im.convert("RGBA" if "A" in im.getbands() else "RGB")
            im.save(dst, "WEBP", quality=QUALITY, method=6)
        made += 1
        print(f"{src.name}: {src.stat().st_size // 1024} KB -> {dst.stat().st_size // 1024} KB")
    print(f"Tạo mới {made}, bỏ qua {skipped} (đã có).")


if __name__ == "__main__":
    main()
